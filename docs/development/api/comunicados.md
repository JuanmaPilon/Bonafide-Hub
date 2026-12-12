# Comunicados y loro

Anuncios que se escriben una vez y salen en Discord y en el hub, con las
menciones y los enlaces al servidor, más los mensajes diarios de Karpindomo.

Volver al [índice del API](../api.md).

## Comunicados

1. `GET/POST /guilds/:guildId/communications` (plantillas)
2. `PATCH/DELETE /guilds/:guildId/communications/:communicationId`
3. `POST /guilds/:guildId/communications/:communicationId/publish`
4. `DELETE /guilds/:guildId/communications/instances/:instanceId`
5. `GET /guilds/:guildId/communications/published` (instancias para el hub)

**El texto se publica con las menciones resueltas.** `resolveMentions`
(`mention-resolver`) traduce `@usuario`, `@Rol` y `#canal` a `<@id>`, `<@&id>` y
`<#id>` antes de partir el texto en mensajes, tanto al publicar como al editar.
Es best-effort: el nombre que no existe se deja como está, y si una consulta a
Discord falla sólo se pierde esa lista (las otras se resuelven igual).

**Los nombres se comparan sin decoración.** En el servidor los canales y los
roles se llaman `🗯️︱general` y `🔰Raid Officer`, así que además del nombre real
se registra una versión limpia (sin emojis ni separadores) y se resuelve contra
las dos: `#general` y `@Raid Officer` funcionan sin escribir los adornos. Ese
alias limpio pierde contra un nombre real exacto, y los roles con espacios se
resuelven antes que el token de `@` y del nombre más largo al más corto
(`@Grand Master` no se lee como `@Master`).

El `#` se toma como canal únicamente cuando no viene pegado a una palabra o a la
barra de una URL (`pagina#ancla` y `C#` quedan intactos) y con algo detrás
(`# Título` es un heading).

**Qué tipos se enlazan y cuáles no.** Se resuelven a `<#id>` los que Discord
puede abrir: texto, **voz**, anuncios, escenario y foro. Los de voz entraron
después: es lo que se enlaza en cualquier servidor (`#Raid`, `#Salas`).

Las **categorías no se pueden enlazar**: no tienen vista propia, así que un
`<#id>` de categoría no lleva a ningún lado. En vez de dejar algo roto, el
nombre se escribe con el **nombre real en negrita**: `#Voz` → `**Voz🔊**`. Así
quien lee ve cómo se llama la categoría exacta en la barra lateral, con emoji
incluido.

Si un canal y una categoría se llaman igual, **gana el canal**: `#Admin` enlaza a
`🗝️︱admin` (clickeable) y `#Admin🔐` escribe la categoría en negrita. La
precedencia está fija a propósito: el enlace sirve, el nombre de la categoría
sólo informa.

## Mensajes diarios

1. `GET/POST /guilds/:guildId/daily-messages`
2. `PATCH/DELETE /guilds/:guildId/daily-messages/:messageId`
