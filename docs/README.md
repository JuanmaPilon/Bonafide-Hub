# Documentación

El mapa de todo lo que está documentado. Si recién llegás al repo, empezá por el
[README](../README.md) (dos minutos: qué es el proyecto y cómo se levanta) y seguí
por [features.md](features.md), que es la app contada por funcionalidad. Acá está
el detalle técnico, el proceso con el que se armó y lo operativo.

## Por dónde empezar

1. [features.md](features.md) — qué hace cada módulo del hub, qué comandos tiene
   el bot y qué pasa solo. Cinco minutos para saber de qué se está hablando.
2. [development/architecture.md](development/architecture.md) — las tres piezas,
   cómo se hablan y qué guarda cada tabla. Es el mapa.
3. [development/process.md](development/process.md) — cómo se llegó a esto: el
   orden en que se construyó, las trampas que costaron tiempo y las decisiones
   que se sostienen.

Después, según lo que vayas a tocar, entrá por el documento de esa pieza.

| Documento | Qué contesta | Leelo si… |
| --- | --- | --- |
| [features.md](features.md) | Qué es la app y qué hace cada módulo | Querés entender el producto |
| [development/architecture.md](development/architecture.md) | Cómo está armado: piezas, flujos, persistencia, decisiones | Vas a tocar más de una pieza a la vez |
| [development/process.md](development/process.md) | Cómo se fue construyendo y qué se aprendió en el camino | Querés entender por qué está así, o llegás nuevo al repo |
| [development/api.md](development/api.md) | El API: stack, variables, sesión y persistencia, con el índice de los módulos | Trabajás en el API o en la web |
| [development/api/](development/api/) | Un documento por módulo: comunicados, roster, logs, Home, XP, panel y eventos | Tocás ese módulo en particular |
| [development/discord-bot.md](development/discord-bot.md) | El bot: comandos, eventos, automatizaciones y permisos | Trabajás en el bot |
| [development/role-colors.md](development/role-colors.md) | Los degradados y colores de los roles del server, y las reglas de la paleta | Tocás rangos, chips o cualquier nombre pintado con color de rol |
| [development/brand-assets.md](development/brand-assets.md) | Tamaño y formato de cada imagen: iconos, banners e imágenes de Discord | Pedís imágenes nuevas o entra un archivo y hay que chequearlo |
| [development/railway-operations.md](development/railway-operations.md) | Despliegue, variables por servicio, límites de costo y diagnóstico | Desplegás o debuggeás en producción |

## Cómo se mantiene

Cada documento es dueño de una parte del sistema y se actualiza en el mismo
cambio que el código, no después:

| Si tocás… | Actualizá… |
| --- | --- |
| Un endpoint o su payload | `development/api/<módulo>.md`, y el índice si es un módulo nuevo |
| Un módulo del hub (UI, módulo nuevo, sección del Admin) | `development/api/<módulo>.md` y `features.md`; si cambia el mapa general, también `../README.md` |
| Un comando, evento o automatización del bot | `development/discord-bot.md` |
| El color o el degradado de un rol | `development/role-colors.md` |
| Una imagen, un icono o un banner | `development/brand-assets.md` |
| Un flujo que cruza piezas, una tabla nueva o una decisión de arquitectura | `development/architecture.md` |
| Una decisión de proceso, una trampa nueva o una fase que se cierra | `development/process.md` |
| Variables de entorno | El `.env.example` de la app y `development/railway-operations.md` |
| Cómo se despliega o un límite de costo | `development/railway-operations.md` |

## Publicación en el Wiki

El Wiki de GitHub es **otro repositorio** (`<repo>.wiki.git`), así que no se
escribe a mano ni se revisa en el PR: en cada push a `main` que toque `docs/` o el
README, el workflow [wiki.yml](../.github/workflows/wiki.yml) clona el wiki,
regenera todas las páginas con
[wiki-sync.mjs](../.github/scripts/wiki-sync.mjs) y las publica. `docs/` es la
fuente; lo que se escriba dentro del Wiki se pisa en el próximo push (el pie de
cada página lo dice).

- La ruta se vuelve el nombre de la página (`development/api.md` →
  `development-api`), `docs/README.md` es la página de inicio y el README del
  repo es `Bonafide-Hub`.
- Los enlaces relativos se reescriben solos a la página equivalente; lo que
  apunta a código o a imágenes sale al repo.
- La barra lateral se arma sola con el primer `#` de cada archivo: una página
  nueva aparece sin tocar el script.

Para que publique hace falta, una sola vez:

1. Activar el Wiki (Settings → Features → Wikis).
2. Crear la página de inicio desde la web: eso crea el repositorio del wiki. Sin
   ese paso el `git clone` responde "Repository not found".
3. Crear el secreto `WIKI_TOKEN` con un PAT que tenga escritura sobre este repo
   (el token del workflow no alcanza: la wiki es otro repositorio).

Mientras falte el secreto, el workflow no falla: avisa en el resumen y sigue.

Los `.github/instructions/*` y `.github/copilot-instructions.md` son la guía de
trabajo del repo (reglas de estilo, flujo de ramas y de PR): no describen la app.

## Alcance

Este repo no contiene datos de la comunidad ni credenciales. Los ejemplos de
configuración van con valores de mentira y las tablas de la base se describen por
nombre, sin filas reales.
