# Home, Dashboard y perfil

Las pantallas de entrada y de estado: presencias, boosters, ranking, nuevos
miembros y el perfil de cada persona.

Volver al [índice del API](../api.md).

## Juegos que se juegan

1. `GET /guilds/:guildId/games/activity?days=30` — grilla del dashboard.
2. `POST /internal/guilds/:guildId/games/presence` — lote que manda el bot.

Discord no expone los Server Insights por API, así que la agregación la hace el
bot con `PresenceUpdate` (intent `GuildPresences`) y el API guarda una fila por
persona + aplicación + **día** en `member_game_activity`. El endpoint devuelve
`{ days, games: [{ applicationId, days, name, players, coverUrl }], source }`,
ordenado por jugadores distintos: el dashboard muestra los juegos en un carrusel
de portadas y el orden es la señal de qué se juega más. Sobre ese orden el
dashboard marca los **más jugados** (🔥 con la cantidad de jugadores en la
esquina de la portada, más borde y halo cálidos): son los primeros por jugadores
distintos, hasta 10 y con un mínimo de 2 jugadores —con uno solo no hay nada que
distinguir, y `source: "configured"` viene con todo en cero, o sea sin
distintivo—. Los cortes viven en la web (`GAME_HOT_COUNT` /
`GAME_HOT_MIN_PLAYERS`, `apps/web/src/main.tsx`): el API no sabe de presentación.
La grilla se vuelve a pedir cada 30 s (`GAMES_REFRESH_MS`), aparte del refresco
del dashboard (60 s) que además pega contra Discord. Lo último que se vio queda
guardado en la sesión del navegador (`sessionStorage`, por guild), así una recarga
muestra las portadas de una y el refresco va detrás —igual que los boosters—; sin
nada guardado se ve un spinner en la misma caja que el carrusel (antes eran seis
tarjetas fantasma parpadeando, que se leían como un error de carga).

La agregación agrupa por **nombre base**, no por id de aplicación ni por nombre
exacto: Discord tiene más de un id para el mismo juego (ids viejos y nuevos, una
beta aparte) y también más de un nombre ("Path of Exile", "Path of Exile 2: Dawn
of the Hunt", "Skyrim Special Edition"), y agrupando por id o por nombre exacto el
carrusel mostraba la misma tarjeta dos veces. El nombre base es el nombre sin el
subtítulo (`gameBaseKey` corta en `:` o ` - `), sin el adorno entre corchetes del
final (PoE Overlay II reporta "Path of Exile 2 <PoE Overlay II>") ni el sufijo de
edición/secuela (números romanos o arábigos, "classic", "special edition", "early
access", …), aplicado en cadena y solo si queda un nombre con sentido: el carrusel
mide a qué juega la guild, no el título exacto de la tienda.
Los jugadores y los días de esas variantes se **unen** (no se pierde nada) y el
nombre visible es el de más filas y, a igualdad, el más corto, también sin el
adorno (el carrusel no muestra "Path of Exile 2 <PoE Overlay II>"). La portada se
busca empezando por el id con más actividad y probando todos los nombres vistos
—los limpios y los originales—, para que un id viejo sin portada no deje la
tarjeta vacía.

La portada (`coverUrl`) es la que Discord muestra en su panel de "Juegos
jugados". No se puede pedir por app: `GET /applications/{id}` está cerrado (401
sin auth, 403 con token de bot). La única vía abierta es
`GET /applications/detectable` — la lista de apps que Discord reconoce, sin auth
— que trae `cover_image_hash` por app y se sirve por el CDN en
`app-icons/{applicationId}/{cover_image_hash}.png`. Es un request de ~13 MB, así
que el API arma un índice en memoria con TTL de 24 h (y lo refresca en segundo
plano cuando vence, para no clavar el request del dashboard). El índice guarda
la portada por id, la portada por nombre/alias (Discord tiene ids viejos y
nuevos del mismo juego, y la presencia puede reportar el viejo) y el icono por
id. La resolución prueba en ese orden: portada por id, portada por nombre —acá
la URL usa el id **canónico** de Discord, porque el CDN arma la ruta con el id—
y, si la app no tiene portada cargada, su icono. Si la app no está en la lista
(CurseForge, editores, launchers), el juego va sin `coverUrl`.

El API descarta las apps que Discord detecta como "está jugando" pero no son
juegos (CurseForge, Steam, OBS, VS Code…): viven en `NON_GAME_APPLICATIONS`
(`apps/api/src/services/games-activity-store.ts`) y se comparan contra el nombre
normalizado, porque esas apps no aparecen en `/applications/detectable`. El
filtro se aplica al mostrar, no al guardar: si sacás un nombre de la lista, su
actividad histórica vuelve a la grilla. La lista también sirve para las entradas
que no se quieren mostrar: Discord tiene ids viejos del mismo juego y la
presencia puede reportar el que no tiene portada ("scp secret laboratory" al
lado del "SCP: Secret Laboratory" bueno), así que la entrada sin portada se
descarta para no dejar dos tarjetas del mismo juego.

Aun así hay juegos que llegan sin portada (los que no están en la lista de
CurseForge: launchers, editores, juegos muy nuevos). En la grilla esas tarjetas
dibujan un **ícono de joystick** en la misma caja de la portada, en vez de
quedar como un recuadro vacío (`game-cover-fallback`).

## Boosters y Home

Emojis del servidor: `GET /guilds/:guildId/emojis`

Boosters de Nitro: `GET /guilds/:guildId/boosters`

El payload trae, además de la lista, `boosterRole`: los dos colores del rol de
Server Booster tal como están en Discord (se lo reconoce por
`tags.premium_subscriber`, nunca por nombre). Con esos colores el nombre de cada
booster va en degradado en Inicio y su tarjeta, su avatar y su fila del ranking
llevan el **anillo neón**: un degradado cónico que gira con un destello —el mismo
color aclarado, calculado en JS— viajando por el borde. Cada tarjeta arranca en un
ángulo distinto (`--booster-spin-delay`) para que la fila no gire al unísono; el
marco del panel que las contiene queda quieto. Con `prefers-reduced-motion` el
anillo se congela y en el tema claro pierde el halo y el destello (sobre blanco el
blanco abre un hueco en el borde). Si el rol no se pudo leer, la web cae a los
canónicos de Discord (`#f47fff → #5865f2`).

Home: la tarjeta principal son los **boosters** (los que bancan el server, con
el acento de Nitro, el contador de boosts y una tarjeta por miembro —
`.home-member-card`— porque es lo que más se mira) y abajo van cuatro de
seguimiento, lado a lado (`.home-secondary`, cuatro columnas: con `auto-fit` de
300 px el cuarto panel caía solo a la fila de abajo; bajan a dos y dos a 1280 px y
a una sola en mobile): el **podio** por nivel (top
5 —"Top 5 por nivel"—, con el color de rango de cada puesto —las variables
`--podium-*`—, el del nivel en el nombre y la fila mostrando **solo el nivel**: el
XP es la medida del corte mensual, no de este), los **raid leads**
(`GET /guilds/:guildId/raid-leads`), que son los que
tienen el rol de Raid Officer mapeado en el roster —liviano a propósito: avatar,
nick y usuario, porque la fila solo muestra quiénes son—, los **activos del mes**
(`GET /guilds/:guildId/xp/leaderboard/monthly` —"Top 5 personas más activas en el
mes"—, que sí muestra el XP ganado en el mes) y los **nuevos miembros**
(`GET /guilds/:guildId/new-members`), los últimos cinco en entrar. Los leads
salen ordenados por XP,
de mayor a menor (y sin perfil de XP al final), así el orden se lee igual que el
del podio y no baila entre cargas. Las cajas ocupan el ancho completo sin
importar cuántos miembros haya: la grilla de tarjetas usa `auto-fit` (con
`auto-fill` las columnas sobrantes quedaban vacías a la derecha) y las listas
comparten la misma fila (`.home-member-row`, con el acento del grupo en
`--home-member-rgb`), así que no hay dos UI para lo mismo. Ninguna de las listas se
borra al salir de Home (solo al cambiar de guild): aparecer de golpe después de
esperar la respuesta era peor.

**Nuevos miembros: el color es el del rol más alto.** El endpoint ordena los
miembros por `joined_at` (los bots quedan afuera: un bot recién invitado no es
alguien nuevo en la comunidad) y manda el color del rol de mayor posición **que
tenga color** —el mismo criterio que usa el cliente de Discord para pintar el
nombre—, con `joined_at` en ISO para que la fila diga "Desde …". No suma
consultas: `fetchAllGuildMembers` y `loadGuildRoles` ya están cacheados para el
roster. Ese color es también el acento de la fila, así que pasa por
`readableRoleColor`, que lo mezcla con el extremo contrario del tema hasta que se
lea: los roles van del casi negro (`Unrank`) al blanco (`Priest`) y sin ese ajuste
el nombre desaparecía en un tema o en el otro. No lleva color de puesto —el orden
es una fecha, no un ranking—.

**Los activos del mes son un corte, no el acumulado.** `xp_profiles` guarda el
total histórico, que siempre premia a los que están desde el principio; por eso
`addXp` escribe **también** en `xp_monthly_profiles` (clave guild + persona + mes
`YYYY-MM` en UTC). El mes arranca vacío solo, sin borrar nada: el ranking de Home
es el top 5 del mes en curso (chat + voz, que es la misma XP) y los meses
anteriores quedan como historial. El nivel y el nombre/avatar salen de
`xp_profiles`, que es donde vive la identidad conocida. La pestaña se llama
**Home** (la ruta ya era `home`).

**El puesto del mes se mide sin multiplicadores.** La fila guarda dos cifras: `xp`
(lo que se acumuló de verdad, con multiplicadores, que es lo que sube de nivel) y
`rawXp` (lo mismo sin multiplicar). El ranking ordena y muestra `rawXp`: con los
multiplicadores adentro, el que tiene el rol ×3 gana el puesto por el rol y no por
participar. El bot manda las dos en cada `POST /internal/guilds/:guildId/xp/add`
(`amount` y `rawAmount`); si falta `rawAmount` se toma igual a `amount`. El mismo
criterio usa el puesto del mes en la ficha (`GET /guilds/:guildId/members/:userId`).

## El ranking del Dashboard

**Un perfil en 0 XP no está en el ranking.** `getLeaderboard` filtra `xp > 0`: quien
se quedó sin XP por inactividad y fue expulsado por eso conserva su fila en
`xp_profiles` (con los mensajes y minutos de voz de su historia), pero si no se
filtraba seguía apareciendo al final de la tabla para siempre, con nivel 0.

**Las filas inactivas del Dashboard se marcan en rojo.** `getLeaderboard` no
sabe nada de actividad, así que `enrichLeaderboardWithMembers` consulta las
marcas de los ids de la página (una consulta acotada: traerlas en el leaderboard
las expondría tal cual en `/public/leaderboard`, que mapea a un subconjunto) y
agrega `decay: { decaying, inactiveDays, graceLeftDays } | null` con
`decayStatus`, la misma función de `xp-decay.ts` que usa el barrido. `null` = sin
advertencia (decaimiento apagado o la persona nunca participó), así que el icono
no puede decir algo distinto de lo que está haciendo el barrido.

En la tabla, la fila lleva `leaderboard-row--inactive`: va **rellena** con un
tinte rojo suave y el chip de advertencia al lado del nombre. Las esquinas de las
puntas son de 14 px: el hover usa 10 y a ese radio las filas se leían cuadradas.

El relleno y las esquinas se pintan en las celdas —el `tr` no acepta
`box-shadow` ni bordes redondeados de forma confiable—; al estar pegadas y con el
mismo color, las celdas leen como una sola pieza. El relleno va **plano y no en
degradado**: el fondo se repinta en cada celda, y un degradado se corta en cada
columna dejando rayas verticales.

El ícono va en un chip redondo, igual que el diamante del booster. El anillo
giratorio del booster **se apaga** en esas filas: el degradado rosa competía con
el rojo y la advertencia dejaba de leerse (el diamante sigue avisando que es
booster).

**El hover de una fila inactiva mantiene el rojo.** El hover general de la tabla
pinta el fondo de neutro, así que la fila se "apagaba" justo cuando el cursor la
señalaba; las reglas del inactivo repiten la especificidad de las generales
(`:not(.mvp-row):hover`) para poder ganarles. El relleno y sus dos intensidades
son tokens (`--danger-tint`, `--danger-tint-hover`) porque el 19% del tema oscuro
no se ve igual sobre blanco.

**La fila inactiva no lleva filo.** Tuvo un `border-left` rojo de 2 px, pero
cualquier borde a la izquierda de una fila se lee como una barra suelta pegada al
costado: la marca alcanza con el relleno, las esquinas y el chip. Por lo mismo no
queda ningún `border-left` reservado en las filas del cuerpo (estaba para que ese
filo no corriera el contenido 2 px).

**El hover no tiene filo.** Antes cambiaba el `border-left` reservado a azul
claro; como el borde va por fuera de las esquinas redondeadas del tinte, las
filas de abajo del top 5 mostraban una barra suelta a la izquierda que se leía
como un "seleccionado" (y sólo pasaba ahí: a las filas MVP las reglas del hover
común no las tocan). Ahora el hover es sólo el tinte redondeado, igual en toda la
tabla.

**El ranking se ordena desde las cabeceras.** Cada columna ordena al clickearla
(y con Enter, porque el encabezado es un botón) y el segundo click invierte el
sentido. Arranca en **nivel descendente**; las columnas de números arrancan de
mayor a menor y la de nombres de A a Z, que es como se lee cada una. Los empates
los cierra el puesto de XP, así el orden es siempre el mismo.

Lo que **no** cambia es el `#`: es el puesto de XP, el mismo que decide el podio,
así que ordenar por mensajes no renumera la tabla ni le mueve la placa a nadie
(el número y la placa viajan juntos). Es a propósito: si el `#` fuera la posición
en pantalla, el primer puesto de "más minutos de voz" mostraría un 1 con la placa
del 40.

En el celular quedan tres columnas (`#`, usuario y nivel) y las tres ordenan. El
encabezado no lleva `padding`: lo pone el botón que ocupa la celda entera, así
toda la columna es clickeable y el texto sigue alineado con el de las filas.

## La raíz del sitio y el perfil

**Home es la raíz del sitio, no una ruta.** La web usa hash para navegar
(`#/raids/logs`, `#/admin/tags`), pero `home` no escribe hash: la barra queda en
`bonafide-cum.com` a secas. Un enlace viejo a `/#/home` se normaliza a la raíz al
cargar. El historial se maneja con `pushState` (y no con `location.hash`) para que
el "atrás" siga volviendo a la pantalla anterior sin dejar un `#` colgando.

**El perfil de un miembro junta todo lo que el hub ya sabe de esa persona.** La
página ocupa el ancho de la estructura (`--shell-max`), como el resto de los
módulos: arriba una sola tarjeta de identidad (portada de Discord o el color de
acento, avatar, nombre, `@usuario`, booster, antigüedad, cartas raras, los roles
con su color y el nivel con el puesto en el ranking) y abajo dos bloques —
**Actividad en Discord** (XP total, mensajes, horas de voz y XP del mes, más el
detalle del mes con su puesto) y **Juegos más jugados** (la portada de cada juego
—el icono de la app en Discord, que resuelve el mismo caché de portadas del
dashboard— con los días que se lo vio)—. Si no hay juegos registrados, Actividad
ocupa todo el ancho.

Todo eso viene en **una sola llamada** (`activity` en el perfil), así la página no
cruza leaderboard ni juegos por su cuenta: sin eso, el perfil dependía de que el
leaderboard estuviera cargado y un miembro sin XP aparecía sin números. Los juegos
salen de `member_game_activity`, que guarda **una fila por día** (no minutos): el
número que se muestra es "días que se lo vio jugando".

La portada de Discord es apaisada, así que el banner toma un alto proporcional
(`clamp(240px, 18vw, 320px)`): con un alto fijo quedaba petizo al ensanchar la
página.

**Cuánto falta para el siguiente nivel lo calcula el API, no la web.** El perfil
trae `activity.xp.nextLevel` (`level`, `levelXp`, `nextLevelXp`, `remaining`) y la
web solo dibuja la barra (`.level-progress`): la fórmula del XP es una sola,
`levelProgress` en
[xp-config-store.ts](../../../apps/api/src/services/xp-config-store.ts), y es la
misma que usa el `/rank` del bot. Duplicarla en la web era la forma de que el
perfil y Discord dijeran cosas distintas el día que cambie `levelBaseXp`. El
nivel 0 arranca en 0 XP (la fórmula no acepta `n = 0` y lo subiría a 1, así que
la primera barra habría nacido en "0 / 0"), y con `maxLevel` alcanzado
`nextLevel` viene `null` y el perfil dice "Nivel máximo alcanzado" — un field
vacío o una barra llena al 100 % mentirían.
