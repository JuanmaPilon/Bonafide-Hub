# Eventos (Módulo X)

Eventos por juego, inscripciones, avisos en Discord, historial e informe de
asistencia.

Volver al [índice del API](../api.md).

## El módulo

Eventos con inscripciones estilo Raid Helper. Un evento puede publicarse como
Scheduled Event de Discord y/o como aviso-embed en un canal (el bot maneja los
botones de inscripción).

**La lista se lee como un calendario: primero lo que viene.** El orden por defecto
de la grilla es la fecha ascendente ("Próximos primero"; las claves de orden son
las compartidas, sólo cambian las etiquetas: `oldest` es la que ordena de más
próximo a más lejano). Es el mismo criterio del menú del nav —que arma su propia
lista de eventos abiertos de más cerca a más lejos— y el orden en que se publican
los avisos, porque cada uno sale X días antes de su fecha. Discord no ordena nada
nuestro: su pestaña de eventos agendados la ordena él por fecha de inicio.

**Cuándo se ve un evento.** La grilla muestra todo lo que no esté completado, pero
el API esconde a los miembros (`pendingPublication`) el molde de una serie que
publica en Discord y todavía no entró en su ventana de "publicar X días antes":
para el staff aparece con la etiqueta "Sin publicar". Un evento sin serie se ve
desde que se crea, aunque falte un año, y un cumpleaños también (no espera
publicación: la fecha se sabe de antemano). Es decir: la visibilidad la decide la
ventana de publicación, y apagando la publicación en Discord el evento se ve al
instante.

**Dos niveles: la lista y la página del evento.** El módulo tiene `#/eventos`
(el listado) y `#/eventos/<id>` (la página de un evento). En el listado cada
evento es una **tarjeta compacta** —portada, cuándo empieza, cuánto dura, las
etiquetas y la asistencia con mi estado— que lleva a su página; el detalle
completo vive ahí: portada como banner, datos (empieza, termina, cierre,
requisito de rol), descripción, roster por rol con los estados (bench, tarde, no
asisten) y el panel para anotarse. Las acciones de staff (editar, duplicar,
informe, limpiar ocurrencia, eliminar) viven en la **tuerquita de la cabecera**,
no en una fila de botones dentro de la tarjeta. Antes cada tarjeta de la grilla
traía el evento **entero** (roster, panel de inscripción y botones) apilado en una
columna de 420 px: el listado se volvía una pared y el detalle quedaba apretado.

**Cabecera de la página:** tres columnas (`auto 1fr auto`) —la vuelta a la lista
como icon-button a la **izquierda**, el título del evento **centrado** y la
tuerquita a la derecha—. Las columnas laterales miden lo mismo (38 px, el
icon-button del hub) y por eso el título queda en el centro real del panel y no
corrido; quien no gestiona eventos ve un hueco del mismo ancho en lugar de la
tuerquita. El menú de la tuerquita es una caja sólida anclada al botón (mismo
patrón que el desplegable del nav) con las acciones separadas de "Eliminar" por
una línea.

Tres decisiones que no son obvias:

- La URL sale del **título** (`#/eventos/raid-jueves`), no del id, para que se
  pueda leer y compartir. Una serie repite el título todas las semanas, así que
  si dos eventos quedan con el mismo slug el **primero** (activo, y entre activos
  el más próximo) se queda con la URL limpia y el resto lleva un sufijo corto del
  id. El id sigue funcionando como clave (enlaces viejos, o mientras la lista
  carga): la URL se normaliza al slug con `replaceState`, así el "atrás" no pasa
  por una entrada intermedia.
- La página se busca en **todos** los eventos, no solo en los activos: una
  ocurrencia archivada (Admin → Eventos) también tiene su página y muestra el
  roster que quedó de esa noche. El título de la página y de la pestaña del
  navegador es el del **evento**, con la vuelta a la lista en la cabecera del
  panel (en la fila del título, como el resto de las acciones de módulo).
- El ancho se aprovecha con CSS, no moviendo el markup: el cuerpo de la tarjeta
  se vuelve un grid de dos columnas y cada bloque se ubica con `grid-column`
  (datos y roster a la izquierda; asistencia e inscripción a la derecha). Así el
  orden del DOM sigue siendo el mismo que cuando el componente era una tarjeta de
  la grilla, y en pantallas angostas (≤900 px) vuelve a una sola columna.

**La portada se ve entera.** El banner mantiene el alto del formato 3:1, pero la
imagen va con `object-fit: contain` en vez de `cover`: recortar el arte de una
imagen que ya viene armada (con texto dibujado) comía justo lo que se lee. Lo que
sobra a los costados lo llena la misma imagen ampliada y desenfocada
(`.event-card-image-wrap::before`), así el marco no queda de un color plano.

**La inscripción se hace como en el bot.** El panel de "Mi inscripción" es una
tarjeta con el flujo del asistente de Discord: primero el **estado** (Voy /
Tarde / Bench / No asisto), después el **rol** (Tank / Healer / Melee / Range,
uno por botón con su etiqueta: antes eran círculos con un emoji), después
**clase** y **spec** en dos desplegables —el catálogo entero como grilla de chips
ocupaba media pantalla de alto— y al final el **personaje**. Cambiar de rol
limpia la clase y la spec.

**El catálogo no se recorta por rol.** El desplegable de clase ofrece **todas**
las clases del juego y el de spec **todas las de esa clase** (las del rol
seleccionado primero). Antes la clase se filtraba por el rol que se estaba
mirando, así que en "Tank" aparecían seis clases y una sola spec por clase; el
rol ahora se **deriva** de la spec elegida (`chooseSpec` lo ajusta: Druid →
Feral deja el rol en Melee).

**Clase y spec muestran el emoji del servidor, no un emoji unicode.** Un
`<select>` nativo no puede dibujar imágenes, así que son un botón con el emoji
elegido + un menú (`EmojiSelect`): cada opción trae el emoji custom que el staff
mapeó (spec: `emojiId` de la fila de `RaidSpec`; clase: el grupo `class` del
Mapeo, o `GuildRoster.classEmojis` para quien no es staff, que no puede leer el
Mapeo) y cae al unicode de la clase si el emoji se borró en Discord. El menú va
por **portal** con `position: fixed` anclado al botón: la tarjeta del evento tiene
`overflow: hidden` y un desplegable largo quedaba recortado. Se cierra con click
afuera y con Escape, y sigue al botón si la página se mueve.

**El título y las etiquetas van en la cabecera.** En el cuerpo de la tarjeta el
título estaba repetido justo debajo del banner (que ya lo muestra dibujado en la
portada), así que se sacó: el título es el `h2` del panel y las etiquetas
(`ComunicadoTag`) van a su costado, en la misma fila centrada. En el cuerpo queda
sólo la fila de **estados** (Pausado / Completado / Cerradas / Sin publicar), y
se omite cuando no hay ninguno.

**Un evento sin publicar no existe para los miembros.** El molde de una serie que
publica "X días antes" se crea al agendarse, pero hasta que entra en esa ventana
`GET /guilds/:g/events` lo filtra para quien no gestiona eventos y el API rechaza
las inscripciones (web e internas) con un mensaje que explica cuándo abren. Quien
gestiona eventos lo recibe igual, con `pendingPublication: true` y el cartel
**Sin publicar** en la tarjeta: es el único que necesita verlo, para editarlo. La
ventana sale de `isEventPendingPublication` (`events-store`), la misma que usa el
scheduler para publicarlo, así no puede pasar que uno esconda lo que el otro
publica.

**Los grupos del roster van de a dos**: cada rol es un panel y entran **dos por
fila** (Tank | Healer / Melee | Range), con el ancho justo para que
"nick (personaje)" entre en una línea. Antes eran cuatro columnas angostas y el
cuarto rol quedaba solo en una fila con el nombre partido en dos renglones. Cada
panel mantiene el alto de su gente (no se estira al del más largo) y los estados
siguen uno por fila debajo del roster.

**Menú del nav y página del evento.** La tab **Eventos** del nav superior es un
desplegable (como Raids y Admin) pero **dinámico**: arriba el alta
(`＋ Nuevo evento`, sólo con permiso del módulo `eventos`) y después cada evento
abierto del más cercano al más lejano (título y el día). El menú se scrollea
(máx. 460 px) en vez de crecer sin límite, y quien no puede crear eventos no ve
el alta: sólo entra a cada evento. La lista completa (`#/eventos`) se abre
clickeando el título del módulo, que es la única puerta a "todos los eventos".

Ojo con **cuándo se carga la lista**: el menú se abre desde cualquier módulo, así
que la lista se pide con el módulo habilitado y no sólo al entrar a la tab. Antes
el efecto vaciaba `events` al salir de Eventos, y el desplegable abierto desde
Inicio decía "No hay eventos próximos" aunque hubiera eventos (mientras cargaba
tampoco se muestra ese texto: sólo aparece cuando la lista ya llegó y está vacía).

**La barra del módulo (Roster, Eventos y Comunicados).** Los tres módulos usan la
misma barra: el título lo pone la cabecera del panel y abajo va la barra
(`.module-toolbar`) con las acciones a la izquierda (con ícono) y el buscador
ocupando el resto, más los chips de filtro en su propia fila. En Comunicados el
alta (`＋ Nuevo comunicado`) estaba adentro del `ListFilterBar` (quedaba después
del buscador, alineado a la derecha) y los chips compartían fila con el buscador;
ahora sigue la misma disposición que Roster y Eventos.

Dos detalles que hacen que se vean alineados: el `ListFilterBar` trae
`width: 100%` y un margen inferior pensados para ir como bloque suelto, así que
dentro de la barra se neutralizan (ese margen corría al buscador 7 px respecto del
botón, porque el navegador centra la caja **con** su margen), y el botón de la
barra (`.module-toolbar-button`) lleva el ícono alineado al texto con `gap`.

**El título ("Eventos") lo pone la cabecera del panel** y abajo va la barra.

**La ventana de evento es una ventana del panel.** Usa la base (`.modal`: fondo,
borde, radio, padding y la cabecera `.modal-head` con ícono + título + la cruz
circular) y sólo cambia el ancho (920 px) y que el scroll lo hace la capa y no la
ventana: con `overflow` en la ventana, el almanaque de "Fecha y hora"
(`position: absolute`) quedaba recortado por el borde. Los campos van en
`.form-grid` (dos por fila, los bloques anchos ocupan la fila entera) y las
acciones usan el pie estándar (`.admin-save`: línea arriba y `Cancelar` +
`Crear evento`).

**Los modales de eventos van por PORTAL.** El panel de contenido tiene
`backdrop-filter`, y eso lo convierte en el contenedor de los `position: fixed`
de adentro: el overlay del form (y los de editar inscripción, informe y roster)
quedaban recortados por el borde del panel —la ventana "se cortaba" y el fondo
desenfocado tapaba lo que sobresalía—. Con `createPortal` a `document.body` el
overlay vuelve a cubrir la pantalla y su scroll llega hasta el final. Todos los
overlays del hub pasan por el helper `ModalPortal` (`main.tsx`): el panel de
contenido (y el de Admin, que además tiene `overflow: hidden`) recorta cualquier
`position: fixed` que viva adentro, así que el modal de la ficha del roster y el
de la frase del loro también se montaban mal.

**El form es minimalista.** Los toggles ("Pedir personaje", recordatorios,
repetición, pausa, limpieza al completar, publicación en Discord) son switches
chicos (`FormSwitch`, `.form-switch`) agrupados por tema en `.event-options`:
una fila por grupo con el rótulo a la izquierda (Inscripción, Repetición,
Discord, Imagen) y los controles en línea, sin caja ni fondo. Antes cada opción
era una tarjeta `.module-toggle` y "Publicar en Discord" vivía en su propio
recuadro con borde: mucho alto y cajas dentro de cajas. La imagen va como una
fila más: miniatura a la izquierda (104×66) + "Subir"/URL, con la biblioteca en
tiras de 64 px debajo. Los recordatorios son sólo **24 h y 2 h** (el API rechaza
cualquier otra hora) y la **ubicación externa del Scheduled Event se sacó**: el
evento va siempre a una sala de voz y los eventos viejos con
`entityType: external` se normalizan al guardarse.

**El switch se pinta desde el `:checked` del input**, no desde una clase
`.checked` en el label (`.module-switch input:checked + .module-switch-track`).
La clase la usan los `.module-toggle` viejos, pero un switch que no era
`.module-toggle` quedaba siempre gris: la lógica cambiaba y el dibujo no.

**El control del roster tiene filtros.** El botón **Ver asistencias** abre en
**Faltan** (lo único accionable: a quién hay que ir a buscar) y deja cambiar a
Confirmados, Bench o Todos. Los filtros son **combinables** y cada grupo tiene su
color (mismo chip de color del hub: naranja faltan, verde confirmados, ámbar
bench); "Todos" limpia la selección y muestra los tres grupos con su rótulo. Los
confirmados y el bench salen de las inscripciones del evento; los que faltan, de
`GET .../events/:eventId/roster`.

**La ventana de asistencias es de sólo lectura.** El botón **Ver asistencias**
(en la cabecera del bloque `Asistencia`, para staff) abre el modal con los
filtros y los tres grupos; los nombres son links al perfil y el pie tiene solo
`Cerrar`. Los tildes y el recordatorio **no** viven acá: se sacaron del modal para
que exista un solo lugar donde se elige a quién avisar (la lista de la página) y
para que la ventana quede de consulta. Por eso el modal dejó de ser `modal-wide`:
sin el pie de acciones, 520 px alcanzan y se lee más parejo.

**Los que faltan se ven en la página, no solo en el modal.** En la columna
derecha de la página del evento —entre los contadores de asistencia y "Mi
inscripción", que era el hueco que quedaba— el staff ve la lista **Faltan
anotarse (N)** con un tilde por nombre y los botones de recordatorio. Va **sin
caja y sin filtros**: es la parte accionable, el detalle (confirmados, bench,
filtros combinados) sigue en el modal. Por eso el roster se pide al entrar en la
página, no recién al abrirlo (`loadRoster`, compartido con `openRoster`).

**Recordatorio por MD.** En la lista de los que faltan cada nombre tiene un
tilde: el staff elige a mano y el botón `Recordar a N` manda
`POST .../events/:eventId/remind`. Las dos acciones (`Seleccionar a los que
faltan` y `Recordar a N`) están al pie de esa lista, en la página, y el resultado
del envío aparece como una línea chica al lado. El MD lo manda **el API** con el
token del bot
(`sendDirectMessage`), no el bot: el mensaje es firme y explica que anotarse deja
armar el roster con tiempo y organizar grupos y bench, que anotarse a tiempo es
parte del compromiso, y que no hacerlo puede costar el puesto de esa noche y
—si se repite— medidas de los oficiales. No se puede mandar si el evento no está
programado o si ya cerró la inscripción, y hay un tope de 25 por pedido (uno por
miembro, Discord castiga las ráfagas). Los nombres siguen abriendo el perfil.

**Los modales son opacos.** La superficie de `.modal` es `--modal-surface` y no
`--panel`: con el panel semitransparente, sobre una portada colorida se leía el
contenido de atrás a través de la ventana.

**La recurrencia se publica X días antes, no al cerrar la ocurrencia.** Al
completarse (o al tocar "Limpiar ocurrencia") el molde se archiva y se mueve a su
próxima fecha **sin publicar nada en Discord**; el scheduler
(`runEventRecurrenceSync`) lo publica cuando entra en su ventana
(`recurrencePublishDaysBefore`). Antes `resetSeriesOccurrence` republicaba el
aviso en el acto, así que la serie aparecía de nuevo apenas terminaba la raid.

**La recurrencia es del hub, no de Discord.** Discord sólo acepta cuatro
frecuencias (`DAILY`, `WEEKLY`, `MONTHLY` y `YEARLY`) y el `interval` —"cada N"—
únicamente en `WEEKLY`, con 1 o 2: no existe "cada 3 días" ni "cada 2 meses". Por
eso la serie guarda `recurrenceEvery` + `recurrenceUnit` (`days` | `weeks` |
`months`), la ocurrencia la calcula el API con calendario y a Discord se le crea
**un** scheduled event por ocurrencia, sin repetición propia.

**La fecha del título archivado se calcula en la zona de la guild.** Al archivar
la ocurrencia, la copia del historial se llama `<título> - <dd/mm/yyyy>` (con el
día de la semana delante si el título no lo nombra: "Raid MIERCOLES - 25/11/2026"
en vez de "Raid MIERCOLES - MIÉRCOLES 25/11/2026", que se lee como un rango). El
servidor corre en UTC y la raid arranca 21:00, así que formatear en otra zona
movía la fecha al día siguiente: estaba en `Europe/Madrid` y un raid del miércoles
se archivaba como "JUEVES 26/11". La zona vive en un solo lugar,
`GUILD_TIME_ZONE` de [guild-time.ts](../../../apps/api/src/services/guild-time.ts),
compartido por el store de eventos, el publicador y los logs de raid. Un informe
de asistencia que muestre una fecha corrida un día es este bug, no el informe.
**Cumpleaños.** Es un evento más (`type: "birthday"`) de la plantilla `cumple`,
no un módulo aparte: aparece en la misma grilla, calendario y búsqueda, y se crea
con el alta normal de eventos eligiendo esa plantilla (la repetición de 12 meses
se preajusta sola). `birthdayUserId` es el vínculo entre la fecha y la persona. El
campo viaja en el evento y el bot lee los del día con
`GET /internal/guilds/:g/birthdays`.

**El cumpleaños no genera ocurrencias: la misma fila apunta siempre a su próxima
fecha.** Una serie normal crea una copia por ocurrencia, pero en un cumpleaños la
copia daría el mismo cumpleaños dos veces en la grilla y, con la ventana de
publicación en 0, la ocurrencia del año siguiente no existiría hasta el mismo día
(la grilla se quedaría sin fecha). Por eso `runEventRecurrenceSync` lo saltea y,
cuando el día ya terminó, lo mueve un período con `rolloverBirthday`: borra el
evento agendado de Discord (apunta a la fecha que pasó), deja el mensaje de saludo
en el canal salvo que esté "Borrar al completar", limpia los ids guardados (para
que el año que viene publique un mensaje **nuevo** en vez de editar el del año
pasado), mueve `startsAt` al próximo período y, si el evento tenía evento
agendado, lo arma ya para la fecha nueva. Tampoco se archiva una ocurrencia: no
hay roster ni asistencia que guardar. `listEventsPendingAutoComplete` los deja
afuera: completarlos los congelaría en la fecha que pasó.

**El aviso de cumpleaños sale el día, no antes.** Su ventana de publicación es 0
días (`toEvent` normaliza `recurrencePublishDaysBefore` a 0 para `birthday`) y el
scheduler publica mientras el evento siga vigente en vez de exigir que todavía no
haya empezado. Para un cumpleaños lo que se espera es el **aviso**: el evento
agendado de Discord se crea cuando se carga el evento (o al mover la serie a su
próxima fecha), así que el scheduler mira los ids del mensaje, no los del evento
agendado. Si mirara los dos, un cumpleaños cargado con "Scheduled Event" nunca
publicaría el saludo.

**Un evento agendado nunca se crea con fecha pasada.** Discord responde
`Invalid Form Body (scheduled_start_time: Cannot schedule event in the past.)`.
Por eso el evento agendado se crea **mientras la fecha todavía es futura**: al
guardar el evento y en `rolloverBirthday`, que lo vuelve a crear para el próximo
año. Si se crea cuando el evento **ya empezó pero sigue vigente** (un cumpleaños
cargado el mismo día), el evento agendado arranca en el minuto siguiente y
termina cuando termina el evento. Y si ya existía y el evento ya arrancó, **no se
mueve el inicio** (moverlo en cada sync era lo que lo dejaba "por empezar" para
siempre), pero sí se **arranca**: los eventos de voz quedan en "Iniciará pronto"
hasta que alguien aprieta "Iniciar", así que cuando el evento ya empezó se manda
`PATCH { status: 2 }` y queda "en curso". Pasado el fin del evento no se agenda
nada.

**El cumpleaños no desaparece del hub a las 00:00.** `listEvents` lo muestra
hasta que **termina el día** (`birthdayWindowEnd`: 24 h + la hora de gracia del
cierre automático), no hasta que empieza: si no, el día del cumpleaños la grilla
se quedaba sin evento justo cuando había que festejarlo. Ojo: no se usa
`eventAutoCompleteAt` porque depende de `durationMinutes`, y un cumpleaños sin
duración cargada cerraba la ventana a las 03:00. Después `rolloverBirthday` lo
mueve a su próxima fecha y vuelve a aparecer.

**El aviso de un cumpleaños futuro espera al día.** El alta publica el evento
agendado de Discord (la fecha todavía es futura, así que arranca a las 00:00) pero
**no** el aviso: `skipAnnouncement` deja el mensaje para el barrido del día. El
aviso de un cumpleaños que se carga el mismo día sale en el acto.

**El aviso de cumpleaños tiene su propio barrido** (`runBirthdayAnnouncements`,
cada minuto). No pasa por `runEventRecurrenceSync`: ese scheduler sólo recorre
eventos con `recurrenceEnabled`, así que un cumpleaños cargado **sin "Repetir"**
no aparecía nunca en su lista y el aviso quedaba pendiente para siempre (y el
evento agendado nunca se arrancaba). El barrido de cumpleaños recorre todos los
cumpleaños de la guild, y para los que están **en curso** (empezaron y no
terminó el día) publica el aviso si falta y arranca el evento agendado. La
recurrencia sólo se ocupa de mover la fecha al año siguiente.

**El costo del barrido es una consulta por minuto, no una por guild.**
`listBirthdaysInProgress` trae los cumpleaños en curso de todas las guilds en una
sola consulta acotada por `startsAt` (ventana de 25 h), y lo fino (el final del
día) se resuelve en memoria. Sin cumpleaños en curso no hay llamadas a Discord ni
escrituras. Es del mismo orden que los otros schedulers que ya corrían cada
minuto (cierre de inscripciones, recurrencia, cierre automático).

**El bot ve los cumpleaños del día.** `GET /internal/guilds/:g/birthdays` usa
`listBirthdayEvents`, no la lista del hub: la grilla esconde los cumpleaños cuya
fecha ya pasó y el día del cumpleaños el evento ya empezó (00:00), justo cuando
hay que dar el rol. Con la lista de la grilla el barrido no encontraba a nadie.

**El aviso etiqueta a la persona.** La mención va en el **contenido** del mensaje
(`<@id>`), que es lo único que notifica en Discord: una mención dentro del embed
se dibuja pero no avisa. El embed además la repite en el texto
(`¡Feliz cumpleaños, <@id>! 🎉`) para que se lea el nombre.

**El cumpleaños entra al hub en su semana, no cuando se carga.** La fecha existe
desde el primer día (a veces falta un año), pero en una lista de "próximos" sería
una línea suelta: `isEventPendingPublication` lo marca pendiente hasta
`BIRTHDAY_VISIBILITY_DAYS` (7) días antes, así que los miembros lo ven en su
semana y el menú del nav —que es "qué viene"— no lo lista antes. El staff lo
sigue viendo en la grilla con la etiqueta "Sin publicar" para poder editarlo.

**`signupEnabled: false` = evento informativo.** Es el flag que separa un evento
que convoca de uno que sólo avisa. Con el flag apagado el evento no tiene roster,
ni botones de inscripción en Discord, ni cierre, ni conteo de asistencia; el embed
sale en su molde simple (fecha + texto) y la web esconde la asistencia, la
inscripción y el cierre tanto en la tarjeta como en el detalle. El default es
`true`, así que todo evento existente sigue funcionando igual.

Un **cumpleaños es informativo siempre**, tenga el flag que tenga: `toEvent`
fuerza `signupEnabled: false` cuando `type === "birthday"`. Sin eso, los eventos
creados antes de que existiera la columna quedaban con la inscripción abierta y
la web les mostraba roster y botones. Además dura **todo el día**: el formulario
no pide hora (manda `T00:00` local) y guarda `durationMinutes: 1440`. Lo que sí
puede hacer es publicarse como Scheduled Event de Discord o como aviso en un
canal, igual que cualquier otro evento: lo informativo es la inscripción, no la
publicación.

**Cada plantilla declara qué campos del formulario tienen sentido.** El alta de
un evento es una sola y mostraba todo siempre: un cumpleaños pedía personaje,
recordatorios, rol mínimo y una duración en horas, cuando dura el día entero y no
se anota nadie. La web deriva `eventFormFields` de la plantilla (`birthday` /
`poll`) y esconde lo que no aplica: en cumpleaños quedan título, tipo, fecha,
"Cumpleaños de", repetición, Discord (Scheduled Event y aviso) e imagen. Además el `type` del
evento sale de la plantilla (si no, el cumpleaños se guardaba como `raid`) y la
repetición se preajusta a 12 meses. Un evento que no es cumpleaños tiene el
switch **"Pedir asistencia"**: al apagarlo se van el cierre, el rol mínimo, los
recordatorios y el pedido de personaje (es el mismo `signupEnabled` del párrafo
anterior). La encuesta, que antes sólo aceptaba horas, ahora tiene selector de
horas o días (el API sigue guardando horas).

**El color del aviso es el de la primera etiqueta del evento.** Las etiquetas son
libres, así que ahí es donde el staff pone la dificultad de la raid ("Heroico",
"Mítico"…) y su color; el mismo criterio sirve para cualquier tipo de evento, y
es el color que la web ya pinta en el chip de la tarjeta. Los **estados mandan**
sobre la etiqueta: pausado gris, inscripciones cerradas rojo. Sin etiquetas queda
el azul de siempre (rosa en un cumpleaños), que es lo que tenían todos los avisos
antes. Lo resuelve `eventEmbedColor` en el publisher.

**Íconos en vez de emojis.** En el hub los datos del evento (empieza, termina,
cierre, repetición, ubicación, roster principal, Discord) y los tipos
(`Sword` raid, `Key` M+, `Trophy` PvP, `Confetti` social) se dibujan con íconos de
Phosphor, como el resto de la app. Los **estados** de la inscripción siguen con
emoji (✅ ⏰ 🪑 ❌) a propósito: son los mismos que se clickean en el panel y los
que viajan en el aviso de Discord, así que son un vocabulario compartido y no
adorno. Los emojis de `EVENT_TYPES` se quedan en el API porque los usa el embed
(que no puede dibujar íconos).

**Juegos por evento (importante):** el módulo sirve para varios juegos a la vez.
Cada evento elige un JUEGO y de ahí salen sus roles de inscripción y su catálogo:

```text
Evento (game: wow)  ->  roles de WoW      + catálogo de WoW
Evento (game: lol)  ->  roles de LoL      + catálogo de LoL
```

Los roles de cada juego salen de la **plantilla del código**
(`apps/api/src/services/event-templates.ts`: `wow`, `lol`, `encuesta`); la guild
no los personaliza, así el mismo tipo se ve igual en todos lados. El catálogo de
clases/specs también sale de ahí (`listTemplateSpecs`) y se completa con las
filas de `RaidSpec` que no estén en la plantilla, para no perder clases/specs
que la guild haya cargado a mano.

> **Nombre en la UI:** esto se muestra como **"Tipo de evento"** (en el evento y
> en el Admin), porque no todos los tipos son juegos. Internamente (columna,
> endpoints y payloads) la clave sigue siendo `game`.
> La web NO aplica plantillas: elige el tipo y edita sus roles + su catálogo a
> mano. `POST /events/templates/:key/apply` queda disponible en el API (precarga
> roles y catálogo de un juego) por si se quiere usar más adelante.

**Clase de quien no eligió una:** en Discord los botones rápidos de estado no
abren el asistente (sólo Asisto / Bench / Llego tarde), así que quien únicamente
marcó "No asisto" queda sin clase en la inscripción y el aviso lo mostraba con
`❔`. Para que igual salga su emoji, el API agrega `rosterClass` (clase + spec de
`roster_profiles`, y sólo si el juego de la ficha es el del evento) a las
inscripciones que no tienen clase. Es **sólo para mostrar** el renglón: no cambia
la columna del roster, no toca la inscripción guardada y no altera el asistente
del bot (que sigue mirando `wowClass`). El roster se consulta únicamente si hay
alguna inscripción sin clase.

**Aviso en Discord (orden y números):** los datos del evento van de a DOS
columnas por fila. Discord empaqueta los fields inline de a TRES, así que cada
fila se cierra con un field de ancho cero (`pushSpacer`): sin ese corte el field
siguiente se mete en la fila de arriba y las columnas del roster se corren una
posición (pasó cuando se movió la asistencia: `Empieza | Termina | Tank` en la
misma fila). El orden es: **empieza y termina** (lo primero que se mira para
confirmar la hora), después el **cierre** con el **requisito para anotarse**
—el cierre muestra el **día y la hora** (`Martes 20:00`): Discord no tiene un
estilo de timestamp que sea "día + hora" (los suyos son fecha completa o sólo la
hora), así que el día se calcula en la zona de la guild
(`America/Argentina/Buenos_Aires`) y la hora viaja como timestamp `<t:…:t>`, que
se localiza sola para cada uno. El requisito es `Requiere <@rol>` con la nota del
bench abajo, que es la única advertencia de que sin el rol no entrás al roster—,
después **todo el conteo de gente en un solo field** a lo ancho (`👥 Roster`: los
que **respondieron** sobre el roster esperado —cualquier estado, bench incluido, y
también "no asisto": haber contestado es lo que saca a alguien de "faltan
anotarse"—, la asistencia `✅ 18 (+3)` con los confirmados y, entre paréntesis,
los posibles, y el detalle por estado `🪑 3 - ⏰ 0 - ❌ 1` en el mismo orden) y al
final la gente: **columnas por rol de a dos** (tank, healer, melee, range) y los
**estados** uno por fila (bench → tarde → no asisten), con el roster arrancando
siempre en una fila nueva. Los conteos salen de
`rosterCoverageFor` ([app.ts]) y el armado de `buildEventAnnouncementEmbeds`
([events-discord-publisher.ts]); el aviso no muestra el total de confirmados
sobre el roster (eso era el viejo `🎯 X/Y del roster`, que contaba sólo a los que
van).

**Ojo con dónde van las menciones:** Discord **no resuelve menciones en el
`name` de un field** —las muestra crudas (`<@&123…>`), y encima como es un texto
largo se corta en dos líneas—. La mención del rol del requisito tiene que ir en el
`value` (el nombre queda con un espacio de ancho cero, porque Discord no acepta
un field sin nombre). En el mensaje sí se resuelven, y ahí van las del ping
(`announcementContent`, fuera del embed, con `allowed_mentions`).

**Duración en horas:** el evento se **carga en horas** (formulario) y se muestra
como el par **Empieza / Termina**, con las horas entre paréntesis
(`🏁 Termina 00:00 (3 hs)`) en la tarjeta del hub y en el aviso de Discord, y en
horas también en el registro de auditoría. El API y la base siguen guardando
**minutos** (`durationMinutes`): es lo que usa Discord para calcular el final y lo
que ya estaba guardado, así que no hay migración. La conversión vive en
`apps/web/src/duration.ts` (cargar) y `apps/api/src/services/duration.ts`
(mostrar); admite decimales para los casos que necesitan minutos (0.25 = 15 min).
Ojo: como la base guarda minutos enteros, 0.21 hs (12.6 min) se guarda como
13 min y al reabrir se ve 0.22.

**Ancho del aviso en Discord:** un embed no tiene ancho propio —la caja se ajusta
a su contenido: el texto llega hasta ~432 px y la imagen se muestra a su tamaño
natural, sin estirarla—, así que una imagen angosta achicaba el aviso entero y
quedaban publicaciones de anchos distintos. Por eso la imagen se guarda **ya
re-encuadrada a 400 px de ancho** (`EMBED_IMAGE_MIN_WIDTH`): el arte queda
centrado y los costados se completan estirando sus columnas de borde (sin marcos
ni colores inventados). El re-encuadre vive en la web
(`apps/web/src/embed-image.ts`), **no en el API**: se aplica al subir la imagen y
al guardar el evento, así lo que se guarda ya está listo y el API solo sirve
bytes (a `GET /public/guilds/:guildId/events/:eventId/image` le llegó a pesar el
trabajo de decodificar: si el proceso se reiniciaba justo cuando Discord pedía la
imagen, el aviso quedaba sin imagen). Los GIF animados no se tocan: pasarlos por
un canvas los dejaría quietos. La URL del embed lleva `?v=<hash de la imagen>`: al
cambiar la imagen cambia la URL y Discord la vuelve a pedir; si no cambió,
mantiene la que ya tiene cacheada.

**Peso de las imágenes:** el archivo que se puede elegir llega a **10 MB**
(`EVENT_IMAGE_MAX_BYTES`) porque una raid en alta se pasa de 3 MB sin drama. Pero
lo que se **guarda** no es ese archivo: antes de subirlo se reduce al ancho máximo
de pantalla (`UPLOAD_IMAGE_MAX_WIDTH`, 1920 px) y se recodifica (WebP; JPEG si no
hay soporte; PNG si la imagen tiene transparencia, que el JPEG aplanaría a negro).
El límite del API (`14_000_000` caracteres en el data URL, y `bodyLimit` de 16 MB)
está calculado sobre el archivo ya reducido, con margen para el base64.

**Las imágenes no viajan en las respuestas.** El data URL se guarda (Discord lo
necesita para el embed), pero la portada de un evento y las imágenes de la
biblioteca se entregan como **ruta pública con cache de un día**
(`/public/.../events/:id/image?v=<updatedAt>` y `/public/.../events/images/:id`).
Con el límite de 10 MB, mandarlas embebidas en cada lista de eventos y en cada
apertura del form era el mayor gasto de egress del proyecto. La web resuelve la
ruta con `apiAssetUrl`; al elegir una imagen de la biblioteca pide sus bytes una
vez (`getEventImageDataUrl` en `api.ts`) porque la portada se sigue guardando como
data URL.

1. `GET/POST /guilds/:guildId/events`
2. `GET /guilds/:guildId/events/games` -> `{ games: [{ key, label, roles, configured }] }` (juegos disponibles con sus roles; `configured: false` = roles de plantilla)
3. `PATCH/DELETE /guilds/:guildId/events/:eventId`
4. `GET /guilds/:guildId/events/:eventId/roster` (convocatoria del roster: confirmados, esperados y quiénes no respondieron; lo ve el staff de eventos)
5. `GET /guilds/:guildId/events/:eventId/attendance` (asistencia real de esa noche cruzada contra el log de Warcraft Logs: quién vino, quién no, bench que jugó, dijo-que-no-y-jugó, quiénes jugaron sin anotarse y qué pasó con los del roster que no respondieron; `attendance: null` cuando esa noche no tiene log)
6. `PUT/DELETE /guilds/:guildId/events/:eventId/signups/me` (propia inscripción)
7. `DELETE /guilds/:guildId/events/:eventId/signups/me/reset` (borra inscripción + personaje recordado)
8. `GET/POST /guilds/:guildId/events/specs` (catálogo; `?game=` filtra por juego)
9. `PATCH/DELETE /guilds/:guildId/events/specs/:specId`
10. `GET /guilds/:guildId/events/templates` (plantillas disponibles; lo ve el staff de eventos: módulo `eventos`)
11. `POST /guilds/:guildId/events/templates/:templateKey/apply` (agrega/actualiza ESE juego en `eventGames` y precarga su catálogo sin borrar nada; esto sí es configuración: módulo `config`)
12. `GET/POST/DELETE /guilds/:guildId/events/images` (biblioteca; el listado entrega `url`, no el data URL)
13. `POST /guilds/:guildId/events/:eventId/remind` (recordatorio por MD a los que faltan anotarse; recibe `{ userIds }` y devuelve `{ sent, failed }`)
14. `GET /public/guilds/:guildId/events/:eventId/image` (portada del evento, cacheada)
15. `GET /public/guilds/:guildId/events/images/:imageId` (bytes de una imagen de la biblioteca)

## Publicación en Discord

El **API** habla con Discord directo con el token del bot: no pasa por el proceso
del bot. Publica el evento como **Scheduled Event** y/o como **aviso-embed** en un
canal, y guarda lo necesario para poder editarlo o borrarlo después en
`HubEvent.discordEventConfig` (`createScheduledEvent`, `entityType`, `location`,
`publishMessage`, `recurrence`) junto con `discordEventId` y `discordMessageIds`.
El alta y la edición devuelven `{ event, discordError }`, así la web puede mostrar
el fallo sin perder el guardado.

- Scheduled Event: `POST /guilds/:gid/scheduled-events`. Entidad `VOICE` (2) cuando
  el evento tiene sala de voz y `EXTERNAL` (3) con `entity_metadata.location`
  cuando no.
- **Permisos que necesita el bot**: `Manage Events` (crear y editar scheduled
  events) y, si la entidad es `VOICE`, además `View Channel` + `Connect` **en esa
  sala**. Un 403 se muestra en la web con ese mensaje, y es la causa habitual
  cuando el evento se crea pero el scheduled event no.

## Historial e informe

**Historial de eventos (Admin → Eventos):** tiene dos vistas, **Mes** y **Día**
(el selector de dos botones, como el de Google Calendar). En **Mes** se ve el mes
entero con una tarjetita por evento terminado en su día (emoji del tipo, título,
hora y cuántos asistieron), el contador del mes y la navegación `‹ mes ›` — el día
de hoy va marcado; lo que no entra en un día se pliega en "+N más" y se despliega
ahí mismo. El número de cada día es un botón que abre la vista **Día** de esa
jornada: los eventos de ese día, uno por fila (hora, título y la asistencia
declarada), con la navegación `‹ día ›` y el acento del tipo en una barra a la
izquierda. Al pasar a Día se abre en el día que estabas mirando y, si ese día no
tiene nada, en el día con eventos más cercano; volver a Mes muestra el mes de ese
día. El botón de la derecha dice "Ir al mes actual" o "Ir a hoy" según la vista.
El buscador está en la misma barra y, mientras buscás, muestra chips para saltar
a los meses (o a los días) con coincidencias, así no hay que recorrer el historial
a mano. Al abrir, si el mes actual no tiene eventos, se muestra el mes con
actividad más cercano, una sola vez.

**El informe de un evento** (click en una tarjeta o en una fila del día) va en una
ventana ancha
(`.modal--report`) y tiene cuatro partes:

1. El resumen de la noche: fecha, horario (empieza → termina y las horas), juego
   y tipo, y la convocatoria del roster (`GET .../events/:eventId/roster`:
   confirmados sobre esperados y cuántos no respondieron).
2. La asistencia **declarada**, con los mismos chips que el aviso de Discord
   (👥 anotados, ✅ asistentes, 🪑 bench, ⏰ tarde, ❌ no asisten) y cuántos se
   anotaron como "asisto".
3. La asistencia **real**, en la fila "En el log": el cruce de esa noche contra
   el log de Warcraft Logs (`GET .../events/:eventId/attendance`, que devuelve
   `attendance: null` cuando esa noche no tiene log guardado, que no es lo mismo
   que "no vino nadie"). Los chips resumen cuántos de los que se comprometieron
   vinieron, cuántos no, cuántos de bench jugaron igual, cuántos **dijeron que no
   y aparecieron**, los nombres parecidos que quedan a confirmar y quiénes
   jugaron sin anotarse.
4. **Una fila por jugador, agrupada por lo que declaró** ("Se anotaron para
   asistir", "🪑 Bench", "Avisaron que llegan tarde", "Avisaron que no van", con
   "· N en el log" en el título de cada grupo). Cada fila trae el cruce contra su
   ficha del roster y contra el log: clase y spec (los de la ficha, que es la
   fuente de verdad; si la inscripción decía otra cosa, se muestra abajo como
   "inscripción: …"), el rol (si no eligió, el de su ficha: "según su ficha:
   Healer"), si **jugó** ("✔ jugó (12 pulls)", "✘ no jugó", "¿Danii? (86%)"
   cuando el nombre del log se parece pero no es igual, "sin personaje para
   comparar" o "—" si no hay log de esa noche) y los avisos de ficha en una sola
   columna "A revisar" ("ficha: Fire Mage", "rol distinto a su ficha (Healer)",
   "sin ficha en el roster", "ficha sin clase ni spec"), con ✓ cuando no hay nada
   que revisar. El último grupo son los que tenían que estar y **no
   respondieron** ("❓ Sin responder"): se leen con la misma fila que el resto
   (ficha, rol y si aparecieron en el log igual), para que el cruce se pueda
   hacer de un vistazo sin abrir el roster aparte.

**La ficha se corrige desde el informe.** La fila que tiene algo que revisar trae
un botón "Corregir ficha" que abre el panel del roster (`RosterSheet`, el mismo de
Raids → Roster) precargado con **lo que la persona se anotó** en el evento, con un
aviso de que viene precargado: sin eso, lo que se ve parece ya guardado. Se guarda
sin salir del informe y el cruce de esa fila se rehace con lo que devuelve el API,
así el aviso desaparece en el momento. No se puede **eliminar** la ficha desde acá:
esa acción vive en el roster, con su confirmación.

Tres cosas del botón que no son obvias:

- La ficha **vacía** (la que crea "Sumar jugador" al sumar a alguien al roster)
  también cuenta como "ficha sin clase ni spec": es el caso más común de ficha a
  completar. Una ficha de OTRO juego no: no es que falte, es de otro juego.
- Solo aparece si el roster cargó: al guardar, el panel conserva los tags y los
  alters de la ficha existente, y sin roster esos datos se pisarían a ciegas.
- Pide el módulo `raids` (`PUT /guilds/:guildId/roster/:userId`), así que el staff
  de eventos que no lo tenga ve el aviso pero no el botón.

Mientras el roster y el log están en camino, las columnas que dependen de ellos
muestran **esqueletos** en lugar de contenido provisorio: si no, cada fila
aparecía un instante como "sin ficha en el roster" y después cambiaba de golpe.
La convocatoria dice "Calculando…" y la fila "En el log" avisa que está buscando
el log de esa noche con el anillo de carga.

**La descarga del informe (CSV y PDF) sale del mismo modelo.** Todo lo que se ve
en la ventana —resumen, chips de asistencia declarada, el cruce con el log, la
ficha de cada uno, su presencia real y los avisos— lo arma `event-report.ts` una
sola vez, y la ventana y los dos formatos lo consumen: si la web muestra un dato,
el archivo lo tiene. Antes el CSV lo generaba el API (`report.csv`, sin el cruce
ni la presencia: un informe entero por su cuenta) y el PDF el navegador, así que
los dos salían incompletos y distintos de la pantalla. El CSV va con `;` y BOM
(Excel en español, acentos y emojis), y el PDF se dibuja con jsPDF: encabezado,
resumen en dos columnas, una tabla por grupo y pie con el paginado.

Dos cosas de la descarga que no son obvias:

- El PDF se genera como **Blob** y lo baja `downloadBlob`, que agrega el `<a>` al
  documento antes de clickearlo. Con `doc.save()` de jsPDF el `<a>` queda suelto y
  **Firefox ignora la descarga en silencio**: no bajaba nada y tampoco había error.
- El nombre del archivo se arma con el título (`informe-<slug>.pdf`), así que dos
  eventos distintos no se pisan al descargar.

El cruce usa el catálogo que viene **con el roster** (`GuildRoster.specs`,
`roles` y `classEmojis`), no el de la tab Eventos: entrar directo a
Admin → Eventos (sin pasar por Eventos) dejaba ese catálogo vacío y el cruce de
rol se quedaba sin comparar. El roster se pide al abrir la ventana y se olvida al
cerrarla, así el informe siempre muestra la última ficha guardada.

El endpoint de asistencia devuelve `byUser` con **una entrada por jugador del
evento**: los anotados de cualquier estado (`present`, `pulls`, el `logName` que
coincidió y `likely` cuando el parecido no alcanza para confirmar) y los del
roster esperado que no respondieron (estado `none`, presencia solo si un
personaje suyo —el recordado o un PJ ya confirmado— aparece en el log), así el
informe puede decir de cada persona si jugó o no sin cruzar los nombres de nuevo
en la web. Ese cruce de los que no respondieron se hace **en el endpoint** y no en
el análisis cacheado, porque el roster esperado es del evento y no del log: del
análisis (cacheado 5 minutos) sale lo caro, que es la llamada a Warcraft Logs.
Prueba como mucho dos logs candidatos por cercanía en ±14 h y acepta solo el que
reconoce ese evento, así abrir el informe no dispara el análisis de otras noches.

Dos detalles que no son obvios: el día del calendario se calcula en hora
**local** (con `toISOString()` un evento de las 22:00 caería en el día siguiente)
y en pantallas angostas (≤900 px) el calendario se vuelve una **agenda**: un día
por fila, sin los días vacíos ni los del mes vecino (y las filas del informe
pasan a una columna).

## El registro del jugador

**El registro del jugador es la única fuente.** En la inscripción hay dos capas:
el **registro** (`event_player_profiles`: personaje + clase, más `role` y `spec`
de la última elección) y la **copia** de cada evento (`event_signups.character`,
`spec`, `wowClass`). La copia manda sólo mientras el registro no cambie: cuando
alguien cambia o borra su personaje, el registro gana y la copia se corrige sola
en la próxima anotación.

El registro se llena con cada **elección explícita** (el asistente del bot o el
formulario de la web guardan clase/spec/rol aunque no haya personaje). La ficha
del roster y las inscripciones viejas son sólo de dónde salió esa elección la
primera vez: no la pueden pisar, o cambiar de PJ en un evento y volver a anotarse
devolvía la clase de la ficha. Quitar la inscripción **no** borra el registro
(es lo que hace que reanotarse recuerde lo último elegido); para olvidarlo está
"Resetear registro", que además deja `resetAt` para que lo anterior a esa marca
(ficha incluida) no se use para precargar.

Eso obligó a tres reglas:

1. **El bot no manda el personaje** en los clicks de estado ni en el asistente:
   manda clase/spec/rol y deja que el API lo resuelva. Antes reenviaba el de la
   copia del evento, y el API lo guardaba de nuevo en el registro, así que
   cambiar el PJ en un evento y volver a tocar ✅ en otro **revertía** el cambio.
   El personaje sólo viaja cuando el jugador lo escribe (modal) o lo edita el
   staff.
2. **Olvidar siempre se sostiene:** un `character` vacío en el PUT borra el
   personaje del registro sin mirar lo que tuviera la copia (antes, si esa fila
   todavía no tenía personaje, el "olvidalo" no hacía nada y el recordado
   volvía). Y guardar un personaje sin clase conserva la clase que ya tenía el
   registro, en vez de dejarla en `null` (con `null` el chequeo de "es de esta
   clase" aprobaba cualquier clase y el PJ viejo servía para todas).
3. **Cambiar de clase invalida el personaje:** si la clase elegida es distinta de
   la guardada, el `character` se borra (era de la otra) y el bot pide el nuevo.
   Si no, un DH que se anota como DK arrastraba el nombre del DH.

**Colores de los botones del aviso.** Discord sólo ofrece cuatro estilos
(azul, gris, verde y rojo) y no acepta un color propio, así que se reparten por
significado: la fila de estados va verde (Asistir), azul (Tarde y Bench: vas,
pero con condiciones) y rojo (No asisto); la de herramientas —Clase y spec,
Personaje, Resetear registro— va toda en gris y "Quitar inscripción" en rojo.
Así el registro no compite con los estados.
