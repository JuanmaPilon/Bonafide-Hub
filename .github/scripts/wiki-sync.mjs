#!/usr/bin/env node
// Publica `docs/` en el Wiki de GitHub. La wiki no admite carpetas: cada archivo
// es una página plana, así que la ruta se vuelve el nombre (`development/api.md`
// -> `development-api`) y los enlaces relativos se reescriben a ese nombre. Sin
// eso los `[...](architecture.md)` del repo quedan muertos en la wiki.
//
// Uso: node .github/scripts/wiki-sync.mjs <ruta-del-clon-de-la-wiki>

import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const docsDir = path.join(repoRoot, "docs");
const wikiDir = path.resolve(process.argv[2] ?? path.join(repoRoot, "wiki"));
const repoSlug = process.env.GITHUB_REPOSITORY ?? "JuanmaPilon/Bonafide-Hub";
const branch = process.env.GITHUB_REF_NAME ?? "main";

if (!fs.existsSync(path.join(wikiDir, ".git"))) {
  console.error(`No hay un clon de la wiki en ${wikiDir}`);
  process.exit(1);
}

const rootReadme = path.join(repoRoot, "README.md");

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function pageName(file) {
  if (file === rootReadme) return "Bonafide-Hub";
  const rel = path.relative(docsDir, file).split(path.sep).join("/");
  if (rel === "README.md") return "Home";
  return rel.replace(/\.md$/, "").replaceAll("/", "-");
}

function titleOf(file) {
  const line = fs
    .readFileSync(file, "utf8")
    .split("\n")
    .find((l) => l.startsWith("# "));
  return line ? line.slice(2).trim() : pageName(file);
}

function toWikiLink(target, fromFile) {
  const hashAt = target.indexOf("#");
  const targetPath = hashAt === -1 ? target : target.slice(0, hashAt);
  const hash = hashAt === -1 ? "" : target.slice(hashAt);
  const absolute = path.resolve(path.dirname(fromFile), targetPath);

  if (absolute === rootReadme) return `Bonafide-Hub${hash}`;
  if (absolute.startsWith(docsDir) && absolute.endsWith(".md")) {
    return `${pageName(absolute)}${hash}`;
  }

  // Lo que no es documentación (código, imágenes) se enlaza al repo: en la wiki
  // no existe, y un enlace que sale del wiki confunde menos que uno muerto.
  const rel = path.relative(repoRoot, absolute).split(path.sep).join("/");
  return `https://github.com/${repoSlug}/blob/${branch}/${rel}${hash}`;
}

function rewriteLinks(text, file) {
  return text.replace(/\]\(([^)\s]+)\)/g, (whole, target) => {
    if (/^[a-z]+:/i.test(target) || target.startsWith("#")) return whole;
    const normalized = target.startsWith("/")
      ? path.relative(path.dirname(file), path.join(repoRoot, target))
      : target;
    return `](${toWikiLink(normalized, file)})`;
  });
}

// El orden de `walk` es el del sistema de archivos: `development/api/` aparece
// antes que `development/api.md`, así que la barra lateral mostraba las páginas
// del API antes que su índice. Ordenado por ruta, el índice va primero.
const sources = [rootReadme, ...walk(docsDir).filter((f) => f.endsWith(".md"))].sort(
  (a, b) => a.localeCompare(b),
);

for (const file of fs.readdirSync(wikiDir)) {
  if (file.endsWith(".md")) fs.rmSync(path.join(wikiDir, file));
}

const published = [];
for (const file of sources) {
  const name = pageName(file);
  const body = rewriteLinks(fs.readFileSync(file, "utf8"), file);
  fs.writeFileSync(path.join(wikiDir, `${name}.md`), body);
  published.push({ name, title: titleOf(file), isDevelopment: file.includes(`${path.sep}development${path.sep}`) });
}

const product = published.filter(
  (p) => !p.isDevelopment && p.name !== "Home" && p.name !== "Bonafide-Hub",
);
const development = published.filter((p) => p.isDevelopment);

// La wiki se navega por la barra lateral: sin ella quedan páginas sueltas.
const sidebar = [
  "- [Bonafide Hub](Bonafide-Hub)",
  "- [Documentación](Home)",
  "",
  "**Producto**",
  ...product.map((p) => `- [${p.title}](${p.name})`),
  "",
  "**Desarrollo**",
  ...development.map((p) => `- [${p.title}](${p.name})`),
  "",
];
fs.writeFileSync(path.join(wikiDir, "_Sidebar.md"), sidebar.join("\n"));

fs.writeFileSync(
  path.join(wikiDir, "_Footer.md"),
  "Publicado automáticamente desde `docs/` en `main`: lo que se edite acá se pierde en el próximo push.\n",
);

console.log(`Wiki: ${published.length} páginas + sidebar + footer`);
