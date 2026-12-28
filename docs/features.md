# La app, módulo por módulo

Qué hace el hub y qué hace el bot, contado desde el uso. El detalle técnico de
cada pieza está en [development/api.md](development/api.md) (endpoints y módulos
del hub) y [development/discord-bot.md](development/discord-bot.md) (comandos,
eventos, permisos y automatizaciones).

## Para qué sirve

**Para cualquiera del servidor:** ver su nivel y su ranking, abrir su perfil con
sus roles, leer los comunicados, anotarse a los eventos, completar su ficha del
roster, mirar las cartas raras de la comunidad y mandar una sugerencia al staff.

**Para los officers:** organizar raids y eventos, publicar avisos, ordenar el
roster, escribir los mensajes del loro de Karpindomo, dar o quitar XP y revisar
cómo salió cada noche de raid.

**Para el owner:** todo lo anterior, más qué módulos ve la gente, los mapeos con
Discord, los permisos por rol y el registro de todo lo que se cambió.

## Los módulos del hub

### Home

La vidriera de la comunidad. Arriba y bien grande, los **boosters** de Nitro (los
que bancan el server) en tarjetas; abajo, tres columnas: el **podio** con el top 5
por nivel, los **raid leads** (los officers de raid del roster, ordenados por XP) y
los **activos del mes** (quién más sumó en el mes en curso, sin contar los
multiplicadores de rol).

### Dashboard

El estado del servidor de un vistazo: cuántos hay conectados, cuántos miembros y
cuántos boosts tiene, los **juegos más jugados** de los últimos 30 días (con las
portadas, que se guardan en el navegador para que no aparezcan de golpe) y el
**ranking por XP** con los colores de cada nivel. Las columnas del ranking ordenan
al hacer click (puesto, nombre, nivel, XP, mensajes y voz); el orden por defecto es
nivel.

### Comunicados

Los anuncios ya publicados, con buscador, etiquetas y orden personalizado por el
staff. Un comunicado se escribe una vez en el panel y sale en Discord y en la web.

### Raids

Dos pestañas:

- **Roster**: la ficha de cada persona (clase, spec, offs, etiquetas y clases
  secundarias) y su estado (raid, bench, inactivo o sin asignar), con filtros y
  contador de jugadores. Cada uno modifica su propia ficha desde el hub; el staff
  puede sumar a alguien que todavía no la tenga.
- **Logs**: los logs de Warcraft Logs. Se escanean los reportes de la guild, se
  revisan como borradores, se publican en un canal de Discord y se actualizan
  cuando el report crece. Cada noche tiene su **análisis**: los pulls, el DPS
  promedio, las muertes por habilidad y por jugador, las flask y la comida que
  faltaron, y la **asistencia real** (quién apareció en el log) cruzada con quién
  se había anotado.

### Eventos

Eventos de cualquier juego del servidor (WoW, LoL y los que se agreguen), con
roles de inscripción propios de cada juego. Se arma con plantillas, se define
cierre de inscripciones, recordatorios y repetición, y se publica como evento de
Discord y/o como aviso con botones en un canal: la gente se anota desde Discord y
el roster del aviso se actualiza solo. Al terminar queda el informe de asistencia
(el cruce de lo que se anotó contra el log de Raids de esa noche, descargable en
CSV o PDF) y el historial. Las imágenes de los avisos se suben desde el hub
(hasta 10 MB, se guardan ya optimizadas).

### Karuta

El juego de cartas de la comunidad: qué cartas raras aparecieron (con su print y
las wishlists), las colecciones de cada uno y una guía de los comandos de Karuta.
Una carta rara entra sola cuando alguien la mira (`kv`) o la levanta (`k`).

### Torneos

El lugar está reservado en el menú con el cartel de **bajo mantenimiento**: la
pestaña existe, el contenido todavía no.

### Perfil, tema y Karpindomo

El chip del usuario abre su **perfil** a todo el ancho: la portada de Discord con
el avatar, el nombre y los roles con sus colores, el nivel y el puesto en el
ranking, y dos bloques de actividad: cuánta XP, mensajes y voz lleva (más lo que
sumó en el mes) y los **juegos más jugados** con sus portadas.

Hay tema claro y oscuro, y una burbuja de chat de **Karpindomo**, el mayordomo de
la comunidad, que aparece con frases cada tanto: todas con el mismo molde
("Señor, …") y en tono de mayordomo con mala leche —habla en "usted", se queja de
los demás y no usa color local—. Desde la burbuja se
manda una **sugerencia para los admins**: se escribe el título y el detalle en un
composer (el cuerpo crece mientras escribís, con contador), y llega por mensaje
privado a los rangos que el staff haya elegido. Antes era un módulo del menú; se
fue para que esa acción viva donde el mayordomo ya está hablando.

### Panel Admin

Todas las tarjetas de administración, cada una visible solo para el rango que
corresponde. En la barra de arriba no está con los módulos: vive al lado del chip
del perfil, porque no es algo que la comunidad navegue.

| Sección | Para qué |
| --- | --- |
| Configuraciones | Canales, rol de entrada, sugerencias, salas de voz, logs de raid |
| Mapeo | Qué rol de Discord es cada cosa (rangos del roster, clases, juegos) |
| Roles | Crear y editar roles del servidor, con sus colores |
| Módulos | Qué módulos ve la comunidad en el hub |
| Permisos | Qué rango de Discord ve cada tarjeta del panel |
| XP | Niveles, XP por mensaje y por voz, roles y colores de nivel |
| Karpindomo | Canal, intervalo y frases del loro |
| Karuta | Canal vigilado y umbrales de rareza |
| Etiquetas | El catálogo que comparten el roster, los eventos y los comunicados |
| Plantillas | El catálogo de tipos de evento |
| Eventos | El historial en calendario (mes y día), con buscador, y el informe de cada noche |
| Registros | Auditoría: quién cambió qué y cuándo |

## El bot

Lo que pasa dentro de Discord. La lista completa de comandos, con sus permisos y
detalles, está en [development/discord-bot.md](development/discord-bot.md).

- **Perfil y ranking**: `/profile` y `/ranking`, con la tarjeta y el podio en imagen.
- **Estadísticas**: `/memberstats` y `/rolstats`.
- **Timers**: `/settimer`, `/listtimers`, `/canceltimer` y `/removetimer`, que avisan por mensaje privado.
- **Salas de voz propias**: `/lock`, `/unlock`, `/limit`, `/desperuanizar` y `/reperuanizar`.
- **XP de staff**: `/addlvl`, `/removelvl`, `/setlvl` y `/resetlvl`.
- **Música**: los comandos siguen registrados pero **desactivados en producción**; responden con un aviso que redirige a Jockie.
- **Botones** de los avisos de eventos, con respuesta privada: anotarse, cambiar de estado, elegir clase y spec, poner el personaje o quitarse.
- **Prefijo** `oe` para los comandos del mayordomo que no necesitan formulario.

## Lo que pasa solo

- Entrada y salida de miembros: se registran en el canal de logs configurado, con
  el nombre de la persona.
- Al entrar al servidor se asigna el rol de entrada.
- Se gana XP por escribir (con anti-spam) y por tiempo en voz.
- Los roles y los prefijos de nombre por nivel se sincronizan solos.
- El decaimiento por inactividad descuenta XP, avisa por MD y, si la cuenta llega
  a 0, expulsa al miembro sumamente inactivo. Los **boosters** de Nitro son
  inmunes: cuentan como activos aunque no escriban.
- Las salas de voz temporales se crean al entrar y se borran al quedar vacías.
- El loro publica sus frases a intervalos aleatorios.
- Cada aviso de Karpindomo (bienvenida, salida, expulsión, subida de nivel, timer,
  sala trancada o destrancada) sale con una frase distinta de un repertorio, para
  que no repita el mismo texto dos veces.
- Los logs de raid en curso se refrescan cada 5 minutos.
- Los juegos que se juegan se toman de las presencias de Discord.
- Los recordatorios de eventos, el cierre de inscripciones y la recurrencia se
  resuelven sin que nadie apriete nada.
- Los perfiles de XP de quien se fue del servidor se limpian una vez por día.
