// Servidor del hub: archivos estáticos de `dist` + el proxy de `/api`.
//
// Reemplaza a `vite preview`, que hacía las dos cosas pero levanta Vite entero
// (casi 90 MB de RAM de más para servir un `dist`). Acá es Node pelado: el
// bundle se sirve con su ETag y su caché, y `/api/*` se reenvía al API.
//
// El proxy es el mismo que tenía el preview (`VITE_API_TARGET`, sin el prefijo
// `/api`). Hay que reenviar cookies en los dos sentidos: la sesión del hub es una
// cookie httpOnly del API, y si el `Set-Cookie` no pasa, el login no funciona.

import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import zlib from "node:zlib";

const PORT = Number(process.env.PORT ?? 8080);
const DIST = path.resolve(process.cwd(), "dist");
const API_TARGET = (
  process.env.VITE_API_TARGET ?? "http://localhost:3001"
).replace(/\/$/, "");
const API_PREFIX = "/api";

const MIME = {
  ".avif": "image/avif",
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

const COMPRESSIBLE = /^(text\/|application\/(json|javascript|xml)|image\/svg)/;

// El gzip se calcula una vez por archivo y queda en memoria: son pocos archivos y
// se piden todo el tiempo. Sin tope, un pedido a un archivo enorme lo cargaría
// entero; los estáticos de `dist` no llegan a 1 MB, pero el tope queda igual.
const COMPRESS_CACHE_MAX = 8 * 1024 * 1024;
let compressedBytes = 0;
const gzipCache = new Map();

function gzipOf(file, stat) {
  const cached = gzipCache.get(file);
  if (cached && cached.mtimeMs === stat.mtimeMs) {
    return cached.buffer;
  }
  const buffer = zlib.gzipSync(fs.readFileSync(file), { level: 6 });
  if (compressedBytes + buffer.length <= COMPRESS_CACHE_MAX) {
    compressedBytes += buffer.length;
    gzipCache.set(file, { buffer, mtimeMs: stat.mtimeMs });
  }
  return buffer;
}

function sendStatic(request, response, file, stat) {
  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] ?? "application/octet-stream";
  const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;

  // Los archivos con hash en el nombre no cambian nunca: caché de un año. El
  // resto (index.html, favicon, portadas) se revalida siempre, así un deploy
  // nuevo se ve al instante (y es la única forma de que el HTML apunte al JS
  // nuevo sin CTRL+F5).
  const hashed = file.startsWith(path.join(DIST, "assets") + path.sep);
  const headers = {
    "Cache-Control": hashed
      ? "public, max-age=31536000, immutable"
      : "no-cache",
    ETag: etag,
    Vary: "Accept-Encoding",
  };

  if (request.headers["if-none-match"] === etag) {
    response.writeHead(304, headers);
    response.end();
    return;
  }

  headers["Content-Type"] = type;
  const wantsGzip = /\bgzip\b/.test(request.headers["accept-encoding"] ?? "");
  if (wantsGzip && COMPRESSIBLE.test(type)) {
    const body = gzipOf(file, stat);
    headers["Content-Encoding"] = "gzip";
    headers["Content-Length"] = String(body.length);
    response.writeHead(200, headers);
    response.end(request.method === "HEAD" ? undefined : body);
    return;
  }

  headers["Content-Length"] = String(stat.size);
  response.writeHead(200, headers);
  if (request.method === "HEAD") {
    response.end();
    return;
  }
  fs.createReadStream(file)
    .on("error", () => response.destroy())
    .pipe(response);
}

function resolveStatic(urlPath) {
  const decoded = decodeURIComponent(urlPath);
  const file = path.join(DIST, decoded);
  // `path.join` ya normaliza `..`, pero un pedido así no tiene que salir de
  // `dist` ni aunque normalice: se corta antes de mirar el disco.
  if (file !== DIST && !file.startsWith(DIST + path.sep)) {
    return null;
  }
  return file;
}

function proxy(request, response) {
  const upstream = new URL(API_TARGET + request.url.slice(API_PREFIX.length));
  const client = upstream.protocol === "https:" ? https : http;
  const headers = { ...request.headers, host: upstream.host };

  const forwarded = client.request(
    {
      headers,
      hostname: upstream.hostname,
      method: request.method,
      path: upstream.pathname + upstream.search,
      port: upstream.port || (upstream.protocol === "https:" ? 443 : 80),
    },
    (upstreamResponse) => {
      // `set-cookie` viaja como lista: con el objeto plano de Node queda una
      // sola cookie y el login pierde la sesión.
      const responseHeaders = { ...upstreamResponse.headers };
      const cookies = upstreamResponse.headers["set-cookie"];
      if (cookies) {
        responseHeaders["set-cookie"] = cookies;
      }
      response.writeHead(
        upstreamResponse.statusCode ?? 502,
        upstreamResponse.statusMessage,
        responseHeaders,
      );
      upstreamResponse.pipe(response);
    },
  );

  forwarded.on("error", (error) => {
    console.warn(`[web] proxy /api falló: ${error.message}`);
    if (!response.headersSent) {
      response.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
    }
    response.end("Bad gateway");
  });

  request.pipe(forwarded);
}

const server = http.createServer((request, response) => {
  const urlPath = (request.url ?? "/").split("?")[0];

  if (urlPath === API_PREFIX || urlPath.startsWith(`${API_PREFIX}/`)) {
    proxy(request, response);
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }

  const file = resolveStatic(urlPath);
  const target =
    file && fs.existsSync(file) && fs.statSync(file).isFile()
      ? file
      : // La app navega con hash (`#/raids`), así que no hay rutas profundas; se
        // sirve el index para lo que no tiene extensión (una URL vieja escrita a
        // mano) y 404 para un asset que no existe.
        path.extname(urlPath) === ""
        ? path.join(DIST, "index.html")
        : null;

  if (!target || !fs.existsSync(target)) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }

  sendStatic(request, response, target, fs.statSync(target));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[web] sirviendo dist en :${PORT} · /api → ${API_TARGET}`);
});
