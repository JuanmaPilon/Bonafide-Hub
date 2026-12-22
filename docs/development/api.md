# Guía del API

Cómo está armado el API y **por qué** cada módulo hace lo que hace. No es un
inventario de rutas: cada bloque cuenta la decisión que hay detrás (qué se guarda,
qué se valida, qué se delega al bot) y cómo lo consume el hub. Para el mapa
general, ver [architecture.md](architecture.md).
## Índice

Esta guía está partida por módulo. Acá quedan lo general (stack, variables, sesión,
persistencia) y cada módulo tiene su página:

| Página | Qué cuenta |
| --- | --- |
| [Comunicados y loro](api/comunicados.md) | Publicar en Discord y en el hub, menciones, enlaces y los mensajes diarios |
| [Roster](api/roster.md) | Fichas, estados, clases secundarias y el mapeo de rangos |
| [Logs de raid](api/raid-logs.md) | Warcraft Logs: escaneo, publicación, análisis de la noche y asistencia real |
| [Home, Dashboard y perfil](api/hub.md) | Presencias, boosters, ranking, nuevos miembros y la ficha de cada persona |
| [XP](api/xp.md) | Niveles, multiplicadores, corte mensual, decaimiento y avisos |
| [Panel Admin](api/admin.md) | El catálogo de etiquetas y el vocabulario de todas las secciones |
| [Eventos](api/eventos.md) | Eventos por juego, inscripciones, avisos, historial e informe |

Y en esta página:

1. [Stack](#1-stack) — con qué está hecho
2. [Variables de entorno](#2-variables-de-entorno) — qué necesita para arrancar
3. [Sesión, guild y ajustes](#3-sesión-guild-y-ajustes) — lo que pide la web antes de entrar a un módulo
4. [Endpoint interno para bot](#4-endpoint-interno-para-bot) — el único canal con el bot
5. [Auditoría](#5-auditoría) — qué se registra y quién lo lee
6. [Persistencia Prisma](#6-persistencia-prisma) — las tablas
7. [Notas de OAuth](#7-notas-de-oauth) — sesiones y cookies

## 1. Stack

1. Fastify
2. TypeScript
3. Prisma
4. PostgreSQL

Las respuestas salen **comprimidas** (`@fastify/compress`: brotli primero, gzip de
respaldo, desde 1 kB). Es la palanca más grande del egress, porque el JSON de
listas y configs baja casi 10x y el del API es, junto con los assets de la web y
lo que manda el bot, casi todo lo que sale del proyecto.

> El registro del plugin va **con `await`, antes de declarar las rutas**. El
> plugin engancha su hook en `onRoute`, así que registrado sin esperar las rutas
> se crean primero y quedan sin comprimir: responde 200 igual y el problema no se
> nota hasta mirar la factura.

## 2. Variables de entorno

Archivo ejemplo: `apps/api/.env.example`

1. `DISCORD_CLIENT_ID`
2. `DISCORD_CLIENT_SECRET`
3. `DISCORD_REDIRECT_URI`
4. `SESSION_SECRET`
5. `DATABASE_URL`
6. `DISCORD_BOT_TOKEN` — para leer canales de voz desde el panel
7. `BOT_API_TOKEN` — el token con el que el bot entra a `/internal/*`
8. `WARCRAFT_LOGS_API_KEY`
9. `BONAFIDE_GUILD_ID` — si se setea, el hub solo funciona para ese servidor
10. `CORS_ORIGINS`
11. `COOKIE_SAME_SITE`
12. `FRONTEND_APP_URL`
13. `PUBLIC_API_URL` — dominio público; sin él Discord no muestra las imágenes de los eventos
14. `PORT`
15. `HOST`
16. `NODE_ENV`
17. `MEMORY_RESTART_MB` — tope de memoria antes de reiniciar para liberar la caché (0 lo apaga)

## 3. Sesión, guild y ajustes

Salud y metadata: `GET /health`, `GET /`

**Portadas del hub.** Las dos pantallas de entrada usan una ilustración propia, que
vive en `apps/web/public` y se sirve como archivo estático (no pasa por el API).
Los tamaños de cada imagen (exportación, caja en pantalla y recorte por ancho) están
en [brand-assets.md](brand-assets.md):

`/landing-banner.webp` pinta la landing (dentro de `.landing-media`),
`/home-banner.webp` la portada de Inicio (`.home-hero-art`) y `/og-cover.png` la
vista previa al compartir el link (`og:image`).

El mismo dibujo de la brasa es además el **icono del sitio**: `favicon.svg` (PNG
embebido en 64 px), `favicon-v6.png` (256), `favicon.ico` (16/32/48 en un solo
archivo) y `apple-touch-icon-v6.png` (180), todos generados del mismo cuadrado con
dos ajustes por tamaño:

1. **Encuadre más cerrado cuanto más chico.** En 16 px el bosque se convierte en
   una mancha y la brasa tiene que ocupar casi todo.
2. **Esquinas redondeadas a 22% del lado**, con transparencia real (el cuadrado se
   recorta con un clip antes de dibujar). La excepción es `apple-touch-icon`, que va
   a sangre porque iOS le aplica su propia máscara: si ya viniera redondeado, las
   esquinas se verían negras.

El número de versión en el nombre es lo que fuerza al navegador a pedir el icono
nuevo. Ojo con los **marcadores**: Chrome guarda el icono de cada marcador en su
propia base y no lo refresca solo; cambiar el archivo no alcanza. Hay que visitar el
sitio con ese marcador (o borrarlo y volver a agregarlo) para que tome el nuevo.

Son WebP de ~75 KB (los PNG originales pesaban ~800 KB cada uno). Se pintan con
`cover`, así que no hace falta recortarlas a mano: la caja manda. En Inicio el foco
del fondo va corrido a la derecha (`background-position: 78%`, `90%` en móvil) para
que la brasa no se salga al angostarse el panel, y en móvil la foto se atenúa
(`brightness(0.72)`) porque el recorte deja el fuego justo detrás del título. El
velo oscuro va como capa del mismo `background`, arriba del archivo.

OAuth Discord: `GET /auth/discord/start`, `GET /auth/discord/callback`

Sesión: `GET /me`, `GET /guilds`, `POST /auth/logout`

Widget del servidor: `GET /guilds/:guildId/widget` (conectados, totales, boosts)

Canales / roles / miembros de Discord:

1. `GET /guilds/:guildId/channels`
2. `GET /guilds/:guildId/roles`
3. `GET /guilds/:guildId/members`
4. `GET /guilds/:guildId/members/:userId` (perfil: identidad de Discord **+ `activity`** con XP y puesto, corte del mes, cartas de Karuta y juegos más jugados)

Config guild: `GET/PATCH /guilds/:guildId/config`

Permisos de staff (acceso del Admin del hub): `GET /guilds/:guildId/admin-access` → `{ owner, modules }` (qué módulos del Admin puede ver el usuario según su rol de Discord; el owner siempre tiene todo)

Sugerencias del hub: `POST /guilds/:guildId/suggestions` → la API la envía por DM a los rangos configurados en `suggestionsDmTiers` (`owner`, `admin` y/o `officer`). Si no hay rangos seleccionados, se usa el owner. Lo llama la ventana que abre la burbuja de Karpindomo (antes era un módulo del nav).

Torneos: la pestaña existe en el hub con el cartel de "Bajo mantenimiento" y no
tiene endpoints todavía. El módulo está en la lista blanca (`enabledModules`), así
que se prende o se apaga como cualquier otro.

Recordatorios legacy: `GET/POST /guilds/:guildId/reminders` y
`DELETE /guilds/:guildId/reminders/:reminderId` (los reemplazó el recordatorio de
los eventos).


## 4. Endpoint interno para bot

Auth: header `x-bot-token` == `BOT_API_TOKEN`.

1. `GET/PUT /internal/guilds/:guildId/config`. El PUT sólo acepta los campos de
   `BOT_CONFIG_FIELDS` **y además cada uno tiene que estar mapeado en
   `replaceGuildConfig`**: lo que no está en el payload de Prisma se descarta en
   silencio. Pasó con `birthdayRoleId` / `birthdayChannelId`: el bot los guardaba
   en cada barrido y el API los tiraba, así que el bot nunca supo qué rol sacar y
   el rol de cumpleaños quedaba puesto para siempre.

   Al revés también importa: un campo que **sólo escribe el hub** no va en
   `BOT_CONFIG_FIELDS`, porque entonces el guardado interno del bot puede pisarlo
   con una copia vieja. `jailedVoiceRoleIds` (rol cárcel) es de ese caso: se
   administra en Admin y el bot únicamente lo lee; `upsertGuildConfig` mezcla
   (`{...current, ...partial}`), así que el PUT del bot lo preserva.
2. `GET /internal/guilds/:guildId/xp-config`
3. `POST /internal/guilds/:guildId/xp/add`
4. `POST /internal/guilds/:guildId/xp/level`
5. `GET /internal/guilds/:guildId/xp/profiles`
6. `GET /internal/guilds/:guildId/daily-messages` (solo frases habilitadas)
7. `POST /internal/guilds/:guildId/karuta/grabs` (transferencia de posesión de una carta rara)
8. `POST /internal/guilds/:guildId/karuta/cards` / `.../cards/burn` / `.../transfers` / `.../albums`
9. `GET /internal/guilds/:guildId/events/specs?game=<juego>` (roles del juego + catálogo: alimenta el asistente de inscripción del bot)
10. `GET /internal/guilds/:guildId/events/:eventId` (evento con sus inscripciones: el bot decide si abre el asistente o aplica el estado directo). Con `?userId=` agrega lo que ya sabemos de ese jugador: `event.playerCharacter` / `event.playerCharacterClass` (personaje recordado y su clase) y `event.playerClass` / `event.playerSpec` / `event.playerRole` (cómo se anotó la última vez)
11. `PUT /internal/guilds/:guildId/events/:eventId/signups` / `DELETE .../signups` / `DELETE .../signups/reset`
12. `GET /internal/guilds/:guildId/events/control` (recordatorios e informes pendientes)
13. `POST /internal/guilds/:guildId/events/:eventId/reminders-sent` / `.../report-sent`

> **Las horas de los recordatorios tienen una sola fuente.** `GET .../events/control`
> filtra los vencidos con el mismo normalizador que acepta el form
> (`normalizeEventReminderHours` en `events-store`) y el marcador guarda las horas
> tal como las reporta el bot. Cuando la lista aceptaba 48 h y el marcador solo
> 24 h y 2 h, el aviso salía, no se registraba y se repetía cada minuto.

> **Merge selectivo en el PUT de config**: el bot no conoce todos los campos que administra el hub (módulos, sugerencias, permisos de staff, logs de raid). El PUT interno **solo fusiona los campos propios del bot** (`temporaryVoiceChannelIds`, canales del loro, `defaultRoleId`, `musicRoleIds`, etc.) sobre la config actual. Los campos del hub se preservan y el bot nunca los resetea.

## 5. Auditoría

1. Cada mutación del Hub queda registrada (config, XP, panels).
2. Entradas: guild, actor, acción, detalle, fecha.
3. Solo lectura: no hay rutas de edición/borrado.
4. Lectura: `GET /guilds/:guildId/audit-logs` (solo owner).

**Nombres en vez de ids**: las acciones sobre una persona guardan su nombre como
`Nick (usuario)` (`memberLogName`, `apps/api/src/app.ts`), resuelto con la lista de
miembros ya cacheada (4 min), así no suma un request a Discord por acción. Si no se
pudo resolver queda el id, que es lo que se veía antes. Al leer
(`GET /audit-logs`) se hace una segunda pasada: el `targetId` de cada entrada se
traduce a su nombre dentro del detalle si quedó crudo, y `actorName` se completa
desde la lista de miembros cuando la entrada vieja no lo tenía. Así el historial ya
cargado también queda legible.

## 6. Persistencia Prisma

Schema: `apps/api/prisma/schema.prisma`

Tablas:

1. `guild_configs` — config por guild (canales, rol de entrada, módulos, sugerencias, XP sync, salas temporales, loro, logs)
2. `admin_role_modules` — permisos de staff por rol de Discord (módulos del Admin que ve cada rol)
3. `xp_configs` — config de XP (niveles, multiplicadores, colores, decaimiento)
4. `xp_profiles` — XP/nivel/contadores por usuario, marcas de actividad por tipo
   (`lastMessageAt`/`lastVoiceAt`) y el ancla del último decaimiento
5. `audit_log_entries` — registro de auditoría
6. `discord_sessions` / `oauth_states` — OAuth
7. `communications` / `communication_instances` — comunicados y sus publicaciones
8. `daily_messages` — frases del loro de Karpindomo
9. `raid_logs` — logs de raid sincronizados con Warcraft Logs (`zone`/`zoneName` son la raid a la que pertenece el report y el `summary` guarda `boss`/`start` por fight para identificar cada pull)
10. `karuta_cards` — posesión de cartas raras (print/wishlist/dueño)
11. `karuta_albums` — álbumes (`ka`) de cada usuario, con puntero al mensaje
12. `karuta_album_pages` — imágenes de páginas cacheadas (bytes propios)
13. `hub_events` — eventos del Módulo X (`game`, `type`, fechas, publicación en Discord, recordatorios, recurrencia propia, `paused`, `characterEnabled`). Con `recurrenceEnabled` el evento es el **molde** de una serie: cada `recurrenceEvery` + `recurrenceUnit` (`days` | `weeks` | `months`, con `recurrenceEveryDays` como legado de las series viejas) el motor crea una ocurrencia (evento nuevo con el mismo título, publicado `recurrencePublishDaysBefore` días antes). Los meses se avanzan por calendario, no por milisegundos: `setMonth` sobre el 31 desborda al mes siguiente. Mientras no entra en esa ventana, el campo calculado `pendingPublication` lo marca como no visible para los miembros. `POST /guilds/:g/events/:id/reset-occurrence` limpia la ocurrencia (avisos + recordatorios en Discord, inscripciones y marcadores) y mueve el molde a la próxima fecha libre de la serie, sin perder la serie.
14. `event_signups` — inscripciones por evento y usuario (`status`, `role`, `wowClass`, `spec`, `character`)
15. `event_player_profiles` — memoria del nombre de personaje por jugador y guild (con la clase con la que lo usó; la clase/spec del asistente salen de `roster_profiles` y, si no hay ficha, de la última `event_signups`)
16. `event_player_characters` — PJ de un miembro ya confirmados en el cruce de asistencia de los logs (clave normalizada del nombre que figura en Warcraft Logs)
17. `raid_specs` — catálogo de clases/specs por guild y JUEGO (`game`, `role`, `className`, `specName`, emoji custom)
18. `event_images` — biblioteca de imágenes del módulo (data URL)
19. `roster_profiles` — ficha principal del roster (clase, spec, offs, tags)
20. `roster_alt_profiles` — clases secundarias ("alter") de una persona: clave (guild, persona, clase). No cuentan para ningún total.
21. `xp_monthly_profiles` — el corte del mes (guild, persona, `YYYY-MM`): XP, **XP sin multiplicadores** (`rawXp`, que es la que ordena el ranking), mensajes y minutos de voz de ese mes. Es lo que alimenta el ranking "Activos del mes" de Home; lo escribe `addXp` junto con el perfil histórico y nunca se borra (cada mes arranca con filas nuevas).

Campos relevantes de `guild_configs`:

- `enabledModules` — módulos visibles del hub (vacío = todos visibles). Lo escribe solo el owner.
- `suggestionsDmTiers` — rangos que reciben sugerencias por DM. El antiguo `suggestionsDmUserId` queda como columna legacy y ya no se usa.
- `logsWatchGuild` / `logsWatchServer` / `logsWatchRegion` — origen consultado al escanear Warcraft Logs manualmente (`logsWatchCharacter` y `logsWatchEnabled` quedan como legacy sin uso).
- `eventGames` — juegos del módulo de eventos con sus roles (`[{ key, label, roles }]`). Un juego sin entrada acá usa los roles de su plantilla.
- `eventRoles` — **legacy**: era la lista única de roles de la guild. Al pasar a "juego por evento" se migra a `eventGames` al arrancar el API (`apps/api/src/services/event-games-migration.ts`) y ya no se lee.

Scripts (`apps/api/package.json`):

1. `npm run db:generate`
2. `npm run db:migrate:dev`
3. `npm run db:migrate:deploy`
4. `npx prisma db push --skip-generate` (sincronizar schema sin migraciones)
5. `npm run build`

## 7. Notas de OAuth

1. `DISCORD_REDIRECT_URI` debe coincidir exactamente con Discord Developer Portal.
2. En producción usar URL pública HTTPS.
3. Si no coincide exacto, callback falla.
