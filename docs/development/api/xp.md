# XP

Niveles, multiplicadores por rol, corte mensual, decaimiento por inactividad
y los avisos que consume el bot.

Volver al [índice del API](../api.md).

## Endpoints y configuración

1. `GET /guilds/:guildId/xp-config`
2. `PATCH /guilds/:guildId/xp-config` — `levelRoles` (con `nicknamePrefix`) y
   `roleMultipliers` (con `nicknamePrefix` propio). Los multiplicadores de los
   roles que tenga una persona **se suman** (x2 + x3 = x5). En el nick, el adorno
   de nivel va primero y los de multiplicador después, en el orden del panel y
   pegados entre sí (`Juan ⭐🔥`).
3. `GET /guilds/:guildId/xp/leaderboard` (hasta `LEADERBOARD_MAX_ROWS` = 70, lo que muestra el Dashboard; no lista perfiles con 0 XP: el que se quedó sin XP por inactividad —y por eso fue expulsado— seguía figurando al final del ranking para siempre)
4. `GET /guilds/:guildId/xp/leaderboard/monthly` (top 5 del mes en curso, para Home; devuelve `month` en `YYYY-MM`. Ordena y devuelve la XP del mes **sin los multiplicadores de rol**: el que tiene ×3 no tiene que ganarle el puesto a quien participó más)
5. `GET /guilds/:guildId/xp/export`
6. `POST /guilds/:guildId/xp/import`
7. `POST /guilds/:guildId/xp/reset-all`
8. `POST /guilds/:guildId/xp/sync`

## Decaimiento por inactividad

**Decaimiento por inactividad.** Quien no participa pierde XP. La unidad es el
**nivel**, no la XP: con `xpRequiredForLevel` cada nivel n cuesta `base * n`, que
crece con el nivel, así que un monto fijo de XP por semana castiga al chico (18 %
de un nivel 10) y no toca al grande (0,09 % del acumulado de un 100). Perder una
fracción del nivel actual se siente igual en todos: con `1 / tasa` semanas se baja
exactamente un nivel, sea el 8 o el 70.

**Los boosters son inmunes.** Un booster de Nitro sostiene el servidor con la
suscripción, así que se lo considera activo aunque no escriba: no pierde XP, no
recibe el MD de inactividad, no lleva la marca roja en el ranking y nunca se lo
expulsa por 0 XP. El barrido lee quién es booster de la lista de miembros que ya
trae el hub (caché de 4 min, `premium_since`) y les pasa el set a `applyXpDecay`;
si no pudo leer la lista, no descuenta nada esa hora (no hay catch-up, el barrido
siguiente lo recalcula). A los inmunes se les **corre `lastDecayAt`** en cada
barrido: la inmunidad cuenta como tiempo activo, así el día que alguien deja de
boostear el decaimiento arranca desde ese momento y no le cobra los meses que fue
booster de golpe. `lastMessageAt`/`lastVoiceAt` no se tocan: miden participación
real.

El patrón de actividad decide la velocidad, mirando los últimos **30 días**
(`DECAY_PATTERN_WINDOW_DAYS`, más largo que la gracia a propósito: la gracia dice
*cuándo* empieza a decaer, la ventana dice *cómo* es la persona). La voz protege
más que los mensajes —prueba presencia real en el server— y hacer las dos cosas
más que cualquiera sola. Los cuatro multiplicadores se configuran en el panel:

| Patrón | Por defecto |
|---|---|
| Escribió y habló | 0,25× |
| Sólo voz | 0,5× |
| Sólo mensajes | 1× |
| Nada | 1,5× |

Tres detalles que sostienen el sistema:

1. **El ancla no es `updatedAt`.** `xp_profiles` tiene `lastMessageAt` y
   `lastVoiceAt`, que escribe sólo `addXp`. `updatedAt` lo toca
   `saveLeaderboardIdentities`, así que cambiarse el nick habría reseteado el
   contador.
2. **`decayStartedAt` evita el catch-up retroactivo.** Sin él, el primer barrido
   descontaba todo el tiempo que la persona llevaba inactiva: en producción eran
   53 días de golpe y varias pérdidas de rol el día 1. El tramo nunca arranca
   antes de que se encendiera, y encender/apagar reinicia el reloj.
3. **`lastDecayAt` hace el barrido idempotente.** Cada perfil se mide contra su
   propia marca, así correrlo dos veces el mismo día no descuenta dos veces y un
   rato caído no acumula deuda (`computeDecay` en
   [xp-decay.ts](../../../apps/api/src/services/xp-decay.ts)). La marca avanza sólo
   lo que representa el monto descontado, no hasta `now`: con un barrido por hora
   y niveles bajos toca menos de 1 XP por barrido, y adelantarla entera tiraba el
   resto (un nivel 0 perdía ~1,4 niveles por semana con la tasa en 1).

Al encenderlo se **siembran** las marcas de los perfiles existentes con su
`updatedAt` (`seedXpActivityMarks`): sin marca el cálculo los ignora y no decaería
nadie. Cuando alguien baja de nivel, el barrido no toca Discord: deja
`xpSyncRequested` y el bot corre su sincronización completa (roles + adorno del
nick). El ranking mensual **no** decae: es un corte de "quién hizo algo este mes".

## Los avisos

**Los avisos van por tabla, no por el sync.** Cada baja de rango, cada
expulsión y cada aviso al miembro deja una fila en `xp_decay_notices` (una por
persona: un barrido con 12 bajas genera 12 mensajes, no una lista) y el bot las
consume cada minuto en `GET/POST /internal/guilds/:g/xp/decay-notices`. No se
anuncian desde `syncGuildRoles` porque ese sync es idempotente y corre por otros
motivos (cambiar la config, un pedido del panel): anunciaría pérdidas que no
pasaron. Sólo se avisa de la **baja de rango** (el hito con rol), no en cada
nivel: los hitos están cada 15-20 niveles y avisar cada nivel sería ruido.

Los cuatro tipos (`kind`) y a dónde van:

| `kind` | Cuándo | Dónde |
|---|---|---|
| `inactive` | empezó a decaer (cruzó la gracia) | **MD al miembro** |
| `expel-warn` | le quedan ≤ `DECAY_EXPEL_WARNING_DAYS` (3) días de XP | **MD al miembro** |
| `demote` | perdió el rango | canal de Karpindomo |
| `expel` | llegó a 0 XP | **ninguno: el kick lo anuncia el log de salida** |

Los dos avisos al miembro salen **una vez por episodio de inactividad**, medido
contra su última actividad: si vuelve a participar y vuelve a caer, vuelven a
avisarle. El `expel-warn` guarda los días estimados en `daysLeft`, que es lo que
el mensaje le dice a la persona. Un MD que falla (DMs cerrados) se registra en
logs y el aviso se da por enviado igual: un aviso que falla siempre no puede
quedar en bucle.

**Expulsión al quedarse sin XP** (`decayExpelEnabled`, apagado por defecto). La
XP nunca baja de 0, así que el barrido detecta el caso por `amount === 0` con
`days > 0` (el tramo corresponde pero no queda nada que sacar) y deja un aviso
`expel`. El aviso se emite **una sola vez por persona**: el perfil se queda en 0
para siempre, así que mirar sólo los avisos sin enviar hacía que cada barrido
creara otra expulsión de la misma persona. La comparación es contra su última
actividad: si ya se le avisó después de moverse, no se repite; si volvió a
participar y volvió a llegar a 0, el aviso es nuevo.

El bot expulsa y **anuncia sólo si la expulsión pasó**. Antes publicaba el
mensaje igual cuando el miembro ya no estaba o estaba protegido, así que una
persona expulsada dejaba un mensaje por hora en el canal. El anuncio tampoco lo
manda el barrido: la expulsión **es un kick**, así que la anuncia el log de
salida, con un molde fijo de dos líneas en vez del repertorio de kicks (que
sortea entre 30 formas):

```text
🪦 JoTa (jotaap5235) fue expulsado por @Karpindomo.
Razón: inactivo (perdió toda la XP).
```

El motivo que se le pasa a `kick()` es justamente el que se lee después, y el log
de salida reconoce el caso por ese mismo texto (`EXPEL_REASON`), así no depende de
que el audit log de Discord haya alcanzado a mostrarlo. El perfil queda en 0 XP y
el ranking no lista perfiles en 0, así que la persona desaparece del Dashboard.
Mandar los dos mensajes —el del barrido y el del kick— dejaba dos por la misma
persona. Nunca expulsa al
owner, a un bot, a un **booster** (el barrido ya lo saltea; el bot además lo
chequea por si queda un aviso viejo en la cola) ni a alguien con permisos de staff
(`Administrator`, `BanMembers`, `KickMembers`, `ManageGuild`, `ManageRoles`):
alguien con permisos puede no haber escrito nunca y el sistema no tiene por qué
decidirlo. Un miembro sin marcas de actividad (nunca participó) tampoco entra:
`computeDecay` devuelve `null` para quien no tiene `lastMessageAt` ni
`lastVoiceAt`.
