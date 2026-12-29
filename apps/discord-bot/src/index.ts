import {
  ActivityType,
  AuditLogEvent,
  AttachmentBuilder,
  ChannelType,
  ChatInputCommandInteraction,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  Message,
  Options,
  OverwriteType,
  Partials,
  PermissionFlagsBits,
  type Guild,
  type GuildMember,
  type Presence,
  type Role,
  type Snowflake,
} from "discord.js";
import {
  createCanvas,
  GlobalFonts,
  loadImage,
  type SKRSContext2D,
} from "@napi-rs/canvas";
import { commandHandlers } from "./commands.js";
import { env } from "./config/env.js";
import {
  flushGameActivity,
  isGameTrackingEnabled,
  startGameActivityReporter,
  trackGamePresence,
} from "./services/games-activity-service.js";
import {
  checkMusicChannelEmpty,
  handleMusicButton,
  handleMusicCommand,
} from "./services/music-service.js";
import {
  handleEventSignupCharacterSubmit,
  handleEventSignupInteraction,
} from "./services/events-signup-service.js";
import {
  cancelReminder,
  createReminder,
  listDueReminders,
  listGuildReminders,
  markReminderSent,
  type Reminder,
  removeUserReminders,
  rescheduleReminder,
} from "./services/reminders-store.js";
import {
  addTemporaryVoiceChannelId,
  getGuildConfig,
  isTemporaryVoiceChannel,
  removeTemporaryVoiceChannelId,
  setXpSyncRequested,
} from "./services/guild-config-store.js";
import { startDailyMessagesProcessor } from "./services/daily-messages-service.js";
import { startBirthdayProcessor } from "./services/birthdays-service.js";
import {
  parsePrefixCommand,
  type ParsedPrefixCommand,
} from "./services/prefix-commands.js";
import {
  composeVoiceRoomName,
  readVoiceRoomMarks,
} from "./services/voice-room-marks.js";
import {
  nicknameSuffix,
  stripKnownMarks,
  stripTrailingAdornos,
  withSuffix,
} from "./services/nickname-mark.js";
import { startEventControlScheduler } from "./services/event-control-service.js";
import { startMemoryGuard } from "./services/memory-guard.js";
import { musicDisabledMessage, replyMusicDisabled } from "./services/music-redirect.js";
import {
  applyJailToChannel,
  enforceJailOnJoin,
  memberHasJailRole,
  sweepJailedRooms,
} from "./services/voice-jail.js";
import type { VoiceBasedChannel } from "discord.js";
import {
  addRemoteXp,
  computeXpMultiplier,
  fetchDecayNotices,
  fetchRemoteXpConfig,
  fetchRemoteXpProfiles,
  getErrorMessage,
  isRemoteStoreEnabled,
  markDecayNoticesSent,
  setRemoteXpLevel,
  type DecayNotice,
  type XpConfig,
  type XpRoleRule,
} from "./services/xp-service.js";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
  GatewayIntentBits.MessageContent,
  ],
  // discord.js guarda en memoria CADA mensaje que ve y no lo suelta: en un
  // server activo eso crece hasta reiniciar el proceso (era la RAM que subía
  // día a día). El bot no lee mensajes del cache: el historial se pide con
  // `fetch`, que sigue funcionando igual.
  makeCache: Options.cacheWithLimits({
  ...Options.DefaultMakeCacheSettings,
  MessageManager: 0,
  }),
  partials: [Partials.Message, Partials.Channel],
});

process.on("unhandledRejection", (reason) => {
  console.error("[discord-bot] Unhandled rejection", reason);
});
process.on("uncaughtException", (error) => {
  console.error("[discord-bot] Uncaught exception", error);
});

const xpCooldowns = new Map<string, number>();

async function sendMemberLog(
  guildId: string,
  fallbackChannelId: string | null,
  message: string,
): Promise<void> {
  const guild = await client.guilds.fetch(guildId).catch(() => null);
  if (!guild) {
    console.warn("[discord-bot] Could not fetch guild for member log");
    return;
  }

  const guildConfig = await getGuildConfig(guildId);
  const configuredChannelId = guildConfig.memberLogChannelId;
  const candidateChannelIds = [configuredChannelId, fallbackChannelId].filter(
    (channelId): channelId is string => Boolean(channelId),
  );

  if (candidateChannelIds.length === 0) {
    console.log(`[discord-bot] ${message}`);
    return;
  }

  for (const channelId of candidateChannelIds) {
    const channel = await guild.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) {
      continue;
    }

    const sent = await channel
      .send(message)
      .then(() => true)
      .catch((error: unknown) => {
        console.error("[discord-bot] Failed to send member log message", {
          guildId,
          channelId,
          error,
        });
        return false;
      });

    if (sent) {
      return;
    }
  }

  console.warn(
    "[discord-bot] No available channel to send member log. Falling back to console.",
  );
  console.log(`[discord-bot] ${message}`);
}

type MemberLeaveDetails = {
  kind: "leave" | "kick" | "ban";
  moderatorId?: string;
  reason?: string;
  // La expulsión que hace el bot por decaimiento: la anuncia un molde fijo de
  // dos líneas y no el repertorio de kicks, que sortea entre 30 formas.
  decay?: boolean;
};

// El bot expulsa por su cuenta cuando alguien llega a 0 XP. Esa salida se anuncia
// con el molde de cualquier kick (el mismo de los que hace el staff), así que acá
// sólo queda la marca para que el log de salida sepa que fue una expulsión: si
// el audit log de Discord todavía no muestra la entrada, sin esto se leería como
// "se fue solo". Se descarta sola a los 30 s.
const EXPEL_REASON = "inactivo (perdió toda la XP)";
const decayKicks = new Map<string, number>();

function markDecayKick(userId: string): void {
  const now = Date.now();
  decayKicks.set(userId, now);
  for (const [id, at] of decayKicks) {
    if (now - at > 30_000) {
      decayKicks.delete(id);
    }
  }
}

// Identidad para el log de miembros: el nick del servidor y, entre paréntesis,
// el usuario de Discord ("Azzaio (Juanma)"). Sin nick (lo normal: mucha gente no
// se lo pone) el nombre sale de la cuenta, y si el evento llegó sin datos
// (`account`) o no hay ni eso, queda la mención: nunca un id suelto.
function formatMemberLogName(
  member: {
    id: string;
    nick?: string | null;
    user?: {
      global_name?: string | null;
      globalName?: string | null;
      username?: string | null;
    } | null;
  },
  account?: { globalName?: string | null; username?: string | null } | null,
): string {
  // Se usa `username` y no `tag`: en un usuario parcial (no cacheado) `tag`
  // devuelve "undefined#undefined", que ensucia el log más que no poner nada.
  const username =
    member.user?.username?.trim() || account?.username?.trim() || null;
  // El nombre "de todos los días": el nick del servidor si lo tiene; si no, el
  // nombre de la cuenta (el que se ve en Discord). El usuario va entre paréntesis
  // porque solo, sin el nombre, no siempre identifica a la persona.
  const name =
    member.nick?.trim() ||
    member.user?.globalName?.trim() ||
    member.user?.global_name?.trim() ||
    account?.globalName?.trim() ||
    null;
  if (name && name !== username) {
    return username ? `${name} (${username})` : name;
  }
  // Sin nada legible queda la mención, que en Discord igual se ve como nombre.
  return name ?? username ?? `<@${member.id}>`;
}

// Cuenta de Discord de alguien que puede haber salido del servidor: si el evento
// llegó con un miembro parcial (el bot no lo tenía cacheado) `user` viene con el
// id y nada más, y `users.fetch` es la única forma de saber quién era — la cuenta
// sigue existiendo fuera de la guild. Solo se pide en ese caso, para no sumar un
// request por cada salida.
async function resolveLeaveAccount(member: {
  id: string;
  user?: { username?: string | null } | null;
}): Promise<{ globalName?: string | null; username?: string | null } | null> {
  if (member.user?.username?.trim()) {
    return null;
  }
  const user = await client.users.fetch(member.id).catch(() => null);
  if (!user) {
    return null;
  }
  return { globalName: user.globalName, username: user.username };
}

// Despedidas del mayordomo. Una sola línea: emoji + "quién se fue", sin cierre.
// En un canal de logs lo que importa es el hecho, y el comentario al final
// alargaba cada salida. `{name}` es el nombre tal como figuraba; kick y ban
// suman `{moderator}` y `{reason}`. El id va aparte, como subtexto.
// El emoji es fijo por categoría (🚪 salida, 🥾 kick, 🚫 ban, 🏡 entrada, 🪦 la
// expulsión por XP): en el canal se reconoce el tipo de aviso de un vistazo; lo
// que varía es el texto.
const FAREWELL_TEMPLATES = [
  "🚪 **{name} se fue del servidor.**",
  "🚪 **{name} dejó la comunidad.**",
  "🚪 **{name} hizo la maleta y se marchó.**",
  "🚪 **{name} se fue sin hacer ruido.**",
  "🚪 **{name} se despidió del servidor.**",
  "🚪 **{name} cerró la puerta atrás.**",
  "🚪 **{name} devolvió la llave.**",
  "🚪 **{name} se llevó sus cosas.**",
  "🚪 **{name} dejó la casa vacía.**",
  "🚪 **{name} se marchó del servidor.**",
  "🚪 **{name} terminó su tiempo acá.**",
  "🚪 **{name} se despidió de la comunidad.**",
  "🚪 **{name} se fue entre la niebla.**",
  "🚪 **{name} se fue con la noche.**",
  "🚪 **{name} se fue con la lluvia.**",
  "🚪 **{name} dejó sus huellas y se fue.**",
  "🚪 **{name} se fue livianito.**",
  "🚪 **{name} siguió otro camino.**",
  "🚪 **{name} ya no se refleja acá.**",
  "🚪 **{name} se fue como llegó.**",
  "🚪 **{name} cayó como una hoja.**",
  "🚪 **{name} se fue con la mochila.**",
  "🚪 **{name} apagó la luz de su cuarto.**",
  "🚪 **{name} se fue antes del postre.**",
  "🚪 **{name} se fue temprano.**",
  "🚪 **{name} se fue con el karpincho.**",
  "🚪 **{name} cerró su página.**",
  "🚪 **{name} se retiró del servidor.**",
  "🚪 **{name} se fue caminando.**",
  "🚪 **{name} firmó su salida.**",
] as const;

// Sanciones. Una sola línea y siempre con el motivo: es el dato que alguien va a
// buscar después, y sin él el mensaje no explica nada.
const KICK_TEMPLATES = [
  "🥾 **{name} fue expulsado por {moderator}: {reason}.**",
  "🥾 **{name} salió del servidor por decisión de {moderator}: {reason}.**",
  "🥾 **{name} fue retirado del servidor: {reason}. Lo decidió {moderator}.**",
  "🥾 **Expulsión de {name} por {moderator}: {reason}.**",
  "🥾 **{name} quedó fuera: {reason}. A cargo de {moderator}.**",
  "🥾 **{name} fue sacado por {moderator}: {reason}.**",
  "🥾 **Se le cerró la puerta a {name}: {reason}. Decisión de {moderator}.**",
  "🥾 **{name} fue expulsado. Motivo: {reason}. Por {moderator}.**",
  "🥾 **{name} tuvo que hacer la maleta: {reason}. Lo decidió {moderator}.**",
  "🥾 **{name} entregó la llave: {reason}. Por {moderator}.**",
  "🥾 **{name} se despidió del servidor: {reason}. Lo sacó {moderator}.**",
  "🥾 **{name} quedó afuera: {reason}. Expulsión a cargo de {moderator}.**",
  "🥾 **Aviso de {moderator}: {name} fue expulsado. Motivo: {reason}.**",
  "🥾 **{moderator} expulsó a {name}: {reason}.**",
  "🥾 **{name} fue barrido del servidor por {moderator}: {reason}.**",
  "🥾 **La salida se abrió para {name}: {reason}. Por {moderator}.**",
  "🥾 **{name} dejó de tener lugar acá: {reason}. Lo decidió {moderator}.**",
  "🥾 **{name} se disipó del servidor: {reason}. Decisión de {moderator}.**",
  "🥾 **{name} se llevó sus cosas: {reason}. Por {moderator}.**",
  "🥾 **Se terminó la estadía de {name}: {reason}. Por {moderator}.**",
  "🥾 **Se le retiró la credencial a {name}: {reason}. A cargo de {moderator}.**",
  "🥾 **{moderator} le marcó la salida a {name}: {reason}.**",
  "🥾 **Fin de la estadía de {name}: {reason}. Lo decidió {moderator}.**",
  "🥾 **Se cortó la estadía de {name}: {reason}. Por {moderator}.**",
  "🥾 **Acta de {moderator}: {name} quedó fuera del servidor: {reason}.**",
  "🥾 **Expulsión registrada: {name}, por {moderator}, motivo: {reason}.**",
  "🥾 **{name} quedó desvinculado: {reason}. Lo decidió {moderator}.**",
  "🥾 **{name} fue despedido del servidor: {reason}. Por {moderator}.**",
  "🥾 **{moderator} pidió la salida de {name}: {reason}.**",
  "🥾 **{moderator} hizo desaparecer a {name} del servidor: {reason}.**",
] as const;

const BAN_TEMPLATES = [
  "🚫 **{name} fue baneado por {moderator}: {reason}.**",
  "🚫 **{name} no vuelve al servidor: {reason}. Lo decidió {moderator}.**",
  "🚫 **Destierro de {name} por {moderator}: {reason}.**",
  "🚫 **Se levantó el muro para {name}: {reason}. Por {moderator}.**",
  "🚫 **{name} fue baneado. Motivo: {reason}. A cargo de {moderator}.**",
  "🚫 **{name} quedó fuera para siempre: {reason}. Decisión de {moderator}.**",
  "🚫 **Decreto de {moderator}: {name} quedó baneado. Motivo: {reason}.**",
  "🚫 **Puerta clausurada para {name}: {reason}. Por {moderator}.**",
  "🚫 **{name} ya no tiene llave: {reason}. Lo decidió {moderator}.**",
  "🚫 **{name} fue baneado por {moderator}: {reason}.**",
  "🚫 **{name} queda fuera del servidor: {reason}. Decisión de {moderator}.**",
  "🚫 **{name} tiene prohibido volver: {reason}. Por {moderator}.**",
  "🚫 **Se anuncia el destierro de {name}: {reason}. Lo decidió {moderator}.**",
  "🚫 **{name} salió por los aires: {reason}. Por {moderator}.**",
  "🚫 **{name} quedó congelado afuera: {reason}. Decisión de {moderator}.**",
  "🚫 **Acceso revocado para {name}: {reason}. Por {moderator}.**",
  "🚫 **La puerta se selló para {name}: {reason}. Por {moderator}.**",
  "🚫 **Queda asentado el destierro de {name}: {reason}. Por {moderator}.**",
  "🚫 **{moderator} aplicó el destierro a {name}: {reason}.**",
  "🚫 **{name} no encuentra el camino de vuelta: {reason}. Lo decidió {moderator}.**",
  "🚫 **{name} cayó al pozo: {reason}. Por {moderator}.**",
  "🚫 **{name} ya no puede hablar acá: {reason}. Por {moderator}.**",
  "🚫 **{name} quedó desconectado del servidor: {reason}. Por {moderator}.**",
  "🚫 **La casa quedó vacía: {name} baneado. Motivo: {reason}. Por {moderator}.**",
  "🚫 **{name} quedó barrido del servidor: {reason}. Por {moderator}.**",
  "🚫 **Se cortó para siempre el acceso de {name}: {reason}. Por {moderator}.**",
  "🚫 **Resolución de {moderator}: {name} baneado. Motivo: {reason}.**",
  "🚫 **Se le retiró la credencial a {name} para siempre: {reason}. Por {moderator}.**",
  "🚫 **Fin de la historia de {name} en el servidor: {reason}. Por {moderator}.**",
  "🚫 **A {name} se lo llevó el viento: {reason}. Por {moderator}.**",
] as const;

// La expulsión por XP en 0. Formato fijo, no el repertorio: el hecho en una línea
// y el motivo en la suya, que es como se lee de un vistazo en el canal. El motivo
// es el mismo que va en el audit log (`EXPEL_REASON`), así que el log de salida
// lo reconoce sin depender de que Discord ya haya publicado la entrada.
const DECAY_KICK_TEMPLATE =
  "🪦 **{name} fue expulsado por {moderator}.**\nRazón: {reason}.";

function formatLeaveMessage(
  memberName: string,
  memberId: string,
  details: MemberLeaveDetails,
): string {
  const fill = (template: string, withModerator: boolean): string =>
    template
      .replaceAll("{name}", memberName)
      .replaceAll(
        "{moderator}",
        withModerator && details.moderatorId
          ? `<@${details.moderatorId}>`
          : "no informado",
      )
      .replaceAll("{reason}", details.reason?.trim() || "sin razón informada");

  const body = details.decay
    ? fill(DECAY_KICK_TEMPLATE, true)
    : details.kind === "leave"
      ? fill(pickRandom(FAREWELL_TEMPLATES), false)
      : fill(
          pickRandom(details.kind === "kick" ? KICK_TEMPLATES : BAN_TEMPLATES),
          true,
        );

  // El id va como subtexto: en el canal de logs sirve para rastrear a alguien
  // que ya no está en el servidor, sin ensuciar el mensaje.
  return `${body}\n-# <@${memberId}>`;
}

async function resolveMemberLeaveDetails(
  member: unknown,
): Promise<MemberLeaveDetails> {
  const typedMember = member as {
    id: string;
    guild: {
      fetchAuditLogs: (options: unknown) => Promise<{
        entries: {
          find: (
            predicate: (entry: {
              target?: { id?: string } | null;
              createdTimestamp: number;
              executor?: { id: string } | null;
              reason?: string | null;
            }) => boolean,
          ) =>
            | {
                executor?: { id: string } | null;
                reason?: string | null;
              }
            | undefined;
        };
      }>;
    };
  };

  const now = Date.now();
  const maxAgeMs = 15_000;

  const findRelevantEntry = (entries: {
    find: (
      predicate: (entry: {
        target?: { id?: string } | null;
        createdTimestamp: number;
      }) => boolean,
    ) =>
      | { executor?: { id: string } | null; reason?: string | null }
      | undefined;
  }) =>
    entries.find((entry) => {
      const targetId = entry.target?.id;
      if (targetId !== typedMember.id) {
        return false;
      }

      return Math.abs(now - entry.createdTimestamp) <= maxAgeMs;
    });

  const [kickLogs, banLogs] = await Promise.all([
    typedMember.guild
      .fetchAuditLogs({ type: AuditLogEvent.MemberKick, limit: 5 })
      .catch(() => null),
    typedMember.guild
      .fetchAuditLogs({ type: AuditLogEvent.MemberBanAdd, limit: 5 })
      .catch(() => null),
  ]);

  const kickEntry = kickLogs ? findRelevantEntry(kickLogs.entries) : undefined;
  if (kickEntry) {
    return {
      kind: "kick",
      moderatorId: kickEntry.executor?.id,
      reason: kickEntry.reason ?? undefined,
      decay: kickEntry.reason === EXPEL_REASON,
    };
  }

  // El bot ya sabe que la expulsó él: si el audit log no la devolvió, se anuncia
  // igual como kick, con el motivo y el moderador que corresponde.
  if (decayKicks.has(typedMember.id)) {
    decayKicks.delete(typedMember.id);
    return {
      kind: "kick",
      moderatorId: client.user?.id,
      reason: EXPEL_REASON,
      decay: true,
    };
  }

  const banEntry = banLogs ? findRelevantEntry(banLogs.entries) : undefined;
  if (banEntry) {
    return {
      kind: "ban",
      moderatorId: banEntry.executor?.id,
      reason: banEntry.reason ?? undefined,
    };
  }

  return { kind: "leave" };
}

function buildTemporaryVoiceChannelName(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) {
    return "Sala temporal";
  }

  return `Sala de ${trimmed.slice(0, 80)}`;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// Un canal traído con `fetch` viene como `unknown` en los tipos angostos de acá:
// esto lo angosta al tipo real de discord.js para poder editarle los permisos.
function isVoiceChannelLike(value: unknown): value is VoiceBasedChannel {
  return (
    isObjectRecord(value) &&
    typeof (value as { isVoiceBased?: unknown }).isVoiceBased === "function" &&
    (value as { isVoiceBased: () => boolean }).isVoiceBased() &&
    isObjectRecord((value as { permissionOverwrites?: unknown }).permissionOverwrites)
  );
}

function hasDeleteMethod(
  value: unknown,
): value is { delete: (reason?: string) => Promise<unknown> } {
  return isObjectRecord(value) && typeof value.delete === "function";
}

function hasEditMethod(
  value: unknown,
): value is { edit: (content: string) => Promise<unknown> } {
  return isObjectRecord(value) && typeof value.edit === "function";
}

// OJO: `position` (getter de discord.js) es el ÍNDICE del canal dentro del
// grupo de canales de voz de su categoría, calculado sobre la misma lista
// ordenada que usa `setPosition`. Es lo que hay que usar para posicionar un
// canal: `rawPosition` es el valor crudo de la API y NO es el índice.
function hasRelativePosition(value: unknown): value is {
  parentId?: string | null;
  position: number;
} {
  return isObjectRecord(value) && typeof value.position === "number";
}

function hasSetPosition(value: unknown): value is {
  setPosition: (position: number) => Promise<unknown>;
} {
  return isObjectRecord(value) && typeof value.setPosition === "function";
}

function hasSetParent(value: unknown): value is {
  setParent: (
    channelId: string,
    options?: { lockPermissions?: boolean },
  ) => Promise<unknown>;
} {
  return isObjectRecord(value) && typeof value.setParent === "function";
}

function hasParentId(value: unknown): value is { parentId?: string | null } {
  return isObjectRecord(value) && "parentId" in value;
}

// Nombre y categoría de un canal, para el log: con sólo ids es imposible
// distinguir dos categorías que se llaman igual.
function channelPlacementInfo(value: unknown): {
  id?: string;
  name?: string;
  parentId?: string | null;
} {
  if (!isObjectRecord(value)) {
    return {};
  }
  return {
    id: typeof value.id === "string" ? value.id : undefined,
    name: typeof value.name === "string" ? value.name : undefined,
    parentId: "parentId" in value ? ((value.parentId as string | null) ?? null) : undefined,
  };
}

function isVoiceBasedChannelLike(
  value: unknown,
): value is { isVoiceBased: () => boolean; members: { size: number } } {
  return (
    isObjectRecord(value) &&
    typeof value.isVoiceBased === "function" &&
    isObjectRecord(value.members) &&
    typeof value.members.size === "number"
  );
}

function countConnectedMembersInChannel(
  voiceStates: {
    cache?: {
      filter: (
        predicate: (state: { channelId?: string | null }) => boolean,
      ) => { size: number };
    };
  } | null,
  channelId: string,
): number | null {
  if (!voiceStates?.cache) {
    return null;
  }

  return voiceStates.cache.filter((state) => state.channelId === channelId)
    .size;
}

function isSendableTextChannelLike(value: unknown): value is {
  id: string;
  send: (content: string) => Promise<unknown>;
} {
  return (
    isObjectRecord(value) &&
    typeof value.id === "string" &&
    typeof value.send === "function"
  );
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const TIMER_TEMPLATES = [
  "🫖 Senior, su timer de {duration} ha llegado.",
  "🫖 Senior, Karpindomo anuncia que finalizo su timer de {duration}.",
  "🫖 Senior, es momento de atender su timer de {duration}.",
  "🫖 Senior, Karpindomo le avisa que se cumplio el plazo de {duration}.",
  "🫖 Senior, su aviso configurado para {duration} esta listo.",
  "🫖 Senior, Karpindomo notifica que el temporizador de {duration} finalizo.",
  "🫖 Senior, su cita con el timer de {duration} ha llegado.",
  "⏰ **Campanada de Karpindomo.**\nSe cumplieron {duration}.\nEl mayordomo ya cerro la puerta del reloj.",
  "🔔 **Toque de campana, Senior.**\n{duration} terminaron de transcurrir.\nKarpindomo se permite insistir.",
  "⌛ **La arena se agoto.**\n{duration} completados.\nKarpindomo le recuerda que el reloj no espera.",
  "🎩 **Permiso para molestar.**\n{duration} ya pasaron.\nKarpindomo cumple con avisar antes de que se le pase.",
  "📜 **Acta de tiempo cumplido.**\n{duration} quedan asentados.\nKarpindomo espera instrucciones.",
  "🕰️ **El reloj de Karpindomo sono.**\n{duration} ya corrieron.\nSe ruega atender el asunto pendiente.",
  "🍵 **Pausa terminada.**\nSu timer de {duration} llego a cero.\nKarpindomo le acerca el te y el recordatorio.",
  "🧐 **Karpindomo consulto el reloj dos veces.**\nCoincide: {duration} ya pasaron.\nNo hay margen para la duda.",
  "🪄 **Magia temporal agotada.**\n{duration} se consumieron.\nKarpindomo no puede estirar el hechizo.",
  "📯 **Corneta de aviso.**\n{duration} finalizados, Senior.\nKarpindomo espera que no se le haya pasado.",
  "🫖 **Karpindomo golpea la puerta.**\n{duration} ya pasaron.\nSe permite recordarle que el tiempo no vuelve.",
  "🧐 **Karpindomo consulta el reloj.**\n{duration} quedaron atras.\nEl reloj confirma. El mayordomo tambien.",
  "🎩 **Aviso con venia.**\n{duration} cumplidos, Senior.\nKarpindomo no se hace responsable de lo olvidado.",
  "🍵 **Se enfrio el te y sono el aviso.**\n{duration} ya pasaron.\nKarpindomo sirve otra ronda por las dudas.",
  "📋 **Acta de vencimiento.**\n{duration} asentados en el libro.\nKarpindomo espera instrucciones antes del reproche.",
  "🕰️ **El reloj no perdona.**\n{duration} transcurridos.\nKarpindomo se limita a informar, como corresponde.",
  "🧹 **Barriendo el tiempo.**\n{duration} ya no estan.\nKarpindomo le recuerda lo pendiente sin hacer drama.",
] as const;

// Bienvenidas del mayordomo. Molde fijo: título del mayordomo, una línea que
// saluda a la persona POR SU NOMBRE (las menciones se ven como nombre en
// Discord) y un cierre corto de Karpindomo. Las que sólo informaban ("tiene
// acceso", "queda registrado", "cruzó la puerta") se sacaron: en un canal de
// logs se leen como un trámite, no como una bienvenida.
const WELCOME_TEMPLATES = [
  "🏡 **Karpindomo se presenta, Senior.**\nBienvenido <@{memberId}> a la comunidad.\nLa casa queda a su disposición.",
  "🏡 **Karpindomo, mayordomo capincho, al servicio.**\nUn placer recibir a <@{memberId}> en el servidor.\nQue tenga una estancia impecable.",
  "🏡 **Karpindomo cuadra la postura.**\nBienvenido <@{memberId}> a la comunidad Bonafide.\nSe ruega no tocar el timbre tres veces.",
  "🏡 **El mayordomo se endereza la corbata.**\nBienvenido <@{memberId}>.\nKarpindomo tiene el agrado de servirle, Señor.",
  "🏡 **Campanada de bienvenida.**\nBienvenido <@{memberId}> a la comunidad.\nKarpindomo abre la puerta antes del segundo timbre.",
  "🏡 **Se sirve la primera taza.**\nBienvenido <@{memberId}> al servidor.\nKarpindomo la deja en la mesa, todavía caliente.",
  "🏡 **Corneta de recibimiento.**\nBienvenido <@{memberId}> a la comunidad.\nKarpindomo avisa que la corneta sólo se toca al entrar.",
  "🏡 **Silla al lado de la ventana.**\nBienvenido <@{memberId}> a la mesa.\nKarpindomo corrió la silla sin que se note el esfuerzo.",
  "🏡 **Se encendió una vela más.**\nBienvenido <@{memberId}> al salón.\nKarpindomo dice que siempre hay una vela de más.",
  "🏡 **Primera ronda del día.**\nBienvenido <@{memberId}> a la ronda.\nKarpindomo ceba para el nuevo y pregunta después.",
  "🏡 **Suena la música de entrada.**\nSea bienvenido <@{memberId}> a la comunidad.\nKarpindomo dirige con la cuchara, como siempre.",
  "🏡 **Acta de bienvenida.**\nBienvenido <@{memberId}> al registro de la casa.\nKarpindomo firma con una lapicera que no escribe.",
  "🏡 **La primera taza es de la casa.**\nBienvenido <@{memberId}> a la comunidad.\nKarpindomo ya sabe cómo la toma, no hace falta preguntar.",
  "🏡 **Brindis por el recién llegado.**\nBienvenido <@{memberId}> a la comunidad.\nKarpindomo levanta la taza de té y la deja intacta.",
  "🏡 **El recibidor está iluminado.**\nBienvenido <@{memberId}> al servidor.\nKarpindomo bajó las luces para que se vea mejor el ingreso.",
  "🏡 **Karpindomo toma nota.**\nBienvenido <@{memberId}> a la comunidad Bonafide.\nEl mayordomo ya reservó un lugar en la mesa.",
  "🏡 **Timbre de ingreso.**\nBienvenido <@{memberId}> a la comunidad.\nKarpindomo deja constancia de que esta vez sí tocaron.",
  "🏡 **Ya está entre nosotros.**\nBienvenido <@{memberId}> al servidor.\nKarpindomo finge sorpresa, aunque lo tenía anotado.",
  "🏡 **Karpindomo guarda el abrigo.**\nBienvenido <@{memberId}> a la comunidad.\nEl perchero es chico, pero siempre entra uno más.",
  "🏡 **El reloj marcó la llegada.**\nBienvenido <@{memberId}> al servidor.\nKarpindomo no pregunta la hora, sólo la anota.",
  "🏡 **Se abrió el ventanal.**\nBienvenido <@{memberId}> a la comunidad Bonafide.\nKarpindomo deja entrar el aire y después se queja del frío.",
  "🏡 **Karpindomo riega el jardín.**\nBienvenido <@{memberId}> a la comunidad.\nDice que las plantas crecen mejor con gente nueva.",
  "🏡 **Se sumó un libro al estante.**\nBienvenido <@{memberId}> a la biblioteca.\nKarpindomo lo ubica por color, no por título.",
  "🏡 **Crujió el tercer escalón.**\nBienvenido <@{memberId}> a la casa.\nKarpindomo ya sabía que llegaba: ese escalón nunca falla.",
  "🏡 **La mesa está puesta.**\nBienvenido <@{memberId}> a la comunidad.\nKarpindomo sirve un plato más y acomoda las sillas.",
  "🏡 **Karpindomo despliega el mapa.**\nBienvenido <@{memberId}> al servidor.\nAvisa que el tesoro está en el canal de voz.",
  "🏡 **Llegó la carta con el nombre nuevo.**\nBienvenido <@{memberId}> a la comunidad.\nKarpindomo rompió el lacre y no piensa disimularlo.",
  "🏡 **El karpincho asoma la cabeza.**\nBienvenido <@{memberId}> a la comunidad.\nKarpindomo juró que no lo tenía escondido.",
  "🏡 **Se endulzó la bienvenida.**\nBienvenido <@{memberId}> a la comunidad Bonafide.\nKarpindomo puso azúcar de más, como siempre.",
  "🏡 **Huele a algo recién horneado.**\nBienvenido <@{memberId}> a la comunidad.\nKarpindomo dice que es casualidad, pero horneó para dos.",
] as const;

function formatTimerDuration(totalMinutes: number): string {
  const totalSeconds = Math.round(totalMinutes * 60);
  if (totalSeconds < 60) {
    return `${totalSeconds} segundo${totalSeconds === 1 ? "" : "s"}`;
  }

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];
  if (hours > 0) {
    parts.push(`${hours}h`);
  }
  if (minutes > 0) {
    parts.push(`${minutes}m`);
  }
  if (seconds > 0) {
    parts.push(`${seconds}s`);
  }

  return parts.join(" ");
}

function pickRandomTemplateAvoidingLast<T extends string>(
  templates: readonly T[],
  lastIndex?: number,
): { template: T; index: number } {
  if (templates.length === 1) {
    return { template: templates[0], index: 0 };
  }

  const normalizedLastIndex =
    typeof lastIndex === "number" && lastIndex >= 0
      ? lastIndex % templates.length
      : undefined;

  let nextIndex = Math.floor(Math.random() * templates.length);
  if (normalizedLastIndex !== undefined && nextIndex === normalizedLastIndex) {
    nextIndex =
      (nextIndex + 1 + Math.floor(Math.random() * (templates.length - 1))) %
      templates.length;
  }

  return {
    template: templates[nextIndex],
    index: nextIndex,
  };
}

function buildDmReminderMessage(reminder: Reminder): {
  content: string;
  rotationIndex: number;
} {
  const durationText = formatTimerDuration(reminder.minutesFromCreation);
  const next = pickRandomTemplateAvoidingLast(
    TIMER_TEMPLATES,
    reminder.rotationIndex,
  );

  return {
    content: next.template.replace("{duration}", durationText),
    rotationIndex: next.index,
  };
}

function buildWelcomeMessage(memberId: string): string {
  return pickRandom(WELCOME_TEMPLATES).replace("{memberId}", memberId);
}

const LEVEL_UP_TEMPLATES = [
  "🫖 **¡Felicitaciones, Senior!**\n<@{memberId}> alcanzó el rango **{rank}**.\nKarpindomo queda impresionado.",
  "🎩 **Karpindomo saluda el ascenso.**\n<@{memberId}> subió al rango **{rank}**.\nQue siga creciendo la leyenda.",
  "⭐ **Rango subido: {rank}**\n<@{memberId}> sigue escalando.\nKarpindomo aprueba semejante dedicación.",
  "🍵 **Brindis de Karpindomo.**\nPor <@{memberId}>, que llega al rango **{rank}**.\nSalud y más XP.",
  "🛎️ **Atencion:** <@{memberId}> alcanzó el rango **{rank}**.\nEl mayordomo capincho lo celebra.",
  "📈 **Progreso registrado.**\n<@{memberId}> ahora tiene el rango **{rank}**.\nSiga así, que el techo es alto.",
  "🪧 **Anuncio de Karpindomo.**\n<@{memberId}> acaba de llegar al rango **{rank}**.\nEl servidor tiene nuevo talento.",
  "🥂 **Por los logros.**\n<@{memberId}> alcanzó el rango **{rank}**.\nKarpindomo levanta la copa de te.",
  "🎖️ **Honor a quien honor merece.**\n<@{memberId}> se ganó el rango **{rank}**.\nEl mayordomo capincho lo aplaude.",
  "✨ **Brillo en el horizonte.**\n<@{memberId}> llega al rango **{rank}**.\nKarpindomo sonríe con aprobación.",
  "📜 **Acta de Karpindomo.**\nQueda registrado que <@{memberId}> subió al rango **{rank}**.\nEs un placer servirle.",
  "🫖 **La casa se enorgullece.**\n<@{memberId}> alcanzó el rango **{rank}**.\nQue siga el camino del carpincho.",
  "🗝️ **Escalando posiciones.**\n<@{memberId}> desbloqueó el rango **{rank}**.\nKarpindomo custodia sus llaves de la sala VIP.",
  "🌱 **Crecer es el objetivo.**\n<@{memberId}> alcanzó el rango **{rank}**.\nKarpindomo nota el esfuerzo, Senior.",
  "🎩 **Otra vez impresionante.**\n<@{memberId}> sube al rango **{rank}**.\nEl mayordomo ajusta su moño de orgullo.",
  "🏆 **Trofeo al progreso.**\n<@{memberId}> ganó el rango **{rank}**.\nKarpindomo lo coloca en el estante de honor.",
  "☕ **Pausa para celebrar.**\n<@{memberId}> llegó al rango **{rank}**.\nEl te de Karpindomo espera por el festejo.",
  "🪙 **Moneda de Karpindomo:**\n<@{memberId}> alcanzó el rango **{rank}**.\nSiga acumulando, Senior.",
  "🛡️ **Guardianes del rango.**\n<@{memberId}> alcanzó el rango **{rank}**.\nKarpindomo le da la bienvenida al club.",
  "🎖️ **Ascenso de rango.**\n<@{memberId}> llegó al rango **{rank}**.\nKarpindomo lo saluda con honor.",
  "🏅 **Nuevo rango desbloqueado.**\n<@{memberId}> alcanzó el rango **{rank}**.\nEl mayordomo capincho aplaude.",
  "📯 **Toque de corneta.**\n<@{memberId}> asciende al rango **{rank}**.\nKarpindomo rinde tributo.",
  "🦆 **El carpincho aprueba.**\n<@{memberId}> subió de rango: **{rank}**.\nSiga elevando el estándar.",
  "🔔 **Campanadas de Karpindomo.**\n<@{memberId}> alcanzó el rango **{rank}**.\nSe lo festeja como corresponde.",
  "🫖 **Asiento reservado.**\n<@{memberId}> ganó el rango **{rank}**.\nKarpindomo ya le guardó lugar en la mesa.",
  "🧉 **Ronda nueva en la mesa.**\n<@{memberId}> llegó al rango **{rank}**.\nKarpindomo ceba primero para el ascendido.",
  "📦 **Llegó el reconocimiento.**\n<@{memberId}> desbloqueó el rango **{rank}**.\nKarpindomo firma la entrega y pide propina.",
  "🧹 **Karpindomo barrió el camino.**\n<@{memberId}> avanzó al rango **{rank}**.\nEl piso queda limpio para el próximo salto.",
  "🕯️ **Se encendió otra vela.**\n<@{memberId}> alcanzó el rango **{rank}**.\nEl salón brilla un poco más.",
  "🎻 **La orquesta cambia de tono.**\n<@{memberId}> subió al rango **{rank}**.\nKarpindomo dirige con la cuchara.",
  "🧐 **Verificado dos veces.**\n<@{memberId}> tiene el rango **{rank}** desde ahora.\nNo hay error en el registro.",
  "🪄 **Hechizo de progreso.**\n<@{memberId}> pasó al rango **{rank}**.\nKarpindomo no explica cómo funciona el truco.",
  "🚪 **Se abrió otra puerta.**\n<@{memberId}> llegó al rango **{rank}**.\nKarpindomo ya tenía la llave preparada.",
  "🛎️ **Timbre del ascenso.**\n<@{memberId}> alcanzó el rango **{rank}**.\nKarpindomo atiende antes del segundo timbre.",
  "🐹 **El karpincho de la suerte apareció.**\n<@{memberId}> subió al rango **{rank}**.\nKarpindomo no sabe de dónde salió, pero aplaude.",
  "📯 **Corneta desafinada, pero corneta al fin.**\n<@{memberId}> llegó al rango **{rank}**.\nKarpindomo insiste en que fue un do sostenido.",
  "🎩 **Karpindomo felicita.**\n<@{memberId}> alcanzó el rango **{rank}**.\nEl mayordomo no se pierde una subida.",
  "📜 **Acta de ascenso.**\n<@{memberId}> queda en el rango **{rank}**.\nFirmado por Karpindomo, con letra ilegible.",
  "🫖 **Se sirve la taza del ascenso.**\n<@{memberId}> llegó al rango **{rank}**.\nEl mayordomo no escatima en azúcar.",
  "🧐 **Karpindomo verificó dos veces.**\n<@{memberId}> tiene el rango **{rank}**.\nCoincide con el registro y con su memoria, que es más dudosa.",
  "🪑 **Lugar en la cabecera.**\n<@{memberId}> sube al rango **{rank}**.\nKarpindomo corre la silla y disimula el esfuerzo.",
  "🔔 **Campanada del mayordomo.**\n<@{memberId}> alcanzó el rango **{rank}**.\nEl mayordomo toca la campana y después pregunta por qué.",
  "🧉 **Ronda del ascendido.**\n<@{memberId}> llegó al rango **{rank}**.\nKarpindomo ceba y no acepta devoluciones.",
] as const;

let lastLevelUpTemplateIndex: number | undefined;

function buildLevelUpMessage(memberId: string, rankName: string): string {
  const next = pickRandomTemplateAvoidingLast(
    LEVEL_UP_TEMPLATES,
    lastLevelUpTemplateIndex,
  );
  lastLevelUpTemplateIndex = next.index;
  return next.template
    .replace("{memberId}", memberId)
    .replace("{rank}", rankName);
}

// Descenso de rango. La frase del medio es siempre la misma —quién bajó y de qué
// rango a cuál— y el comentario del final va corto: en el ascenso el adorno es
// parte del festejo, acá lo único que hay que entender es qué pasó y por qué.
const LEVEL_DOWN_TEMPLATES = [
  "📉 **Descenso de rango.**\n<@{memberId}> ha descendido de rango **{fromRank}** a **{toRank}**.\nLa inactividad pesa, Senior.",
  "🪫 **El registro no perdona.**\n<@{memberId}> ha descendido de rango **{fromRank}** a **{toRank}**.\nNo fue personal: fue inactividad.",
  "🍂 **Se apagó una vela.**\n<@{memberId}> ha descendido de rango **{fromRank}** a **{toRank}**.\nEl salón queda un poco menos iluminado.",
  "🛎️ **Aviso del mayordomo.**\n<@{memberId}> ha descendido de rango **{fromRank}** a **{toRank}**.\nKarpindomo pregunta si vuelve pronto.",
  "📜 **Acta de descenso.**\n<@{memberId}> ha descendido de rango **{fromRank}** a **{toRank}**.\nFirmado por Karpindomo.",
  "⏳ **El tiempo cobra.**\n<@{memberId}> ha descendido de rango **{fromRank}** a **{toRank}**.\nKarpindomo anota la ausencia en el libro.",
  "🪑 **Se corrió la silla.**\n<@{memberId}> ha descendido de rango **{fromRank}** a **{toRank}**.\nEl lugar sigue reservado por si vuelve.",
  "🎩 **Karpindomo informa.**\n<@{memberId}> ha descendido de rango **{fromRank}** a **{toRank}**.\nSin rencores, pero con registro.",
  "☕ **La taza se enfrió.**\n<@{memberId}> ha descendido de rango **{fromRank}** a **{toRank}**.\nKarpindomo sirve otra por si aparece.",
  "🔔 **Campanada en bajada.**\n<@{memberId}> ha descendido de rango **{fromRank}** a **{toRank}**.\nEl mayordomo no disfruta esta parte.",
  "🕯️ **Menos brillo en el salón.**\n<@{memberId}> ha descendido de rango **{fromRank}** a **{toRank}**.\nLas velas se cuentan solas.",
] as const;

let lastLevelDownTemplateIndex: number | undefined;

// Traduce el NIVEL de un hito al nombre del rol que le corresponde. Los avisos
// del decaimiento guardan el nivel (15, 30, 50) porque es lo que conoce el API;
// el nombre vive en Discord, así que se resuelve acá una sola vez por guild.
// `null` (bajó por debajo del primer rango) queda como "sin rango", y un hito
// cuyo rol ya no existe cae al nivel para no inventar un nombre.
async function createRankLabeler(
  guild: Guild,
): Promise<(level: number | null) => Promise<string>> {
  const xpConfig = await fetchRemoteXpConfig(guild.id).catch(() => null);
  const roles = await guild.roles.fetch().catch(() => null);
  const ruleByLevel = new Map(
    (xpConfig?.levelRoles ?? []).map((rule) => [rule.level, rule.roleId]),
  );
  return async (level) => {
    if (level === null) {
      return "sin rango";
    }
    const roleId = ruleByLevel.get(level);
    const role = roleId ? roles?.get(roleId) : null;
    return role?.name ?? `nivel ${level}`;
  };
}

function buildLevelDownMessage(
  memberId: string,
  fromRank: string,
  toRank: string,
): string {
  const next = pickRandomTemplateAvoidingLast(
    LEVEL_DOWN_TEMPLATES,
    lastLevelDownTemplateIndex,
  );
  lastLevelDownTemplateIndex = next.index;
  return next.template
    .replace("{memberId}", memberId)
    .replace("{fromRank}", fromRank)
    .replace("{toRank}", toRank);
}

// Mensajes directos del decaimiento. Van al miembro, no al canal: es lo único
// que le avisa a tiempo de recuperar la actividad. Sin mención ni firma del
// mayordomo, porque un DM ya es suficientemente serio. Tampoco se dice cuánta
// actividad hace falta: fijar un número chico se lee como "dos mensajes y soy
// inmune".
function buildInactiveDirectMessage(): string {
  return [
    "**Fuiste marcado como miembro inactivo de la comunidad Bonafide.**",
    "",
    "Vas a empezar a perder niveles y XP de forma gradual. El descuento se detiene en cuanto volvés a participar, así que si querés conservar lo que tenés, date una vuelta por el servidor.",
  ].join("\n");
}

function buildExpelWarningDirectMessage(daysLeft: number): string {
  const remaining =
    daysLeft <= 1
      ? "A este ritmo te queda menos de un día de XP"
      : `A este ritmo te quedan unos ${daysLeft} días de XP`;
  return [
    "**Ya casi no te queda XP en la comunidad Bonafide.**",
    "",
    `${remaining}. Si llega a 0, vas a ser expulsado del servidor por inactividad.`,
    "",
    "Todavía estás a tiempo: retomá la actividad y el descuento se frena solo.",
  ].join("\n");
}

async function announceLevelUp(input: {
  guildId: string;
  level: number;
  previousLevel: number;
  userId: string;
}): Promise<void> {
  try {
    const xpConfig = await fetchRemoteXpConfig(input.guildId);
    const crossedRank = (xpConfig.levelRoles ?? [])
      .filter(
        (rule) =>
          rule.roleId &&
          rule.level > input.previousLevel &&
          rule.level <= input.level,
      )
      .sort((left, right) => right.level - left.level)[0];

    if (!crossedRank) {
      return;
    }

    const guild = await client.guilds.fetch(input.guildId).catch(() => null);
    if (!guild) {
      return;
    }

    const guildConfig = await getGuildConfig(input.guildId);
    const channelId = guildConfig.memberLogChannelId;
    if (!channelId) {
      console.log(
        `[discord-bot] <@${input.userId}> subió al hito de nivel ${crossedRank.level} (sin canal de Karpindomo configurado).`,
      );
      return;
    }

    const channel = await guild.channels.fetch(channelId).catch(() => null);
    if (!isSendableTextChannelLike(channel)) {
      return;
    }

    // El aviso nombra el RANGO, no el nivel: el anuncio sale sólo al cruzar un
    // hito con rol, así que "Rango subido: Uncommon" es el dato real; "Nivel
    // subido, 90" obligaba a traducir el número de memoria.
    const roles = await guild.roles.fetch().catch(() => null);
    const rankName =
      roles?.get(crossedRank.roleId)?.name ?? `nivel ${crossedRank.level}`;

    await channel.send(buildLevelUpMessage(input.userId, rankName));
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Failed to announce level up: ${getErrorMessage(error)}`,
    );
  }
}

const REMINDER_POLL_INTERVAL_MS = 30_000;
let reminderPollTimer: NodeJS.Timeout | null = null;
let isProcessingReminderQueue = false;

async function processDueReminders(): Promise<void> {
  if (isProcessingReminderQueue) {
    return;
  }

  isProcessingReminderQueue = true;
  try {
    const dueReminders = await listDueReminders(new Date().toISOString());

    for (const reminder of dueReminders) {
      if (reminder.deliveryType === "dm") {
        const user = await client.users
          .fetch(reminder.createdByUserId)
          .catch(() => null);
        if (!user) {
          continue;
        }

        const reminderMessage = buildDmReminderMessage(reminder);
        const delivered = await user
          .send(reminderMessage.content)
          .then(() => true)
          .catch((error: unknown) => {
            console.error("[discord-bot] Failed to deliver inbox reminder", {
              guildId: reminder.guildId,
              userId: reminder.createdByUserId,
              reminderId: reminder.id,
              error,
            });
            return false;
          });

        if (!delivered) {
          continue;
        }

        if (reminder.repeat) {
          await rescheduleReminder({
            guildId: reminder.guildId,
            reminderId: reminder.id,
            rotationIndex: reminderMessage.rotationIndex,
          });
        } else {
          await markReminderSent(reminder.guildId, reminder.id);
        }
        continue;
      }

      const guild = await client.guilds
        .fetch(reminder.guildId)
        .catch(() => null);
      if (!guild) {
        continue;
      }

      const channel = await guild.channels
        .fetch(reminder.channelId)
        .catch(() => null);
      if (!isSendableTextChannelLike(channel)) {
        continue;
      }

      const roleMention = reminder.roleId ? `<@&${reminder.roleId}> ` : "";
      const content = `${roleMention}⏰ Recordatorio: ${reminder.message}`;

      const delivered = await channel
        .send(content)
        .then(() => true)
        .catch((error: unknown) => {
          console.error("[discord-bot] Failed to deliver reminder", {
            guildId: reminder.guildId,
            channelId: reminder.channelId,
            reminderId: reminder.id,
            error,
          });
          return false;
        });

      if (!delivered) {
        continue;
      }

      if (reminder.repeat) {
        await rescheduleReminder({
          guildId: reminder.guildId,
          reminderId: reminder.id,
        });
      } else {
        await markReminderSent(reminder.guildId, reminder.id);
      }
    }
  } finally {
    isProcessingReminderQueue = false;
  }
}

function startReminderScheduler(): void {
  if (reminderPollTimer) {
    return;
  }

  reminderPollTimer = setInterval(() => {
    void processDueReminders();
  }, REMINDER_POLL_INTERVAL_MS);

  void processDueReminders();
}

async function createDynamicVoiceChannelForMember(newState: {
  guild: {
    id: string;
    channels: {
      cache?: {
        get: (
          channelId: string,
        ) =>
          | {
              name?: string;
              parentId?: string | null;
              position?: number;
              type?: ChannelType;
            }
          | undefined;
        values?: () => IterableIterator<{
          id: string;
          name?: string;
          parentId?: string | null;
          type?: ChannelType;
        }>;
      };
      create: (options: {
        name: string;
        type: ChannelType.GuildVoice;
        parent?: string | null;
        position?: number;
        reason: string;
      }) => Promise<{
        id: string;
        parentId?: string | null;
        setParent?: (
          channelId: string,
          options?: { lockPermissions?: boolean },
        ) => Promise<unknown>;
        setPosition?: (position: number) => Promise<unknown>;
      }>;
      fetch: (channelId: string) => Promise<unknown>;
    };
    members?: {
      cache?: {
        get: (
          memberId: string,
        ) =>
          | { roles: { cache: { has: (roleId: string) => boolean } } }
          | null
          | undefined;
      };
    };
  };
  channelId: string | null;
  channel: {
    parentId?: string | null;
    position?: number;
    isVoiceBased: () => boolean;
  } | null;
  member?: { displayName: string; id: string } | null;
  setChannel: (channelId: string) => Promise<unknown>;
}): Promise<string | null> {
  if (!newState.channelId || !newState.member) {
    return null;
  }

  const guildConfig = await getGuildConfig(newState.guild.id);
  const creatorChannelId = guildConfig.dynamicVoiceCreateChannelId;
  if (!creatorChannelId || newState.channelId !== creatorChannelId) {
    return null;
  }

  const creatorChannel = newState.channel;
  if (!creatorChannel || !creatorChannel.isVoiceBased()) {
    return null;
  }

  const fetchChannel = (channelId: string): Promise<unknown> =>
    newState.guild.channels.fetch(channelId);

  const freshCreator = await fetchChannel(creatorChannelId).catch(() => null);
  const creator = hasRelativePosition(freshCreator)
    ? freshCreator
    : creatorChannel;

  // La categoría se elige en Admin (Admin → Configuraciones). Si está cargada,
  // manda: es la única forma de no equivocarse cuando hay dos categorías con el
  // mismo nombre. Si no, se usa la del canal creador.
  const configuredCategoryId =
    guildConfig.dynamicVoiceCategoryId?.trim() || null;
  if (configuredCategoryId) {
    const belongsToCreator =
      creator.parentId === configuredCategoryId;
    if (!belongsToCreator) {
      console.log(
        `[discord-bot] la categoria configurada (${configuredCategoryId}) no es la del canal creador (${creator.parentId ?? "sin categoria"}); se usa la configurada.`,
      );
    }
  }
  const parentId = configuredCategoryId ?? creator.parentId ?? null;

  // Sin categoría: Discord agrupa los canales sueltos al FINAL de la lista, con
  // un encabezado que parece una categoría y no se puede borrar (no existe como
  // objeto). Si el canal creador está así, la sala hereda lo mismo y no hay
  // forma de ubicarla bajo un encabezado que no es una categoría: hay que mover
  // el canal creador adentro de una.
  if (parentId === null) {
    const creatorName = channelPlacementInfo(creator).name;
    console.warn(
      `[discord-bot] el canal creador "${creatorName ?? creatorChannelId}" NO esta dentro de una categoria: la sala va a quedar en el grupo suelto del final. Movelo dentro de la categoria que corresponda (Configuracion del servidor > Canales, arrastrarlo) y las salas van a aparecer debajo.`,
      { guildId: newState.guild.id, creatorChannelId },
    );
  }

  // La sala se crea SIN parent y SIN posición a propósito, y después se ubica
  // en dos pasos explícitos. Mandar `parent` + `position` en el create no es
  // confiable: en producción la sala terminaba fuera de la categoría, al final
  // de la lista, como un grupo de voz suelto. Con llamadas separadas cada paso
  // se puede verificar.
  const createdChannel = await newState.guild.channels.create({
    name: buildTemporaryVoiceChannelName(newState.member.displayName),
    type: ChannelType.GuildVoice,
    reason: `Dynamic voice room for ${newState.member.id}`,
  });

  // Rol cárcel: se aplica ACÁ, antes de moverlo, porque si no el creador entra
  // a una sala que todavía lo bloquea y el propio VoiceStateUpdate lo expulsa.
  // El allow de miembro deja su sala por encima del deny del rol, y sólo se pone
  // si el creador tiene el rol: si no, no hace falta un permiso de más.
  const jailRoleIds = guildConfig.jailedVoiceRoleIds ?? [];
  if (jailRoleIds.length > 0 && newState.member) {
      const creator =
        newState.guild.members?.cache?.get(newState.member.id) ?? null;
      if (memberHasJailRole(creator, jailRoleIds)) {
        const created = await fetchChannel(createdChannel.id).catch(() => null);
        if (isVoiceChannelLike(created)) {
          const jail = await applyJailToChannel(created, jailRoleIds, {
            ownerId: newState.member.id,
            reason: "Rol cárcel (sala nueva)",
          }).catch(() => ({ failed: [] }));
          if (jail.failed.length > 0) {
            console.warn(
              "[discord-bot] no se pudo aplicar el rol cárcel a una sala nueva",
              {
                guildId: newState.guild.id,
                channelId: createdChannel.id,
                failed: jail.failed,
              },
            );
          }
      }
    }
  }

  // 1) A la categoría del creador.
  if (parentId && hasSetParent(createdChannel)) {
    await createdChannel
      .setParent(parentId, { lockPermissions: false })
      .catch((error: unknown) => {
        console.warn("[discord-bot] no se pudo mover la sala a su categoria", {
          guildId: newState.guild.id,
          channelId: createdChannel.id,
          parentId,
          error: getErrorMessage(error),
        });
      });
  }

  // 2) Justo debajo del creador. Se relee el creador porque pudo moverse
  // mientras se creaba la sala; `position` es el índice dentro de la categoría,
  // que es lo que espera `setPosition`.
  const anchor = await fetchChannel(creatorChannelId).catch(() => null);
  const anchorPosition = hasRelativePosition(anchor)
    ? Math.max(anchor.position, 0)
    : hasRelativePosition(creator)
      ? Math.max(creator.position, 0)
      : 0;
  const targetPosition = anchorPosition + 1;
  if (hasSetPosition(createdChannel)) {
    await createdChannel.setPosition(targetPosition).catch((error: unknown) => {
      console.warn("[discord-bot] no se pudo ubicar la sala bajo el creador", {
        guildId: newState.guild.id,
        channelId: createdChannel.id,
        targetPosition,
        error: getErrorMessage(error),
      });
    });
  }

  // 3) Verificación con datos reales: es lo que dice si quedó donde se pidió.
  const placed = await fetchChannel(createdChannel.id).catch(() => null);
  const finalParentId = hasParentId(placed) ? (placed.parentId ?? null) : null;
  const finalPosition = hasRelativePosition(placed) ? placed.position : null;
  const placementOk = parentId === null || finalParentId === parentId;

  // Con sólo ids es imposible distinguir dos categorías con el mismo nombre, que
  // es justo el caso cuando la sala "aparece en otra categoría": el bot va al
  // padre del canal configurado, y si ese canal está en una copia, la sala
  // también. La comparación ignora emojis y espacios (`Voz🔊` y `Voz 🔊` son la
  // misma para una persona, no para un `===`), así el aviso no se escapa por un
  // emoji distinto.
  const cachedChannels = newState.guild.channels.cache;
  const creatorInfo = channelPlacementInfo(creator);
  const categoryName = parentId
    ? cachedChannels?.get(parentId)?.name
    : undefined;
  const placedCategoryName = finalParentId
    ? cachedChannels?.get(finalParentId)?.name
    : undefined;
  const duplicateCategories: Array<{ id: string; name?: string }> = [];
  if (categoryName && cachedChannels?.values) {
    const target = categoryName.replace(/[^\p{L}\p{N} ]/gu, "").trim().toLowerCase();
    for (const entry of cachedChannels.values()) {
      if (entry.type !== ChannelType.GuildCategory || !entry.name) {
        continue;
      }
      const candidate = entry.name.replace(/[^\p{L}\p{N} ]/gu, "").trim().toLowerCase();
      if (candidate === target) {
        duplicateCategories.push({ id: entry.id, name: entry.name });
      }
    }
  }

  const placementLog = {
    guildId: newState.guild.id,
    channelId: createdChannel.id,
    creatorChannelId,
    creatorChannelName: creatorInfo.name,
    categoria: { id: parentId, nombre: categoryName },
    quedoEn: { id: finalParentId, nombre: placedCategoryName },
    targetPosition,
    finalPosition,
    ok: placementOk,
    categoriasConEseNombre: duplicateCategories.length,
  };
  if (!placementOk) {
    console.warn(
      "[discord-bot] la sala dinamica quedo fuera de su categoria",
      placementLog,
    );
  } else if (duplicateCategories.length > 1) {
    // El aviso incluye qué hay adentro de cada una: así se ve de un vistazo cuál
    // es la vacía que se puede borrar sin perder nada.
    const contentByCategory = duplicateCategories.map((category) => ({
      id: category.id,
      nombre: category.name,
      canales: [...(cachedChannels?.values?.() ?? [])]
        .filter((entry) => entry.parentId === category.id)
        .map((entry) => entry.name ?? entry.id),
    }));
    console.warn(
      `[discord-bot] hay ${duplicateCategories.length} categorias que se llaman parecido: la sala se creo en "${categoryName}" (${parentId}). Si aparece en la otra, borra las salas viejas de esa y despues la categoria, o elegi la categoria a mano en Admin > Configuraciones.`,
      { categorias: contentByCategory, canalCreador: creatorChannelId },
    );
  } else {
    console.log("[discord-bot] sala dinamica creada", placementLog);
  }

  await addTemporaryVoiceChannelId(newState.guild.id, createdChannel.id);

  const moved = await newState
    .setChannel(createdChannel.id)
    .then(() => true)
    .catch(() => false);

  if (moved) {
    return createdChannel.id;
  }

  const channelToDelete = await newState.guild.channels
    .fetch(createdChannel.id)
    .catch(() => null);

  if (hasDeleteMethod(channelToDelete)) {
    await channelToDelete.delete();
  }

  await removeTemporaryVoiceChannelId(newState.guild.id, createdChannel.id);
  return null;
}

async function maybeDeleteTemporaryVoiceChannel(channelState: {
  guild: {
    id: string;
    channels: { fetch: (channelId: string) => Promise<unknown> };
    voiceStates?: {
      cache: {
        filter: (
          predicate: (state: { channelId?: string | null }) => boolean,
        ) => { size: number };
      };
    };
  };
  channelId: string | null;
}): Promise<void> {
  const channelId = channelState.channelId;
  if (!channelId) {
    return;
  }

  const isTemporary = await isTemporaryVoiceChannel(
    channelState.guild.id,
    channelId,
  );
  if (!isTemporary) {
    return;
  }

  const channel = await channelState.guild.channels
    .fetch(channelId)
    .catch(() => null);
  if (!channel) {
    await removeTemporaryVoiceChannelId(channelState.guild.id, channelId);
    return;
  }

  if (!isVoiceBasedChannelLike(channel) || !channel.isVoiceBased()) {
    await removeTemporaryVoiceChannelId(channelState.guild.id, channelId);
    return;
  }

  const connectedMemberCount = countConnectedMembersInChannel(
    channelState.guild.voiceStates ?? null,
    channelId,
  );
  const memberCount = connectedMemberCount ?? channel.members.size;

  if (memberCount > 0) {
    return;
  }

  if (hasDeleteMethod(channel)) {
    // Dos actualizaciones de voz seguidas (la persona sale y el canal queda
    // vacío) pueden pedir el borrado de la misma sala: la segunda llega cuando
    // ya no existe y Discord devuelve 10003. Eso no es un error, es el
    // resultado esperado.
    await channel.delete("Dynamic voice channel empty").catch((error: unknown) => {
      const code = (error as { code?: number }).code;
      if (code !== 10003) {
        console.warn("[discord-bot] Failed to delete dynamic voice channel", {
          guildId: channelState.guild.id,
          channelId,
          error: getErrorMessage(error),
        });
      }
    });
  }

  await removeTemporaryVoiceChannelId(channelState.guild.id, channelId);
}

// Barrido de salas huérfanas al arrancar. Una sala temporal creada antes de un
// cambio de ubicación (o cuyo borrado falló) queda en Discord para siempre y
// desde el cliente parece que el bot "sigue creando salas en el lugar viejo".
// Acá se borran las vacías y se sacan de la lista las que ya no existen.
async function sweepOrphanTemporaryVoiceChannels(guild: Guild): Promise<void> {
  try {
    const config = await getGuildConfig(guild.id);
    const ids = [...(config.temporaryVoiceChannelIds ?? [])];
    if (ids.length === 0) {
      return;
    }

    for (const channelId of ids) {
      await maybeDeleteTemporaryVoiceChannel({ guild, channelId }).catch(
        () => undefined,
      );
    }

    const after = new Set(
      (await getGuildConfig(guild.id)).temporaryVoiceChannelIds ?? [],
    );
    const removed = ids.filter((channelId) => !after.has(channelId)).length;
    if (removed > 0) {
      console.log(
        `[discord-bot] barrido de salas dinamicas: ${removed} de ${ids.length} liberadas (guild ${guild.id})`,
      );
    }
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] no se pudo barrer las salas dinamicas: ${getErrorMessage(error)}`,
    );
  }
}

// Rol cárcel: al arrancar, las salas que ya existían quedan bloqueadas para esos
// roles (las nuevas nacen bloqueadas). Sin esto había que esperar a que cada
// sala se reciclara para que la restricción se aplicara.
async function sweepVoiceJail(guild: Guild): Promise<void> {
  try {
    const config = await getGuildConfig(guild.id);
    const roleIds = config.jailedVoiceRoleIds ?? [];
    const channelIds = config.temporaryVoiceChannelIds ?? [];
    if (roleIds.length === 0 || channelIds.length === 0) {
      return;
    }
    const result = await sweepJailedRooms(guild, roleIds, channelIds);
    console.log(
      `[discord-bot] rol carcel: ${result.blocked} sala/s bloqueadas, ${result.kicked} expulsado/s (guild ${guild.id})`,
      result.failed.length > 0 ? { fallidos: result.failed } : undefined,
    );
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] no se pudo aplicar el rol carcel: ${getErrorMessage(error)}`,
    );
  }
}

const XP_SYNC_POLL_INTERVAL_MS = 30_000;
let xpSyncPollTimer: NodeJS.Timeout | null = null;

async function syncGuildRoles(guildId: string): Promise<void> {
  if (!isRemoteStoreEnabled()) {
    return;
  }

  try {
    const [xpConfig, profiles] = await Promise.all([
      fetchRemoteXpConfig(guildId),
      fetchRemoteXpProfiles(guildId),
    ]);
    const profileByUser = new Map(
      profiles.map((profile) => [profile.userId, profile]),
    );

    const guild = await client.guilds.fetch(guildId).catch(() => null);
    if (!guild) {
      return;
    }

    const me = await guild.members.fetchMe().catch(() => null);
    if (!me?.permissions.has(PermissionFlagsBits.ManageRoles)) {
      console.warn(
        `[discord-bot] Bot lacks ManageRoles permission to sync roles (guild ${guildId}).`,
      );
      return;
    }

    const members = await guild.members.fetch().catch(() => null);
    if (!members) {
      return;
    }

    const botHighestPosition = me.roles.highest.position;
    const allLevelRoleIds = (xpConfig.levelRoles ?? [])
      .map((rule) => rule.roleId)
      .filter(Boolean);

    let synced = 0;
    const nickCounts: Record<NicknameOutcome, number> = {
      error: 0,
      "no-rule": 0,
      rejected: 0,
      unchanged: 0,
      updated: 0,
    };
    for (const member of members.values()) {
      if (member.user.bot) {
        continue;
      }

      const level = profileByUser.get(member.id)?.level ?? 0;

      const outcome = await applyMemberLevelRewards({
        guildId,
        level,
        userId: member.id,
        xpConfig,
      }).catch((): NicknameOutcome => "error");
      nickCounts[outcome] += 1;

      const rolesAboveLevel = allLevelRoleIds.filter((roleId) => {
        const rule = xpConfig.levelRoles?.find(
          (entry) => entry.roleId === roleId,
        );
        if (!rule || rule.level <= level) {
          return false;
        }
        const role = guild.roles.cache.get(roleId);
        if (!role || role.position >= botHighestPosition) {
          return false;
        }
        return member.roles.cache.has(roleId);
      });

      if (rolesAboveLevel.length > 0) {
        // También por la cola: si el miembro está subiendo de nivel justo
        // ahora, no queremos pisarle los roles nuevos.
        await enqueueMemberWrite(guildId, member.id, () =>
          member.roles.remove(rolesAboveLevel, "XP sync: nivel actualizado"),
        ).catch(() => undefined);
      }

      synced += 1;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }

    console.log(
      `[discord-bot] XP sync completed for guild ${guildId}: ${synced} members · nicks ${nickCounts.updated} actualizados, ${nickCounts.unchanged} ya estaban, ${nickCounts.rejected} rechazados por permisos, ${nickCounts["no-rule"]} sin regla con adorno, ${nickCounts.error} con error.`,
    );
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Failed to sync guild roles: ${getErrorMessage(error)}`,
    );
  }
}

// Avisos del decaimiento: el API deja una fila por persona que bajó de rango o
// que se quedó sin XP, y acá se publican en el canal de Karpindomo. Va aparte
// del sync de roles porque el sync es idempotente y corre por otros motivos: si
// anunciara desde ahí, una simple re-sincronización avisaría pérdidas que no
// pasaron.
const DECAY_NOTICE_POLL_INTERVAL_MS = 60_000;
let decayNoticeTimer: NodeJS.Timeout | null = null;
let decayNoticeRunning = false;

async function processDecayNotices(): Promise<void> {
  if (decayNoticeRunning) {
    return;
  }
  decayNoticeRunning = true;
  try {
    for (const guild of client.guilds.cache.values()) {
      let notices: DecayNotice[];
      try {
        notices = await fetchDecayNotices(guild.id);
      } catch (error: unknown) {
        console.warn(
          `[discord-bot] No se pudieron leer los avisos de decaimiento de ${guild.id}: ${getErrorMessage(error)}`,
        );
        continue;
      }
      if (notices.length === 0) {
        continue;
      }

      const guildConfig = await getGuildConfig(guild.id);
      const channelId = guildConfig.memberLogChannelId;
      const channel = channelId
        ? await guild.channels.fetch(channelId).catch(() => null)
        : null;
      // Sin canal, los avisos quedan pendientes: el kick igual se hace, porque
      // depende de la XP y no de poder anunciarlo.
      const sendable = isSendableTextChannelLike(channel) ? channel : null;

      const me = await guild.members.fetchMe().catch(() => null);
      const canKick = Boolean(
        me?.permissions.has(PermissionFlagsBits.KickMembers),
      );
      // El staff nunca se expulsa por inactividad: alguien con permisos puede
      // no haber escrito nunca y el sistema no tiene por qué decidirlo.
      const staffFlags =
        PermissionFlagsBits.Administrator |
        PermissionFlagsBits.BanMembers |
        PermissionFlagsBits.KickMembers |
        PermissionFlagsBits.ManageGuild |
        PermissionFlagsBits.ManageRoles;

      const handled: string[] = [];
      // Nombres de los rangos: el aviso guarda el NIVEL del hito (15, 30, 50),
      // que no le dice nada a nadie. Acá se traduce al nombre del rol que la
      // persona tenía y al que le queda ("Uncommon" → "Common").
      const rankLabel = await createRankLabeler(guild);
      for (const notice of notices) {
        try {
          // Avisos de inactividad: van por mensaje directo al miembro. Al canal
          // van las bajas de rango y las expulsiones, que le sirven al staff.
          if (notice.kind === "inactive" || notice.kind === "expel-warn") {
            const member = await guild.members
              .fetch(notice.userId)
              .catch(() => null);
            if (member) {
              const message =
                notice.kind === "inactive"
                  ? buildInactiveDirectMessage()
                  : buildExpelWarningDirectMessage(notice.daysLeft ?? 0);
              const sent = await member
                .send(message)
                .then(() => true)
                .catch((error) => {
                  console.warn(
                    `[discord-bot] No se pudo avisar por MD a ${notice.userId} en ${guild.id}: ${getErrorMessage(error)}`,
                  );
                  return false;
                });
              if (sent) {
                console.log(
                  `[discord-bot] aviso de ${notice.kind} por MD a ${notice.userId} (${guild.id})`,
                );
              }
            }
          } else if (notice.kind === "expel") {
            const member = await guild.members
              .fetch(notice.userId)
              .catch(() => null);
            const isProtected =
              !member ||
              member.user.bot ||
              guild.ownerId === notice.userId ||
              member.permissions.has(staffFlags) ||
              // Un booster tampoco se expulsa: sostiene el servidor con la
              // suscripción. El API ya lo saltea en el barrido; esto es por si
              // queda un aviso viejo en la cola.
              Boolean(member.premiumSince);
            // El anuncio sale sólo si la expulsión pasó. Antes se publicaba
            // igual, así que alguien que ya no estaba en el servidor dejaba un
            // mensaje de "expulsado" en cada barrido.
            //
            // Y el mensaje del canal NO lo manda este barrido: lo arma el log de
            // salida, que reconoce el kick y usa el molde fijo de la expulsión
            // ("🪦 X fue expulsado por Karpindomo." / "Razón: inactivo (perdió
            // toda la XP)."). Mandar los dos dejaba dos mensajes iguales.
            //
            // La marca se pone ANTES del kick: el evento de salida puede llegar
            // antes de que Discord confirme la expulsión, y el handler necesita
            // encontrarla. Si el kick no se hace, se saca.
            markDecayKick(notice.userId);
            const expelled =
              member && !isProtected && canKick
                ? await member
                    .kick(EXPEL_REASON)
                    .then(() => true)
                    .catch((error) => {
                      console.warn(
                        `[discord-bot] No se pudo expulsar a ${notice.userId} en ${guild.id}: ${getErrorMessage(error)}`,
                      );
                      return false;
                    })
                : false;
            if (expelled) {
              console.log(
                `[discord-bot] ${notice.userId} expulsado de ${guild.id} por quedarse sin XP.`,
              );
            } else {
              decayKicks.delete(notice.userId);
              if (isProtected) {
                console.log(
                  `[discord-bot] ${notice.userId} no se expulsa (staff, booster, owner, bot o ya no está).`,
                );
              } else if (!canKick) {
                console.warn(
                  `[discord-bot] Sin permiso para expulsar en ${guild.id}; ${notice.userId} queda en 0 XP.`,
                );
              }
            }
          } else {
            if (sendable && notice.fromRankLevel !== null) {
              await sendable
                .send(
                  buildLevelDownMessage(
                    notice.userId,
                    await rankLabel(notice.fromRankLevel),
                    await rankLabel(notice.toRankLevel),
                  ),
                )
                .catch(() => null);
            }
          }
          handled.push(notice.id);
        } catch (error: unknown) {
          // Se marca igual: un aviso que falla siempre no puede quedar en bucle.
          console.warn(
            `[discord-bot] Aviso de decaimiento ${notice.id} falló: ${getErrorMessage(error)}`,
          );
          handled.push(notice.id);
        }
      }

      if (handled.length > 0) {
        await markDecayNoticesSent(guild.id, handled).catch(() => undefined);
      }
    }
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Falló el procesamiento de avisos de decaimiento: ${getErrorMessage(error)}`,
    );
  } finally {
    decayNoticeRunning = false;
  }
}

function startDecayNoticeChecker(): void {
  if (decayNoticeTimer) {
    return;
  }
  decayNoticeTimer = setInterval(
    () => void processDecayNotices(),
    DECAY_NOTICE_POLL_INTERVAL_MS,
  );
}

function startXpSyncChecker(): void {  if (xpSyncPollTimer) {
    return;
  }

  xpSyncPollTimer = setInterval(() => {
    void (async () => {
      for (const guild of client.guilds.cache.values()) {
        try {
          const config = await getGuildConfig(guild.id);
          if (!config.xpSyncRequested) {
            continue;
          }

          await setXpSyncRequested(guild.id, false);
          await syncGuildRoles(guild.id);
        } catch (error: unknown) {
          console.warn(
            `[discord-bot] XP sync poll failed for guild ${guild.id}: ${getErrorMessage(error)}`,
          );
        }
      }
    })();
  }, XP_SYNC_POLL_INTERVAL_MS);
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`[discord-bot] Online as ${readyClient.user.tag}`);
  startReminderScheduler();
  startVoiceXpTracker();
  startXpSyncChecker();
  startDecayNoticeChecker();
  startDailyMessagesProcessor(readyClient);
  startBirthdayProcessor(readyClient);
  startEventControlScheduler(readyClient);
  startKarutaWishlistBackfill();
  startGameActivityReporter();
  trackGuildPresencesAtStartup(readyClient);
  for (const guild of readyClient.guilds.cache.values()) {
    void sweepOrphanTemporaryVoiceChannels(guild);
    void sweepVoiceJail(guild);
  }
});

async function handleXpLevelCommand(
  interaction: ChatInputCommandInteraction,
  action: "add" | "remove" | "set" | "reset",
): Promise<void> {
  if (!interaction.inGuild() || !interaction.guildId) {
    await interaction.reply({
      content: "Este comando solo se puede usar dentro de un servidor.",
      ephemeral: true,
    });
    return;
  }

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    await interaction.reply({
      content: "Necesitas el permiso Manage Server para usar este comando.",
      ephemeral: true,
    });
    return;
  }

  if (!isRemoteStoreEnabled()) {
    await interaction.reply({
      content: "El store remoto de XP no está configurado.",
      ephemeral: true,
    });
    return;
  }

  const targetUser = interaction.options.getUser("usuario", true);
  const level =
    action === "reset"
      ? undefined
      : (interaction.options.getInteger(
          action === "set" ? "nivel" : "niveles",
          true,
        ) ?? 0);

  try {
    const result = await setRemoteXpLevel({
      action,
      guildId: interaction.guildId,
      level,
      userId: targetUser.id,
    });

    const actionText: Record<"add" | "remove" | "set" | "reset", string> = {
      add: `Se agregaron ${level} nivel/es a <@${targetUser.id}>. Ahora es nivel ${result.level}.`,
      remove: `Se quitaron ${level} nivel/es a <@${targetUser.id}>. Ahora es nivel ${result.level}.`,
      set: `<@${targetUser.id}> ahora es nivel ${result.level}.`,
      reset: `Se reinició el XP de <@${targetUser.id}>. Quedó en nivel 0.`,
    };

    await interaction.reply({
      content: actionText[action],
      ephemeral: true,
    });
  } catch (error: unknown) {
    await interaction.reply({
      content: `No se pudo actualizar el nivel: ${getErrorMessage(error)}`,
      ephemeral: true,
    });
  }
}

// Fórmula de XP del API: XP total requerida para alcanzar un nivel.
function xpRequiredForLevel(level: number, levelBaseXp: number): number {
  const n = Math.max(1, Math.floor(level));
  return (levelBaseXp * (n * (n + 1))) / 2;
}

// Barra de progreso de XP hacia el siguiente nivel: ▰▰▱▱ 30%
// Devuelve null si no hay datos suficientes. Si está en el nivel máximo,
// la barra queda llena.
function buildXpProgressBar(
  xp: number,
  level: number,
  levelBaseXp: number,
  maxLevel: number,
): string | null {
  if (xp <= 0 || levelBaseXp <= 0) {
    return null;
  }

  const isMax = maxLevel > 0 && level >= maxLevel;
  if (isMax) {
    return "▰▰▰▰▰▰▰▰▰▰ **Nivel máximo**";
  }

  const currentLevelXp = xpRequiredForLevel(level, levelBaseXp);
  const nextLevelXp = xpRequiredForLevel(level + 1, levelBaseXp);
  const span = nextLevelXp - currentLevelXp;
  if (span <= 0) {
    return null;
  }

  const intoLevel = Math.max(0, xp - currentLevelXp);
  const ratio = Math.min(1, intoLevel / span);
  const barTotal = 10;
  const filled = Math.round(ratio * barTotal);
  const bar = "▰".repeat(filled) + "▱".repeat(barTotal - filled);
  const percent = Math.floor(ratio * 100);

  return `${bar} **${percent}%** · ${xp - currentLevelXp} / ${span} XP`;
}

// /profile: muestra el perfil del miembro (el propio por defecto) como
// embed en el canal donde se usa.
async function handleProfileCommand(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  if (!interaction.inGuild() || !interaction.guildId || !interaction.guild) {
    await interaction.reply({
      content: "Este comando solo se puede usar dentro de un servidor.",
      ephemeral: true,
    });
    return;
  }

  const targetUser = interaction.options.getUser("usuario") ?? interaction.user;
  const member = await interaction.guild.members
    .fetch(targetUser.id)
    .catch(() => null);
  if (!member) {
    await interaction.reply({
      content: "No se pudo obtener ese miembro.",
      ephemeral: true,
    });
    return;
  }

  const avatarUrl = member.displayAvatarURL({ size: 256 });

  // El banner a veces no viene en el objeto del miembro que devuelve
  // Discord. Buscamos el user fresco (GET /users/:id) que incluye el
  // banner público si el usuario lo tiene habilitado.
  let bannerUser = member.user;
  try {
    const freshUser = await interaction.client.users.fetch(targetUser.id, {
      force: true,
    });
    if (freshUser.banner) {
      bannerUser = freshUser;
    }
  } catch {
    // Si falla, seguimos con el user que trae el miembro.
  }
  const bannerUrl = bannerUser.bannerURL({ size: 1024 }) ?? null;

  let xpInfo: {
    level: number;
    messageCount: number;
    userId: string;
    voiceMinutes: number;
    xp: number;
  } | null = null;
  let xpConfig: XpConfig | null = null;
  try {
    const profiles = await fetchRemoteXpProfiles(interaction.guildId);
    xpInfo =
      profiles.find((profile) => profile.userId === targetUser.id) ?? null;
  } catch {
    xpInfo = null;
  }
  try {
    xpConfig = await fetchRemoteXpConfig(interaction.guildId);
  } catch {
    xpConfig = null;
  }

  const highestRoleColor = member.roles.highest?.color ?? 0;
  const embedColor =
    highestRoleColor !== 0
      ? highestRoleColor
      : (bannerUser.accentColor ?? 0x6aa8ff);

  const embed = new EmbedBuilder()
    .setAuthor({ name: member.displayName, iconURL: avatarUrl })
    .setColor(embedColor)
    .setThumbnail(avatarUrl);

  if (bannerUrl) {
    embed.setImage(bannerUrl);
  }

  const fields: Array<{ inline: boolean; name: string; value: string }> = [];
  fields.push({
    inline: true,
    name: "Usuario",
    value: `@${member.user.username}`,
  });
  if (member.premiumSince) {
    fields.push({ inline: true, name: "Booster", value: "💎 Sí" });
  }
  if (member.joinedAt) {
    fields.push({
      inline: true,
      name: "Desde",
      value: member.joinedAt.toLocaleDateString("es-AR"),
    });
  }
  if (xpInfo) {
    fields.push({ inline: true, name: "Nivel", value: String(xpInfo.level) });
    fields.push({ inline: true, name: "XP", value: String(xpInfo.xp) });
    fields.push({
      inline: true,
      name: "Mensajes",
      value: String(xpInfo.messageCount),
    });
    const hours = Math.floor(xpInfo.voiceMinutes / 60);
    const minutes = xpInfo.voiceMinutes % 60;
    fields.push({
      inline: true,
      name: "Voz",
      value: hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`,
    });

    const maxLevel = xpConfig?.maxLevel ?? 0;
    const nextLevelTarget =
      maxLevel > 0 ? Math.min(xpInfo.level + 1, maxLevel) : xpInfo.level + 1;
    const progress = buildXpProgressBar(
      xpInfo.xp,
      xpInfo.level,
      xpConfig?.levelBaseXp ?? 100,
      maxLevel,
    );
    if (progress) {
      fields.push({
        inline: false,
        name: `Progreso al nivel ${nextLevelTarget}`,
        value: progress,
      });
    }
  }
  const roles = member.roles.cache
    .filter((role) => role.id !== interaction.guildId)
    .sort((left, right) => right.position - left.position);
  if (roles.size > 0) {
    fields.push({
      inline: false,
      name: "Roles",
      value: roles
        .map((role) => `<@&${role.id}>`)
        .join(" ")
        .slice(0, 1000),
    });
  }
  embed.setFields(fields);

  await interaction.reply({ embeds: [embed] });
}

// Descarga un avatar de Discord y lo devuelve como Buffer (o null si falla).
// Se usa el primer frame del GIF si el avatar es animado (loadImage soporta gif).
async function fetchAvatarBuffer(member: {
  displayAvatarURL: (options: {
    extension: "png" | "gif";
    forceStatic?: boolean;
    size: number;
  }) => string;
}): Promise<Buffer | null> {
  try {
    const hash = (member as { user?: { avatar?: string | null } }).user?.avatar;
    const isAnimated = Boolean(hash?.startsWith("a_"));
    const url = member.displayAvatarURL({
      extension: isAnimated ? "gif" : "png",
      forceStatic: false,
      size: 128,
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok) {
      return null;
    }
    return Buffer.from(await response.arrayBuffer());
  } catch {
    return null;
  }
}

// Registra las fuentes (emoji + texto) en el canvas. En el contenedor
// Linux las rutas típicas son /usr/share/fonts/...; si no existen, canvas
// usa el fallback del sistema (funciona en Windows/macOS).
let fontsRegistered = false;
function registerBannerFonts(): void {
  if (fontsRegistered) {
    return;
  }
  fontsRegistered = true;

  const candidates: Array<{ path: string; name: string }> = [
    {
      path: "/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf",
      name: "Noto Color Emoji",
    },
    {
      path: "/usr/share/fonts/truetype/noto/NotoEmoji-Regular.ttf",
      name: "Noto Emoji",
    },
    {
      path: "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
      name: "DejaVu Sans",
    },
  ];

  for (const candidate of candidates) {
    try {
      GlobalFonts.registerFromPath(candidate.path, candidate.name);
    } catch {
      // Ruta no disponible: el fallback del sistema la cubre.
    }
  }
}

// Construye un banner PNG con el podio (top 3): avatares + nombre + nivel + XP.
// Estilo inspirado en la web (barra de progreso, anillos y nombres por posición).
async function buildPodiumBanner(
  podium: Array<{
    entry: { level: number; messageCount: number; xp: number };
    member: { displayName: string } | null;
  }>,
  levelBaseXp: number,
  maxLevel: number,
): Promise<Buffer | null> {
  if (podium.length === 0) {
    return null;
  }

  registerBannerFonts();

  const medals = ["🥇", "🥈", "🥉"];
  // Colores por posición: oro / plata / bronce (anillos y nombre).
  const ringColors = ["#ffd34d", "#c8d6e5", "#e08a5c"];
  const width = 900;
  const cardWidth = width / 3;
  const cardHeight = 330;

  try {
    const canvas = createCanvas(width, cardHeight);
    const ctx = canvas.getContext("2d");

    // Fondo: degradado con toques de neón (azul → violeta, estilo web).
    const bg = ctx.createLinearGradient(0, 0, width, cardHeight);
    bg.addColorStop(0, "#070d1d");
    bg.addColorStop(0.5, "#0f1330");
    bg.addColorStop(1, "#1a1030");
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, width, cardHeight, 20);
    ctx.fill();

    // Glows radiales decorativos en el fondo.
    const glow1 = ctx.createRadialGradient(
      width * 0.2,
      40,
      0,
      width * 0.2,
      40,
      260,
    );
    glow1.addColorStop(0, "rgba(106,168,255,0.18)");
    glow1.addColorStop(1, "rgba(106,168,255,0)");
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, width, cardHeight);
    const glow2 = ctx.createRadialGradient(
      width * 0.85,
      40,
      0,
      width * 0.85,
      40,
      260,
    );
    glow2.addColorStop(0, "rgba(255,138,92,0.16)");
    glow2.addColorStop(1, "rgba(255,138,92,0)");
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, width, cardHeight);

    // Título (con banda propia arriba, fuera del alcance de los anillos).
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = 'bold 26px "DejaVu Sans", "Noto Color Emoji", sans-serif';
    ctx.fillStyle = "#edf2ff";
    ctx.shadowColor = "rgba(106,168,255,0.7)";
    ctx.shadowBlur = 16;
    ctx.fillText("TOP 3 ranks comunidad", width / 2, 26);
    ctx.shadowBlur = 0;

    // Descargamos los avatares en paralelo.
    const avatarBuffers = await Promise.all(
      podium.map((item) =>
        item.member
          ? fetchAvatarBuffer(item.member as never).catch(() => null)
          : Promise.resolve(null),
      ),
    );
    const avatarImages = await Promise.all(
      avatarBuffers.map((buffer) =>
        buffer ? loadImage(buffer).catch(() => null) : Promise.resolve(null),
      ),
    );

    for (let index = 0; index < podium.length; index += 1) {
      const item = podium[index];
      const cx = cardWidth * index + cardWidth / 2;
      const avatarY = 100;
      const avatarRadius = 42;

      // Tarjeta.
      ctx.fillStyle = "rgba(20,26,44,0.85)";
      roundRect(
        ctx,
        cardWidth * index + 12,
        60,
        cardWidth - 24,
        cardHeight - 70,
        18,
      );
      ctx.fill();
      ctx.strokeStyle = "rgba(133,156,212,0.25)";
      ctx.lineWidth = 1;
      roundRect(
        ctx,
        cardWidth * index + 12,
        60,
        cardWidth - 24,
        cardHeight - 70,
        18,
      );
      ctx.stroke();

      // Medalla.
      ctx.font = "28px sans-serif";
      ctx.fillText(medals[index] ?? "", cx, 74);

      // Anillo de posición alrededor del avatar.
      ctx.beginPath();
      ctx.arc(cx, avatarY, avatarRadius + 6, 0, Math.PI * 2);
      ctx.fillStyle = ringColors[index] ?? "#6aa8ff";
      ctx.shadowColor = ringColors[index] ?? "#6aa8ff";
      ctx.shadowBlur = 18;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Avatar (recortado en círculo).
      const avatarImage = avatarImages[index];
      if (avatarImage) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, avatarY, avatarRadius, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(
          avatarImage,
          cx - avatarRadius,
          avatarY - avatarRadius,
          avatarRadius * 2,
          avatarRadius * 2,
        );
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(cx, avatarY, avatarRadius, 0, Math.PI * 2);
        ctx.fillStyle = "#2a2f42";
        ctx.fill();
      }

      // Nombre con el color de la posición (oro / plata / bronce) + glow.
      const name =
        item.member?.displayName || String(item.entry.xp).slice(0, 8);
      const positionColor = ringColors[index] ?? "#edf2ff";
      ctx.font =
        'bold 21px "DejaVu Sans", "Noto Color Emoji", "Noto Emoji", sans-serif';
      ctx.fillStyle = positionColor;
      ctx.shadowColor = positionColor;
      ctx.shadowBlur = 10;
      ctx.fillText(
        truncateText(ctx, name, cardWidth - 36),
        cx,
        avatarY + avatarRadius + 30,
      );
      ctx.shadowBlur = 0;

      // Nivel y XP.
      ctx.font = "15px sans-serif";
      ctx.fillStyle = "#b2bdd8";
      ctx.fillText(
        `Nivel ${item.entry.level}  ·  ${item.entry.xp} XP`,
        cx,
        avatarY + avatarRadius + 56,
      );

      // Barra de progreso hacia el siguiente nivel.
      drawXpBar(
        ctx,
        item.entry.xp,
        item.entry.level,
        levelBaseXp,
        maxLevel,
        cx - 80,
        avatarY + avatarRadius + 78,
        160,
      );
    }

    return canvas.toBuffer("image/png");
  } catch (error) {
    console.error("[discord-bot] Failed to build podium banner", {
      error: getErrorMessage(error),
    });
    return null;
  }
}

// Dibuja una barra de progreso de XP (hacia el siguiente nivel) en el canvas.
function drawXpBar(
  ctx: SKRSContext2D,
  xp: number,
  level: number,
  levelBaseXp: number,
  maxLevel: number,
  x: number,
  y: number,
  width: number,
): void {
  const height = 8;
  const radius = height / 2;

  // Fondo de la barra.
  ctx.fillStyle = "rgba(133,156,212,0.18)";
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();

  if (xp <= 0 || levelBaseXp <= 0) {
    return;
  }

  const isMax = maxLevel > 0 && level >= maxLevel;
  let ratio = 1;
  if (!isMax) {
    const currentLevelXp = xpRequiredForLevel(level, levelBaseXp);
    const nextLevelXp = xpRequiredForLevel(level + 1, levelBaseXp);
    const span = nextLevelXp - currentLevelXp;
    if (span > 0) {
      ratio = Math.min(1, Math.max(0, (xp - currentLevelXp) / span));
    }
  }

  const fillWidth = Math.max(height, Math.round(width * ratio));
  const fillGradient = ctx.createLinearGradient(x, 0, x + width, 0);
  fillGradient.addColorStop(0, "#6aa8ff");
  fillGradient.addColorStop(1, "#ff8a5c");
  ctx.fillStyle = fillGradient;
  ctx.shadowColor = "rgba(106,168,255,0.6)";
  ctx.shadowBlur = 8;
  roundRect(ctx, x, y, fillWidth, height, radius);
  ctx.fill();
  ctx.shadowBlur = 0;
}

// Dibuja un rectángulo redondeado en el canvas (ruta, sin rellenar).
function roundRect(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Trunca un texto con "…" para que entre en el ancho disponible.
function truncateText(
  ctx: SKRSContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  let truncated = text;
  while (
    truncated.length > 1 &&
    ctx.measureText(`${truncated}…`).width > maxWidth
  ) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}

// /ranking: muestra el top 20 del ranking de XP en Discord. El podio (top 3)
async function handleRankingCommand(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  if (!interaction.inGuild() || !interaction.guildId || !interaction.guild) {
    await interaction.reply({
      content: "Este comando solo se puede usar dentro de un servidor.",
      ephemeral: true,
    });
    return;
  }

  let profiles: Array<{
    level: number;
    messageCount: number;
    userId: string;
    voiceMinutes: number;
    xp: number;
  }> = [];
  try {
    profiles = await fetchRemoteXpProfiles(interaction.guildId);
  } catch (error) {
    await interaction.reply({
      content: `No se pudo obtener el ranking: ${getErrorMessage(error)}`,
      ephemeral: true,
    });
    return;
  }

  if (profiles.length === 0) {
    await interaction.reply({
      content: "Todavía no hay XP registrado en este servidor.",
      ephemeral: true,
    });
    return;
  }

  // Resolvemos los miembros de una vez para tener nick + avatar.
  const members = await interaction.guild.members.fetch().catch(() => null);

  // Config de XP (para la barra de progreso y el color por nivel).
  let xpConfig: XpConfig | null = null;
  try {
    xpConfig = await fetchRemoteXpConfig(interaction.guildId);
  } catch {
    xpConfig = null;
  }

  const sorted = [...profiles].sort((left, right) => right.xp - left.xp);
  const top = sorted.slice(0, 20);

  // Banner del podio (top 3 con avatares) en una sola imagen.
  const podiumPng = await buildPodiumBanner(
    top.slice(0, 3).map((entry) => ({
      entry,
      member: members?.get(entry.userId) ?? null,
    })),
    xpConfig?.levelBaseXp ?? 100,
    xpConfig?.maxLevel ?? 0,
  );

  const embeds: EmbedBuilder[] = [];
  const bannerEmbed = new EmbedBuilder()
    .setColor(0x6aa8ff)
    .setTitle("🏆 Ranking de XP — Top 20");
  if (podiumPng) {
    bannerEmbed.setImage("attachment://podium.png");
    embeds.push(bannerEmbed);
  } else {
    // Fallback: si no se pudo generar el banner, mostramos el podio en texto.
    const medals = ["🥇", "🥈", "🥉"];
    const podiumLines = top.slice(0, 3).map((entry, index) => {
      const member = members?.get(entry.userId);
      const name = member?.displayName || entry.userId;
      return `${medals[index]} **${name}** · Nv ${entry.level} · ${entry.xp} XP`;
    });
    bannerEmbed.setDescription(podiumLines.join("\n"));
    embeds.push(bannerEmbed);
  }

  // Resto (4-20): tabla compacta.
  const restLines = top.slice(3).map((entry, index) => {
    const rank = index + 4;
    const member = members?.get(entry.userId);
    const name = member?.displayName || entry.userId;
    return `${rank}. **${name}** · Nv ${entry.level} · ${entry.xp} XP`;
  });
  if (restLines.length > 0) {
    embeds.push(
      new EmbedBuilder()
        .setColor(0x6aa8ff)
        .setTitle("Resto del top 20")
        .setDescription(restLines.join("\n")),
    );
  }

  // Footer con la posición del que ejecutó el comando.
  const callerProfile = profiles.find(
    (profile) => profile.userId === interaction.user.id,
  );
  if (callerProfile && embeds.length > 0) {
    const callerRank =
      sorted.findIndex((entry) => entry.userId === interaction.user.id) + 1;
    const callerMember = members?.get(interaction.user.id);
    const callerName = callerMember?.displayName || interaction.user.username;
    embeds[embeds.length - 1].setFooter({
      text: `Tu posición: #${callerRank} · ${callerName} · Nv ${callerProfile.level} · ${callerProfile.xp} XP`,
    });
  }

  const files =
    podiumPng && embeds[0]
      ? [new AttachmentBuilder(podiumPng, { name: "podium.png" })]
      : [];
  await interaction.reply({ embeds, files });
}

// Tope de nombres que se listan cuando la sala queda oculta para pocos. Con más
// que esto el mensaje se vuelve un párrafo y el dato útil pasa a ser el rol.
const MAX_NOMBRES_SIN_VER = 8;

// Mensajes del mayordomo de Karpindomo al desperuanizar/reperuanizar una
// sala de voz. {user} se reemplaza con la mención de quien ejecutó el comando.
const BAN_CHANNEL_BUTLER_MESSAGES = [
  "🎩 Acabo de desperuanizar la sala, {user}. Es segura, nadie no deseado entrará.",
  "🗝️ {user} desperuanizó la sala. Los roles desperuanizados ya no podrán verla.",
  "🕯️ Puertas cerradas, señor. {user} dejó esta sala reservada.",
  "🪄 Listo: {user} desperuanizó la sala, ya no es visible para los roles desperuanizados.",
  "🚪 Desperuanizada por {user}. Aquí solo entra quien debe entrar.",
  "🧉 **Se terminó el compartir.**\n{user} desperuanizó la sala.\nEl mate se ceba solo para los que quedan.",
  "🛂 **Control migratorio activo.**\n{user} desperuanizó la sala.\nKarpindomo revisa pasaportes en la puerta.",
  "🫖 **Reserva cerrada por decreto.**\n{user} desperuanizó la sala.\nKarpindomo no discute con el decreto.",
  "🧱 **Sala blindada.**\n{user} desperuanizó la sala.\nLos roles vetados ven la puerta, no el salón.",
  "📜 **Acta de exclusión.**\n{user} desperuanizó la sala.\nKarpindomo anota nombres en una lista que no muestra.",
  "🕶️ **Filtro aplicado.**\n{user} desperuanizó la sala.\nKarpindomo hace como que no ve a los vetados.",
  "🔐 **Zona restringida.**\n{user} desperuanizó la sala.\nSe ruega no insistir con la tarjeta del otro equipo.",
  "🎩 **Karpindomo tomó el control.**\n{user} desperuanizó la sala.\nEl mayordomo no piensa devolver la llave.",
  "🚪 **Puerta con lista.**\n{user} desperuanizó la sala.\nKarpindomo la sostiene abierta solo para los anotados.",
  "🧐 **El mayordomo revisó el pasillo.**\n{user} desperuanizó la sala.\nNo hay nadie de más. Por ahora.",
  "📯 **Aviso de reserva.**\n{user} desperuanizó la sala.\nLos vetados quedan del otro lado del vidrio.",
  "🪑 **Sillas contadas.**\n{user} desperuanizó la sala.\nKarpindomo sabe exactamente cuántas faltan y por qué.",
];

const UNBAN_CHANNEL_BUTLER_MESSAGES = [
  "🎩 {user} reperuanizó la sala. Todos pueden volver a verla.",
  "🔓 Puertas abiertas de nuevo, señor. {user} la volvió a abrir.",
  "🪄 Reperuanizada por {user}: los roles desperuanizados ya pueden ver esta sala.",
  "🗝️ Listo, {user} reperuanizó la sala, vuelve a estar disponible para todos.",
  "🧉 **Vuelve el compartir.**\n{user} reperuanizó la sala.\nKarpindomo alcanza el mate sin hacer preguntas.",
  "🛂 **Se levantó el control.**\n{user} reperuanizó la sala.\nYa no hay que mostrar nada en la puerta.",
  "🌎 **Frontera abierta.**\n{user} reperuanizó la sala.\nKarpindomo guarda el sello y la lista.",
  "🎺 **Se tocó la apertura.**\n{user} reperuanizó la sala.\nVuelven todos, con o sin bandera.",
  "🫖 **Se suman tazas.**\n{user} reperuanizó la sala.\nKarpindomo calcula cuántas faltan.",
  "🕊️ **Tregua firmada.**\n{user} reperuanizó la sala.\nKarpindomo es testigo y no opina.",
  "📯 **Corneta de reapertura.**\n{user} reperuanizó la sala.\nEl salón vuelve a estar para todos.",
  "🎩 **Karpindomo levanta la veda.**\n{user} reperuanizó la sala.\nLa sala vuelve a estar a la vista.",
  "🚪 **Se saca la lista de la puerta.**\n{user} reperuanizó la sala.\nKarpindomo la guarda por si vuelve a hacer falta.",
  "🧐 **Recuento de sillas.**\n{user} reperuanizó la sala.\nFaltan todas, así que hay lugar para todos.",
  "☕ **Se pone otra taza.**\n{user} reperuanizó la sala.\nEl mayordomo calcula de más, como siempre.",
  "📯 **Aviso de puertas abiertas.**\n{user} reperuanizó la sala.\nEl control migratorio cerró por falta de personal.",
];

// /desperuanizar y /reperuanizar: ocultan o revelan una sala de voz
// dinámica a los roles vetados configurados en el panel de admin.
async function handleVoiceBanCommand(
  interaction: ChatInputCommandInteraction,
  ban: boolean,
): Promise<void> {
  if (!interaction.inGuild() || !interaction.guildId || !interaction.guild) {
    await interaction.reply({
      content: "Este comando solo se puede usar dentro de un servidor.",
      ephemeral: true,
    });
    return;
  }

  // Diferimos la respuesta para evitar el timeout de 3s de Discord: la
  // actualización de permisos + rename puede tardar (rate limits del canal)
  // y sin defer la interacción expira con "La aplicación no respondió".
  // Importante: TODO el cuerpo va dentro de try/catch para que SIEMPRE
  // terminemos respondiendo (editReply). Si algo lanza un error sin capturar,
  // la interacción quedaría "pensando…" para siempre.
  await interaction.deferReply();

  try {
    const member = await interaction.guild.members
      .fetch(interaction.user.id)
      .catch(() => null);
    if (!member) {
      await interaction.editReply({
        content: "No pude obtener tu perfil de miembro.",
      });
      return;
    }

    const voiceChannelId = member.voice.channelId ?? null;
    if (!voiceChannelId) {
      await interaction.editReply({
        content: "Tenés que estar en una sala de voz para usar este comando.",
      });
      return;
    }

    const isTemporary = await isTemporaryVoiceChannel(
      interaction.guildId,
      voiceChannelId,
    );
    if (!isTemporary) {
      await interaction.editReply({
        content:
          "🫖 Este comando solo sirve dentro de una sala temporal de Karpindomo, Senior.",
      });
      return;
    }

    const config = await getGuildConfig(interaction.guildId);
    const bannedRoleIds = config.bannedVoiceRoleIds ?? [];
    if (bannedRoleIds.length === 0) {
      await interaction.editReply({
        content:
          "No hay roles vetados configurados. Agregalos en el panel de Admin → Configuración.",
      });
      return;
    }

    const channel = await interaction.guild.channels
      .fetch(voiceChannelId)
      .catch(() => null);
    if (!channel?.isVoiceBased()) {
      await interaction.editReply({
        content: "No pude acceder al canal de voz.",
      });
      return;
    }

    // Lo que salió mal, para poder avisarlo en la respuesta (lo que salió bien
    // no necesita detalle: el resumen es a quién le quedó oculta la sala).
    const fallidos: string[] = [];
    let salteadoEveryone = false;

    if (ban) {
      // Desperuanizar: ocultar el canal a los roles vetados. Serializamos y
      // esperamos entre edits para no disparar rate limits de Discord por
      // canal (limite de overwrites por segundo).
      // La lista de miembros se pide (si falta) para poder nombrar a quién le
      // quedó oculta la sala.
      if (interaction.guild.members.cache.size < interaction.guild.memberCount) {
        await interaction.guild.members.fetch().catch(() => undefined);
      }
      for (const roleId of bannedRoleIds) {
        const role = interaction.guild.roles.cache.get(roleId);
        if (!role) {
          // Un id que ya no es un rol (o de otro servidor): se saltea, no corta
          // el resto. Antes lanzaba y dejaba la mitad de los roles sin ocultar.
          fallidos.push(roleId);
          continue;
        }
        if (role.id === interaction.guild.id) {
          // @everyone ocultaría la sala para TODO el servidor: nunca es lo que
          // se quiere con este comando.
          salteadoEveryone = true;
          continue;
        }
        try {
          // `type` explícito: si el rol no está en cache, discord.js intentaba
          // resolverlo como usuario y tiraba "User nor a Role".
          await channel.permissionOverwrites.edit(
            role.id,
            { ViewChannel: false },
            { reason: `Desperuanizada por ${interaction.user.tag}`, type: OverwriteType.Role },
          );
        } catch (error) {
          console.warn("[discord-bot] no se pudo ocultar la sala a un rol", {
            guildId: interaction.guildId,
            channelId: voiceChannelId,
            roleId: role.id,
            error,
          });
          fallidos.push(role.name);
        }
        await sleep(350);
      }
    } else {
      // Reperuanizar: ELIMINAR el overwrite restrictivo para que el canal
      // vuelva a heredar los permisos del padre (estado original). Editar
      // con ViewChannel:null no siempre revierte bien y dejaba el canal
      // inconsistente.
      for (const roleId of bannedRoleIds) {
        const overwrite = channel.permissionOverwrites.cache.get(roleId);
        if (!overwrite) {
          continue;
        }
        try {
          await channel.permissionOverwrites.delete(
            roleId,
            `Reperuanizada por ${interaction.user.tag}`,
          );
        } catch (error) {
          console.warn("[discord-bot] no se pudo volver a mostrar la sala a un rol", {
            guildId: interaction.guildId,
            channelId: voiceChannelId,
            roleId,
            error,
          });
          fallidos.push(interaction.guild.roles.cache.get(roleId)?.name ?? roleId);
        }
        await sleep(350);
      }
    }

    // Marca la sala en el nombre: la bandera va con el aforo y el candado, y se
    // rearma el nombre entero para no dejar marcas viejas colgadas.
    try {
      const { base, marks } = readVoiceRoomMarks(channel.name);
      const nextName = composeVoiceRoomName(base, {
        ...marks,
        hidden: ban,
      });
      if (nextName !== channel.name) {
        await channel.setName(nextName);
      }
    } catch (error) {
      console.error("[discord-bot] Failed to rename channel", {
        guildId: interaction.guildId,
        channelId: voiceChannelId,
        error,
      });
    }

    const messages = ban
      ? BAN_CHANNEL_BUTLER_MESSAGES
      : UNBAN_CHANNEL_BUTLER_MESSAGES;
    const template = pickRandom(messages);
    // Quiénes NO ven la sala después del cambio: los nombres. Es lo único que
    // hace falta saber al ejecutar el comando ("a quién dejé afuera"), y se
    // calcula con la cache de miembros, sin llamadas extra a la API.
    const miembros = [...interaction.guild.members.cache.values()];
    const puedenVer = (miembro: GuildMember): boolean =>
      channel
        .permissionsFor(miembro)
        ?.has(PermissionFlagsBits.ViewChannel) ?? false;
    // Los bots no entran en la lista de nombres: a nadie le sirve leer que
    // Karpindomo no puede ver la sala.
    const sinVer = miembros
      .filter((miembro) => !miembro.user.bot && !puedenVer(miembro))
      .map((miembro) => miembro.displayName || miembro.user.username);

    // Detalle de lo que se hizo. Un solo dato útil más los avisos de lo que
    // salió mal: antes también listaba los roles con su cantidad de miembros y
    // el total de "la ven 81 de 82", que era ruido para el uso real.
    const detalle: string[] = [];
    const nombres = (lista: string[]): string =>
      lista.length <= MAX_NOMBRES_SIN_VER
        ? lista.join(", ")
        : `${lista.length} personas (son muchas para listarlas: revisá los roles vetados)`;
    if (ban && sinVer.length > 0) {
      detalle.push(`Oculta para: ${nombres(sinVer)}.`);
    } else if (!ban && sinVer.length > 0) {
      // Después de reperuanizar todavía hay gente sin ver: no es lo esperado, y
      // el dato sirve para encontrarlo (suele ser la categoría, ver abajo).
      detalle.push(`Sigue sin poder verla: ${nombres(sinVer)}.`);
    }
    if (fallidos.length > 0) {
      detalle.push(
        `No se pudo con ${fallidos.join(", ")} (revisá que el bot esté por encima de esos roles).`,
      );
    }
    if (salteadoEveryone) {
      detalle.push(
        "@everyone está en la lista y se ignoró: ocultaría la sala a todo el servidor.",
      );
    }
    // Si la sala (o su categoría) ya oculta @everyone, mucha gente no la ve por
    // eso y no por los roles vetados: es la otra causa de "se ocultó de más".
    const everyoneCanSee =
      channel
        .permissionsFor(interaction.guild.roles.everyone)
        ?.has(PermissionFlagsBits.ViewChannel) ?? true;
    if (!everyoneCanSee) {
      detalle.push(
        "⚠️ La sala (o su categoría) ya oculta @everyone: quien no tenga un permiso explícito no la ve, y este comando no cambia eso.",
      );
    }
    await interaction.editReply({
      content: [template.replace("{user}", interaction.user.toString()), ...detalle].join(
        "\n",
      ),
    });
  } catch (error) {
    console.error(
      "[discord-bot] handleVoiceBanCommand failed (respondiendo de todos modos)",
      {
        guildId: interaction.guildId,
        error,
      },
    );
    await interaction
      .editReply({
        content:
          "Ocurrió un error al actualizar la sala. Revisá que el bot tenga permiso de Gestionar Canales y volvé a intentar.",
      })
      .catch(() => {
        // Si ni siquiera podemos editar la respuesta, no queda nada por hacer.
      });
  }
}

// Mensajes del mayordomo de Karpindomo al trancar/destrancar una sala.
const LOCK_CHANNEL_BUTLER_MESSAGES = [
  "🔒 Sala trancada, {user}. Nadie más va a poder entrar.",
  "🗝️ {user} trancó la sala. Los que ya están adentro se quedan, nadie más entra.",
  "🚪 Puerta con llave, señor. {user} dejó esta sala trancada.",
  "🎩 **Karpindomo giró la llave.**\n{user} trancó la sala.\nLos de adentro se quedan; los de afuera se resignan.",
  "🛡️ **Sala en modo fortaleza.**\n{user} la trancó.\nKarpindomo vigila el pasillo con una escoba.",
  "🕯️ **Se apagó el cartel de entrada.**\n{user} trancó la sala.\nKarpindomo atiende por la ventanilla.",
  "🧱 **Se levantó el muro.**\n{user} trancó la sala.\nKarpindomo trajo los ladrillos sin hacer ruido.",
  "🫖 **Reserva privada, señor.**\n{user} trancó la sala.\nKarpindomo ya sirvió las tazas contadas.",
  "🔐 **Cerradura puesta.**\n{user} trancó la sala.\nKarpindomo guarda la copia de la llave donde no la encuentra.",
  "📜 **Acta de clausura.**\n{user} trancó la sala.\nQueda prohibido golpear la puerta con excusas.",
  "🎩 **Karpindomo giró la llave.**\n{user} trancó la sala.\nLa sala queda cerrada por dentro.",
  "🧐 **El mayordomo cuenta las sillas.**\n{user} trancó la sala.\nLas que sobran quedan prolijamente apiladas.",
  "🪑 **Aforo completo.**\n{user} trancó la sala.\nKarpindomo deja la puerta con un cartel que nadie lee.",
  "🛎️ **Timbre desconectado.**\n{user} trancó la sala.\nKarpindomo atiende igual, por costumbre.",
];

const UNLOCK_CHANNEL_BUTLER_MESSAGES = [
  "🔓 Sala destrancada, {user}. Ya puede entrar cualquiera.",
  "🗝️ {user} destrancó la sala. Vuelve a estar abierta para todos.",
  "🚪 Puerta abierta de nuevo, señor. {user} la destrancó.",
  "🎩 **Karpindomo abrió de par en par.**\n{user} destrancó la sala.\nPasá, que se enfría el té.",
  "🪄 **Cerrojo afuera.**\n{user} destrancó la sala.\nKarpindomo barrió las migas de la entrada.",
  "🌟 **Cartel de abierto.**\n{user} destrancó la sala.\nKarpindomo puso la alfombra buena.",
  "🧉 **Vuelve la ronda.**\n{user} destrancó la sala.\nKarpindomo ceba para todos otra vez.",
  "🫖 **Se levantó la reserva.**\n{user} destrancó la sala.\nKarpindomo suma tazas a la mesa.",
  "📯 **Corneta de apertura.**\n{user} destrancó la sala.\nYa no hace falta golpear la puerta.",
  "🚪 **Sin llave, sin drama.**\n{user} destrancó la sala.\nKarpindomo guarda el manojo y no pregunta.",
  "🎩 **Karpindomo abrió la puerta.**\n{user} destrancó la sala.\nYa se puede volver a entrar.",
  "🧐 **Recuento de invitados.**\n{user} destrancó la sala.\nKarpindomo pone una taza de más, por si acaso.",
  "☕ **Se vuelve a servir.**\n{user} destrancó la sala.\nEl mayordomo calienta el agua sin que nadie se lo pida.",
  "📜 **Acta de reapertura.**\n{user} destrancó la sala.\nFirmada por quien corresponda, que no es Karpindomo.",
];

// Mensajes del mayordomo al cambiar el aforo de una sala. Dos repertorios
// porque la frase con número y la de "sin límite" no comparten estructura.
const LIMIT_CHANNEL_BUTLER_MESSAGES = [
  "🪑 Aforo puesto: entran {limit}, {user}.",
  "🎫 {user} fijó el aforo en {limit}. Karpindomo cuenta las sillas antes de abrir.",
  "🚪 Entran {limit}, señor. {user} dejó el número escrito en la puerta.",
  "🎩 **Karpindomo ajustó el aforo.**\n{user} dejó la sala en {limit}.\nEl que llegue tarde se queda con la oreja pegada a la puerta.",
  "🧐 **Recuento de tazas.**\n{user} puso el límite en {limit}.\nKarpindomo sirve exactamente esas.",
  "📋 **Lista de invitados cerrada.**\n{user} fijó {limit} lugares.\nEl mayordomo no discute con la lista.",
  "🪑 **Sillas contadas.**\n{user} puso {limit}.\nLas demás quedaron apiladas contra la pared.",
  "🔢 **Número en el cartel.**\n{user} dejó el aforo en {limit}.\nKarpindomo lo escribió con letra prolija.",
  "🧉 **Ronda medida.**\n{user} fijó {limit}.\nEl mayordomo ceba sólo hasta ese número.",
  "🎩 **Karpindomo cuenta hasta {limit}.**\n{user} puso el aforo.\nEl número queda anotado en la puerta.",
  "🛎️ **Aforo nuevo.**\n{user} dejó {limit} lugares.\nKarpindomo ya sabe a quién no le toca.",
  "🗝️ **Sala medida.**\n{user} puso el límite en {limit}.\nKarpindomo cierra cuando el número se llena.",
];

const LIMIT_CLEARED_BUTLER_MESSAGES = [
  "🔓 Aforo liberado, {user}. Entra quien quiera.",
  "🪑 {user} sacó el límite de la sala. Karpindomo desapila las sillas.",
  "🎩 **Se terminó el aforo.**\n{user} dejó la sala sin límite.\nKarpindomo abre la puerta de par en par.",
  "🧉 **Ronda sin número fijo.**\n{user} quitó el límite.\nEl mayordomo ceba hasta que se acabe el agua.",
  "🎫 **Sin lista de invitados.**\n{user} liberó el aforo.\nKarpindomo guarda la lista para otra ocasión.",
  "🛎️ **Vuelve a entrar cualquiera.**\n{user} sacó el límite.\nKarpindomo corre las sillas de nuevo.",
];

// /lock y /unlock: trancan o destrancan una sala de voz dinámica para
// @everyone (a diferencia de /desperuanizar, que solo oculta a roles
// vetados). Quienes ya están adentro se quedan; nadie nuevo puede entrar.
async function handleVoiceLockCommand(
  interaction: ChatInputCommandInteraction,
  lock: boolean,
): Promise<void> {
  if (!interaction.inGuild() || !interaction.guildId || !interaction.guild) {
    await interaction.reply({
      content: "Este comando solo se puede usar dentro de un servidor.",
      ephemeral: true,
    });
    return;
  }

  // Ver el comentario equivalente en handleVoiceBanCommand: deferimos para
  // evitar el timeout de 3s y todo el cuerpo va en try/catch para siempre
  // terminar respondiendo.
  await interaction.deferReply();

  try {
    const member = await interaction.guild.members
      .fetch(interaction.user.id)
      .catch(() => null);
    if (!member) {
      await interaction.editReply({
        content: "No pude obtener tu perfil de miembro.",
      });
      return;
    }

    const voiceChannelId = member.voice.channelId ?? null;
    if (!voiceChannelId) {
      await interaction.editReply({
        content: "Tenés que estar en una sala de voz para usar este comando.",
      });
      return;
    }

    const isTemporary = await isTemporaryVoiceChannel(
      interaction.guildId,
      voiceChannelId,
    );
    if (!isTemporary) {
      await interaction.editReply({
        content:
          "Este comando solo funciona en salas de voz dinámicas creadas por Karpindomo.",
      });
      return;
    }

    const channel = await interaction.guild.channels
      .fetch(voiceChannelId)
      .catch(() => null);
    if (!channel?.isVoiceBased()) {
      await interaction.editReply({
        content: "No pude acceder al canal de voz.",
      });
      return;
    }

    const everyoneRoleId = interaction.guild.roles.everyone.id;
    let clearedLimit = 0;
    if (lock) {
      await channel.permissionOverwrites.edit(everyoneRoleId, {
        Connect: false,
      });
    } else {
      const overwrite = channel.permissionOverwrites.cache.get(everyoneRoleId);
      if (overwrite) {
        await channel.permissionOverwrites.delete(everyoneRoleId);
      }
      // Destrancar saca también el aforo: si la sala estaba limitada, el
      // candado no se levanta del todo hasta liberar los lugares.
      clearedLimit = channel.userLimit;
      if (clearedLimit > 0) {
        await channel.setUserLimit(0);
      }
    }

    // Marca la sala en el nombre: el candado va último y el aforo se cae con el
    // unlock (la sala volvió a estar abierta del todo).
    try {
      const { base, marks } = readVoiceRoomMarks(channel.name);
      const nextName = composeVoiceRoomName(base, {
        ...marks,
        limit: lock ? channel.userLimit : 0,
        locked: lock,
      });
      if (nextName !== channel.name) {
        await channel.setName(nextName);
      }
    } catch (error) {
      console.error("[discord-bot] Failed to rename channel", {
        guildId: interaction.guildId,
        channelId: voiceChannelId,
        error,
      });
    }

    const messages = lock
      ? LOCK_CHANNEL_BUTLER_MESSAGES
      : UNLOCK_CHANNEL_BUTLER_MESSAGES;
    const template = pickRandom(messages);
    const content = template.replace("{user}", interaction.user.toString());
    await interaction.editReply({
      content:
        clearedLimit > 0
          ? `${content}\n-# Aforo libre de nuevo: la sala quedó sin límite.`
          : content,
    });
  } catch (error) {
    console.error(
      "[discord-bot] handleVoiceLockCommand failed (respondiendo de todos modos)",
      {
        guildId: interaction.guildId,
        error,
      },
    );
    await interaction
      .editReply({
        content:
          "Ocurrió un error al actualizar la sala. Revisá que el bot tenga permiso de Gestionar Canales y volvé a intentar.",
      })
      .catch(() => {
        // Si ni siquiera podemos editar la respuesta, no queda nada por hacer.
      });
  }
}

// /limit: fija el aforo de la sala dinámica (0 = sin límite). Discord corta la
// entrada cuando se llena; a los que ya están adentro no los mueve.
async function handleVoiceLimitCommand(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  if (!interaction.inGuild() || !interaction.guildId || !interaction.guild) {
    await interaction.reply({
      content: "Este comando solo se puede usar dentro de un servidor.",
      ephemeral: true,
    });
    return;
  }

  // Mismo motivo que en handleVoiceLockCommand: deferimos para no pegarle al
  // timeout de 3s y respondemos siempre, incluso en el catch.
  await interaction.deferReply();

  try {
    const member = await interaction.guild.members
      .fetch(interaction.user.id)
      .catch(() => null);
    if (!member) {
      await interaction.editReply({
        content: "No pude obtener tu perfil de miembro.",
      });
      return;
    }

    const voiceChannelId = member.voice.channelId ?? null;
    if (!voiceChannelId) {
      await interaction.editReply({
        content: "Tenés que estar en una sala de voz para usar este comando.",
      });
      return;
    }

    const isTemporary = await isTemporaryVoiceChannel(
      interaction.guildId,
      voiceChannelId,
    );
    if (!isTemporary) {
      await interaction.editReply({
        content:
          "Este comando solo funciona en salas de voz dinámicas creadas por Karpindomo.",
      });
      return;
    }

    const channel = await interaction.guild.channels
      .fetch(voiceChannelId)
      .catch(() => null);
    if (!channel?.isVoiceBased()) {
      await interaction.editReply({
        content: "No pude acceder al canal de voz.",
      });
      return;
    }

    const limit = interaction.options.getInteger("cantidad", true);
    const inside = channel.members.size;
    await channel.setUserLimit(limit);

    // El aforo también va en el nombre, con un emoji por dígito (2️⃣, 1️⃣2️⃣).
    try {
      const { base, marks } = readVoiceRoomMarks(channel.name);
      const nextName = composeVoiceRoomName(base, { ...marks, limit });
      if (nextName !== channel.name) {
        await channel.setName(nextName);
      }
    } catch (error) {
      console.error("[discord-bot] Failed to rename channel", {
        guildId: interaction.guildId,
        channelId: voiceChannelId,
        error,
      });
    }

    const template = pickRandom(
      limit === 0
        ? LIMIT_CLEARED_BUTLER_MESSAGES
        : LIMIT_CHANNEL_BUTLER_MESSAGES,
    );
    const content = template
      .replace("{user}", interaction.user.toString())
      .replace("{limit}", String(limit));

    // Bajar el aforo por debajo de la gente que ya está adentro no expulsa a
    // nadie: Discord sólo deja de admitir nuevos. Sin el aviso, parece roto.
    const overbooked =
      limit > 0 && inside > limit
        ? `\n-# Ya hay ${inside} adentro: nadie sale, pero no entra nadie más.`
        : "";

    await interaction.editReply({ content: `${content}${overbooked}` });
  } catch (error) {
    console.error(
      "[discord-bot] handleVoiceLimitCommand failed (respondiendo de todos modos)",
      {
        guildId: interaction.guildId,
        error,
      },
    );
    await interaction
      .editReply({
        content:
          "Ocurrió un error al cambiar el límite de la sala. Revisá que el bot tenga permiso de Gestionar Canales y volvé a intentar.",
      })
      .catch(() => {
        // Si ni siquiera podemos editar la respuesta, no queda nada por hacer.
      });
  }
}

client.on(Events.InteractionCreate, async (interaction) => {
  // Botones/selects de inscripción a eventos (embed del Módulo X).
  if (
    (interaction.isButton() || interaction.isStringSelectMenu()) &&
    interaction.customId.startsWith("eventsign:")
  ) {
    await handleEventSignupInteraction(interaction).catch((error) => {
      console.error("[event-signup] error al procesar interacción", error);
    });
    return;
  }

  // Modal para poner/editar el personaje de una inscripción (Módulo X).
  if (
    interaction.isModalSubmit() &&
    interaction.customId.startsWith("eventsign:")
  ) {
    await handleEventSignupCharacterSubmit(interaction).catch((error) => {
      console.error("[event-signup] error al procesar modal", error);
    });
    return;
  }

  if (interaction.isButton()) {
    // Botones del player de música (estilo Rythm).
    if (interaction.customId.startsWith("music:")) {
      if (env.MUSIC_DISABLED) {
        await interaction
          .reply({
            content: musicDisabledMessage(interaction.guild),
            ephemeral: true,
          })
          .catch(() => undefined);
        return;
      }
      await handleMusicButton(interaction);
    }
    return;
  }

  if (!interaction.isChatInputCommand()) {
    return;
  }

  if (interaction.commandName === "memberstats") {
    if (!interaction.inGuild() || !interaction.guildId || !interaction.guild) {
      await interaction.reply({
        content: "Este comando solo se puede usar dentro de un servidor.",
        ephemeral: true,
      });
      return;
    }

    const members = await interaction.guild.members.fetch().catch(() => null);
    if (!members) {
      await interaction.reply({
        content: "No pude obtener los miembros del servidor.",
        ephemeral: true,
      });
      return;
    }

    const total = members.size;
    const isPublic = interaction.options.getBoolean("publico") ?? false;
    let connected = 0;
    let offline = 0;

    for (const member of members.values()) {
      const status = member.presence?.status ?? "offline";
      if (status === "offline" || status === "invisible") {
        offline += 1;
      } else {
        connected += 1;
      }
    }

    await interaction.reply({
      content: [
        "Estadisticas de miembros:",
        `Total: ${total}`,
        `Conectados (online/idle/dnd): ${connected}`,
        `Offline/invisible: ${offline}`,
      ].join("\n"),
      ephemeral: !isPublic,
    });
    return;
  }

  if (interaction.commandName === "rolstats") {
    if (!interaction.inGuild() || !interaction.guildId || !interaction.guild) {
      await interaction.reply({
        content: "Este comando solo se puede usar dentro de un servidor.",
        ephemeral: true,
      });
      return;
    }

    const role = interaction.options.getRole("rol", true);
    const shouldListMembers = interaction.options.getBoolean("listar") ?? false;
    const isPublic = interaction.options.getBoolean("publico") ?? false;

    await interaction.guild.members.fetch().catch(() => null);

    const guildRole = interaction.guild.roles.cache.get(role.id);
    if (!guildRole) {
      await interaction.reply({
        content: "No pude resolver ese rol en este servidor.",
        ephemeral: true,
      });
      return;
    }

    const roleMembers = guildRole.members.map((member) => ({
      displayName: member.displayName,
      id: member.id,
    }));
    const count = roleMembers.length;

    if (!shouldListMembers) {
      await interaction.reply({
        content: `El rol <@&${guildRole.id}> tiene ${count} miembro/s.`,
        ephemeral: !isPublic,
      });
      return;
    }

    const limitedMembers = roleMembers.slice(0, 40);
    const header = `El rol <@&${guildRole.id}> tiene ${count} miembro/s.`;
    const memberLines = limitedMembers.map(
      (memberInfo, index) =>
        `${index + 1}. ${memberInfo.displayName} (<@${memberInfo.id}>)`,
    );
    const truncatedText =
      count > limitedMembers.length
        ? `\n... y ${count - limitedMembers.length} mas.`
        : "";

    await interaction.reply({
      content: `${header}\n${memberLines.join("\n")}${truncatedText}`,
      ephemeral: !isPublic,
    });
    return;
  }

  if (interaction.commandName === "listtimers") {
    if (!interaction.inGuild() || !interaction.guildId) {
      await interaction.reply({
        content: "Este comando solo se puede usar dentro de un servidor.",
        ephemeral: true,
      });
      return;
    }

    const reminders = await listGuildReminders(interaction.guildId);
    const pending = reminders.filter((entry) => !entry.sentAt);

    if (pending.length === 0) {
      await interaction.reply({
        content: "No hay timers pendientes.",
        ephemeral: true,
      });
      return;
    }

    const lines = pending.slice(0, 20).map((entry) => {
      const durationText = formatTimerDuration(entry.minutesFromCreation);
      const dueUnix = Math.floor(new Date(entry.dueAt).getTime() / 1000);
      const repeatText = entry.repeat ? " (repite)" : "";
      return `\`${entry.id}\` | ${durationText}${repeatText} | <@${entry.createdByUserId}> | falta <t:${dueUnix}:R>`;
    });

    await interaction.reply({
      content: ["Timers pendientes:", ...lines].join("\n"),
      ephemeral: true,
    });
    return;
  }

  if (interaction.commandName === "canceltimer") {
    if (!interaction.inGuild() || !interaction.guildId) {
      await interaction.reply({
        content: "Este comando solo se puede usar dentro de un servidor.",
        ephemeral: true,
      });
      return;
    }

    if (!interaction.memberPermissions?.has("ManageGuild")) {
      await interaction.reply({
        content: "Necesitas el permiso Manage Server para usar este comando.",
        ephemeral: true,
      });
      return;
    }

    const timerId = interaction.options.getString("id", true).trim();
    const removed = await cancelReminder(interaction.guildId, timerId);

    await interaction.reply({
      content: removed
        ? `Timer ${timerId} cancelado.`
        : "No existe un timer con ese ID.",
      ephemeral: true,
    });
    return;
  }

  if (interaction.commandName === "removetimer") {
    if (!interaction.inGuild() || !interaction.guildId) {
      await interaction.reply({
        content: "Este comando solo se puede usar dentro de un servidor.",
        ephemeral: true,
      });
      return;
    }

    const removedCount = await removeUserReminders({
      guildId: interaction.guildId,
      userId: interaction.user.id,
    });

    await interaction.reply({
      content:
        removedCount === 0
          ? "No tienes timers pendientes para eliminar."
          : removedCount === 1
            ? "Se elimino 1 timer tuyo."
            : `Se eliminaron ${removedCount} timers tuyos.`,
      ephemeral: true,
    });
    return;
  }

  if (interaction.commandName === "settimer") {
    if (!interaction.inGuild() || !interaction.guildId) {
      await interaction.reply({
        content: "Este comando solo se puede usar dentro de un servidor.",
        ephemeral: true,
      });
      return;
    }

    const seconds = interaction.options.getInteger("segundos") ?? 0;
    const minutes = interaction.options.getInteger("minutos") ?? 0;
    const hours = interaction.options.getInteger("horas") ?? 0;
    const repeat = interaction.options.getBoolean("repetir") ?? false;

    const totalSeconds = seconds + minutes * 60 + hours * 3600;
    if (totalSeconds < 1 || totalSeconds > 604_800) {
      await interaction.reply({
        content:
          "Indicá un tiempo entre 1 segundo y 7 días (podés combinar segundos, minutos y horas).",
        ephemeral: true,
      });
      return;
    }

    const durationText = formatTimerDuration(totalSeconds / 60);
    const template = pickRandom(TIMER_TEMPLATES);
    const reminderMessage = template.replace("{duration}", durationText);

    await createReminder({
      guildId: interaction.guildId,
      channelId: interaction.channelId,
      createdByUserId: interaction.user.id,
      deliveryType: "dm",
      reminderKind: "custom",
      repeat,
      message: reminderMessage,
      minutesFromCreation: totalSeconds / 60,
    });

    const dueUnix = Math.floor((Date.now() + totalSeconds * 1000) / 1000);
    const repeatText = repeat ? " Este timer se repetira automaticamente." : "";
    const timerReplies = [
      `Timer creado. Karpindomo te avisara por DM <t:${dueUnix}:R>.${repeatText}`,
      `🫖 Anotado, Senior. Karpindomo golpeara su puerta <t:${dueUnix}:R>.${repeatText}`,
      `🎩 Reloj en marcha. El aviso llega por DM <t:${dueUnix}:R>.${repeatText}`,
      `📜 Acta de timer firmada. Le escribo <t:${dueUnix}:R>.${repeatText}`,
      `⏳ Karpindomo ya tiene el reloj de arena dado vuelta: aviso <t:${dueUnix}:R>.${repeatText}`,
      `🔔 Queda agendado. Su DM llega <t:${dueUnix}:R>.${repeatText}`,
      `🧐 Karpindomo tomó nota. Aviso <t:${dueUnix}:R>.${repeatText}`,
      `🕰️ El mayordomo puso la alarma. Le toca la puerta <t:${dueUnix}:R>.${repeatText}`,
      `🪄 Magia de relojeria aplicada: aviso <t:${dueUnix}:R>.${repeatText}`,
      `📯 Corneta programada, Senior. Suena <t:${dueUnix}:R>.${repeatText}`,
      `🍵 Puesto el te al fuego. Aviso <t:${dueUnix}:R>.${repeatText}`,
    ];
    await interaction.reply({
      content: pickRandom(timerReplies),
      ephemeral: true,
    });
    return;
  }

  if (
    interaction.commandName === "addlvl" ||
    interaction.commandName === "removelvl" ||
    interaction.commandName === "setlvl" ||
    interaction.commandName === "resetlvl"
  ) {
    const action: "add" | "remove" | "set" | "reset" =
      interaction.commandName === "addlvl"
        ? "add"
        : interaction.commandName === "removelvl"
          ? "remove"
          : interaction.commandName === "setlvl"
            ? "set"
            : "reset";
    await handleXpLevelCommand(interaction, action);
    return;
  }

  if (interaction.commandName === "profile") {
    await handleProfileCommand(interaction);
    return;
  }

  if (interaction.commandName === "ranking") {
    await handleRankingCommand(interaction);
    return;
  }

  if (interaction.commandName === "desperuanizar") {
    await handleVoiceBanCommand(interaction, true);
    return;
  }

  if (interaction.commandName === "reperuanizar") {
    await handleVoiceBanCommand(interaction, false);
    return;
  }

  if (interaction.commandName === "lock") {
    await handleVoiceLockCommand(interaction, true);
    return;
  }

  if (interaction.commandName === "unlock") {
    await handleVoiceLockCommand(interaction, false);
    return;
  }

  if (interaction.commandName === "limit") {
    await handleVoiceLimitCommand(interaction);
    return;
  }

  if (
    interaction.commandName === "play" ||
    interaction.commandName === "pause" ||
    interaction.commandName === "resume" ||
    interaction.commandName === "skip" ||
    interaction.commandName === "queue" ||
    interaction.commandName === "nowplaying" ||
    interaction.commandName === "volume" ||
    interaction.commandName === "stop" ||
    interaction.commandName === "leave"
  ) {
    // La música la lleva Jockie: el comando sigue registrado para poder
    // explicar qué usar en vez de dejar un "comando desconocido".
    if (env.MUSIC_DISABLED) {
      await replyMusicDisabled(interaction);
      return;
    }
    await handleMusicCommand(interaction);
    return;
  }

  const handler = commandHandlers[interaction.commandName];
  if (!handler) {
    await interaction.reply({
      content: "Comando no soportado.",
      ephemeral: true,
    });
    return;
  }

  await handler(interaction);
});

const VOICE_XP_TICK_INTERVAL_MS = 60_000;
const MAX_VOICE_MINUTES_PER_TICK = 10;
let voiceXpTickTimer: NodeJS.Timeout | null = null;

type VoiceSession = {
  channelId: string;
  guildId: string;
  lastEarnedAt: number;
  userId: string;
};

const voiceSessions = new Map<string, VoiceSession>();

function voiceSessionKey(guildId: string, userId: string): string {
  return `${guildId}:${userId}`;
}

async function awardXpForVoiceMinutes(input: {
  guildId: string;
  minutes: number;
  userId: string;
}): Promise<void> {
  const minutes = Math.max(1, Math.floor(input.minutes));
  if (!isRemoteStoreEnabled()) {
    return;
  }

  try {
    const xpConfig = await fetchRemoteXpConfig(input.guildId);
    const guild = await client.guilds.fetch(input.guildId).catch(() => null);
    const member = guild
      ? await guild.members.fetch(input.userId).catch(() => null)
      : null;
    const multiplier = computeXpMultiplier(
      xpConfig,
      member ? Array.from(member.roles.cache.keys()) : [],
    );
    const baseAmount = Math.max(
      1,
      Math.round(
        Math.max(0, Math.floor(xpConfig.voiceXpPerMinute)) * minutes,
      ),
    );
    const amount = Math.max(1, Math.round(baseAmount * multiplier));

    const result = await addRemoteXp({
      amount,
      guildId: input.guildId,
      rawAmount: baseAmount,
      source: "voice",
      userId: input.userId,
    });

    if (result.leveledUp) {
      console.log(
        `[discord-bot] User ${input.userId} leveled up to level ${result.level} via voice (guild ${input.guildId}).`,
      );
      void applyMemberLevelRewards({
        guildId: input.guildId,
        level: result.level,
        userId: input.userId,
      });
      void announceLevelUp({
        guildId: input.guildId,
        level: result.level,
        previousLevel: result.previousLevel,
        userId: input.userId,
      });
    }
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Failed to award xp for voice: ${getErrorMessage(error)}`,
    );
  }
}

function openVoiceSession(
  guildId: string,
  userId: string,
  channelId: string,
): void {
  voiceSessions.set(voiceSessionKey(guildId, userId), {
    channelId,
    guildId,
    lastEarnedAt: Date.now(),
    userId,
  });
}

function closeVoiceSession(
  guildId: string,
  userId: string,
  channelId: string,
): void {
  const key = voiceSessionKey(guildId, userId);
  const session = voiceSessions.get(key);
  if (!session) {
    return;
  }

  voiceSessions.delete(key);

  const minutes = Math.floor((Date.now() - session.lastEarnedAt) / 60_000);
  const cappedMinutes = Math.min(minutes, MAX_VOICE_MINUTES_PER_TICK);
  for (let index = 0; index < cappedMinutes; index += 1) {
    void awardXpForVoiceMinutes({
      guildId,
      minutes: 1,
      userId,
    });
  }
}

function startVoiceXpTracker(): void {
  if (voiceXpTickTimer) {
    return;
  }

  voiceXpTickTimer = setInterval(() => {
    const now = Date.now();

    for (const session of voiceSessions.values()) {
      const minutes = Math.floor((now - session.lastEarnedAt) / 60_000);
      if (minutes <= 0) {
        continue;
      }

      const cappedMinutes = Math.min(minutes, MAX_VOICE_MINUTES_PER_TICK);
      session.lastEarnedAt += cappedMinutes * 60_000;

      for (let index = 0; index < cappedMinutes; index += 1) {
        void awardXpForVoiceMinutes({
          guildId: session.guildId,
          minutes: 1,
          userId: session.userId,
        });
      }
    }
  }, VOICE_XP_TICK_INTERVAL_MS);
}

function findNicknameRuleForLevel(
  xpConfig: XpConfig,
  level: number,
): XpRoleRule | null {
  const candidates = (xpConfig.levelRoles ?? [])
    .filter(
      (rule) => rule.level <= level && Boolean(rule.nicknamePrefix?.trim()),
    )
    .sort((left, right) => right.level - left.level);

  return candidates[0] ?? null;
}

// Qué le pasó al nick de un miembro. El sync lo cuenta al final: antes, cuando
// no había regla con adorno, no quedaba ningún rastro y era imposible saber por
// qué alguien no tenía el suyo.
type NicknameOutcome = "error" | "no-rule" | "rejected" | "unchanged" | "updated";

// El adorno de nivel va primero y los de multiplicador después. El nivel lo
// decide la regla alcanzada; los multiplicadores, los roles que tenga el
// miembro. Sin ninguno de los dos no se toca el nick.
async function applyNicknameForLevel(input: {
  guildId: string;
  level: number;
  userId: string;
  xpConfig?: XpConfig;
}): Promise<NicknameOutcome> {
  if (!isRemoteStoreEnabled()) {
    return "error";
  }

  try {
    const xpConfig = input.xpConfig ?? (await fetchRemoteXpConfig(input.guildId));
    const rule = findNicknameRuleForLevel(xpConfig, input.level);
    const levelMark = rule?.nicknamePrefix?.trim() || undefined;

    // Sin adorno de nivel pero con alguno de multiplicador configurado, todavía
    // hay que mirar los roles del miembro; con los dos vacíos no se gasta nada.
    const hasMultiplierMark = (xpConfig.roleMultipliers ?? []).some((entry) =>
      Boolean(entry.nicknamePrefix?.trim()),
    );
    if (!levelMark && !hasMultiplierMark) {
      return "no-rule";
    }

    const guild = await client.guilds.fetch(input.guildId).catch(() => null);
    if (!guild) {
      return "error";
    }

    const member = await guild.members.fetch(input.userId).catch(() => null);
    if (!member) {
      return "error";
    }

    const multiplierMarks = (xpConfig.roleMultipliers ?? [])
      .filter(
        (entry) =>
          entry.nicknamePrefix?.trim() &&
          member.roles.cache.has(entry.roleId),
      )
      .map((entry) => entry.nicknamePrefix!.trim());

    // Si el miembro no tiene adornos que le correspondan, NO se sale: hay que
    // rearmar el nick igual para sacarle los que tenía (perdió el rol, o el
    // adorno cambió). Antes se cortaba acá y los adornos viejos quedaban
    // pegados para siempre.

    // Todos los adornos conocidos se limpian antes de rearmar, y después el
    // tramo de símbolos pegado al final: entre los dos se van los adornos
    // repetidos, los que ya no están en la config y los que quedaron con otro
    // selector de variación (que era lo que dejaba pares).
    const marks = [
      ...(xpConfig.levelRoles ?? []).map((entry) => entry.nicknamePrefix?.trim()),
      ...(xpConfig.roleMultipliers ?? []).map((entry) =>
        entry.nicknamePrefix?.trim(),
      ),
    ].filter((mark): mark is string => Boolean(mark));

    const rawName = member.nickname?.trim()
      ? member.nickname
      : member.user.globalName?.trim() || member.user.username.trim();
    const baseName = rawName
      ? stripTrailingAdornos(stripKnownMarks(rawName, marks))
      : "";

    if (!baseName) {
      return "error";
    }

    const nextNickname = withSuffix(
      baseName,
      nicknameSuffix(levelMark, multiplierMarks),
    );
    if (member.nickname === nextNickname) {
      return "unchanged";
    }

    const result = await withDiscordRetry(
      `cambiar el nick de <@${input.userId}>`,
      () =>
        member.setNickname(
          nextNickname,
          levelMark
            ? `Nivel ${input.level}: adorno del nick`
            : "Adornos del nick",
        ),
    );
    if (result === null) {
      // El dueño del servidor está por encima de cualquier rol: Discord no deja
      // que un bot le toque el nick, no importa qué permisos tenga. Se avisa con
      // nombre y apellido para no seguir buscando un problema de jerarquía.
      if (guild.ownerId === input.userId) {
        console.warn(
          `[discord-bot] El dueño del servidor (${input.userId}) no puede recibir el adorno del nick por API: Discord no lo permite. Ponelo a mano una vez ("${nextNickname}") y no se vuelve a tocar.`,
        );
      }
      return "rejected";
    }
    return "updated";
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Failed to apply nickname suffix: ${getErrorMessage(error)}`,
    );
    return "error";
  }
}

// Rol de la guild por id: primero el cache y, si no está, se lo pide a
// Discord. El cache puede no tenerlo (rol nuevo o guild sin GUILD_CREATE
// completo) y antes eso hacía que el rol se descartara en silencio.
async function resolveGuildRole(
  guild: Guild,
  roleId: string,
): Promise<Role | null> {
  const cached = guild.roles.cache.get(roleId);
  if (cached) {
    return cached;
  }
  return await guild.roles.fetch(roleId).catch(() => null);
}

// Cuántas veces intentamos dejar el miembro con los roles que le tocan. Cada
// intento relee el miembro: si otra escritura pisó el resultado, se corrige.
const MAX_ROLE_ATTEMPTS = 3;

// Miembro SIEMPRE fresco (sin cache). Para escribir roles hay que partir del
// estado real: discord.js calcula la lista completa de roles desde su copia
// en memoria y manda un PATCH con esa lista, así que una copia vieja borra
// roles que ya se habían dado.
async function fetchMemberFresh(
  guild: Guild,
  userId: string,
): Promise<GuildMember | null> {
  return await guild.members
    .fetch({ force: true, user: userId })
    .catch(() => null);
}

// Cola de escrituras por miembro. El level up y la sincronización de XP pueden
// correr a la vez sobre el MISMO miembro, y las dos escriben roles y nick: la
// segunda pisaba a la primera (el 15/09/2026 el bot asignó Rank 4 + 🎵DJ y
// 121 ms después otra escritura los quitó). Encolarlas garantiza orden.
const memberWriteQueues = new Map<string, Promise<unknown>>();

function enqueueMemberWrite<T>(
  guildId: string,
  userId: string,
  run: () => Promise<T>,
): Promise<T> {
  const key = `${guildId}:${userId}`;
  const previous = memberWriteQueues.get(key) ?? Promise.resolve();
  // Sigue aunque la escritura anterior haya fallado.
  const next = previous.then(run, run);
  const guard = next.catch(() => undefined);
  memberWriteQueues.set(key, guard);
  void guard.then(() => {
    // Limpieza: si nadie se encoló después, liberamos la entrada.
    if (memberWriteQueues.get(key) === guard) {
      memberWriteQueues.delete(key);
    }
  });
  return next;
}

// Reintenta una llamada a Discord ante rate limit (429) o error transitorio
// (5xx). Discord comparte bucket entre las ediciones de un mismo miembro, así
// que cuando el nick y los roles se pedían en paralelo una de las dos podía
// fallar: el aviso de Karpindomo llegaba pero el rol nunca se asignaba.
async function withDiscordRetry<T>(
  label: string,
  run: () => Promise<T>,
  attempts = 3,
): Promise<T | null> {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await run();
    } catch (error: unknown) {
      const status = (error as { status?: number }).status;
      if (status === 50013) {
        // Falta de permisos o jerarquía: no se arregla reintentando.
        console.warn(
          `[discord-bot] ${label}: Discord rechazó la operación por permisos (50013). Revisá que el rol del bot esté POR ENCIMA del rol y del miembro (al dueño del servidor no se le puede cambiar el nick).`,
        );
        return null;
      }
      const retryable =
        status === 429 || (status !== undefined && status >= 500);
      if (!retryable || attempt === attempts) {
        console.warn(
          `[discord-bot] ${label} falló en el intento ${attempt}: ${getErrorMessage(error)}`,
        );
        return null;
      }
      await new Promise((resolve) => setTimeout(resolve, 800 * attempt));
    }
  }
  return null;
}

// Re-aplica el adorno del nick de uno o más miembros. Lo usa el barrido de
// cumpleaños después de dar o sacar el rol: el sync de XP corre sólo cuando el
// staff lo pide, así que el adorno configurado para ese rol no llegaría nunca
// solo. Va por la cola de escrituras del miembro para no pisarse con el cambio
// de rol.
export async function refreshNicknamesForMembers(
  guildId: string,
  userIds: string[],
): Promise<void> {
  if (userIds.length === 0 || !isRemoteStoreEnabled()) {
    return;
  }
  // Sin los niveles no se toca nada: applyNicknameForLevel con level 0 le
  // sacaría el adorno de nivel que ya tenía.
  const profiles = await fetchRemoteXpProfiles(guildId).catch(() => null);
  if (!profiles) {
    return;
  }
  const levelByUser = new Map(
    profiles.map((profile) => [profile.userId, profile.level]),
  );
  for (const userId of userIds) {
    await enqueueMemberWrite(guildId, userId, () =>
      applyNicknameForLevel({
        guildId,
        level: levelByUser.get(userId) ?? 0,
        userId,
      }),
    ).catch(() => undefined);
  }
}

// Aplica los premios de nivel al miembro: PRIMERO los roles y después el
// prefijo del nick. Va en serie a propósito: en paralelo, Discord rate-limita
// una de las dos ediciones y el rango quedaba sin asignar.
// `xpConfig` se pasa desde el sync (que ya la tiene) para no pedirle la misma
// config a la API una vez por miembro: con 1000 miembros eran 2000 requests
// por sincronización.
async function applyMemberLevelRewards(input: {
  guildId: string;
  level: number;
  userId: string;
  xpConfig?: XpConfig;
}): Promise<NicknameOutcome> {
  // Roles y nick van juntos y EN COLA: son dos escrituras sobre el mismo
  // miembro y Discord rate-limita / pisa la segunda.
  let outcome: NicknameOutcome = "error";
  await enqueueMemberWrite(input.guildId, input.userId, async () => {
    await applyLevelRoles(input);
    outcome = await applyNicknameForLevel(input);
  });
  return outcome;
}

async function applyLevelRoles(input: {
  guildId: string;
  level: number;
  userId: string;
  xpConfig?: XpConfig;
}): Promise<void> {
  if (!isRemoteStoreEnabled()) {
    return;
  }

  try {
    const xpConfig = input.xpConfig ?? (await fetchRemoteXpConfig(input.guildId));
    const candidateRules = (xpConfig.levelRoles ?? []).filter(
      (rule) => rule.level <= input.level && rule.roleId,
    );
    if (candidateRules.length === 0) {
      return;
    }

    const currentRule = candidateRules.sort(
      (left, right) => right.level - left.level,
    )[0];
    if (!currentRule?.roleId) {
      return;
    }

    const guild = await client.guilds.fetch(input.guildId).catch(() => null);
    if (!guild) {
      return;
    }

    const member = await fetchMemberFresh(guild, input.userId);
    if (!member) {
      return;
    }

    const me = await guild.members.fetchMe().catch(() => null);
    if (!me?.permissions.has(PermissionFlagsBits.ManageRoles)) {
      console.warn(
        `[discord-bot] Bot lacks ManageRoles permission to apply level roles (guild ${input.guildId}).`,
      );
      return;
    }

    const botHighestPosition = me.roles.highest.position;
    const memberRoleIds = new Set(member.roles.cache.keys());
    const roleIdsToAdd = new Set<string>();
    const roleIdsToRemove = new Set<string>();

    roleIdsToAdd.add(currentRule.roleId);

    for (const extraRoleId of currentRule.addRoleIds ?? []) {
      if (extraRoleId) {
        roleIdsToAdd.add(extraRoleId);
      }
    }

    if (currentRule.stacking === "replace") {
      for (const rule of xpConfig.levelRoles ?? []) {
        if (rule.roleId && rule.roleId !== currentRule.roleId) {
          roleIdsToRemove.add(rule.roleId);
        }
      }
    }

    for (const extraRoleId of currentRule.removeRoleIds ?? []) {
      if (extraRoleId) {
        roleIdsToRemove.add(extraRoleId);
      }
    }

    for (const roleId of roleIdsToAdd) {
      roleIdsToRemove.delete(roleId);
    }

    // Resolvemos cada rol (cache o API) y nos quedamos con los que el bot puede
    // tocar de verdad. Antes, si el rol no estaba en el cache, se descartaba
    // EN SILENCIO y el miembro nunca recibía el rango.
    const roleIdsToActuallyAdd: string[] = [];
    for (const roleId of roleIdsToAdd) {
      const role = await resolveGuildRole(guild, roleId);
      if (!role) {
        console.warn(
          `[discord-bot] No encontré el rol ${roleId} del nivel ${input.level} (guild ${input.guildId}).`,
        );
        continue;
      }
      if (role.position >= botHighestPosition) {
        console.warn(
          `[discord-bot] El rol "${role.name}" está por encima del rol del bot: no puedo asignarlo (guild ${input.guildId}).`,
        );
        continue;
      }
      if (!memberRoleIds.has(roleId)) {
        roleIdsToActuallyAdd.push(roleId);
      }
    }

    const roleIdsToActuallyRemove: string[] = [];
    for (const roleId of roleIdsToRemove) {
      const role = await resolveGuildRole(guild, roleId);
      if (!role || role.position >= botHighestPosition) {
        continue;
      }
      if (memberRoleIds.has(roleId)) {
        roleIdsToActuallyRemove.push(roleId);
      }
    }

    // Plan en el log: sin esto, cuando algo sale mal no hay forma de saber qué
    // regla se evaluó. Fue justo lo que faltó el 15/09/2026.
    // Sólo se escribe cuando hay algo que cambiar: en un sync sano la mayoría ya
    // tiene su rol y decenas de líneas con "dar [—] · quitar [—]" tapan los
    // avisos que sí importan (rol inexistente o por encima del bot, arriba).
    const roleName = (roleId: string): string =>
      guild.roles.cache.get(roleId)?.name ?? roleId;
    if (roleIdsToActuallyAdd.length > 0 || roleIdsToActuallyRemove.length > 0) {
      console.log(
        `[discord-bot] Nivel ${input.level} de <@${input.userId}> (guild ${input.guildId}): regla nivel ${currentRule.level} → dar [${roleIdsToActuallyAdd.map(roleName).join(", ") || "—"}] · quitar [${roleIdsToActuallyRemove.map(roleName).join(", ") || "—"}]`,
      );
    }

    const reason = `Level up to ${input.level}`;
    const expectedRoleIds = new Set(roleIdsToActuallyAdd);
    const unwantedRoleIds = new Set(roleIdsToActuallyRemove);

    // Escritura con verificación y autoreparación. Discord recalcula la lista
    // COMPLETA de roles del miembro, así que una escritura que corre en
    // paralelo puede pisar lo recién aplicado. Después de escribir releemos el
    // miembro sin cache y, si el plan no se cumplió, reintentamos.
    for (let attempt = 1; attempt <= MAX_ROLE_ATTEMPTS; attempt += 1) {
      const freshMember = await fetchMemberFresh(guild, input.userId);
      if (!freshMember) {
        return;
      }

      const missing = [...expectedRoleIds].filter(
        (roleId) => !freshMember.roles.cache.has(roleId),
      );
      const lingering = [...unwantedRoleIds].filter((roleId) =>
        freshMember.roles.cache.has(roleId),
      );

      if (missing.length === 0 && lingering.length === 0) {
        if (attempt > 1) {
          console.log(
            `[discord-bot] Roles de nivel de <@${input.userId}> verificados en el intento ${attempt}.`,
          );
        }
        return;
      }

      console.log(
        `[discord-bot] Aplicando roles de nivel a <@${input.userId}> (intento ${attempt}/${MAX_ROLE_ATTEMPTS}): dar [${missing.map(roleName).join(", ") || "—"}] · quitar [${lingering.map(roleName).join(", ") || "—"}]`,
      );

      if (missing.length > 0) {
        await withDiscordRetry(
          `asignar los roles de nivel a <@${input.userId}>`,
          () => freshMember.roles.add(missing, reason),
        );
      }

      if (lingering.length > 0) {
        await withDiscordRetry(
          `quitar los roles de nivel viejos de <@${input.userId}>`,
          () => freshMember.roles.remove(lingering, reason),
        );
      }
    }

    console.warn(
      `[discord-bot] No pude dejar los roles de nivel de <@${input.userId}> como correspondía (guild ${input.guildId}) después de ${MAX_ROLE_ATTEMPTS} intentos.`,
    );
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Failed to apply level roles: ${getErrorMessage(error)}`,
    );
  }
}

async function awardXpForMessage(
  message: {
    author: { bot: boolean; id: string };
    channelId: string;
    guildId: string | null;
  },
  memberRoles?: ReadonlySet<string> | string[],
): Promise<void> {
  if (message.author.bot || !message.guildId) {
    return;
  }

  if (!isRemoteStoreEnabled()) {
    return;
  }

  const cooldownKey = `${message.guildId}:${message.author.id}`;
  const now = Date.now();

  let cooldownSeconds = 60;
  try {
    const xpConfig = await fetchRemoteXpConfig(message.guildId);
    cooldownSeconds = xpConfig.cooldownSeconds;

    const lastAward = xpCooldowns.get(cooldownKey);
    if (lastAward && now - lastAward < cooldownSeconds * 1000) {
      return;
    }

    const multiplier = computeXpMultiplier(xpConfig, memberRoles ?? []);
    const baseAmount = Math.max(1, Math.round(xpConfig.messageXp));
    const amount = Math.max(1, Math.round(baseAmount * multiplier));

    const result = await addRemoteXp({
      amount,
      guildId: message.guildId,
      rawAmount: baseAmount,
      source: "message",
      userId: message.author.id,
    });

    xpCooldowns.set(cooldownKey, now);

    if (result.leveledUp) {
      console.log(
        `[discord-bot] User ${message.author.id} leveled up to level ${result.level} (guild ${message.guildId}).`,
      );
      void applyMemberLevelRewards({
        guildId: message.guildId,
        level: result.level,
        userId: message.author.id,
      });
      void announceLevelUp({
        guildId: message.guildId,
        level: result.level,
        previousLevel: result.previousLevel,
        userId: message.author.id,
      });
    }
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Failed to award xp for message: ${getErrorMessage(error)}`,
    );
  }
}

// ── Karuta: cartas raras y colección ───────────────────────────────
// Karuta es un bot para coleccionar cartas de anime. Usamos el prefijo
// "k" (kdrop, kd, etc.). Con `kv` (ver carta) detectamos las cartas raras
// según los umbrales configurables y las guardamos en la API. No requiere
// subir nada manualmente: es seamless.
const DEFAULT_KARUTA_BOT_USER_ID = "646937666251915264";

type KarutaEmbed = {
  author?: { name?: string } | null;
  description?: string | null;
  fields?: Array<{ name: string; value: string }>;
  footer?: { text?: string } | null;
  image?: { url?: string } | null;
  thumbnail?: { url?: string } | null;
  title?: string | null;
};

type ParsedKarutaGrab = {
  cardName: string;
  code: string;
  mentionedUserId?: string;
};

// Grab confirmado: "@X took the **Name** card `<code>`! It's in good condition."
// Es texto plano (sin embed) y el nombre viene en negrita. En message.content
// la mención viene como <@ID>.
function parseKarutaGrab(content: string): ParsedKarutaGrab | null {
  const match = content.match(
    /<@!?(\d+)>\s+took the\s+(.+?)\s+card\s+`([A-Za-z0-9]+)`/i,
  );
  if (!match) {
    return null;
  }
  const cardName = stripKarutaMarkdown(match[2]);
  const code = match[3];
  if (!cardName || !code) {
    return null;
  }
  return { cardName, code, mentionedUserId: match[1] };
}

// Cache de wishlists que Card Companion anuncia al droppear. Karuta no
// muestra la wishlist en kv, así que la tomamos de acá cuando alguien agarra
// la carta. Clave: guildId:channelId:nombre (lowercase).
const pendingCardCompanionWishlists = new Map<
  string,
  { wishlist: number; at: number; name: string }
>();

type ParsedCardCompanionLine = {
  cardName: string;
  series?: string;
  wishlistCount?: number;
};

// Card Companion, al droppear, postea una lista con la wishlist de cada
// carta. El formato fue cambiando con el tiempo; soportamos los que se han
// visto en producción:
//   - Markdown viejo: ![🃏](icono) ![:no_N:](emoji) `♡` `N` · **Nombre** · Serie
//   - Plano (2025):   1 ⭐ 1 🃏 124 - Caesar King - Zenless Zone Zero
//   - Con ♡ (2026):   🃏 :no_1: ♡ 0 · Nabuo Tanaka · Memories
//                     ⭐ :no_3: ♡ 191 · Kuromi · Onegai My Melody Sukkiri
//                     [icono] 3 ♡ 17 : Aria Kisaki - 2.5 Dimensional Seduction
// En todos, la wishlist es el número tras `♡` (o antes de " - ") y el
// nombre va antes de la serie (separador ·, : o " - " según el formato).
function parseCardCompanionDrop(
  ...sources: string[]
): ParsedCardCompanionLine[] {
  const texts = sources.filter((text) => text && text.trim().length > 0);
  const lines: ParsedCardCompanionLine[] = [];

  // ── Formato con backticks (el actual y el histórico) ──
  //   `♡` `N` · **Nombre** · Serie
  // Card Companion cambió el layout varias veces: a veces cada carta va en su
  // propia línea y a veces TODAS van en una sola línea (separadas por un
  // espacio, que Discord muestra envueltas visualmente). Antes iterábamos por
  // líneas y, si todo venía en una sola línea, solo se parseaba la primera
  // carta y el resto quedaba pegado como "serie" (con lo que se perdían las
  // cartas raras de posiciones posteriores). Por eso ahora buscamos TODOS los
  // segmentos con un regex global sobre el contenido completo (unimos líneas
  // en un espacio, así da igual si vienen separadas o juntas). La serie de una
  // carta termina donde empieza la siguiente: su marcador de posición
  // `:no_N:` / `<:no_N:id>` (precedido del icono de rareza) o el trailer
  // "Drop expires".
  const backtickSegmentRe =
    /`♡`\s*`(\d+)`\s*·\s*\*\*(.+?)\*\*\s*·\s*(.*?)(?=\s*(?:\p{Extended_Pictographic}\s*)?(?:<a?:no_\d+:\d+>|:no_\d+:)\s*`♡`|\s*Drop expires|$)/gu;

  for (const text of texts) {
    const flatContent = text.replace(/\r?\n/g, " ");
    for (const match of flatContent.matchAll(backtickSegmentRe)) {
      const cardName = match[2].trim();
      if (!cardName) {
        continue;
      }
      // El mismo texto puede venir en `content` y en un embed: no duplicamos.
      const wishlistCount = Number(match[1]);
      if (
        lines.some(
          (line) =>
            line.cardName === cardName && line.wishlistCount === wishlistCount,
        )
      ) {
        continue;
      }
      lines.push({
        cardName,
        series: match[3].trim() || undefined,
        wishlistCount,
      });
    }
  }

  if (lines.length > 0) {
    return lines;
  }

  // Fallback: formatos legacy SIN backticks, procesados por línea.
  for (const text of texts) {
    for (const rawLine of text.split("\n")) {
      const line = rawLine.trim();
      if (!line) {
        continue;
      }

      // Línea con wishlist (♡). Card Companion cambió el layout varias veces:
      //   "🃏 :no_1: ♡ 0 · Nabuo Tanaka · Memories"
      //   "⭐ :no_3: ♡ 191 · Kuromi · Onegai My Melody Sukkiri"
      //   "3 ♡ 17 : Aria Kisaki - 2.5 Dimensional Seduction"
      // En todas la wishlist es el número tras ♡ y el nombre va antes de la
      // serie (separada por ·, : o " - " según el formato de turno).
      const heartMatch = line.match(/♡\s*(\d+)/);
      if (heartMatch) {
        const wishlistCount = Number(heartMatch[1]);
        const tail = line.slice((heartMatch.index ?? 0) + heartMatch[0].length);
        // El separador puede ser ":", "·", "|", ">" o un GUION. El formato
        // de 2026 es "1 ♡ 1245 - Goku - Dragon Ball Z": si no sacamos el
        // guion el nombre queda "- Goku" y después NO cruza con el de Karuta
        // ("Goku") → se perdía la wishlist y la carta no entraba como rara.
        const text = tail
          .replace(/^[\s:·|>]+/, "")
          .replace(/^[-–—]+\s*/, "")
          .trim();
        if (text) {
          const sepMatch =
            text.match(/^(.*?)\s+(?:·|:)\s+(.*)$/) ??
            text.match(/^(.*?)\s+[-–—]\s+(.*)$/);
          lines.push({
            cardName: (sepMatch?.[1] ?? text).trim(),
            series: sepMatch?.[2]?.trim() || undefined,
            wishlistCount,
          });
          continue;
        }
      }

      // Formato plano (2025): "N [estrellas] 🃏 <wishlist> - <nombre> - <serie>".
      // La wishlist es el último número antes del primer " - ".
      const plainMatch = line.match(
        /^\d+\s+.*\s(\d+)\s*-\s*([^-]+?)\s*-\s*(.+)$/,
      );
      if (plainMatch) {
        lines.push({
          wishlistCount: Number(plainMatch[1]),
          cardName: plainMatch[2].trim(),
          series: plainMatch[3].trim() || undefined,
        });
      }
    }
  }

  // Diagnóstico: un mensaje de bot con indicios de wishlist ("♡", con o sin
  // backticks) que no matchea NINGÚN formato probablemente significa que
  // Card Companion cambió el suyo otra vez. Lo volcamos (recortado) para
  // poder adaptar el parser sin adivinar.
  if (lines.length === 0 && texts.some((text) => text.includes("♡"))) {
    console.warn(
      `[discord-bot] Card Companion sin parsear (formato nuevo?): ${texts.join(" ⏎ ").slice(0, 500).replace(/\n/g, " ⏎ ")}`,
    );
  }

  return lines;
}

function rememberCardCompanionWishlists(
  guildId: string,
  channelId: string,
  lines: ParsedCardCompanionLine[],
): void {
  const now = Date.now();
  for (const line of lines) {
    if (line.wishlistCount === undefined || !line.cardName) {
      continue;
    }
    const key = `${guildId}:${channelId}:${normalizeCardNameKey(line.cardName)}`;
    pendingCardCompanionWishlists.set(key, {
      wishlist: line.wishlistCount,
      at: now,
      name: line.cardName,
    });
  }

  // Limpieza: sacamos entradas con más de 15 minutos.
  for (const [key, entry] of pendingCardCompanionWishlists) {
    if (now - entry.at > 15 * 60 * 1000) {
      pendingCardCompanionWishlists.delete(key);
    }
  }
}

// Clave para cruzar nombres entre bots: Karuta y Card Companion no siempre
// escriben igual el mismo nombre (acentos, signos, mayúsculas). Bajamos todo a
// minúsculas sin acentos y con los signos convertidos en espacios.
function normalizeCardNameKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Wishlist anunciada por Card Companion para esa carta, si sigue en el caché.
// Primero busca exacto (nombre normalizado) y, si no está, acepta un prefijo
// SOLO cuando no hay ambigüedad (un único candidato en el canal): así un
// cambio de formato en el nombre no rompe el filtro de wishlist.
function findPendingWishlist(
  guildId: string,
  channelId: string,
  cardName: string,
): number | undefined {
  const wanted = normalizeCardNameKey(cardName);
  if (!wanted) {
    return undefined;
  }

  const prefix = `${guildId}:${channelId}:`;
  const exact = pendingCardCompanionWishlists.get(`${prefix}${wanted}`);
  if (exact) {
    return exact.wishlist;
  }

  const candidates: number[] = [];
  for (const [key, entry] of pendingCardCompanionWishlists) {
    if (!key.startsWith(prefix)) {
      continue;
    }
    const stored = key.slice(prefix.length);
    if (stored.startsWith(wanted) || wanted.startsWith(stored)) {
      candidates.push(entry.wishlist);
    }
  }

  return candidates.length === 1 ? candidates[0] : undefined;
}

// Nombres anunciados por Card Companion en el canal (solo para diagnósticos).
function pendingCardCompanionNames(
  guildId: string,
  channelId: string,
): string[] {
  const prefix = `${guildId}:${channelId}:`;
  return [...pendingCardCompanionWishlists.entries()]
    .filter(([key]) => key.startsWith(prefix))
    .map(([, entry]) => `${entry.name} (♡${entry.wishlist})`);
}

// Wishlist a usar para una carta: primero el anuncio FRESCO de Card Companion
// en el canal (lo más preciso) y, si ya venció, la que se anunció alguna vez
// (la guardamos en la base vía la API). `undefined` = no se conoce: en ese caso
// la carta solo puede entrar por el criterio de print.
async function resolveKarutaWishlist(
  guildId: string,
  channelId: string,
  cardName: string,
): Promise<number | undefined> {
  const fresh = findPendingWishlist(guildId, channelId, cardName);
  if (fresh !== undefined) {
    return fresh;
  }

  const nameKey = normalizeCardNameKey(cardName);
  if (!nameKey) {
    return undefined;
  }

  const known = await fetchKnownKarutaWishlists(guildId, [nameKey]);
  return known.get(nameKey);
}

// Wishlists que Card Companion ya anunció alguna vez (base de datos). Se
// consultan cuando el aviso fresco ya venció: sin esto, una carta popular con
// print alto quedaba afuera de "cartas raras" salvo que alguien la mirara
// dentro de los 15 minutos siguientes al drop.
const knownKarutaWishlists = new Map<
  string,
  { at: number; wishlist?: number }
>();
const KNOWN_WISHLIST_TTL_MS = 30 * 60 * 1000;

function rememberKnownWishlist(
  guildId: string,
  nameKey: string,
  wishlist: number | undefined,
): void {
  knownKarutaWishlists.set(`${guildId}:${nameKey}`, {
    at: Date.now(),
    wishlist,
  });
}

async function fetchKnownKarutaWishlists(
  guildId: string,
  nameKeys: string[],
): Promise<Map<string, number>> {
  const found = new Map<string, number>();
  const now = Date.now();
  const pending: string[] = [];

  for (const nameKey of nameKeys) {
    const cached = knownKarutaWishlists.get(`${guildId}:${nameKey}`);
    if (cached && now - cached.at < KNOWN_WISHLIST_TTL_MS) {
      if (cached.wishlist !== undefined) {
        found.set(nameKey, cached.wishlist);
      }
      continue;
    }
    pending.push(nameKey);
  }

  if (pending.length === 0) {
    return found;
  }

  const baseUrl = env.BOT_CONFIG_API_URL?.trim().replace(/\/+$/, "");
  const token = env.BOT_CONFIG_API_TOKEN?.trim();
  if (!baseUrl || !token) {
    return found;
  }

  const controller = new AbortController();
  setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(
      `${baseUrl}/internal/guilds/${encodeURIComponent(guildId)}/karuta/wishlists?names=${encodeURIComponent(pending.join(","))}`,
      {
        headers: { "x-bot-token": token },
        signal: controller.signal,
      },
    );
    if (!response.ok) {
      console.warn(
        `[discord-bot] Karuta wishlists GET falló (${response.status}) para guild ${guildId}.`,
      );
      return found;
    }

    const data = (await response.json().catch(() => null)) as {
      wishlists?: Array<{ nameKey: string; wishlistCount: number }>;
    } | null;
    const resolved = new Map(
      (data?.wishlists ?? []).map((entry) => [
        entry.nameKey,
        entry.wishlistCount,
      ]),
    );

    // Cacheamos también los "no está" para no golpear el API en cada carta.
    for (const nameKey of pending) {
      const wishlist = resolved.get(nameKey);
      rememberKnownWishlist(guildId, nameKey, wishlist);
      if (wishlist !== undefined) {
        found.set(nameKey, wishlist);
      }
    }
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Karuta wishlists GET error: ${getErrorMessage(error)}`,
    );
  }

  return found;
}

// Guarda en la base las wishlists que anunció Card Companion (best-effort) y
// de paso las cachea en memoria para las cartas que se miren en los próximos
// minutos.
async function pushKarutaWishlists(
  guildId: string,
  lines: ParsedCardCompanionLine[],
): Promise<void> {
  const items = lines
    .filter((line) => line.cardName && line.wishlistCount !== undefined)
    .map((line) => ({
      displayName: line.cardName as string,
      nameKey: normalizeCardNameKey(line.cardName as string),
      series: line.series,
      wishlistCount: line.wishlistCount as number,
    }))
    .filter((item) => item.nameKey);

  if (items.length === 0) {
    return;
  }

  for (const item of items) {
    rememberKnownWishlist(guildId, item.nameKey, item.wishlistCount);
  }

  const baseUrl = env.BOT_CONFIG_API_URL?.trim().replace(/\/+$/, "");
  const token = env.BOT_CONFIG_API_TOKEN?.trim();
  if (!baseUrl || !token) {
    return;
  }

  const controller = new AbortController();
  setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(
      `${baseUrl}/internal/guilds/${encodeURIComponent(guildId)}/karuta/wishlists`,
      {
        body: JSON.stringify({ items }),
        headers: {
          "content-type": "application/json",
          "x-bot-token": token,
        },
        method: "POST",
        signal: controller.signal,
      },
    );
    if (!response.ok) {
      console.warn(
        `[discord-bot] Karuta wishlists POST falló (${response.status}) para guild ${guildId}.`,
      );
    }
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Karuta wishlists POST error: ${getErrorMessage(error)}`,
    );
  }
}

// ── Backfill de wishlists desde el historial ────────────────────────────
// Guardamos la wishlist que anuncia Card Companion SOLO cuando el bot ve el
// mensaje EN VIVO. Todo lo que se anunció mientras el bot estaba caído (o
// antes de que existiera la tabla `karuta_wishlists`) se perdía: si después
// alguien hacía `kv` de esa carta, la wishlist quedaba desconocida y la carta
// solo podía entrar a la colección por el criterio de print.
// Este backfill lee el historial del canal de Karuta al arrancar y vuelca esos
// avisos a la base, reusando el MISMO parser que el camino en vivo. Es
// idempotente (upsert por clave de nombre) y best-effort: si falla, el bot
// sigue funcionando igual.
const KARUTA_WISHLIST_BACKFILL_DEFAULT_MESSAGES = 1000;
const KARUTA_WISHLIST_BACKFILL_MAX_MESSAGES = 5000;
const KARUTA_WISHLIST_BACKFILL_PAGE_SIZE = 100;
// Un POST con cientos de cartas sería una request enorme (y una transacción
// larga del lado del API): mandamos en tandas.
const KARUTA_WISHLIST_BACKFILL_ITEMS_PER_POST = 100;
const KARUTA_WISHLIST_BACKFILL_PAGE_DELAY_MS = 300;
// Esperamos a que termine el arranque (recordatorios, sync de XP, etc.) antes
// de sumar llamadas al canal.
const KARUTA_WISHLIST_BACKFILL_DELAY_MS = 15_000;

// 0 = desactivado. Sin valor = default. Un valor inválido cae al default (en
// vez de desactivar en silencio).
function karutaWishlistBackfillLimit(): number {
  const raw = env.KARUTA_WISHLIST_BACKFILL_MESSAGES?.trim();
  if (!raw) {
    return KARUTA_WISHLIST_BACKFILL_DEFAULT_MESSAGES;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    console.warn(
      `[discord-bot] KARUTA_WISHLIST_BACKFILL_MESSAGES inválido ("${raw}"): uso ${KARUTA_WISHLIST_BACKFILL_DEFAULT_MESSAGES}.`,
    );
    return KARUTA_WISHLIST_BACKFILL_DEFAULT_MESSAGES;
  }

  return Math.min(Math.floor(parsed), KARUTA_WISHLIST_BACKFILL_MAX_MESSAGES);
}

async function backfillKarutaWishlistsFromChannel(
  guildId: string,
  channelId: string,
  karutaBotUserId: string,
  limit: number,
): Promise<void> {
  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    console.warn(
      `[discord-bot] Karuta backfill: canal ${channelId} no disponible o no es de texto.`,
    );
    return;
  }

  // Leemos del mensaje más NUEVO al más viejo, así que la PRIMERA aparición de
  // cada carta es la más reciente: si ya la tenemos, no la pisamos con una
  // vieja (la wishlist cambia con el tiempo).
  const found = new Map<string, ParsedCardCompanionLine>();
  let before: Snowflake | undefined;
  let scanned = 0;
  // Diagnóstico: distinguir "Card Companion no publica acá" de "publica pero el
  // formato cambió". Si hay 0 mensajes de otros bots el canal es el equivocado.
  let candidates = 0;
  let withHeart = 0;

  while (scanned < limit) {
    const pageSize = Math.min(
      KARUTA_WISHLIST_BACKFILL_PAGE_SIZE,
      limit - scanned,
    );

    const page = await channel.messages
      .fetch(before ? { before, limit: pageSize } : { limit: pageSize })
      .catch((error: unknown) => {
        console.warn(
          `[discord-bot] Karuta backfill: no pude leer el historial de ${channelId}: ${getErrorMessage(error)}`,
        );
        return null;
      });

    if (!page || page.size === 0) {
      break;
    }

    let oldestId: Snowflake | undefined;
    let oldestTimestamp = Number.POSITIVE_INFINITY;

    for (const message of page.values()) {
      scanned += 1;

      if (!oldestId || message.createdTimestamp < oldestTimestamp) {
        oldestId = message.id;
        oldestTimestamp = message.createdTimestamp;
      }

      // Solo mensajes de bots que NO sean Karuta ni nosotros: ahí es donde
      // Card Companion publica las wishlists.
      if (
        !message.author.bot ||
        message.author.id === karutaBotUserId ||
        message.author.id === client.user?.id
      ) {
        continue;
      }

      candidates += 1;
      const texts = collectKarutaMessageTexts(message);
      if (texts.some((text) => text.includes("♡"))) {
        withHeart += 1;
      }

      for (const line of parseCardCompanionDrop(...texts)) {
        if (!line.cardName || line.wishlistCount === undefined) {
          continue;
        }
        const nameKey = normalizeCardNameKey(line.cardName);
        if (!nameKey || found.has(nameKey)) {
          continue;
        }
        found.set(nameKey, line);
      }
    }

    if (!oldestId) {
      break;
    }
    before = oldestId;

    // Discord devolvió menos de lo pedido → se acabó el historial.
    if (page.size < pageSize) {
      break;
    }

    await sleep(KARUTA_WISHLIST_BACKFILL_PAGE_DELAY_MS);
  }

  if (found.size > 0) {
    const lines = [...found.values()];
    for (
      let index = 0;
      index < lines.length;
      index += KARUTA_WISHLIST_BACKFILL_ITEMS_PER_POST
    ) {
      await pushKarutaWishlists(
        guildId,
        lines.slice(index, index + KARUTA_WISHLIST_BACKFILL_ITEMS_PER_POST),
      );
    }
  }

  console.log(
    `[discord-bot] Karuta backfill (canal ${channelId}): ${scanned} mensajes revisados, ${candidates} de otros bots (${withHeart} con ♡), ${found.size} wishlists guardadas.`,
  );
}

function startKarutaWishlistBackfill(): void {
  const limit = karutaWishlistBackfillLimit();
  if (limit <= 0) {
    console.log(
      "[discord-bot] Karuta backfill desactivado (KARUTA_WISHLIST_BACKFILL_MESSAGES=0).",
    );
    return;
  }

  // Sin API no hay dónde persistir nada: el caché en memoria no sirve para
  // esto (se borra en cada reinicio).
  if (!isRemoteStoreEnabled()) {
    return;
  }

  setTimeout(() => {
    void (async () => {
      for (const guild of client.guilds.cache.values()) {
        try {
          const config = await getGuildConfig(guild.id);
          if (!config.karutaWatchEnabled || !config.karutaChannelId) {
            continue;
          }

          await backfillKarutaWishlistsFromChannel(
            guild.id,
            config.karutaChannelId,
            config.karutaBotUserId?.trim() || DEFAULT_KARUTA_BOT_USER_ID,
            limit,
          );
        } catch (error: unknown) {
          console.warn(
            `[discord-bot] Karuta backfill falló para guild ${guild.id}: ${getErrorMessage(error)}`,
          );
        }
      }
    })();
  }, KARUTA_WISHLIST_BACKFILL_DELAY_MS);
}

// Textos de un mensaje de Discord. Card Companion cambió de formato varias
// veces: texto plano, embeds y —desde 2026-09— **Components V2** (`type: 19` +
// `flags: IsComponentsV2`), donde el texto NO viaja en `content` ni en
// `embeds` sino en los componentes. Recolectamos las tres fuentes.
//
// Componentes V2: el texto vive en un `TextDisplay` (`type: 10`), normalmente
// anidado dentro de un `Container` (`type: 17`) y a veces de una `Section`.
// Bajamos recursivo buscando cualquier nodo con un `content` de texto: duck
// typing a propósito, así no dependemos de las clases concretas de discord.js
// (en un mensaje viejo los componentes son ActionRows con botones, que no
// tienen `content` y no aportan nada).
function collectComponentTexts(components: readonly unknown[]): string[] {
  const texts: string[] = [];

  const walk = (nodes: readonly unknown[]): void => {
    for (const node of nodes) {
      if (!node || typeof node !== "object") {
        continue;
      }

      const candidate = node as { content?: unknown; components?: unknown };
      if (typeof candidate.content === "string" && candidate.content.trim()) {
        texts.push(candidate.content);
      }
      if (Array.isArray(candidate.components)) {
        walk(candidate.components);
      }
    }
  };

  walk(components);
  return texts;
}

function collectKarutaMessageTexts(message: Message): string[] {
  const texts: string[] = [];
  if (message.content) {
    texts.push(message.content);
  }
  for (const embed of message.embeds) {
    const bits = [
      embed.title,
      embed.description,
      embed.author?.name,
      embed.footer?.text,
      ...(embed.fields ?? []).map((field) => `${field.name}: ${field.value}`),
    ].filter((bit): bit is string => Boolean(bit));
    if (bits.length > 0) {
      texts.push(bits.join("\n"));
    }
  }

  for (const text of collectComponentTexts(message.components)) {
    texts.push(text);
  }

  return texts;
}

type ParsedKarutaKv = {
  cardName?: string;
  code: string;
  edition?: number;
  imageUrl?: string;
  ownerUserId?: string;
  ownerUsername?: string;
  printNumber?: number;
  series?: string;
  wishlistCount?: number;
};

// Limpia el "owned by" para quedarnos solo con el username (saca emojis
// decorativos tipo 👑, ⭐, etc. y el "@" inicial).
function normalizeKarutaUsername(raw: string | undefined): string | undefined {
  if (!raw) {
    return undefined;
  }
  const cleaned = raw
    .replace(/^@+/, "")
    .replace(/[^\w\s.\-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || undefined;
}

// Limpia markdown residual de nombres/series de Karuta (backticks, negrita,
// cursiva, tachado).
function stripKarutaMarkdown(text: string): string {
  return text
    .replace(/[`*~_]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

type KarutaCardSummary = {
  cardName?: string;
  code: string;
  edition?: number;
  printNumber?: number;
  series?: string;
};

// Línea resumen de una carta, la misma en `kv`, `kg` (transferencia) y `kci`:
//   **`code`** · `★★★☆` · `#print` · `◈edición` · <serie> · **<nombre>**
// Las estrellas pueden ser llenas (★) o huecas (☆).
function parseKarutaCardSummary(allText: string): KarutaCardSummary | null {
  const summaryMatch = allText.match(
    /\*\*`([A-Za-z0-9]{5,32})`\*\*\s*·\s*`([★☆]+)`\s*·\s*`#(\d+)`\s*·\s*`([^`]+)`\s*·\s*(.+)$/m,
  );
  if (!summaryMatch) {
    return null;
  }

  // El NOMBRE va en negrita (**...**); la SERIE es texto plano. El orden
  // entre ambos puede variar. En algunas cartas Karuta repite el code en
  // negrita al final del resumen; si tomáramos el último bold sin filtrar,
  // guardaríamos el code como nombre y la serie quedaría con el nombre real.
  const code = summaryMatch[1];
  const rest = summaryMatch[5].trim();
  const boldTexts = [...rest.matchAll(/\*\*(.+?)\*\*/g)].map((match) =>
    stripKarutaMarkdown(match[1]),
  );

  // Texto plano del resumen: sin segmentos en negrita ni el code repetido.
  const plainText = stripKarutaMarkdown(rest.replace(/\*\*.+?\*\*/g, ""))
    .replace(new RegExp(`\\b${code}\\b`, "gi"), "")
    .replace(/^[·\s—–-]+|[·\s—–-]+$/g, "")
    .trim();

  // Nombre = segmento en negrita que NO es el code. Si no hay ninguno
  // (o solo está el code en negrita), el nombre es el texto plano.
  const nameBold = boldTexts.find(
    (text) => text && text.toLowerCase() !== code.toLowerCase(),
  );
  const cardName = nameBold || plainText || undefined;

  // Serie = texto plano del resumen; si coincide con el nombre, no hay.
  const series =
    plainText && cardName && plainText.toLowerCase() !== cardName.toLowerCase()
      ? plainText
      : undefined;

  return {
    cardName,
    code,
    // El número tras el print (◈5, ♦4, #7, ✦2…) es la EDICIÓN.
    edition: Number(summaryMatch[4].replace(/\D/g, "")),
    printNumber: Number(summaryMatch[3]),
    series,
  };
}

function karutaEmbedImageUrl(embed: KarutaEmbed): string | undefined {
  return embed.image?.url || embed.thumbnail?.url || undefined;
}

// Datos de cartas que Karuta ya mostró en el canal (`kv`, `kci`, `kg`) y que
// todavía no nos sirvieron para nada. El aviso del grab es sólo texto (nombre
// + code), así que si la carta pasó por el canal hace poco, el grab se puede
// registrar con su print y edición reales en vez de a ciegas.
const seenKarutaCards = new Map<
  string,
  KarutaCardSummary & { at: number; imageUrl?: string }
>();
const SEEN_KARUTA_CARD_TTL_MS = 2 * 60 * 60_000;

function rememberSeenKarutaCard(
  guildId: string,
  embed: KarutaEmbed,
  content: string,
): void {
  const summary = parseKarutaCardSummary(karutaEmbedText(embed, content));
  if (!summary) {
    return;
  }
  const now = Date.now();
  seenKarutaCards.set(`${guildId}:${summary.code}`, {
    ...summary,
    at: now,
    imageUrl: karutaEmbedImageUrl(embed),
  });
  for (const [key, value] of seenKarutaCards) {
    if (now - value.at > SEEN_KARUTA_CARD_TTL_MS) {
      seenKarutaCards.delete(key);
    }
  }
}

function readSeenKarutaCard(
  guildId: string,
  code: string,
): (KarutaCardSummary & { at: number; imageUrl?: string }) | undefined {
  const key = `${guildId}:${code}`;
  const found = seenKarutaCards.get(key);
  if (!found) {
    return undefined;
  }
  if (Date.now() - found.at > SEEN_KARUTA_CARD_TTL_MS) {
    seenKarutaCards.delete(key);
    return undefined;
  }
  return found;
}

// kv → ver una carta. Formato REAL (visto en el embed crudo):
//   Card Details
//   description: "Owned by <@ID>\n\n**`code`** · `★★★★` · `#print` · `◈wish` · serie · **nombre**"
// O sea: el dueño es una MENCIÓN (<@ID>) y la línea resumen usa markdown
// (backticks y negrita). El símbolo de wishlist varía por carta.
function parseKarutaKv(
  embed: KarutaEmbed,
  content: string,
): ParsedKarutaKv | null {
  const allText = karutaEmbedText(embed, content);

  const ownedMatch = allText.match(/owned by\s+(.+)/i);
  if (!ownedMatch) {
    return null;
  }

  const ownerRaw = ownedMatch[1].trim();
  let ownerUserId: string | undefined;
  let ownerUsername: string | undefined;
  const mentionMatch = ownerRaw.match(/^<@!?(\d+)>$/);
  if (mentionMatch) {
    ownerUserId = mentionMatch[1];
  } else {
    ownerUsername = normalizeKarutaUsername(ownerRaw);
    if (!ownerUsername) {
      return null;
    }
  }

  const summary = parseKarutaCardSummary(allText);
  if (!summary) {
    return null;
  }

  return {
    cardName: summary.cardName,
    code: summary.code,
    edition: summary.edition,
    imageUrl: karutaEmbedImageUrl(embed),
    ownerUserId,
    ownerUsername,
    printNumber: summary.printNumber,
    series: summary.series,
  };
}

type ParsedKarutaBurn = {
  cardName?: string;
  ownerUsername?: string;
};

// kb → quemar una carta. Formato confirmado:
//   Burn Card
//   @ <user>, you will receive:  ...  "The card has been burned."
function parseKarutaBurn(
  embed: KarutaEmbed,
  content: string,
): ParsedKarutaBurn | null {
  const allText = [
    content,
    embed.title,
    embed.description,
    embed.author?.name,
    embed.footer?.text,
    ...(embed.fields ?? []).map((field) => `${field.name}: ${field.value}`),
  ]
    .filter(Boolean)
    .join("\n");

  if (!/has been burned/i.test(allText)) {
    return null;
  }

  const ownerMatch =
    allText.match(/@\s*([^\s,]+)\s*,\s*you will receive/i) ??
    allText.match(/([^\s,]+)\s*,\s*you will receive/i);
  const owner = normalizeKarutaUsername(ownerMatch?.[1]);

  // El nombre de la carta no está garantizado en el texto del burn; si
  // aparece en la descripción y no es la línea del owner, lo tomamos.
  const description = embed.description?.trim();
  const cardName =
    description && !/you will receive/i.test(description)
      ? description
      : undefined;

  return { cardName, ownerUsername: owner };
}

type ParsedKarutaTransfer = {
  code: string;
  toUserId?: string;
};

// Texto plano de un embed, con el markdown afuera (Karuta escribe los codes y
// las estrellas entre backticks y negritas).
function karutaEmbedText(embed: KarutaEmbed, content: string): string {
  return [
    content,
    embed.title,
    embed.description,
    embed.author?.name,
    embed.footer?.text,
    ...(embed.fields ?? []).map((field) => `${field.name}: ${field.value}`),
  ]
    .filter(Boolean)
    .join("\n");
}

// El code de la carta en la línea resumen de una transferencia. Es la misma
// línea que la de `kv` (code · ★★★★ · #print · ◈edición · serie · nombre),
// pero Karuta le cambió el separador con los años ("-" al principio, "·" hoy),
// así que se ancla en las estrellas; si no hay línea con estrellas, se toma el
// code entre backticks (en Karuta el code siempre va en un span de código).
function parseKarutaTransferCode(
  allText: string,
  plainText: string,
): string | undefined {
  const summary = plainText.match(
    /([A-Za-z0-9]{5,32})\s*(?:·|-|—|\|)\s*[★☆]{3,}/,
  );
  if (summary) {
    return summary[1];
  }
  return allText.match(/`([A-Za-z0-9]{5,12})`/)?.[1];
}

// A quién va la carta. El formato conocido es `<@from> → <@to>`; si Karuta lo
// escribe con texto ("to <@id>") también vale, y si sólo hay dos menciones, la
// segunda es la que recibe. Sin destinatario claro no se toca la carta: poner
// el dueño en blanco es peor que dejar la posesión como estaba.
function parseKarutaTransferTarget(plainText: string): string | undefined {
  const arrow = plainText.match(
    /<@!?(\d+)>\s*(?:→|➜|⇒|➡|->|=>)\s*<@!?(\d+)>/,
  );
  if (arrow) {
    return arrow[2];
  }
  const toMention = plainText.match(/\bto\s+<@!?(\d+)>/i);
  if (toMention) {
    return toMention[1];
  }
  const mentions = [...plainText.matchAll(/<@!?(\d+)>/g)].map(
    (match) => match[1],
  );
  return mentions.length >= 2 ? mentions[mentions.length - 1] : undefined;
}

// kg → transferir una carta. El mensaje es un embed "Card Transfer" que primero
// espera la confirmación de la otra persona; cuando la acepta, Karuta lo EDITA
// y dice "Card transfer has been accepted.". Ese edit es el que nos interesa.
//
// De la carta sólo hace falta el code: el print, la edición, el nombre y la
// serie ya están en la colección (los registra `kv`). Y el dueño nuevo sale de
// la mención del destinatario, no de un nombre escrito a mano.
function parseKarutaTransfer(
  embed: KarutaEmbed,
  content: string,
): ParsedKarutaTransfer | null {
  if (!embed.title || !/transfer/i.test(embed.title)) {
    return null;
  }

  const allText = karutaEmbedText(embed, content);

  // Sólo nos interesa cuando la transferencia fue ACEPTADA: antes de eso el
  // embed es el pedido esperando que la otra persona responda.
  if (!/\baccepted\b/i.test(allText)) {
    return null;
  }

  const plainText = allText.replace(/[`*~_]/g, "");
  const code = parseKarutaTransferCode(allText, plainText);
  const toUserId = parseKarutaTransferTarget(plainText);
  if (!code || !toUserId) {
    return null;
  }

  return { code, toUserId };
}

type ParsedKarutaAlbum = {
  albumName?: string;
  background?: string;
  imageUrl?: string;
  ownerUserId?: string;
  page?: number;
  totalPages?: number;
};

// ka → ver un álbum. Formato (embed):
//   Card Album
//   Album: <nombre>
//   Background: <fondo>
//   Owned by <@ID>
//   (imagen con las cartas)
//   Showing page N of M
function parseKarutaAlbum(
  embed: KarutaEmbed,
  content: string,
): ParsedKarutaAlbum | null {
  if (embed.title !== "Card Album") {
    return null;
  }

  const allText = [
    content,
    embed.title,
    embed.description,
    embed.author?.name,
    embed.footer?.text,
    ...(embed.fields ?? []).map((field) => `${field.name}: ${field.value}`),
  ]
    .filter(Boolean)
    .join("\n");

  const albumMatch = allText.match(/album:\s*([^\n]+)/i);
  if (!albumMatch) {
    return null;
  }

  const backgroundMatch = allText.match(/background:\s*([^\n]+)/i);
  const ownerMatch = allText.match(/owned by\s+<@!?(\d+)>/i);
  const pageMatch = allText.match(/showing page\s+(\d+)\s+of\s+(\d+)/i);

  // Karuta a veces manda el nombre/fondo con markdown (**negrita**, `code`):
  // lo limpiamos para no guardar los asteriscos como parte del texto.
  const albumName = stripKarutaMarkdown(albumMatch[1]);
  const background = backgroundMatch?.[1]
    ? stripKarutaMarkdown(backgroundMatch[1])
    : undefined;

  return {
    albumName: albumName || undefined,
    background: background || undefined,
    imageUrl: embed.image?.url || undefined,
    ownerUserId: ownerMatch?.[1],
    page: pageMatch ? Number(pageMatch[1]) : undefined,
    totalPages: pageMatch ? Number(pageMatch[2]) : undefined,
  };
}

// Criterio de rareza (OR): print ≤ máx O wishlist ≥ mín. Se usa para decidir
// qué cartas se registran en la colección (kv) y para el feed de drops.
function karutaRareReasons(
  printNumber: number | undefined,
  wishlistCount: number | undefined,
  config: {
    karutaRarePrintMax?: number;
    karutaRareWishlistMin?: number;
  },
): string[] {
  const printMax = config.karutaRarePrintMax ?? 10;
  const wishlistMin = config.karutaRareWishlistMin ?? 3;
  const reasons: string[] = [];

  if (printNumber !== undefined && printNumber <= printMax) {
    reasons.push(`Print #${printNumber}`);
  }
  if (wishlistCount !== undefined && wishlistCount >= wishlistMin) {
    reasons.push(`${wishlistCount} wishlists`);
  }

  return reasons;
}

async function postKarutaGrab(
  guildId: string,
  sourceMessageId: string,
  grab: {
    cardName: string;
    code: string;
    grabberUserId?: string;
    grabberUsername?: string;
    wishlistCount?: number;
  },
): Promise<{ ok: boolean; processed: boolean }> {
  const baseUrl = env.BOT_CONFIG_API_URL?.trim().replace(/\/+$/, "");
  const token = env.BOT_CONFIG_API_TOKEN?.trim();
  if (!baseUrl || !token) {
    return { ok: false, processed: false };
  }

  const controller = new AbortController();
  setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(
      `${baseUrl}/internal/guilds/${encodeURIComponent(guildId)}/karuta/grabs`,
      {
        body: JSON.stringify({
          cardName: grab.cardName,
          code: grab.code,
          grabberUserId: grab.grabberUserId,
          grabberUsername: grab.grabberUsername,
          sourceMessageId,
          wishlistCount: grab.wishlistCount,
        }),
        headers: {
          "content-type": "application/json",
          "x-bot-token": token,
        },
        method: "POST",
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      console.warn(
        `[discord-bot] Karuta grab POST falló (${response.status}) para guild ${guildId}.`,
      );
      return { ok: false, processed: false };
    }

    // La API responde `processed: false` cuando la carta no está registrada
    // (nunca se vio con `kv`), así el diagnóstico puede decirlo con certeza.
    const data = (await response.json().catch(() => null)) as {
      processed?: boolean;
    } | null;

    return { ok: true, processed: data?.processed === true };
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Karuta grab POST error: ${getErrorMessage(error)}`,
    );
    return { ok: false, processed: false };
  }
}

async function postKarutaCard(
  guildId: string,
  card: ParsedKarutaKv,
): Promise<boolean> {
  const baseUrl = env.BOT_CONFIG_API_URL?.trim().replace(/\/+$/, "");
  const token = env.BOT_CONFIG_API_TOKEN?.trim();
  if (!baseUrl || !token) {
    return false;
  }

  const controller = new AbortController();
  setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(
      `${baseUrl}/internal/guilds/${encodeURIComponent(guildId)}/karuta/cards`,
      {
        body: JSON.stringify({
          cardName: card.cardName,
          code: card.code,
          edition: card.edition,
          imageUrl: card.imageUrl,
          ownerUserId: card.ownerUserId,
          ownerUsername: card.ownerUsername,
          printNumber: card.printNumber,
          series: card.series,
          wishlistCount: card.wishlistCount,
        }),
        headers: {
          "content-type": "application/json",
          "x-bot-token": token,
        },
        method: "POST",
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      console.warn(
        `[discord-bot] Karuta card upsert falló (${response.status}) para guild ${guildId}.`,
      );
      return false;
    }

    return true;
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Karuta card upsert error: ${getErrorMessage(error)}`,
    );
    return false;
  }
}

async function postKarutaBurn(
  guildId: string,
  burn: ParsedKarutaBurn,
): Promise<boolean> {
  const baseUrl = env.BOT_CONFIG_API_URL?.trim().replace(/\/+$/, "");
  const token = env.BOT_CONFIG_API_TOKEN?.trim();
  if (!baseUrl || !token) {
    return false;
  }

  const controller = new AbortController();
  setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(
      `${baseUrl}/internal/guilds/${encodeURIComponent(guildId)}/karuta/cards/burn`,
      {
        body: JSON.stringify({
          cardName: burn.cardName,
          ownerUsername: burn.ownerUsername,
        }),
        headers: {
          "content-type": "application/json",
          "x-bot-token": token,
        },
        method: "POST",
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      console.warn(
        `[discord-bot] Karuta card burn falló (${response.status}) para guild ${guildId}.`,
      );
      return false;
    }

    return true;
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Karuta card burn error: ${getErrorMessage(error)}`,
    );
    return false;
  }
}

// Carta que alguien levantó con `k` y que no estaba en la colección (nunca se
// vio con `kv`). El aviso del grab es texto: trae el nombre, el code y quién la
// agarró, pero no la rareza. Entonces se decide con lo que haya:
//   - la wishlist, que la resuelve Card Companion (llenar el hueco típico), y
//   - el print/edición/arte, si la carta pasó por el canal hace poco y quedó en
//     `seenKarutaCards` (un `kv` o `kci` de alguien).
// Si con eso no alcanza el criterio de rareza, no se registra: se completa
// cuando alguien la mire con `kv`.
async function registerKarutaCardFromGrab(input: {
  cardName: string;
  code: string;
  grabberUserId?: string;
  grabberUsername?: string;
  guildConfig: Awaited<ReturnType<typeof getGuildConfig>>;
  guildId: string;
  wishlistCount?: number;
}): Promise<void> {
  const seen = readSeenKarutaCard(input.guildId, input.code);
  const reasons = karutaRareReasons(
    seen?.printNumber,
    input.wishlistCount,
    input.guildConfig,
  );
  if (reasons.length === 0) {
    console.log(
      `[discord-bot] Karuta grab no registrado (no rara): ${input.code} print=${seen?.printNumber ?? "?"} wishlist=${input.wishlistCount ?? "?"}`,
    );
    return;
  }

  const saved = await postKarutaCard(input.guildId, {
    cardName: seen?.cardName ?? input.cardName,
    code: input.code,
    edition: seen?.edition,
    imageUrl: seen?.imageUrl,
    ownerUserId: input.grabberUserId,
    ownerUsername: input.grabberUsername,
    printNumber: seen?.printNumber,
    series: seen?.series,
    wishlistCount: input.wishlistCount,
  });
  if (saved) {
    console.log(
      `[discord-bot] Karuta carta registrada por grab: ${input.code} (${input.grabberUsername ?? "?"}) rara por ${reasons.join(" + ")}`,
    );
  }
}

async function postKarutaTransfer(
  guildId: string,
  transfer: { code: string; toUserId?: string; toUsername?: string },
): Promise<boolean> {
  const baseUrl = env.BOT_CONFIG_API_URL?.trim().replace(/\/+$/, "");
  const token = env.BOT_CONFIG_API_TOKEN?.trim();
  if (!baseUrl || !token) {
    return false;
  }

  const controller = new AbortController();
  setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(
      `${baseUrl}/internal/guilds/${encodeURIComponent(guildId)}/karuta/transfers`,
      {
        body: JSON.stringify({
          code: transfer.code,
          toUserId: transfer.toUserId,
          toUsername: transfer.toUsername,
        }),
        headers: {
          "content-type": "application/json",
          "x-bot-token": token,
        },
        method: "POST",
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      console.warn(
        `[discord-bot] Karuta transfer POST falló (${response.status}) para guild ${guildId}.`,
      );
      return false;
    }

    return true;
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Karuta transfer POST error: ${getErrorMessage(error)}`,
    );
    return false;
  }
}

// Quién recibe la carta: el nombre visible del server; si ya no está (o no se
// pudo leer), el username global, para no dejar la carta con dueño vacío.
async function resolveKarutaUsername(
  message: Message,
  userId: string,
): Promise<string | undefined> {
  const member = await message.guild?.members.fetch(userId).catch(() => null);
  if (member) {
    return member.displayName;
  }
  const user = await message.client.users.fetch(userId).catch(() => null);
  return user?.username;
}

// Transferencia aceptada: resuelve el nombre del que recibe y le avisa al API
// para que le cambie el dueño a la carta (por code).
async function saveKarutaTransfer(
  message: Message,
  transfer: ParsedKarutaTransfer,
): Promise<boolean> {
  if (!message.guildId || !transfer.toUserId) {
    return false;
  }
  const toUsername = await resolveKarutaUsername(message, transfer.toUserId);
  const saved = await postKarutaTransfer(message.guildId, {
    code: transfer.code,
    toUserId: transfer.toUserId,
    toUsername,
  });
  if (saved) {
    console.log(
      `[discord-bot] Karuta transfer aceptado: ${transfer.code} → ${toUsername ?? transfer.toUserId}`,
    );
  }
  return saved;
}

// Diagnóstico: una transferencia aceptada que no supimos leer se pierde en
// silencio (y el hub sigue mostrando al dueño viejo). Que quede el texto en el
// log para poder ajustar el parser si Karuta cambia el formato.
function logUnparsedKarutaTransfer(
  embed: KarutaEmbed,
  content: string,
): void {
  if (!embed.title || !/transfer/i.test(embed.title)) {
    return;
  }
  const text = karutaEmbedText(embed, content);
  if (!/\baccepted\b/i.test(text)) {
    return;
  }
  console.warn(
    `[discord-bot] Karuta transfer aceptada sin parsear: ${text
      .replace(/\n/g, " | ")
      .slice(0, 300)}`,
  );
}

async function postKarutaAlbum(
  guildId: string,
  album: ParsedKarutaAlbum & {
    channelId?: string;
    messageId?: string;
    ownerUsername?: string;
  },
): Promise<boolean> {
  const baseUrl = env.BOT_CONFIG_API_URL?.trim().replace(/\/+$/, "");
  const token = env.BOT_CONFIG_API_TOKEN?.trim();
  if (!baseUrl || !token) {
    return false;
  }

  const controller = new AbortController();
  setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(
      `${baseUrl}/internal/guilds/${encodeURIComponent(guildId)}/karuta/albums`,
      {
        body: JSON.stringify({
          albumName: album.albumName,
          background: album.background,
          channelId: album.channelId,
          imageUrl: album.imageUrl,
          messageId: album.messageId,
          ownerUserId: album.ownerUserId,
          ownerUsername: album.ownerUsername,
          page: album.page,
          totalPages: album.totalPages,
        }),
        headers: {
          "content-type": "application/json",
          "x-bot-token": token,
        },
        method: "POST",
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      console.warn(
        `[discord-bot] Karuta album POST falló (${response.status}) para guild ${guildId}.`,
      );
      return false;
    }

    return true;
  } catch (error: unknown) {
    console.warn(
      `[discord-bot] Karuta album POST error: ${getErrorMessage(error)}`,
    );
    return false;
  }
}

// Procesa un embed tipo kv (ver carta). Devuelve true si el embed era kv
// (registrada, ignorada o no rara); false si no matcheaba kv. Se usa en
// MessageCreate y MessageUpdate porque Karuta a veces edita el mensaje para
// agregar la imagen final de la carta (igual que con los álbumes).
async function processKarutaKv(
  message: Message,
  rawEmbed: KarutaEmbed,
  guildConfig: Awaited<ReturnType<typeof getGuildConfig>>,
): Promise<boolean> {
  if (!message.guildId) {
    return false;
  }

  const kv = parseKarutaKv(rawEmbed, message.content);
  if (!kv) {
    return false;
  }

  const rawDesc = rawEmbed.description
    ? rawEmbed.description.replace(/\n/g, " ").slice(0, 220)
    : "";
  console.log(
    `[discord-bot] Karuta kv parseada: ${kv.code} print=${kv.printNumber ?? "?"} edición=${kv.edition ?? "?"} serie=${kv.series ?? "?"} nombre=${kv.cardName ?? "?"} image=${kv.imageUrl ? "sí" : "no"} | ${rawDesc}`,
  );

  // Karuta no muestra la wishlist en kv, así que la resolvemos del aviso de
  // Card Companion (fresco o de la base). Sin esto el criterio de wishlist no
  // se aplicaba al registrar con kv y una carta popular con print alto quedaba
  // afuera de "cartas raras".
  const wishlistFromDrop = kv.cardName
    ? await resolveKarutaWishlist(
        message.guildId,
        message.channelId,
        kv.cardName,
      )
    : undefined;
  const effectiveWishlist = wishlistFromDrop ?? kv.wishlistCount;

  const reasons = karutaRareReasons(
    kv.printNumber,
    effectiveWishlist,
    guildConfig,
  );
  if (reasons.length === 0) {
    console.log(
      `[discord-bot] Karuta kv ignorada (no rara): ${kv.code} print=${kv.printNumber ?? "?"} wishlist=${effectiveWishlist ?? "?"}`,
    );
    return true;
  }

  // El dueño viene como mención (<@ID>) en el embed. Solo registramos
  // cartas de miembros del server: si no podemos resolverlo, saltamos.
  if (kv.ownerUserId && !kv.ownerUsername) {
    const member = await message.guild?.members
      .fetch(kv.ownerUserId)
      .catch(() => null);
    if (!member) {
      console.log(
        `[discord-bot] Karuta kv ignorada: dueño <@${kv.ownerUserId}> no está en el server (${kv.code})`,
      );
      return true;
    }
    kv.ownerUsername = member.displayName;
  }

  // Karuta a veces postea primero el embed SIN la imagen y la agrega al
  // EDITAR el mensaje (que procesamos en MessageUpdate). Si esta vista no
  // trae imagen todavía, no registramos/actualizamos la carta: así no se
  // crean tarjetas "sin imagen" ni se pisa una imagen buena con nada.
  if (!kv.imageUrl) {
    console.log(
      `[discord-bot] Karuta kv sin imagen, se espera el edit: ${kv.code}`,
    );
    return true;
  }

  const saved = await postKarutaCard(message.guildId, {
    ...kv,
    wishlistCount: effectiveWishlist,
  });
  if (saved) {
    console.log(
      `[discord-bot] Karuta kv registrada: ${kv.code} (${kv.ownerUsername ?? "?"}) rara por ${reasons.join(" + ")}`,
    );
  }
  return true;
}

async function handleKarutaDropMessage(message: Message): Promise<void> {
  if (!message.inGuild() || !message.author.bot) {
    return;
  }

  if (!isRemoteStoreEnabled()) {
    return;
  }

  const guildConfig = await getGuildConfig(message.guildId).catch(() => null);
  if (!guildConfig?.karutaWatchEnabled) {
    return;
  }

  const karutaBotUserId =
    guildConfig.karutaBotUserId?.trim() || DEFAULT_KARUTA_BOT_USER_ID;

  // El canal vigilado es donde Karuta postea drops, `kv`, `ka`... Los trades
  // (`kg`) pueden caer en cualquier canal del server: el mensaje lo manda
  // igual el bot de Karuta y la posesión es la misma, así que esos se procesan
  // siempre (los `kv` de otro canal no, para no llenar la colección con lo que
  // se hable fuera del canal de Karuta).
  const inWatchedChannel =
    !guildConfig.karutaChannelId ||
    message.channelId === guildConfig.karutaChannelId;

  // Card Companion (u otro bot) anuncia la wishlist de un drop. No es el bot
  // de Karuta, así que lo procesamos aparte y salimos.
  if (message.author.id !== karutaBotUserId) {
    // Nuestros propios mensajes también son de un bot: los ignoramos.
    if (message.author.id === client.user?.id || !inWatchedChannel) {
      return;
    }

    // Card Companion puede mandar el aviso como texto o como embed: parseamos
    // ambos (antes solo mirábamos `content`, así que los avisos en embed se
    // perdían por completo).
    // OJO: NO registramos drops (esa feature se quitó). Las wishlists que
    // anuncia Card Companion nos sirven para enriquecer la carta cuando
    // alguien la agarra (ver el caché `pendingCardCompanionWishlists`).
    const texts = collectKarutaMessageTexts(message);
    const lines = parseCardCompanionDrop(...texts);
    if (lines.length === 0) {
      return;
    }

    rememberCardCompanionWishlists(message.guildId, message.channelId, lines);
    // Además de la memoria corta, las guardamos en la base: así un `kv`
    // posterior (cuando el aviso ya venció) también las puede usar.
    await pushKarutaWishlists(message.guildId, lines);
    console.log(
      `[discord-bot] Card Companion wishlists recordadas: ${lines.length} cartas`,
    );
    return;
  }

  // 1) Grab: texto plano, sin embed ("@X took the <name> card `<code>`!").
  //    Si el code ya está en la colección, se transfiere la posesión al
  //    grabber; si no está, se registra como rara cuando cumple el criterio.
  const grab = inWatchedChannel ? parseKarutaGrab(message.content) : null;
  if (grab) {
    const grabberUserId = grab.mentionedUserId;
    const grabberUsername = grabberUserId
      ? ((message.mentions.members?.get(grabberUserId)?.displayName ??
          message.mentions.users.get(grabberUserId)?.username) ??
        (await resolveKarutaUsername(message, grabberUserId)))
      : undefined;
    const wishlistCount = await resolveKarutaWishlist(
      message.guildId,
      message.channelId,
      grab.cardName,
    );
    if (wishlistCount === undefined) {
      // Si Card Companion anunció cartas en este canal y no encontramos esta,
      // el problema es cómo se cruzan los nombres (formato nuevo).
      const pending = pendingCardCompanionNames(
        message.guildId,
        message.channelId,
      );
      if (pending.length > 0) {
        console.warn(
          `[discord-bot] Karuta: no encontré la wishlist de "${grab.cardName}" (${grab.code}). Anunciadas en el canal: ${pending.join(" | ")}`,
        );
      }
    }
    const grabResult = await postKarutaGrab(message.guildId, message.id, {
      cardName: grab.cardName,
      code: grab.code,
      grabberUserId,
      grabberUsername,
      wishlistCount,
    });
    if (grabResult.ok) {
      console.log(
        `[discord-bot] Karuta grab detectado: ${grab.code} por ${grabberUsername ?? "?"} wishlist=${wishlistCount ?? "?"}${grabResult.processed ? "" : " (no registrada)"}`,
      );
      if (!grabResult.processed) {
        await registerKarutaCardFromGrab({
          cardName: grab.cardName,
          code: grab.code,
          grabberUserId,
          grabberUsername,
          guildConfig,
          guildId: message.guildId,
          wishlistCount,
        });
      }
    }
    return;
  }

  const embeds = message.embeds.map((embed) => embed.toJSON());
  if (embeds.length === 0) {
    return;
  }

  for (const rawEmbed of embeds) {
    // Cualquier embed de carta que pase por el canal (kv, kci, transfer):
    // guardamos sus datos por si después alguien la levanta con `k`.
    rememberSeenKarutaCard(message.guildId, rawEmbed, message.content);

    // Transferencia (kg) aceptada: cambia el dueño de la carta (vale en
    // cualquier canal, ver `inWatchedChannel`).
    const transfer = parseKarutaTransfer(rawEmbed, message.content);
    if (transfer) {
      await saveKarutaTransfer(message, transfer);
      continue;
    }
    logUnparsedKarutaTransfer(rawEmbed, message.content);

    if (!inWatchedChannel) {
      continue;
    }

    // Burn (kb): da de baja la carta quemada.
    const burn = parseKarutaBurn(rawEmbed, message.content);
    if (burn) {
      await postKarutaBurn(message.guildId, burn);
      continue;
    }

    // kv (ver carta): registra en la colección SOLO si es rara (OR).
    if (await processKarutaKv(message, rawEmbed, guildConfig)) {
      continue;
    }

    // Álbum (ka): registra la colección del usuario (solo miembros).
    const album = parseKarutaAlbum(rawEmbed, message.content);
    if (album) {
      if (!album.ownerUserId) {
        continue;
      }
      const member = await message.guild?.members
        .fetch(album.ownerUserId)
        .catch(() => null);
      if (!member) {
        console.log(
          `[discord-bot] Karuta album ignorado: dueño <@${album.ownerUserId}> no está en el server (${album.albumName ?? "?"})`,
        );
        continue;
      }
      const ownerUsername = member.displayName;
      const saved = await postKarutaAlbum(message.guildId, {
        ...album,
        channelId: message.channelId,
        messageId: message.id,
        ownerUsername,
      });
      if (saved) {
        console.log(
          `[discord-bot] Karuta album registrado: ${album.albumName ?? "?"} de ${ownerUsername}`,
        );
      }
      continue;
    }

    // Diagnóstico: no matcheó nada conocido. Solo volcamos embeds que
    // parezcan cartas para no llenar el log con Reminders.
    if (
      (rawEmbed.image || rawEmbed.title === "Card Details") &&
      rawEmbed.title !== "Card Transfer" &&
      rawEmbed.title !== "Card Album"
    ) {
      console.log(
        `[discord-bot] Karuta embed sin matchear: ${JSON.stringify(rawEmbed)}`,
      );
    }
  }
}

// Los comandos con prefix responden en el canal: sin cooldown, un ida y vuelta
// rápido se convierte en spam de un solo usuario.
const PREFIX_COMMAND_COOLDOWN_MS = 3000;
const prefixCommandCooldowns = new Map<string, number>();

function parsePrefixFromMessage(message: Message): ParsedPrefixCommand | null {
  if (message.author.bot || !message.inGuild()) {
    return null;
  }
  if (env.DISCORD_GUILD_ID && message.guildId !== env.DISCORD_GUILD_ID) {
    return null;
  }
  return parsePrefixCommand(message.content);
}

async function handlePrefixCommand(
  message: Message,
  parsed: ParsedPrefixCommand,
): Promise<void> {
  const cooldownKey = `${message.guildId}:${message.author.id}`;
  const now = Date.now();
  const lastUsed = prefixCommandCooldowns.get(cooldownKey) ?? 0;
  if (now - lastUsed < PREFIX_COMMAND_COOLDOWN_MS) {
    return;
  }
  prefixCommandCooldowns.set(cooldownKey, now);

  if (!message.channel.isSendable()) {
    return;
  }

  try {
    const reply = await parsed.command.run(parsed.ctx);
    // El mensaje del comando se queda: borrarlo hacía desaparecer lo que la
    // persona escribió. Se responde citándolo (sin ping) para que se lea como
    // una respuesta y no como un mensaje suelto del bot.
    await message.reply({
      allowedMentions: { repliedUser: false },
      content: reply.content,
    });
  } catch (error) {
    console.error(
      `[discord-bot] prefix command "${parsed.command.name}" failed`,
      { guildId: message.guildId, error },
    );
  }
}

client.on(Events.MessageCreate, (message) => {
  const memberRoles = message.member
    ? Array.from(message.member.roles.cache.keys())
    : undefined;

  const prefixCommand = parsePrefixFromMessage(message);
  if (prefixCommand) {
    // Los comandos con prefix no dan XP: si no, repetirlos sube de nivel.
    void handlePrefixCommand(message, prefixCommand);
  } else {
    void awardXpForMessage(message, memberRoles);
  }
  void handleKarutaDropMessage(message);
});

// Los mensajes de Karuta se EDITA en varios casos:
//   - kg: la transferencia pasa de "pendiente" a "Card transfer has been
//     accepted.".
//   - ka: la imagen del álbum se reemplaza por la real (o cambia de página).
// Por eso procesamos ambos en MessageUpdate.
async function handleKarutaMessageUpdate(message: Message): Promise<void> {
  if (!message.inGuild() || !message.author.bot) {
    return;
  }
  if (!isRemoteStoreEnabled()) {
    return;
  }

  const guildConfig = await getGuildConfig(message.guildId).catch(() => null);
  if (!guildConfig?.karutaWatchEnabled) {
    return;
  }

  const karutaBotUserId =
    guildConfig.karutaBotUserId?.trim() || DEFAULT_KARUTA_BOT_USER_ID;
  if (message.author.id !== karutaBotUserId) {
    return;
  }
  // Igual que en MessageCreate: el trade puede caer en cualquier canal, el
  // resto (kv, álbumes) sólo en el canal vigilado.
  const inWatchedChannel =
    !guildConfig.karutaChannelId ||
    message.channelId === guildConfig.karutaChannelId;

  for (const rawEmbed of message.embeds.map((embed) => embed.toJSON())) {
    // Igual que en MessageCreate: la carta queda cacheada para un grab
    // posterior.
    rememberSeenKarutaCard(message.guildId, rawEmbed, message.content);

    // Transferencia aceptada (Karuta edita el mensaje del pedido).
    const transfer = parseKarutaTransfer(rawEmbed, message.content);
    if (transfer) {
      await saveKarutaTransfer(message, transfer);
      continue;
    }
    logUnparsedKarutaTransfer(rawEmbed, message.content);

    if (!inWatchedChannel) {
      continue;
    }

    // kv editado: Karuta a veces agrega la imagen final de la carta
    // editando el mensaje (igual que con los álbumes).
    if (await processKarutaKv(message, rawEmbed, guildConfig)) {
      continue;
    }

    // Álbum editado: imagen final (reemplaza el placeholder "Loading...") o
    // cambio de página.
    const album = parseKarutaAlbum(rawEmbed, message.content);
    if (album) {
      if (!album.ownerUserId) {
        continue;
      }
      const member = await message.guild?.members
        .fetch(album.ownerUserId)
        .catch(() => null);
      if (!member) {
        console.log(
          `[discord-bot] Karuta album ignorado (edit): dueño <@${album.ownerUserId}> no está en el server`,
        );
        continue;
      }
      const saved = await postKarutaAlbum(message.guildId, {
        ...album,
        channelId: message.channelId,
        messageId: message.id,
        ownerUsername: member.displayName,
      });
      if (saved) {
        console.log(
          `[discord-bot] Karuta album actualizado (edit): ${album.albumName ?? "?"} pág ${album.page ?? 1}`,
        );
      }
      continue;
    }
  }
}

client.on(Events.MessageUpdate, async (_oldMessage, newMessage) => {
  if (newMessage.partial) {
    try {
      await newMessage.fetch();
    } catch {
      return;
    }
  }
  await handleKarutaMessageUpdate(newMessage as Message);
});

client.on(Events.GuildMemberAdd, async (member) => {
  const message = buildWelcomeMessage(member.id);

  await sendMemberLog(member.guild.id, member.guild.systemChannelId, message);

  const guildConfig = await getGuildConfig(member.guild.id).catch(() => null);
  const defaultRoleId = guildConfig?.defaultRoleId;
  if (!defaultRoleId) {
    return;
  }

  await member.roles
    .add(defaultRoleId, "Rol de entrada del servidor")
    .catch((error: unknown) => {
      console.error("[discord-bot] Failed to assign entry role", {
        error,
        guildId: member.guild.id,
        memberId: member.id,
        roleId: defaultRoleId,
      });
    });
});

client.on(Events.GuildMemberRemove, async (member) => {
  // El nick hay que leerlo acá: cuando termina el evento el miembro ya salió y
  // el cache lo suelta, así que después no hay de dónde sacarlo.
  const memberName = formatMemberLogName(
    member,
    await resolveLeaveAccount(member).catch(() => null),
  );
  const leaveDetails = await resolveMemberLeaveDetails(member).catch(
    () => ({ kind: "leave" }) as MemberLeaveDetails,
  );
  const message = formatLeaveMessage(memberName, member.id, leaveDetails);

  await sendMemberLog(member.guild.id, member.guild.systemChannelId, message);
});

client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
  const guildId = newState.guild.id;
  const userId = oldState.id ?? newState.member?.id;
  const oldChannelId = oldState.channelId;
  const newChannelId = newState.channelId;

  if (userId) {
    if (oldChannelId && oldChannelId !== newChannelId) {
      closeVoiceSession(guildId, userId, oldChannelId);
    }

    if (newChannelId && newChannelId !== oldChannelId) {
      const isBot = Boolean(newState.member?.user.bot);
      const isAfkChannel = newChannelId === newState.guild.afkChannelId;
      if (!isBot && !isAfkChannel) {
        openVoiceSession(guildId, userId, newChannelId);
      }
    }
  }

  // Rol cárcel: sólo puede estar en la sala que creó. Va antes de crear salas
  // para que un miembro cárcel que entra al canal creador no genere la suya y
  // después quede bloqueado en ella.
  if (
    newChannelId &&
    newChannelId !== oldChannelId &&
    newState.member &&
    newState.channel
  ) {
    const jailRoleIds = (await getGuildConfig(guildId)).jailedVoiceRoleIds ?? [];
    if (jailRoleIds.length > 0) {
      const isTemporary = await isTemporaryVoiceChannel(guildId, newChannelId);
      if (isTemporary && newState.channel.isVoiceBased()) {
        await enforceJailOnJoin(
          newState.channel,
          newState.member,
          jailRoleIds,
        ).catch(() => false);
      }
    }
  }

  if (newChannelId && newChannelId !== oldChannelId) {
    await createDynamicVoiceChannelForMember(newState).catch(
      (error: unknown) => {
        console.error("[discord-bot] Failed to create dynamic voice channel", {
          guildId: newState.guild.id,
          memberId: newState.member?.id,
          error,
        });
      },
    );
  }

  if (oldChannelId && oldChannelId !== newChannelId) {
    await maybeDeleteTemporaryVoiceChannel(oldState).catch((error: unknown) => {
      console.error("[discord-bot] Failed to delete dynamic voice channel", {
        guildId: oldState.guild.id,
        channelId: oldState.channelId,
        error,
      });
    });
  }

  // Auto-leave del bot de música si el canal queda sin oyentes.
  const botId = client.user?.id;
  const involvedChannel = newState.channel ?? oldState.channel;
  if (involvedChannel && newState.id !== botId && oldState.id !== botId) {
    checkMusicChannelEmpty(involvedChannel);
  }
});

// ── Juegos que se juegan en el server ──────────────────────────────
// "Playing" (type 0) con applicationId es el juego que Discord detectó. Solo
// se ve para quien comparte su actividad.
function playingActivity(
  presence: Presence,
): { applicationId: string; applicationName: string } | null {
  for (const activity of presence.activities) {
    if (activity.type === ActivityType.Playing && activity.applicationId) {
      return {
        applicationId: activity.applicationId,
        applicationName: activity.name,
      };
    }
  }
  return null;
}

function reportPresence(presence: Presence): boolean {
  const guildId = presence.guild?.id;
  const userId = presence.userId;
  if (!guildId || !userId || presence.user?.bot) {
    return false;
  }
  const activity = playingActivity(presence);
  trackGamePresence({
    applicationId: activity?.applicationId ?? null,
    applicationName: activity?.applicationName ?? null,
    guildId,
    userId,
  });
  return true;
}

client.on(Events.PresenceUpdate, (_oldPresence, newPresence) => {
  reportPresence(newPresence);
});

// Arrancar no pierde lo que ya está pasando: se relee la caché de presencias.
function trackGuildPresencesAtStartup(readyClient: Client<true>): void {
  if (!isGameTrackingEnabled()) {
    return;
  }
  let tracked = 0;
  for (const guild of readyClient.guilds.cache.values()) {
    for (const presence of guild.presences.cache.values()) {
      if (reportPresence(presence)) {
        tracked += 1;
      }
    }
  }
  console.log(`[discord-bot] Game activity: ${tracked} presences tracked`);
  void flushGameActivity();
}

if (env.BOT_DISABLED) {
  console.log("[discord-bot] BOT_DISABLED is enabled. Skipping Discord login.");
} else {
  // La caché de archivos del contenedor se factura y no se libera sola: cuando
  // pasa el tope, el proceso se reinicia y Railway lo levanta con la caché en
  // cero. Se registra después del login para no matar un arranque fallido.
  startMemoryGuard({
    limitMb: env.MEMORY_RESTART_MB,
    name: "bot",
    shutdown: () => client.destroy(),
  });
  client.login(env.DISCORD_BOT_TOKEN!).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown error";

    if (message.includes("Used disallowed intents")) {
      console.error(
        "[discord-bot] Enable required intents. For member logs, enable Server Members Intent in Discord Developer Portal > Bot.",
      );
    }

    console.error("[discord-bot] Failed to login", error);
    process.exit(1);
  });
}
