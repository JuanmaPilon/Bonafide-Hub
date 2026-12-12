# Roster

Fichas, estados, clases secundarias y el mapeo de rangos. Es la fuente de la
clase y la spec de cada persona para los eventos.

Volver al [índice del API](../api.md).

## Roster de raids

1. `GET /guilds/:guildId/roster` (miembros, fichas, clases secundarias y rangos)
2. `PUT /guilds/:guildId/roster/me` y `PUT /guilds/:guildId/roster/:userId` (ficha: clase, spec, offs, tags y `alts`)
3. `POST /guilds/:guildId/roster/members` (sumar al roster a alguien del servidor que todavía no tiene ficha: la crea **vacía**)
4. `PUT /guilds/:guildId/roster/:userId/rank` (estado: `raid` | `bench` | `null`)
5. `POST /guilds/:guildId/roster/:userId/remove` (salir del roster: saca los roles de estado y deja la ficha inactiva)
6. `PUT /guilds/:guildId/roster/ranks` (mapeo rango → rol de Discord)
7. `DELETE /guilds/:guildId/roster/:userId` (borra la ficha y sus clases secundarias)

El estado del roster **es** el rol de Discord del miembro: solo el endpoint de
rango mueve roles. Administra `raid` (Activo) y `bench` (Bench); `guild`
(Raid Officer) se mapea aparte y el roster nunca lo toca. Guardar la ficha no toca
los roles. Si Discord rechaza el cambio, la respuesta trae `roleSyncError` con
el motivo y el guardado no se pierde.

**Estados de la tarjeta** (los mismos cuatro del filtro y del menú de la web, en
ese orden):

1. **Activo** — tiene el rol `raid` (`PUT .../rank` con `raid`).
2. **Bench** — tiene el rol `bench` (`PUT .../rank` con `bench`).
3. **Inactivo** — la ficha está `active: false`: se salió del roster
   (`POST .../remove`). En el menú no se ofrece si ya está inactivo.
4. **Sin asignar** — tiene ficha y ningún rol de estado: sigue en el roster, pero
   todavía no se lo asignaron a Raid ni a Bench (`PUT .../rank` con `null`, que
   solo saca los roles y no toca la ficha).

El color de cada estado sale de su clave (`raid`, `bench`, `inactive`,
`unassigned`) en el filtro, en el badge de la tarjeta y en el menú, así no se
pueden desincronizar: verde, ámbar, rojo y gris.

El chip **"Todos"** de esa fila es un chip de color más (gris, el del texto), no
el chip neutro: los cinco usan el mismo lenguaje —tenue → sólido con ✓— así
"sin filtro" se lee como un estado y no como un chip de otra familia. La fila de
**Rol** sigue con chips neutros porque sus opciones son texto, no estados.

**La regla es del hub, no del roster.** Donde una fila de chips mezcla colores,
"Todos" y "Sin X" no pueden ser chips neutros: se marcarían distinto que sus
vecinos. Por eso existen dos constantes y un componente compartidos
(`AllFilterChip` con `FILTER_ALL_COLOR`, y `ColorFilterChip` con
`FILTER_NONE_COLOR`) que usan los estados del roster, las etiquetas de
**Comunicados**, las de **Eventos** y los filtros del modal de asistencias:

| Chip | Color | Dónde |
|---|---|---|
| Todos / sin filtro | `#b2bdd8` (el gris del texto) | todas las filas de chips de color |
| Sin etiqueta / Sin asignar | `#869ed6` (azul grisáceo) | etiquetas y estados del roster |

Los dos son *estados*, no etiquetas con color propio, y por eso se llenan con el
color pleno y el ✓ igual que los demás. El azul grisáceo para "sin X" mantiene
la misma idea en todos los módulos: la ausencia de una cosa se ve igual en
cualquier lado.

En el modal de asistencias el estado por defecto es "Faltan" encendido y "Todos"
apagado, y al limpiar el filtro queda **sólo "Todos"** encendido. Antes los tres
grupos se pintaban sólidos a la vez, que se leía como "está todo elegido" cuando
en realidad no había ningún filtro.

Los chips de color tienen una trampa de especificidad en el tema claro: la regla
que sube el tinte al 34 % (`:root[data-theme="light"] .event-filter-chip--color`)
también alcanzaba al chip **seleccionado**, y como `:root` + atributo + clase
pesa más que `.active`, el 34 % le ganaba al color pleno: el chip quedaba pálido
con el texto de contraste encima. Va con `:not(.active)`.

**Quién aparece en la lista:** un miembro entra al roster si tiene el rol de
`raid`, el de `bench`, el de Raid Officer **o una ficha** (`active: true` o
`false`). Por eso "Inactivo" (`/remove`) hace dos cosas: saca los dos roles de
estado en Discord **y** marca la ficha `active: false`, que es lo que la muestra
como "Inactivo". La clase, la spec y los alters **no se borran**: al volver a
ponerle un rol de estado (desde el mismo menú) la ficha se reactiva sola
(`reactivated: true`). Los dos endpoints tiran la caché de miembros (4 min)
después de tocar roles, así el cambio se ve al instante.

**Sumar sin ficha** (`POST .../roster/members`): valida que el `userId` sea un
snowflake y que **esté en el servidor** (`fetchGuildMemberRecord`; si no, 404),
después crea la ficha vacía (`className: ""`, `specName: ""`, sin offs ni tags) y
la persona aparece como "Sin asignar" para marcarle el estado y completarla desde
su tarjeta. Es la única vía para que alguien sin ficha ni rol de estado entre a la
lista: el `PUT` de ficha exige clase y spec válidas del catálogo.

**Contador y filtros de la web** (`apps/web/src/main.tsx`): el `X de Y jugadores`
compara contra los que pasan los chips de estado/rol/tags, **no** contra el total
del roster (el total queda en el `title`), y la búsqueda mueve solo el numerador.
Así "Activo" dice `20 de 20` y no `20 de 45`. "Rol" sigue siendo el rol de la spec
principal; quien no tiene clase cae en "Sin rol". Arriba de la lista, "Agregar/
Modificar mi ficha" abre la ficha propia y "Sumar jugador" (solo staff con el
módulo de raids) busca entre los miembros del servidor que todavía no tienen
tarjeta.

Los tres grupos de filtros (Estado, Rol, Etiqueta) usan **los mismos chips que el
resto del hub**: los estados son *chips de color* —el mismo componente que las
etiquetas—, así que sin seleccionar van tenidos con su color al 22% y al
seleccionarlos se llenan con el color pleno y el texto de contraste (antes tenían
colores propios en CSS y al seleccionarlos solo se aclaraban un poco, que es lo
que se veía distinto al resto de los módulos). Los colores viven en
`ROSTER_STATUS_FILTERS` (`#35b96f` activo, `#f5b540` bench, `#e5484d` inactivo,
`#869ed6` sin asignar), los mismos que usa la tarjeta del jugador.

Clases secundarias ("alter"): `alts: [{ className, specName }]` (tope 4) viajan
en el mismo PUT que la ficha y reemplazan la lista completa. Se guardan en
`roster_alt_profiles` con clave (guild, persona, clase) y en la web salen como
cartas apiladas detrás de la principal. **Nunca cuentan como jugador extra**: la
carta principal es siempre `roster_profiles`, así que los totales y los filtros
de rol/estado siguen mirando una sola ficha por persona.

El bench del roster **sí** cuenta en los eventos, pero solo en los del juego del
roster (WoW): el roster esperado de un evento
(`apps/api/src/services/event-roster.ts`) es el rol mínimo del evento MÁS el rol
de Bench mapeado en el roster. En eventos de otros juegos el universo es solo el
rol mínimo, porque ese bench es de WoW. El `N/M` de la tarjeta, el "faltan
anotarse" del detalle y los avisos de Discord miran ese universo. Los del bench
viajan marcados (`bench: true`) para que la web y el informe del bot los muestren
aparte y no se lean como si faltara el core. El aviso del evento menciona los dos
roles, y el control del bot manda el `benchRoleId` ya resuelto por evento.

## Mapeos

1. `GET /guilds/:guildId/mappings` (catálogo de entidades + lo ya elegido)
2. `PUT /guilds/:guildId/mappings` (guarda los vínculos)

El catálogo de entidades lo define el código (rangos del roster, clases y specs
del catálogo), así que la guild solo elige el rol y/o el emoji de cada una. Se
guardan en la tabla `guild_mappings` con la clave de la entidad (`roster.raid`,
`class.Demon Hunter`, `spec.Mage.Fire`). El roster lee sus rangos de acá; si
todavía no hay nada mapeado, cae al `rosterRanks` viejo de la config.

Las specs tienen su propio grupo ("Specs de clases (WoW)", una fila por clase +
spec del catálogo) para poder cargarles el emoji: la clave `spec.<Clase>.<Spec>`
**manda sobre** el emoji guardado en el catálogo, y eso se aplica al leer
(`listRaidSpecs`), así que el mismo emoji vale para el aviso de Discord, el
roster, el asistente del bot y la web. Un emoji unicode viaja como
`emojiUnicode` y la web lo usa de respaldo (Discord necesita id + nombre).
