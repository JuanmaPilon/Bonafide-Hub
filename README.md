# Bonafide Hub

Hub web + bot de Discord para una comunidad de juegos. Lo que el staff hacía a
mano (organizar raids y eventos, llevar el roster, avisar cosas) vive en una sola
app, y el bot se ocupa de lo que pasa dentro de Discord.

Nació en una comunidad de World of Warcraft y creció a varios juegos: los eventos
y sus roles de inscripción se configuran por juego (WoW, LoL y los que se sumen).

Son tres piezas que comparten la misma base de datos:

- **El hub** (`apps/web`): donde la comunidad consulta su información y el staff administra.
- **El bot** (`apps/discord-bot`): lo que ocurre dentro de Discord (niveles, salas de voz, avisos).
- **La API** (`apps/api`): el cerebro y la memoria compartida entre los dos.

Proyecto en desarrollo activo, en uso diario con una comunidad real.

## Levantarlo en local

Cada app se instala y arranca por su cuenta. Todas leen su configuración de un
`.env` propio (hay un `.env.example` en cada una, sin secretos):

```bash
# API (necesita un PostgreSQL: ver apps/api/.env.example)
cd apps/api && npm install && npx prisma db push && npm run dev

# Bot
cd apps/discord-bot && npm install && npm run register && npm run dev

# Web
cd apps/web && npm install && npm run dev
```

El bot tiene un modo de respaldo: si la API no responde, sigue funcionando con la
configuración local que guarda en disco.

## Estructura

```text
apps/
  api/           API HTTP, sesiones, persistencia y publicación en Discord
  discord-bot/   Bot: comandos, eventos, XP, música, salas de voz
  web/           Hub en React (Home, Dashboard, Raids, Eventos, Karuta, Admin…)

docs/            La documentación: producto, arquitectura, bot, API y operación

.github/         Plantilla de PR, workflows y reglas del repo
```

| Pieza | Tecnología |
| --- | --- |
| Hub web | React + Vite + TypeScript |
| API | Node.js + Fastify + Prisma + Zod |
| Bot | discord.js v14 + @discordjs/voice + yt-dlp/ffmpeg |
| Base de datos | PostgreSQL |
| Hosting | Railway |

## Documentación

| Documento | Qué hay |
| --- | --- |
| [docs/README.md](docs/README.md) | El índice de todo y por dónde empezar |
| [docs/features.md](docs/features.md) | La app contada por módulo y qué pasa solo |
| [docs/development/architecture.md](docs/development/architecture.md) | Cómo se hablan las piezas y qué guarda cada tabla |
| [docs/development/api.md](docs/development/api.md) | Cada endpoint y cada módulo del hub al detalle |
| [docs/development/discord-bot.md](docs/development/discord-bot.md) | Comandos, eventos y automatizaciones del bot |
| [docs/development/railway-operations.md](docs/development/railway-operations.md) | Despliegue, variables, límites de costo y diagnóstico |
| [docs/development/role-colors.md](docs/development/role-colors.md) | Los colores de los rangos y las reglas de la paleta |
| [docs/development/brand-assets.md](docs/development/brand-assets.md) | Tamaño y formato de cada imagen |
| [docs/development/process.md](docs/development/process.md) | Cómo se construyó y qué se aprendió en el camino |

## Seguridad y datos

- No hay secretos en el repo: las credenciales se cargan por variables de entorno
  (`.env`, ignorado por git).
- Este repositorio no contiene datos de la comunidad: la base vive en el hosting.
- El bot usa el principio de mínimo privilegio y los intents que necesita.
- El registro de auditoría es de solo lectura desde la app y solo lo ve el owner.
