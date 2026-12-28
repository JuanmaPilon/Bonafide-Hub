import Fastify from "fastify";
import type { FastifyRequest } from "fastify";
import compress from "@fastify/compress";
import cors from "@fastify/cors";
import { env } from "./config/env.js";
import { prisma } from "./db/prisma.js";
import {
  cancelReminder,
  createReminder,
  listGuildReminders,
} from "./services/reminders-store.js";
import {
  createAuditLogEntry,
  listAuditLogEntries,
} from "./services/audit-log-store.js";
import { formatAuditMoment, snippetText } from "./services/audit-change.js";
import {
  describeCommunicationChanges,
  describeDailyMessageChanges,
  describeEventChanges,
  describeGuildConfigChanges,
  describeXpConfigChanges,
  type AuditNames,
} from "./services/audit-describe.js";
import {
  createCommunication,
  deleteCommunication,
  getCommunication,
  deleteMessages,
  editMessages,
  listCommunications,
  listPublishedCommunications,
  postMessages,
  reorderCommunications,
  setCommunicationPublication,
  splitForDiscord,
  updateCommunication,
  type Communication,
} from "./services/communications-store.js";
import { resolveMentions } from "./services/mention-resolver.js";
import {
  createDailyMessage,
  deleteDailyMessage,
  listDailyMessages,
  listEnabledDailyMessages,
  updateDailyMessage,
} from "./services/daily-messages-store.js";
import {
  createGuildTag,
  deleteGuildTag,
  listGuildTags,
  seedGuildTagsFromUsage,
  updateGuildTag,
} from "./services/tags-store.js";
import {
  createRaidLog,
  deleteRaidLog,
  extractReportCode,
  hideDuplicateRaidLogs,
  hideRaidLog,
  listHiddenRaidLogs,
  listRaidLogs,
  needsRaidLogRefresh,
  refreshRaidLog,
  showRaidLog,
  syncGuildWatch,
  type RaidLog,
} from "./services/raid-logs-store.js";
import {
  publishRaidLogEntry,
  updateRaidLogEntry,
} from "./services/raid-logs-publisher.js";
import { startRaidLogSync } from "./services/raid-logs-sync.js";
import {
  analyzeRaidLogNight,
  invalidateRaidLogAnalysis,
} from "./services/raid-logs-analysis.js";
import {
  crossRaidAttendance,
  type RaidLogAttendance,
  type RaidLogRosterEntry,
} from "./services/raid-logs-attendance.js";
import { saveRaidLogAlias } from "./services/raid-log-aliases-store.js";
import {
  listGuildGameActivity,
  listUserGameActivity,
  recordGameActivity,
} from "./services/games-activity-store.js";
import {
  burnKarutaCard,
  deleteKarutaAlbum,
  deleteKarutaCard,
  getKarutaAlbumPageImage,
  getKarutaCardImage,
  listAllKarutaAlbums,
  listCachedKarutaAlbumPages,
  listCachedKarutaCardIds,
  listKarutaAlbums,
  listKarutaCardsMissingArt,
  listKarutaWishlists,
  listOwnedKarutaCards,
  processKarutaGrab,
  processKarutaTransfer,
  saveKarutaAlbumPageImage,
  saveKarutaCardImage,
  upsertKarutaAlbum,
  upsertKarutaCard,
  upsertKarutaWishlists,
} from "./services/karuta-store.js";
import {
  downloadDiscordImage,
  fetchDiscordMessageImageUrls,
  isDiscordCdnUrlFresh,
  refreshDiscordAttachmentUrls,
} from "./services/discord-cdn.js";
import {
  BIRTHDAY_EVENT_TYPE,
  EVENT_TYPES,
  RAID_ROLES,
  SIGNUP_ROLES,
  SIGNUP_STATUSES,
  birthdayWindowEnd,
  createEvent,
  createEventImage,
  createRaidSpec,
  deleteEvent,
  deleteEventImage,
  deleteRaidSpec,
  deleteSignup,
  eventAutoCompleteAt,
  eventExistsAt,
  archiveEventOccurrence,
  getEvent,
  getEventPlayerProfile,
  listBirthdayEvents,
  listBirthdaysInProgress,
  listEventImages,
  listEvents,
  listEventsPendingAutoComplete,
  listEventsPendingCloseAnnouncement,
  listRecurrenceSeries,
  listGuildIdsWithEvents,
  listRaidSpecs,
  listReminderDueEvents,
  listReportPendingEvents,
  listPublishedUpcomingEvents,
  eventLibraryImagePath,
  eventPublishesToDiscord,
  getEventImageData,
  getEventImageDataUrl,
  isEventPendingPublication,
  markEventRemindersSent,
  markEventReportSent,
  markEventSignupClosed,
  normalizeEventReminderHours,
  resetEventOccurrence,
  resetSignup,
  setEventDiscordInfo,
  setEventRecurrenceNext,
  type EventTag,
  type HubEvent,
  type RaidSpec,
  updateEvent,
  updateRaidSpec,
  upsertSignup,
  WOW_CLASSES,
} from "./services/events-store.js";
import {
  listGuildMappings,
  saveGuildMappings,
  specMappingKey,
  type GuildMapping,
  type MappingEmoji,
} from "./services/mappings-store.js";
import {
  advanceByUnit,
  advanceSteps,
  recurrenceStep,
  stepsUntil,
} from "./services/event-recurrence.js";
import {
  EVENT_TEMPLATES,
  findEventTemplate,
  summarizeEventTemplate,
} from "./services/event-templates.js";
import {
  buildEventAnnouncementEmbeds,
  buildEventSignupActionRows,
  cleanupEventDiscord,
  fetchGuildIconUrl,
  resolveAnnouncementContent,
  sendDirectMessage,
  startDiscordScheduledEvent,
  syncEventToDiscord,
  updateEventAnnouncement,
  type AnnouncementSignup,
  type EventDiscordOptions,
  type EventRecurrence,
} from "./services/events-discord-publisher.js";
import {
  DEFAULT_EVENT_GAME,
  getGuildConfig,
  normalizeRosterRanks,
  resolveEventGames,
  resolveEventRoles,
  resolveGameLabel,
  ROSTER_RANKS,
  ROSTER_STATE_RANKS,
  type EventGameConfig,
  type EventRoleOption,
  type GuildConfig,
  type RosterRankKey,
  type RosterRankRoles,
  replaceGuildConfig,
  upsertGuildConfig,
} from "./services/guild-config-store.js";
import {
  deleteRosterAlts,
  deleteRosterProfile,
  listRosterAlts,
  listRosterProfiles,
  replaceRosterAlts,
  setRosterProfileActive,
  upsertRosterProfile,
  type RosterAlt,
  type RosterProfile,
  type RosterTag,
} from "./services/roster-store.js";
import {
  benchRoleForGame,
  expectedRoster,
  type RosterMember,
} from "./services/event-roster.js";
import {
  botTopRolePosition,
  colorRamp,
  createGuildRole,
  deleteGuildRole,
  listGuildRoles,
  modifyGuildRole,
  setRolePositions,
  uniqueRoleName,
  type DiscordRole,
  type RoleWriteInput,
} from "./services/discord-roles.js";
import {
  deleteRoleTemplate,
  listRoleTemplates,
  MAX_ROLE_TEMPLATES,
  normalizeRoleColor,
  normalizePermissions,
  normalizeRoleTemplateInput,
  saveRoleTemplate,
} from "./services/role-templates-store.js";
import {
  getXpConfig,
  levelProgress,
  type XpConfig,
  type XpRoleRule,
  upsertXpConfig,
} from "./services/xp-config-store.js";
import { decayStatus } from "./services/xp-decay.js";
import {
  addXp,
  applyXpDecay,  deleteXpProfiles,
  getLeaderboard,
  getMonthlyLeaderboard,
  getXpProfile,
  importXpEntries,
  listXpGuildIds,
  listPendingDecayNotices,
  listXpProfiles,
  markDecayNoticesSent,
  recalcXpLevels,
  resetAllXp,
  resetXpProfile,
  saveLeaderboardIdentities,
  seedXpActivityMarks,
  setXpLevel,
  type XpImportEntry,
  xpMonthKey,
} from "./services/xp-store.js";
import {
  buildClearCookie,
  buildCookieHeader,
  buildSessionCookie,
  clearDiscordSession,
  consumeOAuthState,
  createDiscordSession,
  createOAuthState,
  getDiscordSession,
  getManageGuildFilter,
  getSessionCookieName,
  getStateCookieName,
  parseCookieHeader,
  verifySignedSessionId,
} from "./services/discord-auth.js";

type DiscordTokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  scope: string;
  token_type: string;
};

type DiscordGuildWidgetResponse = {
  id: string;
  name: string;
  instant_invite?: string;
  presence_count?: number;
};

// Módulos por rango de staff. Deben coincidir con STAFF_TIERS de la web
// para poder resolver, a partir de adminRoleModules, qué roles tienen cada
// rango (usado para saber quién recibe las sugerencias).
const STAFF_TIER_MODULES: Record<"admin" | "officer" | "subofficer", string[]> =
  {
    admin: [
      "config",
      "comunicados",
      "raids",
      "daily",
      "xp",
      "karuta",
      "eventos",
    ],
    officer: ["comunicados", "raids", "daily", "karuta", "eventos"],
    subofficer: ["comunicados", "eventos", "raids"],
  };

// Fetch a Discord con reintento ante rate limits (429). Discord manda el
// header retry-after; si no viene, usamos un backoff simple. Así un 429
// transitorio (común con IPs compartidas de Railway) no rompe el login ni
// la resolución de nombres.
async function fetchWithDiscordRetry(
  url: string,
  init: RequestInit,
  maxRetries = 2,
  timeoutMs = 10_000,
): Promise<Response> {
  let response: Response | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    // Timeout por intento: sin esto una conexión colgada con Discord deja la
    // petición abierta hasta que el borde (Cloudflare/Railway) corta con 502.
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status !== 429) {
      return response;
    }

    const retryAfterRaw = response.headers.get("retry-after");
    const retryAfterMs = retryAfterRaw ? Number(retryAfterRaw) * 1000 : NaN;
    const waitMs =
      Number.isFinite(retryAfterMs) && retryAfterMs > 0
        ? retryAfterMs
        : 1000 * (attempt + 1);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }

  return response as Response;
}

async function fetchDiscordJson<T>(
  path: string,
  accessToken: string,
): Promise<T> {
  const response = await fetchWithDiscordRetry(
    `https://discord.com/api/v10${path}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!response.ok) {
    throw new Error(
      `Discord API request failed for ${path} (${response.status})`,
    );
  }

  return (await response.json()) as T;
}

type DiscordGuildMember = {
  avatar?: string | null;
  joined_at?: string | null;
  nick?: string | null;
  premium_since?: string | null;
  roles?: string[];
  user?: {
    avatar?: string | null;
    // Los bots no cuentan como roster esperado (tienen el rol pero no juegan).
    bot?: boolean;
    global_name?: string | null;
    id: string;
    username: string;
  } | null;
};

type LeaderboardUserInfo = {
  avatarUrl: string | null;
  isBooster: boolean;
  nickname: string | null;
  username: string;
};

// Tarjeta de miembro de Inicio (boosters y raid leads): avatar + cómo llamarlo.
type GuildMemberCard = {
  avatarUrl: string | null;
  nickname: string | null;
  userId: string;
  username: string;
};

type GuildBooster = GuildMemberCard & {
  premiumSince: string;
};

// Miembro nuevo (Inicio): cuándo entró y el color de su rol más alto, que es el
// que le pinta el nombre en Discord. Va como número porque así viene de la API
// de Discord; la web lo convierte con `roleColorHex`.
type NewMemberCard = GuildMemberCard & {
  joinedAt: string;
  roleColor: number | null;
  roleSecondaryColor: number | null;
};

function buildAvatarUrl(userId: string, avatarHash: string): string {
  // Discord marca los avatares animados con el hash PREFIJADO "a_"
  // (ej: a_4f8a...). Con eso elegimos la extensión gif.
  const extension = avatarHash.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${extension}?size=128`;
}

// Los avatares de servidor (server avatars) usan OTRA URL en el CDN:
// /guilds/{guildId}/users/{userId}/avatars/{hash}.{ext}
function buildServerAvatarUrl(
  guildId: string,
  userId: string,
  avatarHash: string,
): string {
  const extension = avatarHash.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/guilds/${guildId}/users/${userId}/avatars/${avatarHash}.${extension}?size=128`;
}

// Banner de usuario: https://cdn.discordapp.com/banners/{userId}/{hash}.{ext}
function buildUserBannerUrl(userId: string, bannerHash: string): string {
  const extension = bannerHash.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/banners/${userId}/${bannerHash}.${extension}?size=1024`;
}

// Caché corta de miembros: evita paginar TODA la guild en cada carga del
// leaderboard, que es lo que termina disparando rate limits (429) de
// Discord sobre la IP compartida de Railway.
const guildMembersCache = new Map<
  string,
  { at: number; members: DiscordGuildMember[] }
>();
const GUILD_MEMBERS_TTL_MS = 4 * 60 * 1000;

// Se cambió un rol a mano (roster, staff): la copia cacheada de miembros quedó
// vieja, así que se tira. Sin esto, quitar a alguien del roster lo dejaba
// apareciendo hasta 4 minutos más (el rol viejo seguía en la caché).
function invalidateGuildMembers(guildId: string): void {
  guildMembersCache.delete(guildId);
}

// Caché corta de roles de la guild: la usa el listado de eventos para mandar
// el NOMBRE del rol mínimo junto al evento (así la tarjeta no muestra primero
// "un rol" y después el nombre, que era un parpadeo feo) y también para los
// colores del rol de Server Booster (Inicio y ranking pintan esos nombres con
// el degradado de Discord).
type GuildRoleInfo = {
  boosterColor: number | null;
  boosterSecondaryColor: number | null;
  // Posición y colores de cada rol. Los necesita Inicio para pintar a los
  // miembros nuevos con el color del rol más alto que tienen en Discord.
  meta: Map<
    string,
    { color: number | null; position: number; secondaryColor: number | null }
  >;
  names: Map<string, string>;
};

const guildRolesCache = new Map<string, { at: number } & GuildRoleInfo>();
const GUILD_ROLES_TTL_MS = 5 * 60 * 1000;

async function loadGuildRoles(guildId: string): Promise<GuildRoleInfo> {
  const cached = guildRolesCache.get(guildId);
  if (cached && Date.now() - cached.at < GUILD_ROLES_TTL_MS) {
    return cached;
  }
  const info: GuildRoleInfo = {
    boosterColor: null,
    boosterSecondaryColor: null,
    meta: new Map(),
    names: new Map(),
  };
  if (!env.DISCORD_BOT_TOKEN) {
    return info;
  }
  try {
    const response = await fetchWithDiscordRetry(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/roles`,
      { headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` } },
    );
    if (response.ok) {
      const roles = (await response.json()) as DiscordRole[];
      for (const role of roles) {
        info.names.set(role.id, role.name);
        info.meta.set(role.id, {
          color: role.colors?.primary_color || role.color || null,
          position: role.position ?? 0,
          secondaryColor: role.colors?.secondary_color || null,
        });
        if (role.tags && "premium_subscriber" in role.tags) {
          info.boosterColor = role.colors?.primary_color || role.color || null;
          info.boosterSecondaryColor = role.colors?.secondary_color || null;
        }
      }
      guildRolesCache.set(guildId, { at: Date.now(), ...info });
    }
  } catch {
    // Sin nombres: la tarjeta cae al fallback de la web.
  }
  return info;
}

async function fetchGuildRoleNames(
  guildId: string,
): Promise<Map<string, string>> {
  return (await loadGuildRoles(guildId)).names;
}

// Colores del rol de Server Booster (el `#f47fff → #5865f2` mientras la guild
// no lo cambie). Sale de Discord y no de una constante en la web: si mañana
// editan el rol, la web los sigue sola.
async function fetchBoosterRoleColors(
  guildId: string,
): Promise<{ color: number; secondaryColor?: number } | null> {
  const { boosterColor, boosterSecondaryColor } = await loadGuildRoles(guildId);
  if (!boosterColor) {
    return null;
  }
  return {
    color: boosterColor,
    secondaryColor: boosterSecondaryColor ?? undefined,
  };
}

// Vista pública de un rol de Discord para el panel: los colores con degradado
// vienen en `colors` y el legacy `color` solo trae el principal.
function roleView(role: DiscordRole) {
  return {
    color: role.colors?.primary_color || role.color,
    hoist: role.hoist,
    id: role.id,
    managed: role.managed,
    mentionable: role.mentionable,
    name: role.name,
    permissions: role.permissions ?? "0",
    position: role.position,
    secondaryColor: role.colors?.secondary_color || undefined,
    unicodeEmoji: role.unicode_emoji || undefined,
  };
}

// Caché corta de canales: la usa el registro de auditoría para escribir
// "#logs" en vez del id de Discord, que no le dice nada a quien lo lee.
const guildChannelsCache = new Map<
  string,
  { at: number; names: Map<string, string> }
>();
const GUILD_CHANNELS_TTL_MS = 5 * 60 * 1000;

async function fetchGuildChannelNames(
  guildId: string,
): Promise<Map<string, string>> {
  const cached = guildChannelsCache.get(guildId);
  if (cached && Date.now() - cached.at < GUILD_CHANNELS_TTL_MS) {
    return cached.names;
  }
  const names = new Map<string, string>();
  if (!env.DISCORD_BOT_TOKEN) {
    return names;
  }
  try {
    const response = await fetchWithDiscordRetry(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/channels`,
      { headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` } },
    );
    if (response.ok) {
      const channels = (await response.json()) as Array<{
        id: string;
        name: string;
      }>;
      for (const channel of channels) {
        names.set(channel.id, channel.name);
      }
      guildChannelsCache.set(guildId, { at: Date.now(), names });
    }
  } catch {
    // Sin nombres: el registro cae a mostrar el id.
  }
  return names;
}

/**
 * Nombres de canales y roles para escribir el registro de auditoría.
 * Las consultas van cacheadas (5 min): el registro se guarda al guardar una
 * config, no en un bucle. `withUsers` suma la lista de miembros, que es más
 * pesada: solo la pide el guardado de la config de eventos (ahí se eligen
 * personas para el informe de asistencia).
 */
async function fetchAuditNames(
  guildId: string,
  options: { withUsers?: boolean } = {},
): Promise<AuditNames> {
  const [channels, roles] = await Promise.all([
    fetchGuildChannelNames(guildId),
    fetchGuildRoleNames(guildId),
  ]);

  if (!options.withUsers) {
    return { channels, roles };
  }

  const users = new Map<string, string>();
  for (const member of await fetchAllGuildMembers(guildId)) {
    const id = member.user?.id;
    if (id) {
      users.set(
        id,
        member.nick ?? member.user?.global_name ?? member.user?.username ?? id,
      );
    }
  }
  return { channels, roles, users };
}

// Roster esperado de un evento: ver services/event-roster.ts (los del rol mínimo
// más el bench del roster, que también cuenta y va marcado).

// Rol de Discord del estado "Bench" del roster (Admin → Mapeo). Es lo que hace
// que el bench cuente en los eventos: son parte del roster, solo que no son core.
async function benchRoleIdFor(guildId: string): Promise<string | undefined> {
  const [config, mappings] = await Promise.all([
    getGuildConfig(guildId),
    listGuildMappings(guildId),
  ]);
  return resolveRosterRankRoles(mappings, config).bench;
}

async function fetchAllGuildMembers(
  guildId: string,
): Promise<DiscordGuildMember[]> {
  if (!env.DISCORD_BOT_TOKEN) {
    return [];
  }

  const cached = guildMembersCache.get(guildId);
  if (cached && Date.now() - cached.at < GUILD_MEMBERS_TTL_MS) {
    return cached.members;
  }

  const members: DiscordGuildMember[] = [];
  let after: string | undefined;

  for (let page = 0; page < 10; page += 1) {
    const query = new URLSearchParams({ limit: "1000" });
    if (after) {
      query.set("after", after);
    }

    const response = await fetchWithDiscordRetry(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members?${query.toString()}`,
      {
        headers: {
          Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
        },
      },
    );

    if (!response.ok) {
      console.warn(
        `[api] Discord members fetch failed for guild ${guildId} (${response.status})`,
      );
      throw new Error(
        `Discord members fetch failed for guild ${guildId} (${response.status})`,
      );
    }

    const pageMembers = (await response.json()) as DiscordGuildMember[];
    members.push(...pageMembers);

    if (pageMembers.length < 1000) {
      break;
    }

    const lastMember = pageMembers[pageMembers.length - 1];
    after = lastMember.user?.id;
    if (!after) {
      break;
    }
  }

  if (members.length > 0) {
    guildMembersCache.set(guildId, { at: Date.now(), members });
  }

  return members;
}

// Miembro puntual (GET /guilds/:gid/members/:uid con el token del bot).
// Devuelve el miembro (nick + roles) para guardar el nick de servidor en el
// signup y para evaluar el rol mínimo requerido del evento.
async function fetchGuildMemberRecord(
  guildId: string,
  userId: string,
): Promise<DiscordGuildMember | null> {
  if (!env.DISCORD_BOT_TOKEN) {
    return null;
  }
  try {
    const response = await fetchWithDiscordRetry(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}`,
      {
        headers: {
          Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
        },
      },
    );
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as DiscordGuildMember;
  } catch {
    return null;
  }
}

type GuildRoleSyncResult = {
  detail?: string;
  ok: boolean;
};

async function syncGuildMemberRole(
  guildId: string,
  userId: string,
  roleId: string,
  active: boolean,
): Promise<GuildRoleSyncResult> {
  if (!env.DISCORD_BOT_TOKEN) {
    return { detail: "Falta DISCORD_BOT_TOKEN en el API.", ok: false };
  }
  let response: Response;
  try {
    response = await fetchWithDiscordRetry(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}/roles/${encodeURIComponent(roleId)}`,
      {
        headers: {
          Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
          "User-Agent": "DiscordBot (https://bonafide-cum.com, 1.0)",
        },
        method: active ? "PUT" : "DELETE",
      },
    );
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.warn(
      `[api] roster role sync failed guild=${guildId} user=${userId} role=${roleId} active=${active}: ${detail}`,
    );
    return { detail: `No se pudo contactar a Discord: ${detail}`, ok: false };
  }
  if (response.ok) {
    return { ok: true };
  }
  const body = await response.text().catch(() => "");
  const detail = body
    ? `Discord ${response.status}: ${body}`
    : `Discord ${response.status}`;
  console.warn(
    `[api] roster role sync failed guild=${guildId} user=${userId} role=${roleId} active=${active}: ${detail}`,
  );
  return { detail, ok: false };
}

// Rango del roster pedido en un body. `null` = fuera del roster.
async function syncRosterRankRole(
  guildId: string,
  userId: string,
  rosterRanks: Partial<Record<string, string>> | undefined,
  rank: RosterRankKey | null,
): Promise<GuildRoleSyncResult> {
  // Sin ningún estado mapeado no hay nada que poner ni quitar: devolver ok
  // dejaría a la UI mostrando un cambio que nunca pasó.
  if (ROSTER_STATE_RANKS.every((key) => !rosterRanks?.[key])) {
    return {
      detail: "No hay roles de estado mapeados (Admin → Mapeo → Raid).",
      ok: false,
    };
  }
  if (rank && !rosterRanks?.[rank]) {
    const label =
      ROSTER_RANKS.find((entry) => entry.key === rank)?.label ?? rank;
    return {
      detail: `No hay un rol de Discord configurado para «${label}» (Admin → Mapeo → Raid).`,
      ok: false,
    };
  }
  // Pone el rol del rango pedido y quita los otros estados: el estado de la
  // tarjeta es exactamente el rol de Discord que tiene el miembro. `guild`
  // queda afuera para no quitarle el officer a nadie.
  for (const key of ROSTER_STATE_RANKS) {
    const roleId = rosterRanks?.[key];
    if (!roleId) {
      continue;
    }
    const shouldHave = key === rank;
    const result = await syncGuildMemberRole(
      guildId,
      userId,
      roleId,
      shouldHave,
    );
    if (shouldHave && !result.ok) {
      return result;
    }
  }
  return { ok: true };
}

// Clave de rango válida, `null` para sacarlo del roster o "invalid".
function parseRosterRank(value: unknown): RosterRankKey | null | "invalid" {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const key = String(value);
  return ROSTER_STATE_RANKS.includes(key as RosterRankKey)
    ? (key as RosterRankKey)
    : "invalid";
}

// ── Registro central de mapeos ──────────────────────────────────────
// El catálogo de entidades lo define el código (rangos del roster, clases del
// catálogo); la guild solo elige el rol y/o el emoji de cada una.

function rosterMappingKey(rank: RosterRankKey): string {
  return `roster.${rank}`;
}

// Clave vieja de una entidad del registro: `trial` era el nombre de `bench`.
// Se sigue leyendo para no perder un mapeo guardado antes del renombrado.
const LEGACY_MAPPING_KEYS: Record<string, string> = {
  "roster.bench": "roster.trial",
};

function findMapping(
  mappings: Map<string, GuildMapping>,
  key: string,
): GuildMapping | undefined {
  return mappings.get(key) ?? mappings.get(LEGACY_MAPPING_KEYS[key] ?? "");
}

function classMappingKey(className: string): string {
  return `class.${className}`;
}

// Rangos del roster desde el registro central. Una guild que todavía no mapeó
// nada ahí sigue usando el `rosterRanks` viejo, así no se queda sin roles.
function resolveRosterRankRoles(
  mappings: Map<string, GuildMapping>,
  config: GuildConfig,
): RosterRankRoles {
  const roles: RosterRankRoles = {};
  for (const { key } of ROSTER_RANKS) {
    const roleId = findMapping(mappings, rosterMappingKey(key))?.roleId;
    if (roleId) {
      roles[key] = roleId;
    }
  }
  return Object.keys(roles).length > 0 ? roles : (config.rosterRanks ?? {});
}

// Emoji mapeado por clase, lo que carga el Admin de Mapeo.
function resolveClassEmojis(
  mappings: Map<string, GuildMapping>,
): Record<string, MappingEmoji> {
  const emojis: Record<string, MappingEmoji> = {};
  for (const [key, mapping] of mappings) {
    if (key.startsWith("class.") && mapping.emoji) {
      emojis[key.slice("class.".length)] = mapping.emoji;
    }
  }
  return emojis;
}

// Emoji de clase EFECTIVO: manda el registro central (`class.<Clase>`) y, si la
// clase no está mapeada, se usa el emoji que quedó guardado en las specs de esa
// clase. Ese era el origen antes del módulo de Mapeo: sin este respaldo, las
// clases que la guild ya había personalizado volvían al emoji fijo del código.
function resolveClassEmojisWithFallback(
  mappings: Map<string, GuildMapping>,
  specs: RaidSpec[],
): Record<string, MappingEmoji> {
  const emojis = resolveClassEmojis(mappings);
  for (const spec of specs) {
    const emojiId = spec.emojiId?.trim();
    if (emojis[spec.className] || !emojiId) {
      continue;
    }
    emojis[spec.className] = {
      animated: spec.animated,
      emojiId,
      emojiName: spec.emojiName,
    };
  }
  return emojis;
}

type MappingGroup = {
  key: string;
  label: string;
  rows: Array<{
    emoji?: MappingEmoji;
    key: string;
    label: string;
    roleId?: string;
  }>;
};

// Slug de juego, con la misma regla que la clave interna de la config, para que
// la clave del mapeo y la del juego no se desincronicen.
function gameSlug(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
}

// Clave de un rol de evento en el registro central. El rol se identifica por
// juego + clave: el "tank" de WoW y el "top" de LoL son entidades distintas
// aunque las dos sean roles de inscripción.
function eventRoleMappingKey(game: string, roleKey: string): string {
  return `role.${gameSlug(game)}.${roleKey}`;
}

// Los roles de evento traen un emoji unicode fijo en la plantilla del código.
// Si la guild mapeó uno en Admin → Mapeo, ese manda: es el mismo mecanismo que
// el emoji de las clases del roster.
function applyEventRoleEmojis(
  roles: EventRoleOption[],
  game: string,
  mappings: Map<string, GuildMapping>,
): EventRoleOption[] {
  const key = gameSlug(game);
  return roles.map((role) => {
    const emoji = findMapping(
      mappings,
      eventRoleMappingKey(key, role.key),
    )?.emoji;
    if (!emoji) {
      return role;
    }
    return {
      ...role,
      // El custom manda y el unicode queda como texto alternativo (igual que en
      // normalizeEventRoles).
      animated: emoji.emojiId ? Boolean(emoji.animated) : false,
      emoji: emoji.emojiId ? undefined : emoji.unicode,
      emojiId: emoji.emojiId,
      emojiName: emoji.emojiName,
    };
  });
}

// Roles de un juego con el mapeo ya aplicado. Evita que cada llamador tenga que
// acordarse de leer los mapeos (si se olvida uno, ese sector vuelve a mostrar
// los emojis viejos y parece que el mapeo no funciona).
async function resolveEventRolesFor(
  guildId: string,
  game: string | null | undefined,
  config?: GuildConfig,
): Promise<EventRoleOption[]> {
  const [guildConfig, mappings] = await Promise.all([
    config ? Promise.resolve(config) : getGuildConfig(guildId),
    listGuildMappings(guildId),
  ]);
  const key = gameSlug(game) || DEFAULT_EVENT_GAME;
  return applyEventRoleEmojis(
    resolveEventRoles(guildConfig, key),
    key,
    mappings,
  );
}

// Grupo de Mapeo con los roles de un juego, tal como los ve la inscripción.
function eventRoleMappingGroup(
  mappings: Map<string, GuildMapping>,
  gameKey: string,
): MappingGroup | null {
  const template = EVENT_TEMPLATES.find((entry) => entry.key === gameKey);
  // La encuesta queda afuera: sus "roles" son respuestas (Sí/No), no roles.
  if (!template || template.poll || template.roles.length === 0) {
    return null;
  }
  return {
    key: `role.${template.key}`,
    label: `Roles de ${template.label}`,
    rows: template.roles.map((role) => {
      const key = eventRoleMappingKey(template.key, role.key);
      const mapping = mappings.get(key);
      return {
        emoji: mapping?.emoji,
        key,
        label: role.label,
        roleId: mapping?.roleId,
      };
    }),
  };
}

// Filas del Admin de Mapeo: el catálogo completo con lo elegido por la guild.
// El orden es el de uso: el estado del roster, después los roles de cada juego
// junto a su catálogo de clases.
function buildMappingGroups(
  mappings: Map<string, GuildMapping>,
  classes: string[],
  classEmojis: Record<string, MappingEmoji>,
  specs: RaidSpec[],
): MappingGroup[] {
  const roster: MappingGroup = {
    key: "roster",
    label: "Raid",
    rows: ROSTER_RANKS.map((rank) => {
      const mapping = findMapping(mappings, rosterMappingKey(rank.key));
      return {
        emoji: mapping?.emoji,
        key: rosterMappingKey(rank.key),
        label: rank.label,
        roleId: mapping?.roleId,
      };
    }),
  };

  const classesGroup: MappingGroup = {
    key: "class",
    label: "Clases de WoW",
    rows: classes.map((className) => {
      const mapping = mappings.get(classMappingKey(className));
      return {
        // Respaldo de las specs: sin esto el Admin mostraba la clase vacía
        // aunque el roster estuviera usando un emoji guardado en la spec.
        emoji: mapping?.emoji ?? classEmojis[className],
        key: classMappingKey(className),
        label: className,
        roleId: mapping?.roleId,
      };
    }),
  };

  // Una fila por spec del catálogo (clase + spec), con la clase adelante: así se
  // ve de un vistazo qué specs ya tienen emoji y cuáles no.
  const specsGroup: MappingGroup = {
    key: "spec",
    label: "Specs de clases (WoW)",
    rows: specs.map((spec) => {
      const key = specMappingKey(spec.className, spec.specName);
      const mapping = mappings.get(key);
      return {
        // El catálogo ya viene con el mapeo aplicado (ver listRaidSpecs): el
        // respaldo muestra el emoji que la spec tenga cargado.
        emoji:
          mapping?.emoji ??
          (spec.emojiId
            ? {
                animated: spec.animated,
                emojiId: spec.emojiId,
                emojiName: spec.emojiName,
              }
            : spec.emojiUnicode
              ? { unicode: spec.emojiUnicode }
              : undefined),
        key,
        label: `${spec.className} · ${spec.specName}`,
        roleId: mapping?.roleId,
      };
    }),
  };

  return [
    roster,
    eventRoleMappingGroup(mappings, "wow"),
    classesGroup,
    specsGroup,
    eventRoleMappingGroup(mappings, "lol"),
  ].filter((group): group is MappingGroup => group !== null);
}

// Nombre para mostrar de un miembro: nick de servidor, si no global_name,
// si no username.
function memberDisplayName(member: DiscordGuildMember | null): string | null {
  if (!member) {
    return null;
  }
  const nick = member.nick?.trim();
  if (nick) {
    return nick;
  }
  return (
    member.user?.global_name?.trim() ?? member.user?.username?.trim() ?? null
  );
}

// Nombre para el registro de auditoría y los logs: "Nick (usuario)". El nick lo
// ve el staff a diario, pero solo y sin la cuenta no dice de quién se trata
// cuando dos personas comparten nick; sin nick vale el nombre de la cuenta, y el
// usuario va entre paréntesis. Un id crudo no le dice nada a nadie.
function memberLogName(member: DiscordGuildMember | null): string | null {
  const username = member?.user?.username?.trim() ?? null;
  const name =
    member?.nick?.trim() || member?.user?.global_name?.trim() || null;
  if (name && name !== username) {
    return username ? `${name} (${username})` : name;
  }
  return name ?? username;
}

// "Nick (usuario)" de un id, desde la lista de miembros ya cacheada (4 min): no
// suma un request a Discord por cada acción del panel. Sin resolver, queda el id.
async function memberLogNameById(
  guildId: string,
  userId: string | null | undefined,
): Promise<string | null> {
  if (!userId) {
    return null;
  }
  const members = await fetchAllGuildMembers(guildId).catch(() => []);
  return memberLogName(
    members.find((member) => member.user?.id === userId) ?? null,
  );
}

// Nombre para el registro a partir del id, con el id como último recurso.
async function memberLogLabel(
  guildId: string,
  userId: string,
): Promise<string> {
  return (await memberLogNameById(guildId, userId)) ?? userId;
}

// Si el evento exige un rol mínimo y la persona NO lo tiene, un "Voy" (yes)
// pasa a bench (no entra al roster principal), estilo Raid Helper. Tarde y
// No asisto se mantienen igual.
function applyRequiredRoleStatus(
  status: string,
  member: DiscordGuildMember | null,
  requiredRoleId: string | undefined,
): string {
  if (
    status === "yes" &&
    requiredRoleId &&
    !(member?.roles ?? []).includes(requiredRoleId)
  ) {
    return "bench";
  }
  return status;
}

async function fetchGuildMembersForLeaderboard(
  guildId: string,
): Promise<Map<string, LeaderboardUserInfo>> {
  const result = new Map<string, LeaderboardUserInfo>();
  const members = await fetchAllGuildMembers(guildId).catch(() => []);

  for (const member of members) {
    if (!member.user) {
      continue;
    }

    // Avatar global si existe; si no, avatar de servidor (otra URL en el CDN).
    let avatarUrl: string | null = null;
    if (member.user.avatar) {
      avatarUrl = buildAvatarUrl(member.user.id, member.user.avatar);
    } else if (member.avatar) {
      avatarUrl = buildServerAvatarUrl(guildId, member.user.id, member.avatar);
    }

    result.set(member.user.id, {
      avatarUrl,
      isBooster: Boolean(member.premium_since),
      // nick de servidor → nombre global (el que se ve en Discord) → handle.
      // Antes se usaba solo `nick` y, si no había, el handle: por eso el
      // dashboard mostraba "@usuario" aunque la persona hubiera cambiado su
      // nombre para mostrar en Discord.
      nickname: memberDisplayName(member),
      username: member.user.username,
    });
  }

  return result;
}

// Completa el leaderboard con la identidad de Discord de cada miembro.
// - Si la persona está en el server: nombre/avatar/booster en vivo + guardamos
//   esa identidad en su perfil (para el futuro).
// - Si no está (salió/expulsada) o Discord no respondió: usamos la ÚLTIMA
//   identidad guardada en vez de caer a "@id".
async function enrichLeaderboardWithMembers(
  guildId: string,
  leaderboard: Awaited<ReturnType<typeof getLeaderboard>>,
) {
  const memberInfo = await fetchGuildMembersForLeaderboard(guildId).catch(
    () => null,
  );

  const identities = [
    ...(memberInfo ?? new Map<string, LeaderboardUserInfo>()),
  ].map(([userId, info]) => ({
    avatarUrl: info.avatarUrl,
    name: info.nickname ?? info.username,
    userId,
  }));
  if (identities.length > 0) {
    void saveLeaderboardIdentities(guildId, identities).catch(() => undefined);
  }

  // Estado de inactividad de cada fila, con las mismas marcas y la misma gracia
  // que el barrido del decaimiento. Va en una consulta aparte y acotada a los
  // ids de la página: traer las marcas en el leaderboard las expondría tal cual
  // en el endpoint público.
  const xpConfig = await getXpConfig(guildId).catch(() => null);
  const marks =
    xpConfig?.decayEnabled && leaderboard.length > 0
      ? await prisma.xpProfile
          .findMany({
            select: {
              lastMessageAt: true,
              lastVoiceAt: true,
              userId: true,
            },
            where: {
              guildId,
              userId: { in: leaderboard.map((entry) => entry.userId) },
            },
          })
          .catch(() => [])
      : [];
  const marksByUser = new Map(marks.map((row) => [row.userId, row]));
  const now = new Date();

  return leaderboard.map((entry) => {
    const info = memberInfo?.get(entry.userId);
    const mark = marksByUser.get(entry.userId);

    return {
      ...entry,
      avatarUrl: info?.avatarUrl ?? entry.lastKnownAvatarUrl ?? null,
      // `null` = sin advertencia (nunca participó, el decaimiento está apagado o
      // es booster: los boosters no decaen, así que no llevan la marca roja de
      // inactivo en el ranking).
      decay:
        xpConfig && mark && !info?.isBooster
          ? decayStatus({
              enabled: xpConfig.decayEnabled,
              graceDays: xpConfig.decayGraceDays,
              lastMessageAt: mark.lastMessageAt,
              lastVoiceAt: mark.lastVoiceAt,
              now,
            })
          : null,
      isBooster: info?.isBooster ?? false,
      nickname: info?.nickname ?? entry.lastKnownName ?? null,
      username: info?.username ?? null,
    };
  });
}

// ── Limpieza de XP de quienes ya no están ───────────────────────────
// Corre al pedir "Sincronizar todo" y una vez por día. Seguridad: si no
// pudimos leer la lista de miembros, si vino vacía o si se llevarían puestos
// casi todos los perfiles (síntoma de una lectura a medias), no borra nada.
const XP_EX_MEMBER_MAX_RATIO = 0.9;
const XP_EX_MEMBER_MIN_MEMBERS = 3;

async function pruneXpProfilesOfExMembers(guildId: string): Promise<number> {
  const members = await fetchAllGuildMembers(guildId).catch(() => []);
  const memberIds = new Set(
    members
      .map((member) => member.user?.id)
      .filter((id): id is string => Boolean(id)),
  );

  if (memberIds.size < XP_EX_MEMBER_MIN_MEMBERS) {
    console.warn(
      `[api] limpieza de XP omitida en ${guildId}: lista de miembros vacía o incompleta (${memberIds.size})`,
    );
    return 0;
  }

  const profiles = await listXpProfiles(guildId);
  const gone = profiles.filter((profile) => !memberIds.has(profile.userId));
  if (gone.length === 0) {
    return 0;
  }

  if (gone.length > profiles.length * XP_EX_MEMBER_MAX_RATIO) {
    console.warn(
      `[api] limpieza de XP omitida en ${guildId}: ${gone.length}/${profiles.length} perfiles quedarían fuera (posible error al leer miembros)`,
    );
    return 0;
  }

  const removed = await deleteXpProfiles(
    guildId,
    gone.map((profile) => profile.userId),
  );
  console.log(
    `[api] limpieza de XP: ${removed} perfil/es de gente que ya no está en ${guildId}`,
  );
  return removed;
}

const XP_EX_MEMBER_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;
let xpExMemberTimer: NodeJS.Timeout | null = null;
let xpExMemberSyncRunning = false;

async function runXpExMemberCleanup(): Promise<void> {
  if (xpExMemberSyncRunning) {
    return;
  }
  xpExMemberSyncRunning = true;
  try {
    for (const guildId of await listXpGuildIds()) {
      await pruneXpProfilesOfExMembers(guildId);
      // Respiro entre guilds para no encadenar pedidos a Discord.
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  } catch (error) {
    console.error("[api] xp ex-member cleanup failed", error);
  } finally {
    xpExMemberSyncRunning = false;
  }
}

function startXpExMemberCleanup(): void {
  if (xpExMemberTimer) {
    return;
  }
  void runXpExMemberCleanup();
  xpExMemberTimer = setInterval(
    () => void runXpExMemberCleanup(),
    XP_EX_MEMBER_SYNC_INTERVAL_MS,
  );
}

// Decaimiento por inactividad. Corre cada hora, pero no importa la frecuencia:
// cada perfil se mide contra su propio `lastDecayAt`, así que corridas de más no
// descuentan de más y un rato caído no acumula deuda.
//
// Cuando alguien baja de nivel hay que re-aplicar los roles de nivel en Discord.
// El API no toca Discord para eso: deja `xpSyncRequested` y el bot (que ya hace
// polling cada 30 s) corre su sincronización completa.
const XP_DECAY_INTERVAL_MS = 60 * 60 * 1000;
let xpDecayTimer: NodeJS.Timeout | null = null;
let xpDecayRunning = false;

async function runXpDecaySweep(): Promise<void> {
  if (xpDecayRunning) {
    return;
  }
  xpDecayRunning = true;
  try {
    for (const guildId of await listXpGuildIds()) {
      // Los boosters son inmunes al decaimiento: sostienen el servidor con la
      // suscripción, así que no pierden XP aunque no escriban. La lista sale de
      // la caché de miembros que ya usa el resto del hub (4 min), no es un
      // request nuevo por barrido.
      //
      // Si no se pudo leer la lista no se descuenta nada esta hora: sin ella no
      // se sabe quién es booster. No hay catch-up (cada perfil se mide contra su
      // propio `lastDecayAt`), así que el barrido siguiente lo compensa solo.
      const members = await fetchAllGuildMembers(guildId).catch(() => null);
      if (!members || members.length === 0) {
        console.warn(
          `[api] decaimiento de XP omitido en ${guildId}: no se pudo leer la lista de miembros`,
        );
        continue;
      }
      const boosterIds = new Set<string>();
      for (const member of members) {
        if (member.premium_since && member.user?.id) {
          boosterIds.add(member.user.id);
        }
      }
      const summary = await applyXpDecay(guildId, new Date(), boosterIds);
      if (summary.decayed === 0 && summary.notices === 0) {
        continue;
      }
      console.log(
        `[api] decaimiento de XP en ${guildId}: ${summary.decayed} perfil/es, ${summary.levelDown} bajaron de nivel, ${summary.notices} aviso/s`,
      );
      if (summary.levelDown > 0) {
        await upsertGuildConfig(guildId, { xpSyncRequested: true });
      }
    }
  } catch (error) {
    console.error("[api] xp decay sweep failed", error);
  } finally {
    xpDecayRunning = false;
  }
}

function startXpDecaySweep(): void {
  if (xpDecayTimer) {
    return;
  }
  void runXpDecaySweep();
  xpDecayTimer = setInterval(
    () => void runXpDecaySweep(),
    XP_DECAY_INTERVAL_MS,
  );
}

// ¿El rol es válido para el juego del evento? Acepta los roles del juego
// (config de la guild o plantilla) y el "dps" legacy de inscripciones viejas.
// Sin `game` se validan los roles del juego por defecto.
async function isValidEventRole(
  guildId: string,
  role: string,
  game?: string | null,
): Promise<boolean> {
  const config = await getGuildConfig(guildId);
  const key = game?.trim().toLowerCase() || undefined;
  if (resolveEventRoles(config, key).some((entry) => entry.key === role)) {
    return true;
  }
  // "dps": rol legacy que ya no se ofrece en ningún juego, pero se acepta para
  // no rechazar inscripciones viejas al refrescar un aviso.
  return role === "dps";
}

// Juego pedido por el cliente (evento o catálogo): normaliza la clave y la
// valida contra los juegos disponibles (config de la guild + plantillas).
// Devuelve null si ese juego no existe.
function resolveGameKey(
  config: GuildConfig,
  game: string | undefined,
): string | null {
  const key = game?.trim().toLowerCase() || DEFAULT_EVENT_GAME;
  const games = resolveEventGames(config);
  return games.some((entry) => entry.key === key) ? key : null;
}

// Avatar de un miembro: el del usuario si tiene uno propio; si no, el del
// servidor (el que Discord deja personalizar por guild). Lo comparten los
// boosters y los raid leads de Inicio.
function memberAvatarUrl(
  guildId: string,
  member: DiscordGuildMember,
): string | null {
  if (member.user?.avatar) {
    return buildAvatarUrl(member.user.id, member.user.avatar);
  }
  if (member.user && member.avatar) {
    return buildServerAvatarUrl(guildId, member.user.id, member.avatar);
  }
  return null;
}

async function fetchGuildBoosters(guildId: string): Promise<GuildBooster[]> {
  const members = await fetchAllGuildMembers(guildId).catch(() => []);

  return members
    .filter((member) => member.user && member.premium_since)
    .map((member) => ({
      avatarUrl: memberAvatarUrl(guildId, member),
      nickname: memberDisplayName(member),
      premiumSince: member.premium_since as string,
      userId: member.user?.id ?? "",
      username: member.user?.username ?? "",
    }))
    .filter((booster) => booster.userId);
}

// Raid leads: los que tienen el rol de Raid Officer mapeado en el roster, de
// mayor a menor XP (el mismo orden que el podio). Es la misma tarjeta de
// miembro que los boosters (Inicio solo muestra quiénes son).
async function fetchGuildRaidLeads(guildId: string): Promise<GuildMemberCard[]> {
  const [config, mappings, members, profiles] = await Promise.all([
    getGuildConfig(guildId),
    listGuildMappings(guildId),
    fetchAllGuildMembers(guildId).catch(() => []),
    listXpProfiles(guildId).catch(() => []),
  ]);
  const officerRoleId = resolveRosterRankRoles(mappings, config).guild;
  if (!officerRoleId) {
    return [];
  }

  // Sin perfil de XP el miembro cuenta como 0 y queda al final.
  const xpByUserId = new Map(
    profiles.map((profile) => [profile.userId, profile.xp]),
  );

  return members
    .filter(
      (member) =>
        member.user &&
        !member.user.bot &&
        (member.roles ?? []).includes(officerRoleId),
    )
    .map((member) => ({
      avatarUrl: memberAvatarUrl(guildId, member),
      nickname: memberDisplayName(member),
      userId: member.user?.id ?? "",
      username: member.user?.username ?? "",
    }))
    .filter((lead) => lead.userId)
    .sort((left, right) => {
      const byXp =
        (xpByUserId.get(right.userId) ?? 0) - (xpByUserId.get(left.userId) ?? 0);
      // Empate: alfabético, así el orden no baila entre cargas.
      return (
        byXp ||
        (left.nickname ?? left.username).localeCompare(
          right.nickname ?? right.username,
        )
      );
    });
}

// Miembros nuevos (Inicio): los últimos en entrar, con el color de su rol más
// alto — el mismo que les pinta el nombre en Discord. `joined_at` sale de la
// API de miembros, que ya está cacheada para el roster, así que esto no suma
// una consulta a Discord.
async function fetchGuildNewMembers(
  guildId: string,
  limit = 5,
): Promise<NewMemberCard[]> {
  const [members, roles] = await Promise.all([
    fetchAllGuildMembers(guildId).catch(() => []),
    loadGuildRoles(guildId).catch(() => null),
  ]);

  return members
    .filter((member) => member.user && !member.user.bot && member.joined_at)
    .sort(
      (left, right) =>
        Date.parse(right.joined_at as string) -
        Date.parse(left.joined_at as string),
    )
    .slice(0, limit)
    .map((member) => {
      // El rol más alto CON color: en Discord un rol sin color no pinta nada y
      // se sigue bajando al siguiente, que es lo que hace el cliente.
      const topRole = (member.roles ?? [])
        .map((roleId) => roles?.meta.get(roleId))
        .filter(
          (
            role,
          ): role is { color: number; position: number; secondaryColor: number | null } =>
            Boolean(role?.color),
        )
        .sort((left, right) => right.position - left.position)[0];
      return {
        avatarUrl: memberAvatarUrl(guildId, member),
        joinedAt: member.joined_at as string,
        nickname: memberDisplayName(member),
        roleColor: topRole?.color ?? null,
        roleSecondaryColor: topRole?.secondaryColor ?? null,
        userId: member.user?.id ?? "",
        username: member.user?.username ?? "",
      };
    })
    .filter((member) => member.userId);
}

// ── Cierre de inscripciones de eventos ──────────────────────────────
// Cuando a un evento publicado le pasa el cierre de inscripciones, hay que
// re-renderizar el aviso en Discord (embed rojo + botones deshabilitados).
// Nada dispara ese refresh por sí solo (ya no se puede anotar), así que lo
// revisamos cada minuto. El marcador signupClosedAt evita repetirlo.
const EVENT_CLOSE_SYNC_INTERVAL_MS = 60 * 1000;
let eventCloseSyncTimer: NodeJS.Timeout | null = null;
// Para avisar una sola vez por evento si el refresh falla (si no, el
// reintento por minuto llenaría el log).
const closeSyncWarned = new Set<string>();

async function runEventCloseSync(): Promise<void> {
  try {
    const pending = await listEventsPendingCloseAnnouncement();
    for (const event of pending) {
      const refreshed = await refreshEventAnnouncement(event.guildId, event.id);
      if (refreshed) {
        closeSyncWarned.delete(event.id);
        await markEventSignupClosed(event.guildId, event.id);
        console.log(
          `[eventos] inscripciones cerradas: aviso actualizado (${event.title})`,
        );
      } else if (!closeSyncWarned.has(event.id)) {
        closeSyncWarned.add(event.id);
        console.warn(
          `[eventos] no se pudo actualizar el aviso por cierre de "${event.title}"; se reintenta.`,
        );
      }
    }
  } catch (error) {
    console.error("[eventos] close sync failed", error);
  }
}

function startEventCloseSync(): void {
  if (eventCloseSyncTimer) {
    return;
  }
  void runEventCloseSync();
  eventCloseSyncTimer = setInterval(() => {
    void runEventCloseSync();
  }, EVENT_CLOSE_SYNC_INTERVAL_MS);
}

// ── Recurrencia de eventos ──────────────────────────────────────────
// Cada minuto revisa las series (recurrenceEnabled) cuya próxima fecha ya
// venció: crea una COPIA del evento (con su propia publicación en Discord) y
// avanza la serie. Si el evento está pausado, no se genera nada.
const EVENT_RECURRENCE_SYNC_INTERVAL_MS = 60 * 1000;
// El aviso de cumpleaños sale al empezar el día, así que se mira seguido: una
// consulta por guild y por minuto (no hay llamadas a Discord si no hay nada que
// hacer).
const EVENT_BIRTHDAY_ANNOUNCE_INTERVAL_MS = 60 * 1000;
// Tope de copias por tick: si el server estuvo caído mucho tiempo, evita
// crear de golpe decenas de eventos.
const EVENT_RECURRENCE_MAX_CATCHUP = 5;
const DAY_MS = 24 * 60 * 60 * 1000;
let eventRecurrenceTimer: NodeJS.Timeout | null = null;

async function createRecurrenceCopy(
  head: HubEvent,
  startsAt: Date,
): Promise<void> {
  // El cierre de inscripciones se mantiene a la misma antelación respecto
  // del inicio (si la tenía).
  const deadlineOffsetMs = head.signupDeadline
    ? head.signupDeadline.getTime() - head.startsAt.getTime()
    : null;
  const created = await createEvent({
    // Sin esto una copia de una serie de otro juego (o de la plantilla de
    // cumpleaños) nacía como "wow" y perdía sus roles y su catálogo. Y sin
    // `birthdayUserId` la ocurrencia del cumpleaños quedaba sin dueño, así que
    // el bot no sabía a quién darle el rol.
    birthdayUserId: head.birthdayUserId ?? null,
    characterEnabled: head.characterEnabled,
    createdByUserId: head.createdByUserId,
    createdByUsername: head.createdByUsername,
    description: head.description,
    discordCleanupOnComplete: head.discordCleanupOnComplete,
    durationMinutes: head.durationMinutes,
    game: head.game,
    guildId: head.guildId,
    imageUrl: head.imageUrl,
    reminderHours: head.reminderHours,
    requiredRoleId: head.requiredRoleId ?? null,
    signupDeadline:
      deadlineOffsetMs !== null
        ? new Date(startsAt.getTime() + deadlineOffsetMs).toISOString()
        : undefined,
    signupEnabled: head.signupEnabled,
    startsAt: startsAt.toISOString(),
    tags: head.tags,
    title: head.title,
    type: head.type,
  });

  // Publicación en Discord igual que la cabecera (solo si tenía aviso o
  // Scheduled Event). Las copias NO heredan la recurrencia.
  const hadMessage = (head.discordMessageIds ?? []).length > 0;
  const hadScheduledEvent = Boolean(head.discordEventId);
  if (head.publishChannelId || hadScheduledEvent) {
    const discordOpts: EventDiscordOptions = {
      createScheduledEvent:
        head.discordEventConfig?.createScheduledEvent ?? hadScheduledEvent,
      entityType: head.discordEventConfig?.entityType ?? "voice",
      location: head.discordEventConfig?.location,
      publishChannelId: head.publishChannelId,
      publishMessage: hadMessage && Boolean(head.publishChannelId),
      recurrence: "none",
      voiceChannelId: head.voiceChannelId,
    };
    if (!validateDiscordOptions(discordOpts)) {
      await syncAndStoreEventDiscord({ discordOpts, event: created });
    }
  }

  console.log(
    `[eventos] recurrencia: copia creada de "${head.title}" para ${startsAt.toISOString()}`,
  );
}

// Publica el molde de una serie (aviso y/o Scheduled Event) con su config
// guardada. No se usa al cerrar una ocurrencia: la ocurrencia siguiente se
// publica recién cuando entra en su ventana ("publicar X días antes"), igual
// que las copias que crea el scheduler.
async function publishSeriesHead(
  event: HubEvent,
): Promise<{ error?: string; event: HubEvent }> {
  const discordOpts: EventDiscordOptions = {
    createScheduledEvent:
      event.discordEventConfig?.createScheduledEvent ?? false,
    entityType: event.discordEventConfig?.entityType ?? "voice",
    location: event.discordEventConfig?.location,
    publishChannelId: event.publishChannelId,
    publishMessage:
      (event.discordEventConfig?.publishMessage ?? false) &&
      Boolean(event.publishChannelId),
    recurrence: (event.discordEventConfig?.recurrence ??
      "none") as EventRecurrence,
    voiceChannelId: event.voiceChannelId,
  };
  const validationError = validateDiscordOptions(discordOpts);
  if (validationError) {
    return { error: validationError, event };
  }
  // Lo publicado que ya existe se actualiza en el lugar: si no, cada publicación
  // de la serie crearía un evento agendado y un mensaje nuevos. Con un
  // cumpleaños pasa siempre: el evento agendado se crea cuando se carga (la
  // fecha todavía es futura) y el día del cumpleaños sólo falta el aviso.
  const synced = await syncAndStoreEventDiscord({
    discordOpts,
    event,
    existing: {
      discordEventId: event.discordEventId,
      messageIds: event.discordMessageIds,
      pollMessageId: event.discordPollMessageId,
      publishChannelId: event.publishChannelId,
    },
  });
  return { error: synced.discordError, event: synced.event ?? event };
}

// Cierra la ocurrencia de una serie sin matar la serie: borra su rastro en
// Discord, la archiva en el historial (con su roster) y mueve el molde a su
// próxima fecha. La ocurrencia nueva NO se publica acá: la publica el
// scheduler cuando entra en su ventana ("publicar X días antes"). Lo usan el
// botón "Limpiar ocurrencia" y el toggle "eliminar ocurrencia al completar".
async function resetSeriesOccurrence(
  guildId: string,
  event: HubEvent,
): Promise<{
  archived: Awaited<ReturnType<typeof archiveEventOccurrence>>;
  discordError?: string;
  discordFailed: string[];
  event: HubEvent | null;
  nextStartsAt: Date;
  removedSignups: number;
}> {
  const step = recurrenceStep(event);
  // El cierre de inscripciones viaja con la serie: mismo offset respecto del
  // inicio. Si no se mueve, queda en el pasado y el evento aparece cerrado.
  const deadlineOffsetMs = event.signupDeadline
    ? event.signupDeadline.getTime() - event.startsAt.getTime()
    : null;

  // Fechas futuras de la serie que todavía no tienen evento: el molde no puede
  // caer el mismo día que una ocurrencia ya publicada (dos avisos iguales).
  const findFreeDate = async (from: Date): Promise<Date> => {
    let candidate = from;
    for (let guard = 0; guard < 64; guard += 1) {
      if (candidate.getTime() <= Date.now()) {
        candidate = advanceByUnit(candidate, step.count, step.unit);
        continue;
      }
      const taken = await eventExistsAt(
        guildId,
        candidate,
        event.title,
        event.id,
      );
      if (!taken) {
        break;
      }
      candidate = advanceByUnit(candidate, step.count, step.unit);
    }
    return candidate;
  };

  const nextStartsAt = await findFreeDate(
    event.recurrenceNextAt ??
      advanceByUnit(event.startsAt, step.count, step.unit),
  );
  const nextRecurrenceAt = await findFreeDate(
    advanceByUnit(nextStartsAt, step.count, step.unit),
  );

  const cleanup = await cleanupEventDiscord({
    discordEventId: event.discordEventId,
    discordMessageIds: event.discordMessageIds,
    guildId,
    pollMessageId: event.discordPollMessageId,
    publishChannelId: event.publishChannelId,
    reminderMessageIds: event.reminderMessageIds,
  });

  const signupsBefore = event.signups.length;
  // Archiva ANTES de resetear: la fila archivada se queda con las
  // inscripciones, así el historial muestra el roster de esta fecha.
  const archived = await archiveEventOccurrence(guildId, event.id);
  const updated = await resetEventOccurrence(guildId, event.id, {
    recurrenceNextAt: nextRecurrenceAt,
    signupDeadline:
      deadlineOffsetMs === null
        ? null
        : new Date(nextStartsAt.getTime() + deadlineOffsetMs),
    startsAt: nextStartsAt,
  });

  // El molde queda en su próxima fecha SIN aviso publicado: lo publica el
  // scheduler cuando entra en la ventana de "publicar X días antes". Antes se
  // republicaba acá mismo y la serie aparecía en Discord apenas terminaba la
  // ocurrencia anterior.
  const discordError = undefined;
  const savedEvent = updated;

  console.log(
    `[eventos] ocurrencia cerrada "${event.title}": archivada=${Boolean(archived)} inscripciones=${signupsBefore} proxima=${nextStartsAt.toISOString()} fallosDiscord=${cleanup.failed.length}`,
  );

  return {
    archived,
    discordError,
    discordFailed: cleanup.failed,
    event: savedEvent,
    nextStartsAt,
    removedSignups: signupsBefore,
  };
}

// ── Cierre automático de eventos ────────────────────────────────────
// NADA marcaba un evento como "completed": quedaba "scheduled" para siempre,
// así que la tarjeta seguía en la grilla, el aviso quedaba publicado en Discord
// y el toggle "Eliminar de Discord al completar" no corría nunca (solo se
// dispara al completar). Ahora, cada minuto, los que ya terminaron se completan
// solos: pasan al historial con su roster y, si tienen la limpieza activada, se
// borran de Discord.
const EVENT_AUTO_COMPLETE_SYNC_INTERVAL_MS = 60 * 1000;
// Tope por tick: si quedaron muchos eventos viejos sin cerrar (o el API estuvo
// caído), evita una ráfaga de llamadas a Discord de golpe; el resto sale en el
// tick siguiente.
const EVENT_AUTO_COMPLETE_MAX_PER_TICK = 10;
let eventAutoCompleteTimer: NodeJS.Timeout | null = null;

// Efectos de completar un evento. Lo comparten el botón "Completado" del panel
// y el cierre automático: si el evento tiene activada la limpieza en Discord,
// borra su aviso (y los recordatorios) y, si es el molde de una serie, cierra
// la ocurrencia y avanza la serie a su próxima fecha.
async function applyEventCompletion(
  guildId: string,
  event: HubEvent,
): Promise<{ discordError?: string; event: HubEvent; note: string | null }> {
  if (!event.discordCleanupOnComplete) {
    return { event, note: null };
  }

  // Si es el molde de una serie, completar = cerrar la ocurrencia: se archiva
  // en el historial y la serie avanza a su próxima fecha.
  if (event.recurrenceEnabled && event.recurrenceEveryDays) {
    const reset = await resetSeriesOccurrence(guildId, event);
    console.log(
      `[eventos] completado: ocurrencia cerrada y serie movida al ${reset.nextStartsAt.toISOString()}`,
    );
    return {
      discordError: reset.discordError,
      event: reset.event ?? event,
      note: `ocurrencia cerrada: quedó en el historial con ${reset.removedSignups} inscripción${reset.removedSignups === 1 ? "" : "es"} y la serie sigue el ${reset.nextStartsAt.toISOString().slice(0, 10)}`,
    };
  }

  const cleanup = await cleanupEventDiscord({
    discordEventId: event.discordEventId,
    discordMessageIds: event.discordMessageIds,
    guildId,
    pollMessageId: event.discordPollMessageId,
    publishChannelId: event.publishChannelId,
    reminderMessageIds: event.reminderMessageIds,
  });
  const cleared = await setEventDiscordInfo(guildId, event.id, {
    discordEventId: null,
    discordMessageIds: [],
    discordPollMessageId: null,
    reminderMessageIds: [],
  });
  console.log(
    `[eventos] evento completado: aviso/evento de Discord eliminado (${event.title})${cleanup.failed.length ? ` · fallos: ${cleanup.failed.join(" | ")}` : ""}`,
  );
  return {
    discordError: cleanup.failed.length
      ? `No se pudo borrar todo en Discord: ${cleanup.failed.join(" | ")}`
      : undefined,
    event: cleared ?? event,
    note: null,
  };
}

async function runEventAutoCompleteSync(): Promise<void> {
  try {
    const pending = await listEventsPendingAutoComplete();
    if (pending.length === 0) {
      return;
    }
    let closed = 0;
    for (const event of pending.slice(0, EVENT_AUTO_COMPLETE_MAX_PER_TICK)) {
      try {
        const completed = await updateEvent(event.guildId, event.id, {
          status: "completed",
        });
        if (!completed) {
          continue;
        }
        const completion = await applyEventCompletion(event.guildId, completed);
        await createAuditLogEntry({
          action: "event:auto-complete",
          actorName: "Sistema",
          details: [
            `terminó el ${formatAuditMoment(eventAutoCompleteAt(event))} y se cerró solo`,
            completion.note ??
              (completed.discordCleanupOnComplete
                ? "se borró el aviso y los recordatorios en Discord"
                : "el aviso queda publicado en Discord (la limpieza al completar está apagada)"),
          ].join(" · "),
          guildId: event.guildId,
          targetId: event.id,
          targetType: "event",
        });
        closed += 1;
      } catch (error) {
        console.error(`[eventos] no se pudo cerrar "${event.title}"`, error);
      }
    }
    console.log(
      `[eventos] cierre automático: ${closed} de ${pending.length} eventos completados`,
    );
  } catch (error) {
    console.error("[eventos] auto close sync failed", error);
  }
}

function startEventAutoCompleteSync(): void {
  if (eventAutoCompleteTimer) {
    return;
  }
  void runEventAutoCompleteSync();
  eventAutoCompleteTimer = setInterval(() => {
    void runEventAutoCompleteSync();
  }, EVENT_AUTO_COMPLETE_SYNC_INTERVAL_MS);
}

// Un cumpleaños no se completa: el mismo registro apunta siempre a su próxima
// fecha. Cuando el día termina se mueve un período (12 meses) y se limpia el
// rastro de la publicación, así el aviso del año que viene sale como mensaje
// nuevo en vez de editar el del año pasado. Tampoco se archiva una ocurrencia:
// no hay roster ni asistencia que guardar.
async function rolloverBirthday(head: HubEvent): Promise<void> {
  const step = recurrenceStep(head);
  const ahora = Date.now();
  let next = advanceByUnit(head.startsAt, step.count, step.unit);
  // Si el API estuvo caído, saltamos las fechas que ya pasaron.
  for (let guard = 0; guard < 64 && next.getTime() <= ahora; guard += 1) {
    next = advanceByUnit(next, step.count, step.unit);
  }

  // El evento agendado de Discord apunta a la fecha que pasó: se borra siempre.
  // El mensaje de saludo queda en el canal salvo que el staff haya pedido
  // "Borrar al completar": es un saludo, no un aviso que haya que archivar.
  const cleanup = await cleanupEventDiscord({
    discordEventId: head.discordEventId,
    discordMessageIds: head.discordCleanupOnComplete
      ? head.discordMessageIds
      : [],
    guildId: head.guildId,
    pollMessageId: head.discordPollMessageId,
    publishChannelId: head.publishChannelId,
    reminderMessageIds: [],
  });

  const updated = await resetEventOccurrence(head.guildId, head.id, {
    recurrenceNextAt: advanceByUnit(next, step.count, step.unit),
    signupDeadline: null,
    startsAt: next,
  });

  // El evento agendado del año que viene se arma ya: la fecha recién movida está
  // en el futuro (Discord no permite agendarlo en el pasado) y así el cumpleaños
  // sigue apareciendo en Discord con anticipación, arrancando a las 00:00 del
  // día. El aviso NO sale ahora (skipAnnouncement): lo publica el scheduler el
  // día del cumpleaños.
  if (updated?.discordEventConfig?.createScheduledEvent) {
    const synced = await syncAndStoreEventDiscord({
      discordOpts: {
        createScheduledEvent: true,
        entityType: updated.discordEventConfig.entityType ?? "voice",
        location: updated.discordEventConfig.location,
        publishChannelId: updated.publishChannelId,
        publishMessage:
          updated.discordEventConfig.publishMessage === true &&
          Boolean(updated.publishChannelId),
        recurrence: "none",
        voiceChannelId: updated.voiceChannelId,
      },
      event: updated,
      skipAnnouncement: true,
    });
    if (synced.discordError) {
      console.warn(
        `[eventos] cumpleaños "${head.title}": no se pudo crear el evento agendado del año que viene (${synced.discordError})`,
      );
    }
  }

  console.log(
    `[eventos] cumpleaños "${head.title}": movido a ${next.toISOString()}${cleanup.failed.length ? ` · fallos en Discord: ${cleanup.failed.join(" | ")}` : ""}`,
  );
}

async function runEventRecurrenceSync(): Promise<void> {
  try {
    const series = await listRecurrenceSeries();
    for (const head of series) {
      const step = recurrenceStep(head);
      if (!head.recurrenceNextAt) {
        continue;
      }
      const esCumple = head.type === BIRTHDAY_EVENT_TYPE;
      // Cuántos días antes de la fecha del evento se publica la ocurrencia. Un
      // cumpleaños se anuncia el día: se saluda cuando empieza, no una semana
      // antes (el cumpleaños que ya pasó se mueve en el paso 3).
      const publishBeforeMs = esCumple
        ? 0
        : Math.max(1, head.recurrencePublishDaysBefore ?? 1) * DAY_MS;
      let nextAt = head.recurrenceNextAt;
      let changed = false;

      // Un cumpleaños no pasa por acá: su aviso lo publica su propio barrido
      // (runBirthdayAnnouncements), que recorre TODOS los cumpleaños y no sólo
      // las series. Si se cargó sin "Repetir" no está en esta lista y el aviso
      // quedaba pendiente para siempre. Lo único que se hace acá es moverlo a su
      // próxima fecha cuando el día ya terminó.
      if (esCumple) {
        if (birthdayWindowEnd(head).getTime() <= Date.now()) {
          await rolloverBirthday(head);
        }
        continue;
      }

      // 0) El molde quedó movido por el cierre de su ocurrencia: se publica
      // recién ahora, cuando entra en la ventana (X días antes). Sin esto la
      // serie se republicaba apenas terminaba la raid anterior.
      const headPending =
        (head.discordMessageIds ?? []).length === 0 && !head.discordEventId;
      if (
        headPending &&
        eventPublishesToDiscord(head) &&
        head.startsAt.getTime() > Date.now() &&
        head.startsAt.getTime() - publishBeforeMs <= Date.now()
      ) {
        const published = await publishSeriesHead(head);
        if (published.error) {
          console.error(
            `[eventos] no se pudo publicar la serie "${head.title}": ${published.error}`,
          );
        } else {
          console.log(
            `[eventos] recurrencia: publicada la ocurrencia de "${head.title}" para ${head.startsAt.toISOString()}`,
          );
        }
      }

      // 1) Ocurrencias cuya fecha ya pasó (API caída mucho tiempo): las
      // salteamos para no crear eventos viejos.
      if (nextAt.getTime() <= Date.now()) {
        nextAt = advanceSteps(
          nextAt,
          step.count,
          step.unit,
          stepsUntil(nextAt, new Date(), step.count, step.unit),
        );
        changed = true;
      }

      // 2) Creamos las ocurrencias que ya entraron en su ventana de
      // publicación (X días antes de la fecha del evento).
      let created = 0;
      while (
        nextAt.getTime() - publishBeforeMs <= Date.now() &&
        nextAt.getTime() > Date.now() &&
        created < EVENT_RECURRENCE_MAX_CATCHUP
      ) {
        try {
          await createRecurrenceCopy(head, nextAt);
        } catch (error) {
          console.error(
            `[eventos] recurrencia falló para "${head.title}"`,
            error,
          );
          break;
        }
        nextAt = advanceByUnit(nextAt, step.count, step.unit);
        created += 1;
        changed = true;
      }

      if (changed) {
        await setEventRecurrenceNext(head.guildId, head.id, nextAt);
      }
    }
  } catch (error) {
    console.error("[eventos] recurrence sync failed", error);
  }
}

function startEventRecurrenceSync(): void {
  if (eventRecurrenceTimer) {
    return;
  }
  void runEventRecurrenceSync();
  eventRecurrenceTimer = setInterval(() => {
    void runEventRecurrenceSync();
  }, EVENT_RECURRENCE_SYNC_INTERVAL_MS);
}

// ── Aviso de cumpleaños ─────────────────────────────────────────────
// Tiene su propio barrido y NO pasa por la recurrencia: un cumpleaños puede
// cargarse sin "Repetir" y entonces no está en la lista de series, y el alta lo
// deja pendiente a propósito hasta el día. Mirando sólo las series, el aviso
// quedaba sin publicar para siempre y el evento agendado nunca arrancaba.
// Además del aviso, arranca el evento agendado de Discord: los de voz quedan en
// "Iniciará pronto" hasta que alguien aprieta "Iniciar".
let birthdayAnnounceTimer: NodeJS.Timeout | null = null;
// Eventos agendados que ya arrancamos en este proceso: mandar "Iniciar" dos
// veces devuelve 400 (transición inválida) y ensucia el log.
const startedScheduledEvents = new Set<string>();

async function runBirthdayAnnouncements(): Promise<void> {
  try {
    // Una sola consulta acotada por fecha (no una por guild): el barrido corre
    // cada minuto y así no se nota en el uso. Sin cumpleaños en curso no se
    // hace nada más: ni llamadas a Discord ni escrituras.
    const events = await listBirthdaysInProgress().catch(() => []);
    for (const event of events) {
      const yaAnunciado = (event.discordMessageIds ?? []).length > 0;
      if (!yaAnunciado && event.publishChannelId) {
        const published = await announceBirthday(event);
        if (published) {
          console.log(
            `[eventos] cumpleaños "${event.title}": aviso publicado y evento agendado al día`,
          );
        }
        continue;
      }
      if (event.discordEventId) {
        await ensureScheduledEventStarted(event);
      }
    }
  } catch (error) {
    console.error("[eventos] birthday announce sync failed", error);
  }
}

// Publica el aviso del cumpleaños respetando lo que ya está publicado en
// Discord (se edita en el lugar) y conserva la config del evento: el evento
// agendado no se recrea, pero si existe y el cumpleaños ya empezó, se arranca.
async function announceBirthday(event: HubEvent): Promise<boolean> {
  const discordOpts: EventDiscordOptions = {
    createScheduledEvent: event.discordEventConfig?.createScheduledEvent === true,
    entityType: event.discordEventConfig?.entityType ?? "voice",
    location: event.discordEventConfig?.location,
    publishChannelId: event.publishChannelId,
    // El canal elegido ES la intención de anunciar: si está, se publica.
    publishMessage: true,
    recurrence: "none",
    voiceChannelId: event.voiceChannelId,
  };
  const synced = await syncAndStoreEventDiscord({
    discordOpts,
    event,
    existing: {
      discordEventId: event.discordEventId,
      messageIds: event.discordMessageIds,
      pollMessageId: event.discordPollMessageId,
      publishChannelId: event.publishChannelId,
    },
  });
  if (synced.discordError) {
    console.error(
      `[eventos] cumpleaños "${event.title}": ${synced.discordError}`,
    );
    return false;
  }
  // El sync ya lo arrancó (o lo acaba de crear y arrancar): marcarlo evita
  // mandar "Iniciar" otra vez en la próxima pasada.
  const id = synced.event?.discordEventId;
  if (id) {
    startedScheduledEvents.add(id);
  }
  return true;
}

async function ensureScheduledEventStarted(event: HubEvent): Promise<void> {
  const id = event.discordEventId;
  if (!id || startedScheduledEvents.has(id)) {
    return;
  }
  startedScheduledEvents.add(id);
  await startDiscordScheduledEvent({ discordEventId: id, guildId: event.guildId });
}

function startBirthdayAnnounceSync(): void {
  if (birthdayAnnounceTimer) {
    return;
  }
  void runBirthdayAnnouncements();
  birthdayAnnounceTimer = setInterval(() => {
    void runBirthdayAnnouncements();
  }, EVENT_BIRTHDAY_ANNOUNCE_INTERVAL_MS);
}

// ── Imágenes de álbumes de Karuta ───────────────────────────────────
// Las URLs de los adjuntos de Discord vencen (~24 h). Estrategia en dos capas:
//   1) CACHE: bajamos los bytes de la imagen y los guardamos en nuestra DB
//      (`karuta_album_pages`). Una vez cacheada, la Colección se sirve desde
//      `/public/.../pages/:page/image` y ya no depende de Discord.
//   2) PUNTERO: si una URL venció y no tenemos los bytes, re-firmamos la URL
//      con el endpoint de refresh de adjuntos (o releyendo el mensaje de
//      Karuta, para la página que muestra hoy).
const KARUTA_ALBUM_IMAGE_SYNC_INTERVAL_MS = 15 * 60 * 1000;
// No reintentamos el mismo álbum antes de este tiempo (evita castigar a
// Discord desde el refresco "lazy" que corre al abrir la Colección).
const KARUTA_ALBUM_IMAGE_THROTTLE_MS = 10 * 60 * 1000;
// Máximo de imágenes a cachear por pasada (evita ráfagas de descargas).
const KARUTA_ALBUM_PAGE_CACHE_PER_PASS = 12;
// Tope de tamaño por imagen (las páginas de Karuta rondan los cientos de KB).
const KARUTA_ALBUM_PAGE_MAX_BYTES = 6 * 1024 * 1024;
let karutaAlbumImageTimer: NodeJS.Timeout | null = null;
let karutaAlbumImageSyncRunning = false;
const karutaAlbumImageAttempts = new Map<string, number>();

// Ruta pública (relativa al API) donde servimos la imagen cacheada de una
// página. La web le antepone su base de API.
function karutaAlbumPageImagePath(
  guildId: string,
  albumId: string,
  page: number,
): string {
  return `/public/guilds/${encodeURIComponent(guildId)}/karuta/albums/${encodeURIComponent(albumId)}/pages/${page}/image`;
}

// Descarga y guarda los bytes de una página. Es el paso que "blinda" la
// imagen: después, la URL original de Discord ya no importa.
async function cacheKarutaAlbumPageImage(
  guildId: string,
  albumId: string,
  page: number,
  url: string,
): Promise<boolean> {
  if (!url || url.startsWith("/")) {
    return false;
  }
  try {
    const image = await downloadDiscordImage(url, KARUTA_ALBUM_PAGE_MAX_BYTES);
    if (!image) {
      return false;
    }
    await saveKarutaAlbumPageImage({
      albumId,
      data: image.data,
      guildId,
      mimeType: image.mimeType,
      page,
    });
    return true;
  } catch (error) {
    console.warn("[karuta] no se pudo cachear la imagen de página", error);
    return false;
  }
}

// Reemplaza, en la respuesta, las URLs de las páginas ya cacheadas por la ruta
// propia del API (las de Discord pueden estar vencidas y no las usamos más).
function withCachedAlbumImageUrls(
  albums: Awaited<ReturnType<typeof listAllKarutaAlbums>>,
  cachedPages: Array<{ albumId: string; page: number }>,
) {
  const byAlbum = new Map<string, Set<number>>();
  for (const row of cachedPages) {
    const pages = byAlbum.get(row.albumId) ?? new Set<number>();
    pages.add(row.page);
    byAlbum.set(row.albumId, pages);
  }

  return albums.map((album) => {
    const cached = byAlbum.get(album.id);
    if (!cached || cached.size === 0) {
      return album;
    }
    const images = album.images.map((image) =>
      cached.has(image.page)
        ? {
            page: image.page,
            url: karutaAlbumPageImagePath(album.guildId, album.id, image.page),
          }
        : image,
    );
    for (const page of [...cached].sort((a, b) => a - b)) {
      if (!images.some((image) => image.page === page)) {
        images.push({
          page,
          url: karutaAlbumPageImagePath(album.guildId, album.id, page),
        });
      }
    }
    images.sort((a, b) => a.page - b.page);
    const firstPage = images[0];
    return {
      ...album,
      imageUrl: firstPage?.url ?? album.imageUrl,
      images,
    };
  });
}

// Recorre los álbumes y cachea las páginas que todavía no tenemos, re-firmando
// antes las URLs vencidas cuando hace falta.
async function refreshStaleKarutaAlbumImages(
  candidates?: Awaited<ReturnType<typeof listAllKarutaAlbums>>,
): Promise<void> {
  if (karutaAlbumImageSyncRunning) {
    return;
  }
  karutaAlbumImageSyncRunning = true;
  try {
    const albums = candidates ?? (await listAllKarutaAlbums(200));
    if (albums.length === 0) {
      return;
    }
    const cachedRows = await listCachedKarutaAlbumPages(
      albums.map((album) => album.id),
    );
    const cachedByAlbum = new Map<string, Set<number>>();
    for (const row of cachedRows) {
      const pages = cachedByAlbum.get(row.albumId) ?? new Set<number>();
      pages.add(row.page);
      cachedByAlbum.set(row.albumId, pages);
    }

    let budget = KARUTA_ALBUM_PAGE_CACHE_PER_PASS;
    const now = Date.now();

    for (const album of albums) {
      if (budget <= 0) {
        break;
      }
      const pages =
        album.images.length > 0
          ? album.images
          : album.imageUrl
            ? [{ page: 1, url: album.imageUrl }]
            : [];
      const cached = cachedByAlbum.get(album.id) ?? new Set<number>();
      const pending = pages.filter(
        (page) => !cached.has(page.page) && !page.url.startsWith("/"),
      );
      if (pending.length === 0) {
        continue;
      }
      const throttleKey = `${album.guildId}:${album.id}`;
      if (
        now - (karutaAlbumImageAttempts.get(throttleKey) ?? 0) <
        KARUTA_ALBUM_IMAGE_THROTTLE_MS
      ) {
        continue;
      }
      karutaAlbumImageAttempts.set(throttleKey, now);

      // 1) Re-firmamos las URLs vencidas (sirve incluso para firmas ya
      //    expiradas, mientras el adjunto siga existiendo en Discord).
      const stale = pending.filter((page) => !isDiscordCdnUrlFresh(page.url));
      const refreshed =
        stale.length > 0
          ? await refreshDiscordAttachmentUrls(stale.map((page) => page.url))
          : new Map<string, string>();

      // 2) Cacheamos cada página que tengamos con URL utilizable.
      let saved = 0;
      const unresolved: typeof pending = [];
      for (const page of pending) {
        if (budget <= 0) {
          break;
        }
        const fresh = refreshed.get(page.url);
        const url = fresh ?? page.url;
        if (!fresh && !isDiscordCdnUrlFresh(page.url)) {
          unresolved.push(page);
          continue;
        }
        if (
          await cacheKarutaAlbumPageImage(
            album.guildId,
            album.id,
            page.page,
            url,
          )
        ) {
          budget -= 1;
          saved += 1;
        }
      }

      // 3) Último recurso: releer el mensaje de Karuta para la página que
      //    muestra hoy (es la única que el mensaje puede devolvernos).
      const currentPage = unresolved.find(
        (page) => page.page === (album.page ?? 1),
      );
      if (budget > 0 && currentPage && album.channelId && album.messageId) {
        const urls = await fetchDiscordMessageImageUrls(
          album.channelId,
          album.messageId,
        );
        if (
          urls[0] &&
          (await cacheKarutaAlbumPageImage(
            album.guildId,
            album.id,
            currentPage.page,
            urls[0],
          ))
        ) {
          budget -= 1;
          saved += 1;
        }
      }

      if (saved > 0) {
        console.log(
          `[karuta] imágenes de álbum cacheadas: "${album.albumName ?? album.id}" (+${saved})`,
        );
      }
    }
  } catch (error) {
    console.error("[karuta] album image sync failed", error);
  } finally {
    karutaAlbumImageSyncRunning = false;
  }
}

function startKarutaAlbumImageSync(): void {
  if (karutaAlbumImageTimer) {
    return;
  }
  void refreshStaleKarutaAlbumImages();
  karutaAlbumImageTimer = setInterval(() => {
    void refreshStaleKarutaAlbumImages();
  }, KARUTA_ALBUM_IMAGE_SYNC_INTERVAL_MS);
}

// ── Arte de las cartas raras ────────────────────────────────────────
// Mismo problema que los álbumes: la URL del arte es un adjunto firmado de
// Discord que vence (~24 h), y la carta se veía "desaparecer" (placeholder).
// Ahora bajamos los bytes a `karuta_card_images` y los servimos desde
// `/public/.../cards/:cardId/image`.
// Tope de tamaño por imagen (el arte de Karuta ronda los cientos de KB).
const KARUTA_CARD_ART_MAX_BYTES = 6 * 1024 * 1024;
// Máximo de artes a cachear por pasada (evita ráfagas de descargas).
const KARUTA_CARD_ART_CACHE_PER_PASS = 30;
// No reintentamos una carta que falló antes de este tiempo.
const KARUTA_CARD_ART_THROTTLE_MS = 10 * 60 * 1000;
let karutaCardImageTimer: NodeJS.Timeout | null = null;
let karutaCardImageSyncRunning = false;
const karutaCardImageAttempts = new Map<string, number>();

// Ruta pública (relativa al API) del arte cacheado de una carta.
function karutaCardImagePath(guildId: string, cardId: string): string {
  return `/public/guilds/${encodeURIComponent(guildId)}/karuta/cards/${encodeURIComponent(cardId)}/image`;
}

// Descarga y guarda el arte de una carta. Es el paso que "blinda" la imagen:
// después, la URL original de Discord ya no importa.
async function cacheKarutaCardImage(
  guildId: string,
  cardId: string,
  url: string,
): Promise<boolean> {
  if (!url || url.startsWith("/")) {
    return false;
  }
  try {
    const image = await downloadDiscordImage(url, KARUTA_CARD_ART_MAX_BYTES);
    if (!image) {
      return false;
    }
    await saveKarutaCardImage({
      cardId,
      data: image.data,
      guildId,
      mimeType: image.mimeType,
    });
    return true;
  } catch (error) {
    console.warn("[karuta] no se pudo cachear el arte de la carta", error);
    return false;
  }
}

// Reemplaza, en la respuesta, la URL de las cartas cuyo arte ya cacheamos.
function withCachedCardImageUrls(
  cards: Awaited<ReturnType<typeof listOwnedKarutaCards>>,
  cachedCardIds: string[],
) {
  const cached = new Set(cachedCardIds);
  return cards.map((card) =>
    cached.has(card.id)
      ? { ...card, imageUrl: karutaCardImagePath(card.guildId, card.id) }
      : card,
  );
}

// Recorre las cartas sin arte cacheado y lo baja (re-firmando la URL si venció).
async function refreshStaleKarutaCardImages(
  candidates?: Awaited<ReturnType<typeof listOwnedKarutaCards>>,
): Promise<void> {
  if (karutaCardImageSyncRunning) {
    return;
  }
  karutaCardImageSyncRunning = true;
  try {
    const cards =
      candidates ??
      (await listKarutaCardsMissingArt(KARUTA_CARD_ART_CACHE_PER_PASS));
    if (cards.length === 0) {
      return;
    }
    const now = Date.now();
    let budget = KARUTA_CARD_ART_CACHE_PER_PASS;
    let saved = 0;

    // Re-firmamos primero todas las URLs vencidas de esta tanda.
    const expired = cards.filter(
      (card) => card.imageUrl && !isDiscordCdnUrlFresh(card.imageUrl),
    );
    const refreshed =
      expired.length > 0
        ? await refreshDiscordAttachmentUrls(
            expired.map((card) => card.imageUrl as string),
          )
        : new Map<string, string>();

    for (const card of cards) {
      if (budget <= 0) {
        break;
      }
      const url = card.imageUrl;
      const throttleKey = `${card.guildId}:${card.id}`;
      if (
        now - (karutaCardImageAttempts.get(throttleKey) ?? 0) <
        KARUTA_CARD_ART_THROTTLE_MS
      ) {
        continue;
      }
      if (!url) {
        continue;
      }
      const usable = refreshed.get(url) ?? url;
      if (!refreshed.has(url) && !isDiscordCdnUrlFresh(url)) {
        karutaCardImageAttempts.set(throttleKey, now);
        continue;
      }
      if (await cacheKarutaCardImage(card.guildId, card.id, usable)) {
        budget -= 1;
        saved += 1;
      } else {
        karutaCardImageAttempts.set(throttleKey, now);
      }
    }

    if (saved > 0) {
      console.log(`[karuta] artes de carta cacheados: +${saved}`);
    }
  } catch (error) {
    console.error("[karuta] card image sync failed", error);
  } finally {
    karutaCardImageSyncRunning = false;
  }
}

function startKarutaCardImageSync(): void {
  if (karutaCardImageTimer) {
    return;
  }
  void refreshStaleKarutaCardImages();
  karutaCardImageTimer = setInterval(() => {
    void refreshStaleKarutaCardImages();
  }, KARUTA_ALBUM_IMAGE_SYNC_INTERVAL_MS);
}

// ── Publicación de eventos en Discord (Módulo X) ────────────────────
// Normaliza el bloque "discord" que manda la web a una config tipada.
function normalizeDiscordOptions(
  body: Record<string, unknown> | undefined,
): EventDiscordOptions | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const recurrenceRaw =
    typeof body.recurrence === "string" ? body.recurrence : "none";
  const recurrence: EventRecurrence = [
    "none",
    "daily",
    "weekly",
    "biweekly",
  ].includes(recurrenceRaw)
    ? (recurrenceRaw as EventRecurrence)
    : "none";
  return {
    createScheduledEvent: Boolean(body.createScheduledEvent),
    entityType: body.entityType === "external" ? "external" : "voice",
    location:
      typeof body.location === "string"
        ? body.location.trim() || undefined
        : undefined,
    publishChannelId:
      typeof body.publishChannelId === "string"
        ? body.publishChannelId.trim() || undefined
        : undefined,
    publishMessage: Boolean(body.publishMessage),
    recurrence,
    voiceChannelId:
      typeof body.voiceChannelId === "string"
        ? body.voiceChannelId.trim() || undefined
        : undefined,
  };
}

function validateDiscordOptions(options: EventDiscordOptions): string | null {
  if (options.createScheduledEvent) {
    if (options.entityType === "voice" && !options.voiceChannelId) {
      return "Para crear el evento en Discord falta la sala de voz.";
    }
    if (options.entityType === "external" && !options.location) {
      return "Para crear el evento externo en Discord falta la ubicación.";
    }
  }
  if (options.publishMessage && !options.publishChannelId) {
    return "Falta el canal donde publicar el aviso.";
  }
  return null;
}

// Cobertura del roster de un evento: cuántos miembros lo forman (rol mínimo +
// bench del roster) y cuántos ya RESPONDIERON, sin importar el estado (bench,
// tarde o incluso "no asisto": haber contestado es lo que saca a alguien de la
// lista de "faltan anotarse"). Es lo que el aviso muestra como "Roster 20/24".
// Sin rol mínimo no hay número: devuelve undefined. La lectura de miembros va
// cacheada (4 min), así refrescar varios avisos seguidos no castiga a Discord.
async function rosterCoverageFor(
  guildId: string,
  event: {
    game?: string;
    requiredRoleId?: string;
    signups?: Array<{ userId?: string }>;
  },
): Promise<{ expectedCount: number; signedCount: number } | undefined> {
  if (!event.requiredRoleId) {
    return undefined;
  }
  const [members, benchRoleId] = await Promise.all([
    fetchAllGuildMembers(guildId).catch(() => []),
    benchRoleIdFor(guildId),
  ]);
  const roster = expectedRoster(
    members,
    event,
    benchRoleForGame(event.game, benchRoleId),
  );
  if (!roster) {
    return undefined;
  }
  return {
    expectedCount: roster.expectedCount,
    signedCount: roster.expectedCount - roster.missing.length,
  };
}

// Sincroniza el evento hacia Discord y persiste los ids resultantes.
// Devuelve { event, discordError } para incluir en la respuesta.
async function syncAndStoreEventDiscord(input: {
  discordOpts: EventDiscordOptions;
  event: {
    birthdayUserId?: string;
    characterEnabled: boolean;
    description?: string;
    durationMinutes?: number;
    game: string;
    guildId: string;
    id: string;
    imageUrl?: string;
    paused?: boolean;
    pollHours?: number;
    recurrenceEnabled?: boolean;
    recurrenceEveryDays?: number;
    requiredRoleId?: string;
    signupDeadline?: Date;
    // false = evento informativo: el aviso sale sin roster ni botones.
    signupEnabled?: boolean;
    signups: AnnouncementSignup[];
    startsAt: Date;
    tags: EventTag[];
    title: string;
    type?: string;
  };
  // Evento ya publicado: se actualiza en el lugar (scheduled event + aviso)
  // en vez de borrar y publicar de nuevo.
  existing?: {
    discordEventId?: string;
    messageIds?: string[];
    pollMessageId?: string;
    publishChannelId?: string;
  };
  // No publicar el aviso (el evento agendado se crea igual): lo usa el alta de
  // un cumpleaños, cuyo aviso sale el día.
  skipAnnouncement?: boolean;
}): Promise<{
  discordError?: string;
  event: Awaited<ReturnType<typeof setEventDiscordInfo>>;
}> {
  const { discordOpts, event } = input;
  const specs = await listRaidSpecs(event.guildId, event.game);
  const eventConfig = await getGuildConfig(event.guildId);
  // Cobertura del roster: cuántos son y cuántos ya respondieron.
  const coverage = await rosterCoverageFor(event.guildId, event);
  // Plantilla de encuesta: además del aviso, se publica el poll nativo.
  const poll = findEventTemplate(event.game)?.poll === true;
  const result = await syncEventToDiscord({
    birthdayUserId: event.birthdayUserId,
    characterEnabled: event.characterEnabled !== false,
    classLabel: eventConfig.eventClassLabel,
    description: event.description,
    // Si no se pidió evento agendado se conserva el id que ya había: sin esto,
    // publicar sólo el aviso borraba la referencia al evento de Discord.
    discordEventId: input.existing?.discordEventId,
    durationMinutes: event.durationMinutes,
    eventId: event.id,
    expectedCount: coverage?.expectedCount,
    rosterSignedCount: coverage?.signedCount,
    existing: input.existing,
    guildIconUrl: await fetchGuildIconUrl(event.guildId),
    guildId: event.guildId,
    gameLabel: resolveGameLabel(eventConfig, event.game),
    imageUrl: await getEventImageDataUrl(event.guildId, event.id),
    options: discordOpts,
    skipAnnouncement: input.skipAnnouncement,
    ownRecurrenceEveryDays:
      event.recurrenceEnabled && event.recurrenceEveryDays
        ? event.recurrenceEveryDays
        : undefined,
    paused: event.paused,
    poll,
    pollHours: event.pollHours,
    // El aviso menciona también al bench del roster, si el evento es de WoW.
    benchRoleId: benchRoleForGame(
      event.game,
      await benchRoleIdFor(event.guildId),
    ),
    requiredRoleId: event.requiredRoleId,
    roles: await resolveEventRolesFor(event.guildId, event.game, eventConfig),
    signupDeadline: event.signupDeadline,
    signupEnabled: event.signupEnabled,
    signups: event.signups,
    specLabel: eventConfig.eventSpecLabel,
    specs,
    startsAt: event.startsAt,
    tags: event.tags,
    title: event.title,
    type: event.type,
  });

  const updated = await setEventDiscordInfo(event.guildId, event.id, {
    discordEventConfig: {
      createScheduledEvent: discordOpts.createScheduledEvent,
      entityType: discordOpts.entityType,
      location: discordOpts.location,
      publishMessage: discordOpts.publishMessage,
      recurrence:
        discordOpts.recurrence === "none" ? undefined : discordOpts.recurrence,
    },
    discordEventId: result.discordEventId ?? null,
    discordMessageIds: result.messageIds,
    // La encuesta solo existe si el evento es de la plantilla de encuesta y se
    // publica el aviso: si cambió el juego (o se apagó la publicación), se
    // limpia para no dejar el id huérfano.
    discordPollMessageId:
      poll && discordOpts.publishMessage
        ? (result.pollMessageId ?? null)
        : null,
    publishChannelId: discordOpts.publishMessage
      ? (discordOpts.publishChannelId ?? null)
      : null,
    voiceChannelId:
      discordOpts.createScheduledEvent && discordOpts.entityType === "voice"
        ? (discordOpts.voiceChannelId ?? null)
        : null,
  });

  return { discordError: result.error, event: updated };
}

// Re-renderiza el aviso-embed de un evento publicado (roster al día + estado
// de inscripción: al cerrarse queda rojo y con los botones deshabilitados).
// Se usa al cambiar una inscripción y al pasar el cierre de inscripciones.
// Devuelve true si el aviso quedó al día (false = conviene reintentar).
async function refreshEventAnnouncement(
  guildId: string,
  eventId: string,
): Promise<boolean> {
  try {
    const event = await getEvent(guildId, eventId);
    if (!event || !event.publishChannelId) {
      return false;
    }
    const messageId = (event.discordMessageIds ?? [])[0];
    if (!messageId) {
      // Publicado sin mensaje-aviso (p. ej. solo scheduled event): nada que
      // refrescar.
      return true;
    }
    const specs = await listRaidSpecs(guildId, event.game);
    const eventConfig = await getGuildConfig(guildId);
    const coverage = await rosterCoverageFor(guildId, event);
    const embeds = buildEventAnnouncementEmbeds({
      birthdayUserId: event.birthdayUserId,
      characterEnabled: event.characterEnabled !== false,
      classLabel: eventConfig.eventClassLabel,
      description: event.description,
      discordEventId: event.discordEventId,
      durationMinutes: event.durationMinutes,
      eventId: event.id,
      expectedCount: coverage?.expectedCount,
      rosterSignedCount: coverage?.signedCount,
      guildIconUrl: await fetchGuildIconUrl(guildId),
      guildId,
      gameLabel: resolveGameLabel(eventConfig, event.game),
      imageUrl: await getEventImageDataUrl(guildId, event.id),
      location:
        event.discordEventConfig?.entityType === "external"
          ? event.discordEventConfig.location
          : undefined,
      paused: event.paused,
      recurrence: (event.discordEventConfig?.recurrence ??
        "none") as EventRecurrence,
      ownRecurrenceEveryDays:
        event.recurrenceEnabled && event.recurrenceEveryDays
          ? event.recurrenceEveryDays
          : undefined,
      benchRoleId: benchRoleForGame(event.game, await benchRoleIdFor(guildId)),
      requiredRoleId: event.requiredRoleId,
      roles: await resolveEventRolesFor(guildId, event.game, eventConfig),
      signupDeadline: event.signupDeadline,
      signupEnabled: event.signupEnabled,
      signups: event.signups,
      specLabel: eventConfig.eventSpecLabel,
      specs,
      startsAt: event.startsAt,
      tags: event.tags,
      title: event.title,
      type: event.type,
    });
    const signupsClosed = event.signupDeadline
      ? event.signupDeadline.getTime() <= Date.now()
      : false;
    return await updateEventAnnouncement({
      channelId: event.publishChannelId,
      components: buildEventSignupActionRows(event.id, {
        characterEnabled: event.characterEnabled !== false,
        classLabel: eventConfig.eventClassLabel,
        disableSignup: event.paused || signupsClosed,
        signupEnabled: event.signupEnabled,
        specLabel: eventConfig.eventSpecLabel,
      }),
      // Si el evento ya no tiene rol mínimo, limpiamos la mención vieja del
      // contenido; si la tiene y falta la mención, la agrega (así el rol queda
      // etiquetado aunque el aviso sea viejo).
      content: await resolveAnnouncementContent({
        benchRoleId: benchRoleForGame(event.game, await benchRoleIdFor(guildId)),
        birthdayUserId: event.birthdayUserId,
        channelId: event.publishChannelId,
        messageId,
        requiredRoleId: event.requiredRoleId,
      }),
      embeds,
      messageId,
    });
  } catch (error) {
    console.warn(
      `[eventos] no se pudo refrescar el aviso del evento ${eventId} en Discord`,
      error,
    );
    return false;
  }
}

// Re-renderiza (en segundo plano) los avisos de Discord de los próximos
// eventos publicados de la guild. Se usa cuando cambia algo global del módulo
// de eventos: roles de inscripción, nombres de los ejes o emojis del catálogo
// de specs. Es "fire and forget" para no demorar la respuesta al staff.
function refreshUpcomingAnnouncements(guildId: string): void {
  void (async () => {
    try {
      const events = await listPublishedUpcomingEvents(guildId);
      const pending = events.filter(
        (event) => (event.discordMessageIds ?? []).length > 0,
      );
      for (const event of pending) {
        await refreshEventAnnouncement(guildId, event.id);
      }
      if (pending.length > 0) {
        console.log(
          `[eventos] avisos de Discord refrescados por cambio de configuración: ${pending.length}`,
        );
      }
    } catch (error) {
      console.warn(
        "[eventos] no se pudieron refrescar los avisos publicados",
        error,
      );
    }
  })();
}

// Refresca los avisos publicados de TODAS las guilds. Se llama al arrancar el
// API: el embed queda congelado con el formato con el que se publicó hasta que
// alguien se anota, así que un cambio de layout no se veía hasta el próximo
// movimiento. Con esto, al deployar, todos los avisos vigentes se re-renderizan.
export function refreshAllPublishedAnnouncements(): void {
  void (async () => {
    try {
      const guildIds = await listGuildIdsWithEvents();
      for (const guildId of guildIds) {
        const events = await listPublishedUpcomingEvents(guildId);
        const pending = events.filter(
          (event) => (event.discordMessageIds ?? []).length > 0,
        );
        for (const event of pending) {
          await refreshEventAnnouncement(guildId, event.id);
        }
      }
      console.log(
        `[eventos] avisos publicados refrescados al arrancar (${guildIds.length} guilds revisadas)`,
      );
    } catch (error) {
      console.warn(
        "[eventos] no se pudieron refrescar los avisos al arrancar",
        error,
      );
    }
  })();
}

// Horas de recordatorio válidas al guardar el evento: las dos que ofrece el
// form (24 h y 2 h antes). Un evento viejo que tenía 48 h se queda sin ese
// recordatorio al guardarse. La lista de válidas y el normalizador viven en
// `events-store` porque la lista de vencidos usa el mismo conjunto.
const normalizeReminderHours = normalizeEventReminderHours;

// Días de recurrencia válidos (1 a 365). null = sin recurrencia.
function normalizeRecurrenceDays(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  const days = Math.round(value);
  return days >= 1 && days <= 365 ? days : null;
}

// Duración de la encuesta de Discord en horas (1 a 768, el máximo que acepta
// la API). null = sin duración explícita: Discord abre la encuesta 24 h.
function normalizePollHours(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  const hours = Math.round(value);
  return hours >= 1 ? Math.min(hours, 768) : null;
}

// ── Comunicados en Discord ──────────────────────────────────────────
// Un comunicado es una sola fila: su contenido y sus mensajes en Discord viven
// juntos, así que publicar y editar son la misma idea vista desde dos lados.

// Publica el comunicado en su canal (varios mensajes si el texto se parte).
// Sin canal configurado es válido: el comunicado queda solo en el hub.
async function postCommunicationToDiscord(
  communication: Communication,
): Promise<{ error?: string; messageIds?: string[] }> {
  if (!communication.channelId) {
    return { messageIds: [] };
  }

  const token = env.DISCORD_BOT_TOKEN;
  if (!token) {
    return { error: "DISCORD_BOT_TOKEN no está configurado" };
  }

  const chunks = splitForDiscord(
    await resolveMentions(communication.content, communication.guildId),
  );
  const messageIds = await postMessages(token, communication.channelId, chunks);

  if (messageIds.length === 0) {
    return { error: "No se pudo publicar el comunicado en Discord." };
  }

  return { messageIds };
}

// Edita los mensajes ya publicados en su lugar (sin crear mensajes nuevos).
async function editCommunicationInDiscord(
  communication: Communication,
): Promise<{ error?: string; messageIds?: string[] }> {
  const token = env.DISCORD_BOT_TOKEN;
  if (!token) {
    return { error: "DISCORD_BOT_TOKEN no está configurado" };
  }

  const chunks = splitForDiscord(
    await resolveMentions(communication.content, communication.guildId),
  );
  const messageIds = await editMessages(
    token,
    communication.channelId ?? "",
    communication.discordMessageIds,
    chunks,
  );

  if (messageIds.length === 0) {
    return { error: "No se pudo editar el mensaje en Discord." };
  }

  return { messageIds };
}

// ── Asistencia real de un evento (cruce con el log de la noche) ──────
// Una noche de raid puede arrancar antes o después de la hora del evento (se
// arranca temprano o tarde), así que se busca en una ventana, la misma que usa
// el cruce del lado del log.
const EVENT_ATTENDANCE_WINDOW_MS = 14 * 60 * 60 * 1000;

// Devuelve el cruce del log de esa noche, o null si esa noche no tiene log
// guardado. Se prueban los logs más cercanos (nunca más de dos) y se acepta solo
// el cruce que reconoce ESTE evento: así la asistencia no se cuelga de otra
// noche cuando la persona movió la fecha del evento.
async function attendanceForEvent(
  guildId: string,
  eventId: string,
  event: { startsAt: Date },
  roster: RaidLogRosterEntry[],
): Promise<RaidLogAttendance | null> {
  const nightMs = new Date(event.startsAt).getTime();
  const logs = await prisma.raidLog.findMany({
    select: { firstFightAt: true, id: true },
    where: {
      firstFightAt: {
        gte: new Date(nightMs - EVENT_ATTENDANCE_WINDOW_MS),
        lte: new Date(nightMs + EVENT_ATTENDANCE_WINDOW_MS),
      },
      guildId,
      hidden: false,
    },
  });
  const candidates = logs
    .filter((log) => Boolean(log.firstFightAt))
    .sort(
      (left, right) =>
        Math.abs((left.firstFightAt?.getTime() ?? 0) - nightMs) -
        Math.abs((right.firstFightAt?.getTime() ?? 0) - nightMs),
    )
    .slice(0, 2);

  for (const candidate of candidates) {
    // El análisis cacheado tiene los participantes de la noche (lo caro: la
    // llamada a Warcraft Logs). El cruce se rehace acá porque el roster esperado
    // es del evento y no del log: sin esto, los que no respondieron no tendrían
    // presencia y el informe no podría decir si aparecieron igual.
    const analysis = await analyzeRaidLogNight(guildId, candidate.id).catch(
      () => null,
    );
    const attendance = analysis?.attendance;
    if (attendance?.event?.id !== eventId) {
      continue;
    }
    if (!candidate.firstFightAt || roster.length === 0) {
      return attendance;
    }
    return await crossRaidAttendance({
      guildId,
      nightStart: candidate.firstFightAt,
      partialParticipants: attendance.partial,
      players: attendance.players,
      roster,
      totalPulls: attendance.totalPulls,
    }).catch(() => attendance);
  }
  return null;
}

export async function buildApp() {
  const app = Fastify({
    logger: true,
    // Permite subir imágenes como data URL. Tiene que dar para el archivo más
    // grande que acepta la web (10MB → ~13,4MB en base64) más el resto del body.
    bodyLimit: 16 * 1024 * 1024,
  });

  const allowedOrigins = env.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const isSecureCookie = env.NODE_ENV === "production";
  const cookieSameSite = env.COOKIE_SAME_SITE;

  // El JSON del hub es lo que domina el egress del servicio y Fastify no
  // comprime por su cuenta. Brotli primero y gzip como respaldo (zstd queda
  // afuera: necesita Node 22.15+ y el deploy no lo garantiza).
  // Se espera el registro a propósito: el plugin engancha su hook en onRoute, así
  // que tiene que estar cargado ANTES de declarar las rutas (si se registra sin
  // await, las rutas se crean primero y quedan sin comprimir).
  //
  // No se toca la calidad de brotli: este plugin ya usa 4 por default
  // (recommendedDefaultBrotliOptions), no la 11 de zlib. Medido sobre un payload
  // de 151 KB de este API: q4 = 2,0 ms y 54,9 KB; q11 = 165 ms y 48,0 KB. O sea
  // que subirla cuesta 80x de CPU para ahorrar 14% de bytes, y q5 sale más lento
  // que q4 dando el mismo tamaño.
  await app.register(compress, {
    encodings: ["br", "gzip"],
    threshold: 1024,
  });

  void app.register(cors, {
    credentials: true,
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }

      if (allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Origin not allowed by CORS"), false);
    },
  });

  function resolveCallbackUrl(request: FastifyRequest): string {
    const referer = request.headers.referer;
    const originHeader = request.headers.origin;
    const candidateSource = (referer ?? originHeader) as string | undefined;

    if (candidateSource) {
      try {
        const candidateUrl = new URL(candidateSource);
        const candidateOrigin = candidateUrl.origin;
        if (allowedOrigins.includes(candidateOrigin)) {
          return `${candidateOrigin}/api/auth/discord/callback`;
        }
      } catch {
        // URL inválida; ignorar y usar el valor por defecto.
      }
    }

    return env.DISCORD_REDIRECT_URI;
  }

  async function getSessionFromRequest(cookieHeader: string | undefined) {
    const cookies = parseCookieHeader(cookieHeader);
    const signedSessionId = cookies[getSessionCookieName()];
    const sessionId = verifySignedSessionId(
      signedSessionId,
      env.SESSION_SECRET,
    );

    return getDiscordSession(sessionId ?? undefined);
  }

  async function requireSession(request: FastifyRequest) {
    return getSessionFromRequest(request.headers.cookie);
  }

  function canManageGuild(
    session: NonNullable<Awaited<ReturnType<typeof getSessionFromRequest>>>,
    guildId: string,
  ): boolean {
    // Exclusividad: solo se administra el servidor permitido (Bonafide).
    if (env.BONAFIDE_GUILD_ID && guildId !== env.BONAFIDE_GUILD_ID) {
      return false;
    }

    // Solo el dueño de la guild puede administrar, aunque otro miembro
    // tenga permiso de Manage Server en Discord.
    return session.guilds.some(
      (guild) => guild.id === guildId && guild.owner === true,
    );
  }

  function isGuildMember(
    session: NonNullable<Awaited<ReturnType<typeof getSessionFromRequest>>>,
    guildId: string,
  ): boolean {
    // Exclusividad: solo el servidor permitido (Bonafide).
    if (env.BONAFIDE_GUILD_ID && guildId !== env.BONAFIDE_GUILD_ID) {
      return false;
    }
    return session.guilds.some((guild) => guild.id === guildId);
  }

  function isGuildOwner(
    session: NonNullable<Awaited<ReturnType<typeof getSessionFromRequest>>>,
    guildId: string,
  ): boolean {
    return session.guilds.some(
      (guild) => guild.id === guildId && guild.owner === true,
    );
  }

  async function logAdminAction(
    session: NonNullable<Awaited<ReturnType<typeof getSessionFromRequest>>>,
    guildId: string,
    action: string,
    options: {
      details?: string;
      targetId?: string;
      targetType?: string;
    } = {},
  ): Promise<void> {
    const user = (session.user ?? {}) as {
      global_name?: string | null;
      id?: string;
      username?: string | null;
    };

    await createAuditLogEntry({
      action,
      actorName: user.global_name ?? user.username ?? undefined,
      actorUserId: user.id,
      details: options.details,
      guildId,
      targetId: options.targetId,
      targetType: options.targetType,
    });
  }

  function getBotAuthToken(request: FastifyRequest): string | null {
    const rawHeader = request.headers["x-bot-token"];
    if (!rawHeader) {
      return null;
    }

    if (Array.isArray(rawHeader)) {
      return rawHeader[0] ?? null;
    }

    return rawHeader;
  }

  function isAuthorizedBotRequest(request: FastifyRequest): boolean {
    if (!env.BOT_API_TOKEN) {
      return false;
    }

    const token = getBotAuthToken(request);
    if (!token) {
      return false;
    }

    return token === env.BOT_API_TOKEN;
  }

  // ── Permisos de staff (rol de Discord → módulos del panel Admin) ──
  const memberRolesCache = new Map<
    string,
    { at: number; roles: string[] | null }
  >();
  const MEMBER_ROLES_TTL_MS = 60_000;

  // Roles de un miembro en la guild (null si no se pudieron resolver).
  // Se cachean en memoria 60s para no golpear la API de Discord en cada
  // request del panel Admin.
  async function fetchMemberRoles(
    guildId: string,
    userId: string,
  ): Promise<string[] | null> {
    const key = `${guildId}:${userId}`;
    const cached = memberRolesCache.get(key);
    if (cached && Date.now() - cached.at < MEMBER_ROLES_TTL_MS) {
      return cached.roles;
    }
    if (!env.DISCORD_BOT_TOKEN) {
      return null;
    }
    const response = await fetch(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}`,
      {
        headers: {
          Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
        },
      },
    ).catch(() => null);
    const roles = response?.ok
      ? (((await response.json()) as { roles?: string[] }).roles ?? [])
      : null;
    memberRolesCache.set(key, { at: Date.now(), roles });
    return roles;
  }

  // Un staff puede manejar un módulo del panel Admin si es owner o si
  // alguno de sus roles tiene ese módulo en adminRoleModules.
  async function canManageModule(
    session: NonNullable<Awaited<ReturnType<typeof getSessionFromRequest>>>,
    guildId: string,
    module: string,
  ): Promise<boolean> {
    if (canManageGuild(session, guildId)) {
      return true;
    }
    if (env.BONAFIDE_GUILD_ID && guildId !== env.BONAFIDE_GUILD_ID) {
      return false;
    }
    const roles = await fetchMemberRoles(guildId, session.user.id);
    if (!roles) {
      return false;
    }
    const config = await getGuildConfig(guildId);
    return (config.adminRoleModules ?? []).some(
      (rule) => roles.includes(rule.roleId) && rule.modules.includes(module),
    );
  }

  // ¿Tiene acceso a algún módulo del panel Admin? Se usa para recursos
  // compartidos (roles, canales, emojis) que usan varias secciones.
  async function hasAnyStaffAccess(
    session: NonNullable<Awaited<ReturnType<typeof getSessionFromRequest>>>,
    guildId: string,
  ): Promise<boolean> {
    if (canManageGuild(session, guildId)) {
      return true;
    }
    if (env.BONAFIDE_GUILD_ID && guildId !== env.BONAFIDE_GUILD_ID) {
      return false;
    }
    const roles = await fetchMemberRoles(guildId, session.user.id);
    if (!roles) {
      return false;
    }
    const config = await getGuildConfig(guildId);
    return (config.adminRoleModules ?? []).some(
      (rule) => roles.includes(rule.roleId) && rule.modules.length > 0,
    );
  }

  app.get("/health", async () => ({
    ok: true,
    service: "api",
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  }));

  app.get("/", async () => ({
    name: "Bonafide API",
    version: "0.1.0",
    routes: [
      "/health",
      "/auth/discord/start",
      "/auth/discord/callback",
      "/me",
      "/guilds",
      "/guilds/:guildId/widget",
      "/guilds/:guildId/config",
      "/guilds/:guildId/reminders",
      "/guilds/:guildId/reminders/:reminderId",
      "/guilds/:guildId/games/activity",
      "/internal/guilds/:guildId/config",
      "/internal/guilds/:guildId/games/presence",
    ],
  }));

  app.get("/internal/guilds/:guildId/config", async (request, reply) => {
    if (!env.BOT_API_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "BOT_API_TOKEN is not configured",
      });
    }

    if (!isAuthorizedBotRequest(request)) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    const config = await getGuildConfig(params.guildId);

    return {
      ok: true,
      guildId: params.guildId,
      config,
    };
  });

  app.put("/internal/guilds/:guildId/config", async (request, reply) => {
    if (!env.BOT_API_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "BOT_API_TOKEN is not configured",
      });
    }

    if (!isAuthorizedBotRequest(request)) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    const body = request.body as { config?: Record<string, unknown> };
    if (!body?.config || typeof body.config !== "object") {
      return reply.code(400).send({
        ok: false,
        error: "Missing config object",
      });
    }

    // El bot no conoce todos los campos que administra el Hub (módulos
    // habilitados, destinatarios de sugerencias, permisos de staff, logs de
    // raid, etc.). Un reemplazo total aquí borraría esos ajustes cada vez que
    // el bot guarda su config. Por eso solo se fusionan los campos propios
    // del bot sobre la configuración actual, preservando el resto.
    const BOT_CONFIG_FIELDS = [
      "bannedVoiceRoleIds",
      // Sin esto el bot no puede persistir el rol de cumpleaños que crea: el
      // PUT interno lo descartaría y lo recrearía en cada barrido.
      "birthdayChannelId",
      "birthdayRoleId",
      "dailyMessagesChannelId",
      "dailyMessagesEnabled",
      "dailyMessagesMaxMinutes",
      "dailyMessagesMinMinutes",
      "defaultRoleId",
      "dynamicVoiceCreateChannelId",
      "memberLogChannelId",
      "musicEnabled",
      "musicRoleIds",
      "temporaryVoiceChannelIds",
      "xpSyncRequested",
    ] as const;

    const botConfig: Record<string, unknown> = {};
    for (const key of BOT_CONFIG_FIELDS) {
      const value = body.config[key];
      if (value !== undefined) {
        botConfig[key] = value;
      }
    }

    const config = await upsertGuildConfig(
      params.guildId,
      botConfig as GuildConfig,
    );

    return {
      ok: true,
      guildId: params.guildId,
      config,
    };
  });

  // Actividad de juego que ve el bot (presenceUpdate): lote de "esta persona
  // está jugando esta aplicación". El día lo pone el API, no el bot.
  app.post(
    "/internal/guilds/:guildId/games/presence",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }

      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string };
      if (!params.guildId) {
        return reply.code(400).send({ ok: false, error: "Missing guildId" });
      }

      const body = (request.body ?? {}) as {
        entries?: Array<{
          applicationId?: string;
          applicationName?: string;
          userId?: string;
        }>;
      };
      if (!Array.isArray(body.entries)) {
        return reply.code(400).send({ ok: false, error: "Missing entries" });
      }

      try {
        const stored = await recordGameActivity(
          params.guildId,
          body.entries.map((entry) => ({
            applicationId: entry.applicationId ?? "",
            applicationName: entry.applicationName ?? "",
            userId: entry.userId ?? "",
          })),
        );
        return { ok: true, guildId: params.guildId, stored };
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "No se pudo guardar la actividad de juego.";
        return reply.code(500).send({ ok: false, error: message });
      }
    },
  );

  // Cumpleaños del guild para el bot: sólo los eventos de la plantilla "cumple"
  // con persona asignada. El bot no calcula fechas ni recorre la serie: lee
  // esta lista y compara el día en su zona horaria.
  app.get("/internal/guilds/:guildId/birthdays", async (request, reply) => {
    if (!env.BOT_API_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "BOT_API_TOKEN is not configured",
      });
    }
    if (!isAuthorizedBotRequest(request)) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }
    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    const events = await listBirthdayEvents(params.guildId);
    return {
      ok: true,
      guildId: params.guildId,
      events: events.map((event) => ({
        birthdayUserId: event.birthdayUserId,
        id: event.id,
        startsAt: event.startsAt.toISOString(),
        title: event.title,
        type: event.type,
      })),
    };
  });

  app.get(
    "/internal/guilds/:guildId/daily-messages",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }

      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string };
      if (!params.guildId) {
        return reply.code(400).send({ ok: false, error: "Missing guildId" });
      }

      // Solo las habilitadas: el loro no debe usar frases pausadas.
      const messages = await listEnabledDailyMessages(params.guildId);

      return {
        ok: true,
        guildId: params.guildId,
        messages,
      };
    },
  );

  app.get("/internal/guilds/:guildId/xp-config", async (request, reply) => {
    if (!env.BOT_API_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "BOT_API_TOKEN is not configured",
      });
    }

    if (!isAuthorizedBotRequest(request)) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    const xpConfig = await getXpConfig(params.guildId);

    return {
      ok: true,
      guildId: params.guildId,
      xpConfig,
    };
  });

  app.post("/internal/guilds/:guildId/xp/add", async (request, reply) => {
    if (!env.BOT_API_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "BOT_API_TOKEN is not configured",
      });
    }

    if (!isAuthorizedBotRequest(request)) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    const body = request.body as {
      amount?: number;
      rawAmount?: number;
      source?: "message" | "voice";
      userId?: string;
    };
    const userId = body.userId?.trim();
    const amount = body.amount;
    const rawAmount = body.rawAmount;
    const source = body.source === "voice" ? "voice" : "message";

    if (!userId) {
      return reply.code(400).send({ ok: false, error: "Missing userId" });
    }

    if (!Number.isInteger(amount) || (amount as number) < 0) {
      return reply.code(400).send({
        ok: false,
        error: "amount debe ser un entero no negativo",
      });
    }

    if (
      rawAmount !== undefined &&
      (!Number.isInteger(rawAmount) || (rawAmount as number) < 0)
    ) {
      return reply.code(400).send({
        ok: false,
        error: "rawAmount debe ser un entero no negativo",
      });
    }

    const result = await addXp({
      amount: amount as number,
      guildId: params.guildId,
      rawAmount: rawAmount as number | undefined,
      source,
      userId,
    });

    return {
      ok: true,
      guildId: params.guildId,
      ...result,
    };
  });

  app.post("/internal/guilds/:guildId/xp/level", async (request, reply) => {
    if (!env.BOT_API_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "BOT_API_TOKEN is not configured",
      });
    }

    if (!isAuthorizedBotRequest(request)) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    const body = request.body as {
      action?: string;
      level?: number;
      userId?: string;
    };
    const userId = body.userId?.trim();
    if (!userId) {
      return reply.code(400).send({ ok: false, error: "Missing userId" });
    }

    const action =
      body.action === "add" ||
      body.action === "remove" ||
      body.action === "set" ||
      body.action === "reset"
        ? body.action
        : "set";

    if (action === "reset") {
      const profile = await resetXpProfile(params.guildId, userId);
      return { ok: true, guildId: params.guildId, profile };
    }

    const requestedLevel = Math.max(1, Math.floor(body.level ?? 0));
    const current = await getXpProfile(params.guildId, userId);
    let targetLevel = requestedLevel;

    if (action === "add") {
      targetLevel = (current?.level ?? 0) + requestedLevel;
    } else if (action === "remove") {
      targetLevel = Math.max(0, (current?.level ?? 0) - requestedLevel);
    }

    const profile = await setXpLevel(params.guildId, userId, targetLevel);

    return {
      ok: true,
      guildId: params.guildId,
      profile,
    };
  });

  app.get("/internal/guilds/:guildId/xp/decay-notices", async (request, reply) => {
    if (!env.BOT_API_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "BOT_API_TOKEN is not configured",
      });
    }

    if (!isAuthorizedBotRequest(request)) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    const notices = await listPendingDecayNotices(params.guildId);

    return { ok: true, guildId: params.guildId, notices };
  });

  // El bot avisa qué avisos ya publicó, para no repetirlos en cada vuelta.
  app.post(
    "/internal/guilds/:guildId/xp/decay-notices/sent",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }

      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string };
      if (!params.guildId) {
        return reply.code(400).send({ ok: false, error: "Missing guildId" });
      }

      const body = (request.body ?? {}) as { ids?: unknown };
      const ids = Array.isArray(body.ids)
        ? body.ids.filter(
            (id): id is string => typeof id === "string" && id.length > 0,
          )
        : [];
      const marked = await markDecayNoticesSent(params.guildId, ids);

      return { ok: true, guildId: params.guildId, marked };
    },
  );

  app.get("/internal/guilds/:guildId/xp/profiles", async (request, reply) => {
    if (!env.BOT_API_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "BOT_API_TOKEN is not configured",
      });
    }

    if (!isAuthorizedBotRequest(request)) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    const profiles = await listXpProfiles(params.guildId);

    return {
      ok: true,
      guildId: params.guildId,
      profiles: profiles.map((profile) => ({
        messageCount: profile.messageCount,
        userId: profile.userId,
        level: profile.level,
        voiceMinutes: profile.voiceMinutes,
        xp: profile.xp,
      })),
    };
  });

  app.get("/auth/discord/start", async (request, reply) => {
    const callbackUrl = resolveCallbackUrl(request);
    const state = await createOAuthState({ callbackUrl });
    const authorizeUrl = new URL("https://discord.com/api/oauth2/authorize");

    authorizeUrl.searchParams.set("client_id", env.DISCORD_CLIENT_ID);
    authorizeUrl.searchParams.set("redirect_uri", callbackUrl);
    authorizeUrl.searchParams.set("response_type", "code");
    authorizeUrl.searchParams.set("scope", "identify guilds");
    authorizeUrl.searchParams.set("state", state);

    reply.header(
      "Set-Cookie",
      buildCookieHeader(getStateCookieName(), state, {
        httpOnly: true,
        maxAgeSeconds: 600,
        path: "/",
        sameSite: cookieSameSite,
        secure: isSecureCookie,
      }),
    );

    return reply.redirect(authorizeUrl.toString());
  });

  app.get("/auth/discord/callback", async (request, reply) => {
    const query = request.query as {
      code?: string;
      error?: string;
      error_description?: string;
      state?: string;
    };

    if (query.error) {
      return reply.code(400).send({
        ok: false,
        error: query.error,
        error_description: query.error_description ?? null,
      });
    }

    if (!query.code || !query.state) {
      return reply.code(400).send({
        ok: false,
        error: "Missing OAuth code/state",
      });
    }

    const cookies = parseCookieHeader(request.headers.cookie);
    const stateCookie = cookies[getStateCookieName()];
    const consumedState = await consumeOAuthState(query.state);
    if (stateCookie !== query.state || !consumedState.valid) {
      return reply.code(400).send({
        ok: false,
        error: "Invalid OAuth state",
      });
    }

    const tokenBody = new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID,
      client_secret: env.DISCORD_CLIENT_SECRET,
      code: query.code,
      grant_type: "authorization_code",
      redirect_uri: consumedState.callbackUrl ?? env.DISCORD_REDIRECT_URI,
    });

    const tokenResponse = await fetchWithDiscordRetry(
      "https://discord.com/api/oauth2/token",
      {
        body: tokenBody,
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        method: "POST",
      },
    );

    if (!tokenResponse.ok) {
      const raw = await tokenResponse.text().catch(() => "");
      let errorBody: unknown = null;
      try {
        errorBody = raw ? JSON.parse(raw) : null;
      } catch {
        errorBody = raw.slice(0, 300);
      }

      const message =
        tokenResponse.status === 429
          ? "Demasiados intentos de login (Discord está limitando). Esperar unos segundos y reintentar."
          : "Failed to exchange Discord code";

      return reply.code(400).send({
        ok: false,
        error: message,
        details: {
          status: tokenResponse.status,
          body: errorBody,
        },
      });
    }

    const token = (await tokenResponse.json()) as DiscordTokenResponse;
    const [user, guilds] = await Promise.all([
      fetchDiscordJson<{
        avatar: string | null;
        discriminator: string;
        global_name: string | null;
        id: string;
        username: string;
      }>("/users/@me", token.access_token),
      fetchDiscordJson<
        Array<{
          features: string[];
          icon: string | null;
          id: string;
          name: string;
          owner: boolean;
          permissions: string;
        }>
      >("/users/@me/guilds", token.access_token),
    ]);

    const session = await createDiscordSession({
      accessTokenExpiresInSeconds: token.expires_in,
      guilds,
      user,
    });

    reply.header("Set-Cookie", [
      buildClearCookie(getStateCookieName()),
      buildCookieHeader(
        getSessionCookieName(),
        buildSessionCookie(session.id, env.SESSION_SECRET),
        {
          httpOnly: true,
          maxAgeSeconds: token.expires_in,
          path: "/",
          sameSite: cookieSameSite,
          secure: isSecureCookie,
        },
      ),
    ]);

    return reply.redirect(env.FRONTEND_APP_URL);
  });

  app.get("/me", async (request, reply) => {
    const session = await getSessionFromRequest(request.headers.cookie);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    return {
      ok: true,
      user: session.user,
      expiresAt: session.expiresAt,
    };
  });

  app.get("/guilds", async (request, reply) => {
    const session = await getSessionFromRequest(request.headers.cookie);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    // Exclusividad: si BONAFIDE_GUILD_ID está configurado, la web solo
    // muestra ese servidor, y para CUALQUIER miembro (no solo quienes lo
    // administran). El panel de admin sigue siendo solo del dueño.
    const guilds = env.BONAFIDE_GUILD_ID
      ? session.guilds.filter((guild) => guild.id === env.BONAFIDE_GUILD_ID)
      : getManageGuildFilter(session.guilds);

    return {
      ok: true,
      guilds,
    };
  });

  app.get("/guilds/:guildId/widget", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const previewResponse = env.DISCORD_BOT_TOKEN
      ? await fetch(
          `https://discord.com/api/v10/guilds/${encodeURIComponent(params.guildId)}/preview`,
          {
            headers: {
              Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
            },
          },
        ).catch(() => null)
      : null;

    const preview = previewResponse?.ok
      ? ((await previewResponse.json()) as {
          approximate_member_count?: number;
          approximate_presence_count?: number;
        })
      : null;
    const memberCount = preview?.approximate_member_count ?? null;
    const previewPresenceCount = preview?.approximate_presence_count ?? null;

    const guildResponse = env.DISCORD_BOT_TOKEN
      ? await fetch(
          `https://discord.com/api/v10/guilds/${encodeURIComponent(params.guildId)}`,
          {
            headers: {
              Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
            },
          },
        ).catch(() => null)
      : null;
    const guildData = guildResponse?.ok
      ? ((await guildResponse.json()) as {
          premium_subscription_count?: number;
        })
      : null;
    const boostCount = guildData?.premium_subscription_count ?? null;

    const widgetResponse = await fetch(
      `https://discord.com/api/guilds/${params.guildId}/widget.json`,
    );

    if (!widgetResponse.ok) {
      return reply.code(200).send({
        ok: true,
        guildId: params.guildId,
        available: false,
        boostCount,
        memberCount,
        presenceCount: previewPresenceCount,
        inviteUrl: null,
      });
    }

    const widget = (await widgetResponse.json()) as DiscordGuildWidgetResponse;

    return {
      ok: true,
      guildId: params.guildId,
      available: true,
      boostCount,
      memberCount,
      presenceCount: previewPresenceCount ?? widget.presence_count ?? null,
      inviteUrl: widget.instant_invite ?? null,
      name: widget.name,
    };
  });

  app.get("/guilds/:guildId/boosters", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const [boosters, boosterRole] = await Promise.all([
      fetchGuildBoosters(params.guildId).catch(() => []),
      fetchBoosterRoleColors(params.guildId).catch(() => null),
    ]);

    return {
      ok: true,
      guildId: params.guildId,
      boosters,
      boosterRole,
    };
  });

  // Raid leads (Inicio): quiénes llevan el core. Liviano a propósito — la
  // tarjeta de Inicio solo muestra avatar y nombre; el roster es otra cosa.
  app.get("/guilds/:guildId/raid-leads", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const leads = await fetchGuildRaidLeads(params.guildId).catch(() => []);

    return {
      ok: true,
      guildId: params.guildId,
      leads,
    };
  });

  // Miembros nuevos (Inicio): los últimos cinco que entraron al server.
  app.get("/guilds/:guildId/new-members", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const newMembers = await fetchGuildNewMembers(params.guildId).catch(
      () => [],
    );

    return {
      ok: true,
      guildId: params.guildId,
      newMembers,
    };
  });

  app.get("/guilds/:guildId/channels", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await hasAnyStaffAccess(session, params.guildId))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    if (!env.DISCORD_BOT_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "DISCORD_BOT_TOKEN is not configured",
      });
    }

    const channelsResponse = await fetchWithDiscordRetry(
      `https://discord.com/api/v10/guilds/${params.guildId}/channels`,
      {
        headers: {
          Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
        },
      },
    );

    if (!channelsResponse.ok) {
      return reply.code(502).send({
        ok: false,
        error: `Discord API returned ${channelsResponse.status}`,
      });
    }

    const channels = (await channelsResponse.json()) as Array<{
      id: string;
      name: string;
      position?: number;
      type: number;
    }>;

    const voiceChannels = channels
      .filter((channel) => channel.type === 2)
      .map((channel) => ({
        id: channel.id,
        name: channel.name,
        type: channel.type,
      }))
      .sort((left, right) => left.name.localeCompare(right.name));

    const textChannels = channels
      .filter((channel) => channel.type === 0 || channel.type === 5)
      .map((channel) => ({
        id: channel.id,
        name: channel.name,
        type: channel.type,
      }))
      .sort((left, right) => left.name.localeCompare(right.name));

    // Categorías (tipo 4): las usa el selector de "categoría de las salas
    // dinámicas". Dos categorías pueden llamarse igual, así que la web muestra
    // el nombre y la posición para poder distinguirlas.
    const categories = channels
      .filter((channel) => channel.type === 4)
      .map((channel) => ({
        id: channel.id,
        name: channel.name,
        position: channel.position ?? 0,
        type: channel.type,
      }))
      .sort((left, right) => left.position - right.position);

    return {
      ok: true,
      guildId: params.guildId,
      categories,
      textChannels,
      voiceChannels,
    };
  });

  // Lista de miembros (id + nombre) para pickers del panel Admin.
  app.get("/guilds/:guildId/members", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await hasAnyStaffAccess(session, params.guildId))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    if (!env.DISCORD_BOT_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "DISCORD_BOT_TOKEN is not configured",
      });
    }

    const membersResponse = await fetchWithDiscordRetry(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(params.guildId)}/members?limit=1000`,
      {
        headers: {
          Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
        },
      },
    );
    if (!membersResponse.ok) {
      return reply.code(502).send({
        ok: false,
        error: `Discord API returned ${membersResponse.status}`,
      });
    }

    const members = (await membersResponse.json()) as Array<{
      nick?: string | null;
      user?: {
        global_name?: string | null;
        id?: string;
        username?: string;
      } | null;
    }>;

    const list = members
      .map((member) => {
        const user = member.user ?? {};
        const id = user.id;
        if (!id) {
          return null;
        }
        return {
          displayName: member.nick ?? user.global_name ?? user.username ?? "—",
          id,
          username: user.username ?? "",
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .sort((left, right) => left.displayName.localeCompare(right.displayName));

    return {
      ok: true,
      guildId: params.guildId,
      members: list,
    };
  });

  app.get("/guilds/:guildId/emojis", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await hasAnyStaffAccess(session, params.guildId))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    if (!env.DISCORD_BOT_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "DISCORD_BOT_TOKEN is not configured",
      });
    }

    const emojisResponse = await fetchWithDiscordRetry(
      `https://discord.com/api/v10/guilds/${params.guildId}/emojis`,
      {
        headers: {
          Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
        },
      },
    );

    if (!emojisResponse.ok) {
      return reply.code(502).send({
        ok: false,
        error: `Discord API returned ${emojisResponse.status}`,
      });
    }

    const emojis = (await emojisResponse.json()) as Array<{
      animated?: boolean;
      id: string;
      name: string;
    }>;

    return {
      ok: true,
      guildId: params.guildId,
      emojis: emojis
        .map((emoji) => ({
          animated: Boolean(emoji.animated),
          id: emoji.id,
          name: emoji.name,
        }))
        .sort((left, right) => left.name.localeCompare(right.name)),
    };
  });

  // Lista de roles de la guild. La usa el panel Admin y también el ranking:
  // el nombre de cada miembro se pinta con el color de su rol de nivel, así
  // que cualquier miembro necesita los colores (nombres y colores de rol son
  // públicos dentro del servidor).
  app.get("/guilds/:guildId/roles", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    if (!env.DISCORD_BOT_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "DISCORD_BOT_TOKEN is not configured",
      });
    }

    const rolesResponse = await fetchWithDiscordRetry(
      `https://discord.com/api/v10/guilds/${params.guildId}/roles`,
      {
        headers: {
          Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
        },
      },
    );

    if (!rolesResponse.ok) {
      return reply.code(502).send({
        ok: false,
        error: `Discord API returned ${rolesResponse.status}`,
      });
    }

    const roles = (await rolesResponse.json()) as DiscordRole[];

    const normalRoles = roles
      .filter((role) => role.id !== params.guildId)
      .map((role) => roleView(role))
      .sort((left, right) => right.position - left.position);

    return {
      ok: true,
      guildId: params.guildId,
      // Hasta qué posición puede llegar el bot (su rol más alto): la tarjeta
      // Roles avisa cuándo Discord va a rechazar una ubicación.
      botTopPosition: await botTopRolePosition(params.guildId),
      roles: normalRoles,
    };
  });

  // ── Roles del servidor (Admin → Roles) ───────────────────────────────
  // Discord no tiene "duplicar rol" ni plantillas: crear un rol es tedioso.
  // Por API sí se puede y el bot ya tiene Gestionar roles, así que lo hace el
  // hub. Gate: módulo `config`, el mismo que Permisos de staff.
  app.post("/guilds/:guildId/roles", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "config"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as {
      color?: string;
      colorSecondary?: string;
      duplicateOf?: string;
      hoist?: boolean;
      mentionable?: boolean;
      name?: string;
      permissions?: string;
      positionBelowRoleId?: string;
    };

    const current = await listGuildRoles(params.guildId);
    if (current.error || !current.roles) {
      return reply.code(502).send({
        ok: false,
        error: current.error ?? "No se pudieron leer los roles",
      });
    }
    const guildRoles = current.roles.filter(
      (role) => role.id !== params.guildId,
    );

    const write: RoleWriteInput = {};
    let sourceName: string | undefined;
    if (body.duplicateOf) {
      const source = guildRoles.find((role) => role.id === body.duplicateOf);
      if (!source) {
        return reply
          .code(404)
          .send({ ok: false, error: "No se encontró el rol a duplicar" });
      }
      // Se copia todo menos el emoji/ícono: Discord pide boosts para eso.
      write.color = source.colors?.primary_color || source.color;
      write.hoist = source.hoist;
      write.mentionable = source.mentionable;
      write.permissions = source.permissions ?? "0";
      sourceName = source.name;
    }

    const name = (
      body.name?.trim() ||
      (sourceName
        ? uniqueRoleName(
            guildRoles.map((role) => role.name),
            sourceName,
          )
        : "")
    ).slice(0, 100);
    if (!name) {
      return reply
        .code(400)
        .send({ ok: false, error: "Falta el nombre del rol" });
    }
    write.name = name;

    if (body.color !== undefined) {
      const color = normalizeRoleColor(body.color);
      if (color === null) {
        return reply.code(400).send({ ok: false, error: "Color inválido" });
      }
      write.color = Number.parseInt(color.slice(1), 16);
    }

    const secondary =
      body.colorSecondary !== undefined
        ? normalizeRoleColor(body.colorSecondary)
        : null;
    if (secondary) {
      write.colorSecondary = Number.parseInt(secondary.slice(1), 16);
    }

    if (body.permissions !== undefined) {
      const permissions = normalizePermissions(body.permissions);
      if (permissions === null) {
        return reply.code(400).send({ ok: false, error: "Permisos inválidos" });
      }
      write.permissions = permissions;
    }
    if (body.hoist !== undefined) {
      write.hoist = body.hoist === true;
    }
    if (body.mentionable !== undefined) {
      write.mentionable = body.mentionable === true;
    }

    const created = await createGuildRole(params.guildId, write);
    if (created.error || !created.role) {
      return reply.code(400).send({
        ok: false,
        error: created.error ?? "No se pudo crear el rol",
      });
    }

    // Ubicación: Discord crea los roles AL FONDO. Si pidieron dejarlo debajo
    // del original (o de un rol puntual) hay que moverlo con el endpoint en
    // lote: el PATCH de un rol ignora la posición.
    const belowId = body.positionBelowRoleId ?? body.duplicateOf;
    let positionError: string | undefined;
    let positionMoved = false;
    if (belowId) {
      const reference = guildRoles.find((role) => role.id === belowId);
      if (reference) {
        const target = Math.max(reference.position - 1, 1);
        if (target !== created.role.position) {
          const limit = await botTopRolePosition(params.guildId);
          if (limit > 0 && target >= limit) {
            positionError = `No se pudo ubicar: quedaría por encima del rol más alto del bot (máximo ${limit - 1}).`;
          } else {
            const moved = await setRolePositions(params.guildId, [
              { id: created.role.id, position: target },
            ]);
            positionError = moved.error;
            positionMoved = !moved.error;
          }
        }
      }
    }

    guildRolesCache.delete(params.guildId);

    await logAdminAction(session, params.guildId, "role:create", {
      details: sourceName
        ? `Rol creado: ${name} (copia de ${sourceName})`
        : `Rol creado: ${name}`,
      targetId: created.role.id,
      targetType: "role",
    });

    return {
      ok: true,
      guildId: params.guildId,
      positionError,
      positionMoved,
      role: roleView(created.role),
    };
  });

  // Varios roles de una vez, con una escala de color opcional entre dos tonos
  // (sirve para los tiers de LoL: Bronce → Challenger).
  app.post("/guilds/:guildId/roles/bulk", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "config"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as {
      color?: string;
      colorTo?: string;
      hoist?: boolean;
      mentionable?: boolean;
      names?: string[];
      permissions?: string;
    };

    const names = Array.from(
      new Set(
        (body.names ?? [])
          .map((name) =>
            String(name ?? "")
              .trim()
              .slice(0, 100),
          )
          .filter(Boolean),
      ),
    );
    if (names.length === 0) {
      return reply
        .code(400)
        .send({ ok: false, error: "Faltan los nombres de los roles" });
    }
    if (names.length > 25) {
      return reply
        .code(400)
        .send({ ok: false, error: "Máximo 25 roles por vez" });
    }

    const from = normalizeRoleColor(body.color ?? "#6aa8ff") ?? "#6aa8ff";
    const to = normalizeRoleColor(body.colorTo ?? from) ?? from;
    const colors = colorRamp(
      Number.parseInt(from.slice(1), 16),
      Number.parseInt(to.slice(1), 16),
      names.length,
    );
    const permissions = normalizePermissions(body.permissions ?? "0");
    if (permissions === null) {
      return reply.code(400).send({ ok: false, error: "Permisos inválidos" });
    }

    const created: Array<{ color: number; id: string; name: string }> = [];
    const failed: Array<{ error: string; name: string }> = [];
    for (const [index, name] of names.entries()) {
      const result = await createGuildRole(params.guildId, {
        color: colors[index],
        hoist: body.hoist === true,
        mentionable: body.mentionable === true,
        name,
        permissions,
      });
      if (result.error || !result.role) {
        failed.push({ error: result.error ?? "No se pudo crear", name });
      } else {
        created.push({
          color: colors[index],
          id: result.role.id,
          name: result.role.name,
        });
      }
    }

    guildRolesCache.delete(params.guildId);

    await logAdminAction(session, params.guildId, "role:create", {
      details: `Roles creados en lote: ${created.map((role) => role.name).join(", ")}${failed.length ? ` (fallaron ${failed.length})` : ""}`,
      targetType: "role",
    });

    return { ok: true, created, failed, guildId: params.guildId };
  });

  app.patch("/guilds/:guildId/roles/:roleId", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string; roleId?: string };
    if (!params.guildId || !params.roleId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "config"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    if (params.roleId === params.guildId) {
      return reply.code(400).send({
        ok: false,
        error: "El rol @everyone no se puede editar",
      });
    }

    const body = (request.body ?? {}) as {
      color?: string;
      colorSecondary?: string;
      hoist?: boolean;
      mentionable?: boolean;
      name?: string;
      permissions?: string;
      position?: number;
    };

    const current = await listGuildRoles(params.guildId);
    const role = current.roles?.find((entry) => entry.id === params.roleId);
    if (current.error || !role) {
      return reply
        .code(404)
        .send({ ok: false, error: "No se encontró el rol" });
    }
    if (role.managed) {
      return reply.code(400).send({
        ok: false,
        error: "Es un rol de una integración (bot): Discord no deja editarlo",
      });
    }

    const write: RoleWriteInput = {};
    if (body.name !== undefined) {
      const name = body.name.trim().slice(0, 100);
      if (!name) {
        return reply
          .code(400)
          .send({ ok: false, error: "Falta el nombre del rol" });
      }
      write.name = name;
    }
    if (body.color !== undefined) {
      const color = normalizeRoleColor(body.color);
      if (color === null) {
        return reply.code(400).send({ ok: false, error: "Color inválido" });
      }
      write.color = Number.parseInt(color.slice(1), 16);
    }
    const secondary =
      body.colorSecondary !== undefined
        ? normalizeRoleColor(body.colorSecondary)
        : null;
    if (secondary) {
      write.colorSecondary = Number.parseInt(secondary.slice(1), 16);
    }
    if (body.permissions !== undefined) {
      const permissions = normalizePermissions(body.permissions);
      if (permissions === null) {
        return reply.code(400).send({ ok: false, error: "Permisos inválidos" });
      }
      write.permissions = permissions;
    }
    if (body.hoist !== undefined) {
      write.hoist = body.hoist === true;
    }
    if (body.mentionable !== undefined) {
      write.mentionable = body.mentionable === true;
    }

    let updated = role;
    if (Object.keys(write).length > 0) {
      const result = await modifyGuildRole(
        params.guildId,
        params.roleId,
        write,
      );
      if (result.error || !result.role) {
        return reply.code(400).send({
          ok: false,
          error: result.error ?? "No se pudo actualizar el rol",
        });
      }
      updated = result.role;
    }

    let positionError: string | undefined;
    let positionMoved = false;
    if (body.position !== undefined) {
      const target = Math.max(Math.trunc(body.position), 1);
      const limit = await botTopRolePosition(params.guildId);
      if (limit > 0 && target >= limit) {
        positionError = `Máximo ${limit - 1}: arriba queda el rol más alto del bot.`;
      } else {
        const moved = await setRolePositions(params.guildId, [
          { id: params.roleId, position: target },
        ]);
        positionError = moved.error;
        positionMoved = !moved.error;
      }
    }

    guildRolesCache.delete(params.guildId);

    const changes = [
      write.name && write.name !== role.name ? `nombre: ${write.name}` : null,
      write.color !== undefined ? "color" : null,
      write.permissions !== undefined ? "permisos" : null,
      write.hoist !== undefined ? `separado: ${write.hoist}` : null,
      write.mentionable !== undefined
        ? `mencionable: ${write.mentionable}`
        : null,
      body.position !== undefined && positionMoved
        ? `posición: ${body.position}`
        : null,
    ].filter((part): part is string => Boolean(part));

    await logAdminAction(session, params.guildId, "role:update", {
      details: `Rol actualizado: ${updated.name}${changes.length ? ` (${changes.join(", ")})` : ""}`,
      targetId: params.roleId,
      targetType: "role",
    });

    return {
      ok: true,
      guildId: params.guildId,
      positionError,
      positionMoved,
      role: roleView(updated),
    };
  });

  app.delete("/guilds/:guildId/roles/:roleId", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string; roleId?: string };
    if (!params.guildId || !params.roleId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "config"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    if (params.roleId === params.guildId) {
      return reply.code(400).send({
        ok: false,
        error: "El rol @everyone no se puede borrar",
      });
    }

    const current = await listGuildRoles(params.guildId);
    const role = current.roles?.find((entry) => entry.id === params.roleId);
    if (current.error || !role) {
      return reply
        .code(404)
        .send({ ok: false, error: "No se encontró el rol" });
    }
    if (role.managed) {
      return reply.code(400).send({
        ok: false,
        error: "Es un rol de una integración (bot): Discord no deja borrarlo",
      });
    }

    const result = await deleteGuildRole(params.guildId, params.roleId);
    if (result.error) {
      return reply.code(400).send({ ok: false, error: result.error });
    }

    guildRolesCache.delete(params.guildId);

    await logAdminAction(session, params.guildId, "role:delete", {
      details: `Rol eliminado: ${role.name}`,
      targetId: params.roleId,
      targetType: "role",
    });

    return { ok: true, deleted: true, guildId: params.guildId };
  });

  // Plantillas de rol: los datos de un rol modelo para crearlo con un click.
  app.get("/guilds/:guildId/role-templates", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "config"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    return {
      ok: true,
      guildId: params.guildId,
      templates: await listRoleTemplates(params.guildId),
    };
  });

  app.post("/guilds/:guildId/role-templates", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "config"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const input = normalizeRoleTemplateInput(request.body);
    if (!input) {
      return reply.code(400).send({
        ok: false,
        error: "Faltan el nombre, el color o los permisos de la plantilla",
      });
    }

    const existing = await listRoleTemplates(params.guildId);
    if (
      existing.length >= MAX_ROLE_TEMPLATES &&
      !existing.some((template) => template.label === input.label)
    ) {
      return reply
        .code(400)
        .send({ ok: false, error: `Máximo ${MAX_ROLE_TEMPLATES} plantillas` });
    }

    const template = await saveRoleTemplate(params.guildId, input);

    await logAdminAction(session, params.guildId, "role:template-save", {
      details: `Plantilla de rol guardada: ${template.label}`,
      targetId: template.id,
      targetType: "role-template",
    });

    return { ok: true, guildId: params.guildId, template };
  });

  app.delete(
    "/guilds/:guildId/role-templates/:templateId",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        guildId?: string;
        templateId?: string;
      };
      if (!params.guildId || !params.templateId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "config"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const deleted = await deleteRoleTemplate(
        params.guildId,
        params.templateId,
      );
      if (deleted) {
        await logAdminAction(session, params.guildId, "role:template-delete", {
          details: "Plantilla de rol eliminada",
          targetId: params.templateId,
          targetType: "role-template",
        });
      }

      return { ok: true, deleted, guildId: params.guildId };
    },
  );

  // Perfil de un miembro de la guild: datos públicos del user (avatar,
  // banner, acento) + membrecía (nick, roles, booster, fecha de ingreso).
  app.get("/guilds/:guildId/members/:userId", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as {
      guildId?: string;
      userId?: string;
    };
    if (!params.guildId || !params.userId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    if (!env.DISCORD_BOT_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "DISCORD_BOT_TOKEN is not configured",
      });
    }

    const [memberResponse, rolesResponse] = await Promise.all([
      fetchWithDiscordRetry(
        `https://discord.com/api/v10/guilds/${encodeURIComponent(params.guildId)}/members/${encodeURIComponent(params.userId)}`,
        {
          headers: {
            Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
          },
        },
      ),
      fetchWithDiscordRetry(
        `https://discord.com/api/v10/guilds/${encodeURIComponent(params.guildId)}/roles`,
        {
          headers: {
            Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
          },
        },
      ),
    ]);

    if (!memberResponse.ok) {
      return reply.code(404).send({ ok: false, error: "Member not found" });
    }

    const roles = rolesResponse.ok
      ? ((await rolesResponse.json()) as Array<{
          color: number;
          // Discord devuelve los colores con degradado (roles "Nitro") en
          // `colors`; el legacy `color` solo trae el principal.
          colors?: { primary_color?: number; secondary_color?: number };
          id: string;
          name: string;
          position: number;
        }>)
      : [];

    const member = (await memberResponse.json()) as {
      avatar?: string | null;
      joined_at?: string | null;
      nick?: string | null;
      premium_since?: string | null;
      roles?: string[];
      user?: {
        accent_color?: number | null;
        avatar?: string | null;
        banner?: string | null;
        global_name?: string | null;
        id?: string;
        username?: string;
      } | null;
    };

    const user = member.user ?? {};
    const userId = user.id ?? params.userId;
    const avatarUrl = user.avatar ? buildAvatarUrl(userId, user.avatar) : null;
    const serverAvatarUrl = member.avatar
      ? buildServerAvatarUrl(params.guildId, userId, member.avatar)
      : null;
    const bannerUrl = user.banner
      ? buildUserBannerUrl(userId, user.banner)
      : null;
    const accentColor =
      typeof user.accent_color === "number" ? user.accent_color : null;

    const memberRoleIds = member.roles ?? [];
    const memberRoles = roles
      .filter(
        (role) => memberRoleIds.includes(role.id) && role.id !== params.guildId,
      )
      .sort((left, right) => right.position - left.position)
      .map((role) => ({
        // Con degradado, el primer color está en `colors` (el legacy `color`
        // suele coincidir, pero en algunos roles viene en 0).
        color: role.colors?.primary_color || role.color,
        id: role.id,
        name: role.name,
        secondaryColor: role.colors?.secondary_color || undefined,
      }));

    // Actividad del miembro: todo lo que el hub ya sabe de esta persona, en la
    // misma llamada. La página de perfil se abre con esto, así no hace falta
    // cruzar leaderboard ni juegos del lado de la web.
    const month = xpMonthKey();
    const [xpProfile, monthlyProfile, games, karutaCards, xpConfig] =
      await Promise.all([
        prisma.xpProfile.findUnique({
          where: { guildId_userId: { guildId: params.guildId, userId } },
        }),
        prisma.xpMonthlyProfile.findUnique({
          where: {
            guildId_userId_month: { guildId: params.guildId, month, userId },
          },
        }),
        listUserGameActivity({
          guildId: params.guildId,
          limit: 4,
          userId,
        }).catch(() => []),
        prisma.karutaCard.count({
          where: {
            guildId: params.guildId,
            ownerUserId: userId,
            status: "owned",
          },
        }),
        getXpConfig(params.guildId),
      ]);

    // Puesto en el ranking: cuántos perfiles tienen más XP, más uno. Mismo
    // criterio que el leaderboard (orden por XP acumulada, sin desempate).
    const xpRank = xpProfile
      ? await prisma.xpProfile.count({
          where: { guildId: params.guildId, xp: { gt: xpProfile.xp } },
        })
      : 0;
    const monthRank =
      monthlyProfile && monthlyProfile.rawXp > 0
        ? (await prisma.xpMonthlyProfile.count({
            where: {
              guildId: params.guildId,
              month,
              rawXp: { gt: monthlyProfile.rawXp },
            },
          })) + 1
        : null;

    return {
      ok: true,
      guildId: params.guildId,
      profile: {
        accentColor,
        avatarUrl,
        bannerUrl,
        displayName: member.nick ?? user.global_name ?? user.username ?? "—",
        globalName: user.global_name ?? null,
        isBooster: Boolean(member.premium_since),
        joinedAt: member.joined_at ?? null,
        roles: memberRoles,
        serverAvatarUrl,
        userId,
        username: user.username ?? "—",
        activity: {
          games,
          karutaCards,
          month: monthlyProfile
            ? {
                messageCount: monthlyProfile.messageCount,
                month,
                rank: monthRank,
                voiceMinutes: monthlyProfile.voiceMinutes,
                xp: monthlyProfile.rawXp,
              }
            : null,
          xp: xpProfile
            ? {
                level: xpProfile.level,
                messageCount: xpProfile.messageCount,
                // Cuánto falta para el siguiente nivel: la fórmula es del API
                // (xp-config-store), no de la web, para que el hub y el /rank
                // del bot no puedan mostrar cuentas distintas.
                nextLevel: levelProgress(
                  xpProfile.xp,
                  xpProfile.level,
                  xpConfig.levelBaseXp,
                  xpConfig.maxLevel,
                ),
                rank: xpRank + 1,
                voiceMinutes: xpProfile.voiceMinutes,
                xp: xpProfile.xp,
              }
            : null,
        },
      },
    };
  });

  app.get("/guilds/:guildId/xp-config", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const xpConfig = await getXpConfig(params.guildId);

    return {
      ok: true,
      guildId: params.guildId,
      xpConfig,
    };
  });

  app.patch("/guilds/:guildId/xp-config", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "xp"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = request.body as Partial<XpConfig>;
    const previousXpConfig = await getXpConfig(params.guildId);
    const xpConfig = await upsertXpConfig({
      guildId: params.guildId,
      cooldownSeconds: body.cooldownSeconds,
      decayEnabled: body.decayEnabled,
      decayExpelEnabled: body.decayExpelEnabled,
      decayGraceDays: body.decayGraceDays,
      decayLevelsPerWeek: body.decayLevelsPerWeek,
      decayMultipliers: body.decayMultipliers,
      levelBaseXp: body.levelBaseXp,
      levelRoles: body.levelRoles as XpRoleRule[] | undefined,
      maxLevel: body.maxLevel,
      messageXp: body.messageXp,
      roleMultipliers: body.roleMultipliers,
      roleStacking: body.roleStacking,
      voiceXpPerMinute: body.voiceXpPerMinute,
    });

    // Al encender el decaimiento hay que sembrar la última actividad conocida de
    // cada perfil: sin marca, el cálculo los ignora y no decaería nadie.
    if (!previousXpConfig.decayEnabled && xpConfig.decayEnabled) {
      const seeded = await seedXpActivityMarks(params.guildId);
      console.log(
        `[xp] decaimiento activado en ${params.guildId}: ${seeded} perfiles sembrados`,
      );
    }

    // El nivel guardado depende de la XP base y del cap: si cambian, hay que
    // recalcular o el rol y el decaimiento quedan mintiendo.
    if (
      previousXpConfig.levelBaseXp !== xpConfig.levelBaseXp ||
      previousXpConfig.maxLevel !== xpConfig.maxLevel
    ) {
      const recalced = await recalcXpLevels(params.guildId);
      if (recalced.updated > 0) {
        console.log(
          `[xp] niveles recalculados en ${params.guildId}: ${recalced.updated} perfiles`,
        );
        await upsertGuildConfig(params.guildId, { xpSyncRequested: true });
      }
    }

    // Detalle del cambio: solo los valores que se movieron y de qué a qué.    // El panel manda la config completa en cada guardado, así que sin diff el
    // registro no diría nada útil. Si no cambió nada, no se registra.
    const xpDetails = describeXpConfigChanges(
      previousXpConfig,
      xpConfig,
      await fetchAuditNames(params.guildId),
    );

    if (xpDetails) {
      await logAdminAction(session, params.guildId, "update:xp-config", {
        details: xpDetails,
      });
    }

    return {
      ok: true,
      guildId: params.guildId,
      xpConfig,
    };
  });

  app.get("/guilds/:guildId/xp/leaderboard", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const leaderboard = await getLeaderboard(params.guildId);
    const enrichedLeaderboard = await enrichLeaderboardWithMembers(
      params.guildId,
      leaderboard,
    );

    return {
      ok: true,
      guildId: params.guildId,
      leaderboard: enrichedLeaderboard,
    };
  });

  // Ranking del mes: es el que muestra Home ("más activos del mes"). Va aparte
  // del leaderboard histórico y se arma con el corte mensual de XP.
  app.get("/guilds/:guildId/xp/leaderboard/monthly", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const month = xpMonthKey();
    const monthly = await getMonthlyLeaderboard(params.guildId, {
      limit: 5,
      month,
    });

    return {
      ok: true,
      guildId: params.guildId,
      leaderboard: await enrichLeaderboardWithMembers(params.guildId, monthly),
      month,
    };
  });

  // Leaderboard público para la landing (solo la guild de Bonafide).
  // Devuelve top 30 con nombre, avatar y si es booster, sin sesión.
  app.get("/public/leaderboard", async (_request, reply) => {
    const guildId = env.BONAFIDE_GUILD_ID;
    if (!guildId) {
      return { ok: true, leaderboard: [] };
    }

    const leaderboard = await getLeaderboard(guildId);
    const preview = (await enrichLeaderboardWithMembers(guildId, leaderboard))
      .slice(0, 30)
      .map((entry) => ({
        avatarUrl: entry.avatarUrl,
        isBooster: entry.isBooster,
        nickname: entry.nickname,
        username: entry.username,
      }));

    return { ok: true, leaderboard: preview };
  });

  app.get("/guilds/:guildId/xp/export", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "xp"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const profiles = await listXpProfiles(params.guildId);

    return {
      ok: true,
      guildId: params.guildId,
      version: 1,
      exportedAt: new Date().toISOString(),
      entries: profiles.map((profile) => ({
        messageCount: profile.messageCount,
        userId: profile.userId,
        voiceMinutes: profile.voiceMinutes,
        xp: profile.xp,
      })),
    };
  });

  app.post("/guilds/:guildId/xp/import", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "xp"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as {
      entries?: XpImportEntry[];
    };
    const entries = Array.isArray(body.entries) ? body.entries : [];

    if (entries.length === 0) {
      return reply.code(400).send({
        ok: false,
        error: "No se encontraron entradas de XP para importar",
      });
    }

    const result = await importXpEntries(params.guildId, entries);

    await logAdminAction(session, params.guildId, "xp:import", {
      details: `Importación de XP (${entries.length} perfil/es).`,
    });

    return {
      ok: true,
      guildId: params.guildId,
      ...result,
    };
  });

  app.post("/guilds/:guildId/xp/reset-all", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "xp"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const result = await resetAllXp(params.guildId);

    await logAdminAction(session, params.guildId, "xp:reset-all", {
      details: `Reset total de XP (${result.reset} usuario/s).`,
    });

    return {
      ok: true,
      guildId: params.guildId,
      ...result,
    };
  });

  app.post("/guilds/:guildId/xp/sync", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "xp"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    await upsertGuildConfig(params.guildId, { xpSyncRequested: true });

    // Además de encolar la re-sincronización de roles/prefijos en el bot,
    // aprovechamos para limpiar del ranking a quienes ya no están en el server.
    const removed = await pruneXpProfilesOfExMembers(params.guildId).catch(
      () => 0,
    );

    await logAdminAction(session, params.guildId, "xp:sync", {
      details: `Re-sincronización de roles por nivel encolada. Perfiles de ex-miembros limpiados: ${removed}.`,
    });

    return {
      ok: true,
      guildId: params.guildId,
      removed,
    };
  });

  app.get("/guilds/:guildId/daily-messages", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const messages = await listDailyMessages(params.guildId);

    return {
      ok: true,
      guildId: params.guildId,
      messages,
    };
  });

  app.post("/guilds/:guildId/daily-messages", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "daily"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as { content?: string };
    const content = body.content?.trim();
    if (!content) {
      return reply.code(400).send({
        ok: false,
        error: "La frase no puede estar vacía",
      });
    }

    const message = await createDailyMessage({
      content,
      guildId: params.guildId,
    });

    await logAdminAction(session, params.guildId, "daily-message:create", {
      details: `Frase del loro creada: "${content.slice(0, 60)}"`,
      targetType: "daily-message",
      targetId: message.id,
    });

    return {
      ok: true,
      guildId: params.guildId,
      message,
    };
  });

  app.patch(
    "/guilds/:guildId/daily-messages/:messageId",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        guildId?: string;
        messageId?: string;
      };
      if (!params.guildId || !params.messageId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!canManageGuild(session, params.guildId)) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const body = (request.body ?? {}) as {
        content?: string;
        enabled?: boolean;
      };
      const content = body.content?.trim();
      if (content === "") {
        return reply.code(400).send({
          ok: false,
          error: "La frase no puede estar vacía",
        });
      }

      const message = await updateDailyMessage({
        ...(content ? { content } : {}),
        ...(typeof body.enabled === "boolean" ? { enabled: body.enabled } : {}),
        guildId: params.guildId,
        id: params.messageId,
      });

      if (!message) {
        return reply.code(404).send({ ok: false, error: "Not found" });
      }

      // Para registrar QUÉ cambió hace falta la versión anterior de la frase:
      // el listado es corto y ya se usa en el panel, así que se busca ahí.
      const previousMessage = (await listDailyMessages(params.guildId)).find(
        (entry) => entry.id === message.id,
      );
      const messageDetails = describeDailyMessageChanges(
        previousMessage,
        message,
      );

      if (messageDetails) {
        await logAdminAction(session, params.guildId, "daily-message:update", {
          details: messageDetails,
          targetId: message.id,
          targetType: "daily-message",
        });
      }

      return {
        ok: true,
        guildId: params.guildId,
        message,
      };
    },
  );

  app.delete(
    "/guilds/:guildId/daily-messages/:messageId",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        guildId?: string;
        messageId?: string;
      };
      if (!params.guildId || !params.messageId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "daily"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const deleted = await deleteDailyMessage(
        params.guildId,
        params.messageId,
      );

      await logAdminAction(session, params.guildId, "daily-message:delete", {
        details: "Frase del loro eliminada.",
        targetType: "daily-message",
        targetId: params.messageId,
      });

      return {
        ok: true,
        guildId: params.guildId,
        deleted,
      };
    },
  );

  // ── Catálogo de etiquetas ───────────────────────────────────────
  // Lo lee cualquiera que esté en la guild (los editores de eventos y
  // comunicados lo necesitan para ofrecer los chips) y lo escribe el staff con
  // el módulo `eventos`, que es el que ya tienen admin, officer y subofficer:
  // pedir un módulo nuevo obligaría a reconfigurar los roles de todos.
  app.get("/guilds/:guildId/tags", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    // Primera visita: se importan las etiquetas que ya están en uso para no
    // perder lo cargado antes de que existiera el catálogo.
    const seeded = await seedGuildTagsFromUsage(params.guildId).catch(() => 0);
    if (seeded > 0) {
      console.log(
        `[tags] ${seeded} etiqueta/s importada/s del uso previo en ${params.guildId}`,
      );
    }

    const tags = await listGuildTags(params.guildId);

    return {
      ok: true,
      guildId: params.guildId,
      seeded,
      tags,
    };
  });

  app.post("/guilds/:guildId/tags", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "eventos"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as { color?: string; label?: string };
    const result = await createGuildTag({
      color: body.color,
      guildId: params.guildId,
      label: body.label ?? "",
    });

    if (!result.ok) {
      return reply.code(400).send({
        ok: false,
        error:
          result.error === "empty"
            ? "La etiqueta no puede estar vacía"
            : "Ya existe una etiqueta con ese nombre",
      });
    }

    await logAdminAction(session, params.guildId, "tag:create", {
      details: `Etiqueta creada: "${result.tag.label}"`,
      targetId: result.tag.id,
      targetType: "tag",
    });

    return { ok: true, guildId: params.guildId, tag: result.tag };
  });

  app.patch("/guilds/:guildId/tags/:tagId", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string; tagId?: string };
    if (!params.guildId || !params.tagId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "eventos"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as { color?: string; label?: string };
    const result = await updateGuildTag({
      color: body.color,
      guildId: params.guildId,
      id: params.tagId,
      label: body.label,
    });

    if (!result) {
      return reply.code(404).send({ ok: false, error: "Not found" });
    }
    if (!result.ok) {
      return reply.code(400).send({
        ok: false,
        error:
          result.error === "empty"
            ? "La etiqueta no puede estar vacía"
            : "Ya existe una etiqueta con ese nombre",
      });
    }

    await logAdminAction(session, params.guildId, "tag:update", {
      details: `Etiqueta editada: "${result.tag.label}"`,
      targetId: result.tag.id,
      targetType: "tag",
    });

    return { ok: true, guildId: params.guildId, tag: result.tag };
  });

  app.delete("/guilds/:guildId/tags/:tagId", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string; tagId?: string };
    if (!params.guildId || !params.tagId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "eventos"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const deleted = await deleteGuildTag(params.guildId, params.tagId);

    if (deleted) {
      await logAdminAction(session, params.guildId, "tag:delete", {
        details: "Etiqueta eliminada del catálogo.",
        targetId: params.tagId,
        targetType: "tag",
      });
    }

    return { ok: true, guildId: params.guildId, deleted };
  });

  app.post("/guilds/:guildId/raid-logs", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "raids"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as { url?: string };
    const code = extractReportCode(body.url ?? "");
    if (!code) {
      return reply.code(400).send({
        ok: false,
        error:
          "El link no parece ser de Warcraft Logs (falta el código del report)",
      });
    }

    const rawUrl = body.url?.trim() ?? "";
    const reportUrl = /^https?:\/\//.test(rawUrl)
      ? rawUrl
      : `https://www.warcraftlogs.com/reports/${code}`;

    const created = await createRaidLog({
      guildId: params.guildId,
      reportCode: code,
      reportUrl,
    });

    const result = await refreshRaidLog(created.log.id);

    await logAdminAction(
      session,
      params.guildId,
      created.created ? "raid-log:create" : "raid-log:repeated",
      {
        details: created.created
          ? `Log de raid agregado (borrador sin publicar): ${code}`
          : `Log de raid ya cargado, se reutilizó la entrada existente: ${code}`,
        targetType: "raid-log",
        targetId: created.log.id,
      },
    );

    return {
      ok: true,
      guildId: params.guildId,
      // `created: false` cuando el report ya estaba: la web avisa en vez de
      // mostrar un borrador nuevo que en realidad es el mismo.
      created: created.created,
      log: result.log ?? created.log,
      error: result.error,
    };
  });

  // El escaneo explícito de Warcraft Logs descubre reports y refresca borradores.
  app.post("/guilds/:guildId/raid-logs/scan", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "raids"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const config = await getGuildConfig(params.guildId);
    if (!config.logsWatchGuild || !config.logsWatchServer) {
      return reply.code(400).send({
        ok: false,
        error:
          "Configura la guild y el realm de Warcraft Logs antes de escanear.",
      });
    }

    let detected = 0;
    const result = await syncGuildWatch({
      guild: config.logsWatchGuild,
      guildId: params.guildId,
      region: config.logsWatchRegion ?? "EU",
      server: config.logsWatchServer,
    });
    if (result.error) {
      return reply.code(502).send({ ok: false, error: result.error });
    }
    detected = result.created.length;
    for (const created of result.created) {
      await refreshRaidLog(created.id);
    }

    // El escaneo es el momento de mantenimiento: acá se sacan de circulación
    // los reports repetidos que quedaron guardados de antes.
    const repeated = await hideDuplicateRaidLogs(params.guildId);

    const logs = await listRaidLogs(params.guildId);
    // Los borradores se refrescan siempre; los logs viejos que todavía no tienen
    // con qué identificar un pull (ni el nombre de la raid) se refrescan una vez.
    const drafts = logs.filter(
      (log) => !log.discordPosted || needsRaidLogRefresh(log),
    );
    for (const draft of drafts) {
      await refreshRaidLog(draft.id);
    }

    console.log(
      `[raid-logs] scan manual (guild ${params.guildId}): ${detected} report/s nuevo/s, ${repeated} repetido/s ocultado/s, ${drafts.length} borrador/es refrescado/s`,
    );

    return {
      ok: true,
      guildId: params.guildId,
      detected,
      logs: await listRaidLogs(params.guildId),
      repeated,
    };
  });

  // Confirmación del staff: este nombre del log es el PJ de este miembro
  // ("Azaio" se anotó pero en el log figura "Azzaio"). Queda guardado y los
  // próximos cruces lo toman como exacto.
  app.post("/guilds/:guildId/raid-logs/aliases", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "raids"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as {
      eventId?: string;
      name?: string;
      userId?: string;
    };
    const userId = body.userId?.trim();
    const name = body.name?.trim();
    if (!userId || !name) {
      return reply
        .code(400)
        .send({ ok: false, error: "Falta el miembro o el nombre del log" });
    }

    const alias = await saveRaidLogAlias({
      eventId: body.eventId?.trim() || undefined,
      guildId: params.guildId,
      name,
      userId,
    });
    // El análisis de la noche está cacheado: sin esto el nombre seguiría
    // apareciendo como "posible" hasta que venza el cache.
    invalidateRaidLogAnalysis(params.guildId);

    await logAdminAction(session, params.guildId, "raid-log:alias", {
      details: `PJ confirmado en los logs: ${alias.name} → miembro ${await memberLogLabel(params.guildId, userId)}${alias.character ? " (y corregido en su inscripción)" : ""}`,
      targetId: userId,
      targetType: "raid-log-alias",
    });

    return {
      ok: true,
      guildId: params.guildId,
      alias,
    };
  });

  // Publica la entrada completa (una noche = un solo mensaje).
  app.post(
    "/guilds/:guildId/raid-logs/:logId/publish",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string; logId?: string };
      if (!params.guildId || !params.logId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "raids"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const config = await getGuildConfig(params.guildId);
      if (!config.logsChannelId) {
        return reply.code(400).send({
          ok: false,
          error: "Falta el canal de publicación en Raids → Logs",
        });
      }
      const token = env.DISCORD_BOT_TOKEN;
      if (!token) {
        return reply.code(502).send({
          ok: false,
          error: "DISCORD_BOT_TOKEN no está configurado en el API",
        });
      }

      // Refresca las partes, publica el mensaje y guarda dónde y qué quedó
      // publicado antes de devolver la lista actualizada.
      const result = await publishRaidLogEntry({
        channelId: config.logsChannelId,
        guildId: params.guildId,
        logId: params.logId,
        token,
      });
      if (result.error) {
        return reply
          .code(result.error === "Log no encontrado" ? 404 : 502)
          .send({ ok: false, error: result.error });
      }

      await logAdminAction(session, params.guildId, "raid-log:publish", {
        details: `Log de raid publicado: ${result.parts[0]?.title ?? result.parts[0]?.reportCode} (${result.parts.length} report/s) · ${result.parts.reduce((total, entry) => total + entry.fightCount, 0)} pulls`,
        targetType: "raid-log",
        targetId: params.logId,
      });

      return {
        ok: true,
        guildId: params.guildId,
        logs: result.logs,
      };
    },
  );

  // Re-escanea la entrada y EDITA el mensaje publicado si los números
  // cambiaron (el log creció después de publicado).
  app.post(
    "/guilds/:guildId/raid-logs/:logId/refresh",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string; logId?: string };
      if (!params.guildId || !params.logId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "raids"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const token = env.DISCORD_BOT_TOKEN;
      if (!token) {
        return reply.code(502).send({
          ok: false,
          error: "DISCORD_BOT_TOKEN no está configurado en el API",
        });
      }

      // Re-escanea las partes y edita el mensaje publicado solo si cambió.
      const result = await updateRaidLogEntry({
        guildId: params.guildId,
        logId: params.logId,
        token,
      });
      if (result.parts.length === 0) {
        return reply.code(404).send({ ok: false, error: "Log no encontrado" });
      }

      console.log(
        `[raid-logs] refresh de ${params.logId}: ${result.parts.reduce((total, entry) => total + entry.fightCount, 0)} pulls, mensaje ${result.updated ? "actualizado" : "sin cambios/omitido"}`,
      );

      return {
        ok: true,
        guildId: params.guildId,
        logs: result.logs,
        updated: result.updated,
      };
    },
  );

  app.get("/guilds/:guildId/raid-logs", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const logs = await listRaidLogs(params.guildId);

    return {
      ok: true,
      guildId: params.guildId,
      logs,
    };
  });

  app.get(
    "/guilds/:guildId/raid-logs/:logId/analysis",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string; logId?: string };
      if (!params.guildId || !params.logId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!isGuildMember(session, params.guildId)) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      try {
        const analysis = await analyzeRaidLogNight(
          params.guildId,
          params.logId,
        );
        return { ok: true, guildId: params.guildId, analysis };
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "No se pudo analizar el log.";
        return reply.code(502).send({ ok: false, error: message });
      }
    },
  );

  // Logs ocultos: para restaurarlos o borrarlos definitivamente (staff).
  app.get("/guilds/:guildId/raid-logs/hidden", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "raids"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const logs = await listHiddenRaidLogs(params.guildId);

    return {
      ok: true,
      guildId: params.guildId,
      logs,
    };
  });

  // DELETE oculta el log (soft-delete): desaparece de la lista y conserva su
  // fila. Para borrarlo para siempre existe
  // DELETE /raid-logs/:logId/permanent.
  app.delete("/guilds/:guildId/raid-logs/:logId", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as {
      guildId?: string;
      logId?: string;
    };
    if (!params.guildId || !params.logId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "raids"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const hidden = await hideRaidLog(params.guildId, params.logId);

    await logAdminAction(session, params.guildId, "raid-log:hide", {
      details: "Log de raid ocultado (no se vuelve a capturar).",
      targetType: "raid-log",
      targetId: params.logId,
    });

    return {
      ok: true,
      guildId: params.guildId,
      hidden,
    };
  });

  // Restaurar un log oculto para que vuelva a aparecer.
  app.post(
    "/guilds/:guildId/raid-logs/:logId/restore",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        guildId?: string;
        logId?: string;
      };
      if (!params.guildId || !params.logId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "raids"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const shown = await showRaidLog(params.guildId, params.logId);

      await logAdminAction(session, params.guildId, "raid-log:restore", {
        details: "Log de raid restaurado.",
        targetType: "raid-log",
        targetId: params.logId,
      });

      return {
        ok: true,
        guildId: params.guildId,
        shown,
      };
    },
  );

  // Borrar definitivamente (no se puede recuperar; un escaneo manual puede
  // volver a detectar el report si sigue en Warcraft Logs).
  app.delete(
    "/guilds/:guildId/raid-logs/:logId/permanent",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        guildId?: string;
        logId?: string;
      };
      if (!params.guildId || !params.logId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "raids"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const deleted = await deleteRaidLog(params.guildId, params.logId);

      await logAdminAction(session, params.guildId, "raid-log:delete", {
        details: "Log de raid borrado definitivamente.",
        targetType: "raid-log",
        targetId: params.logId,
      });

      return {
        ok: true,
        guildId: params.guildId,
        deleted,
      };
    },
  );

  // ── Módulo X: eventos estilo Raid Helper ──────────────────────────
  app.get("/guilds/:guildId/events", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    // Un evento que todavía no entró en su ventana de publicación no existe para
    // los miembros: lo ve sólo quien gestiona eventos (para poder editarlo).
    const canSeeUnpublished = await canManageModule(
      session,
      params.guildId,
      "eventos",
    );
    const events = (await listEvents(params.guildId)).filter(
      (event) => canSeeUnpublished || !event.pendingPublication,
    );
    // Mandamos el nombre del rol mínimo ya resuelto (cacheado 5 min): sin esto
    // la tarjeta dibujaba "un rol" y después el nombre real (parpadeo).
    const roleNames = await fetchGuildRoleNames(params.guildId);
    // Contador "confirmados / esperados": una sola lectura de miembros por
    // request (va cacheada 4 min) y el filtro por rol se hace en memoria.
    const members = events.some((event) => event.requiredRoleId)
      ? await fetchAllGuildMembers(params.guildId).catch(() => [])
      : [];
    // El bench del roster cuenta como esperado: se resuelve una sola vez.
    const benchRoleId = events.some((event) => event.requiredRoleId)
      ? await benchRoleIdFor(params.guildId)
      : undefined;
    return {
      ok: true,
      guildId: params.guildId,
      events: events.map((event) => {
        const roster = expectedRoster(
          members,
          event,
          benchRoleForGame(event.game, benchRoleId),
        );
        return {
          ...event,
          benchExpectedCount: roster?.bench.length,
          expectedCount: roster?.expectedCount,
          missingCount: roster?.missing.length,
          requiredRoleName: event.requiredRoleId
            ? (roleNames.get(event.requiredRoleId) ?? undefined)
            : undefined,
        };
      }),
    };
  });

  // Detalle del roster esperado del evento: quiénes tienen el rol mínimo y
  // quiénes todavía no se anotaron. Lo usa el contador "N/M" del hub cuando el
  // staff lo clickea (el número sale en la lista, la lista se pide al abrir).
  app.get("/guilds/:guildId/events/:eventId/roster", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { eventId?: string; guildId?: string };
    if (!params.guildId || !params.eventId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "eventos"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const event = await getEvent(params.guildId, params.eventId);
    if (!event) {
      return reply.code(404).send({ ok: false, error: "Evento no encontrado" });
    }

    const members = await fetchAllGuildMembers(params.guildId).catch(() => []);
    const roster = expectedRoster(
      members,
      event,
      benchRoleForGame(event.game, await benchRoleIdFor(params.guildId)),
    );
    if (!roster) {
      return reply.code(400).send({
        ok: false,
        error: "El evento no tiene rol mínimo: no hay roster esperado",
      });
    }

    const signups = event.signups ?? [];
    return {
      ok: true,
      benchCount: roster.bench.length,
      confirmedCount: signups.filter((signup) => signup.status === "yes")
        .length,
      eventId: params.eventId,
      expectedCount: roster.expectedCount,
      guildId: params.guildId,
      missing: roster.missing,
      requiredRoleId: event.requiredRoleId,
      signedCount: signups.length,
    };
  });

  // Asistencia REAL de un evento: cruza los anotados contra quién aparece en el
  // log de Warcraft Logs de esa noche (el mismo cruce que usa el análisis de
  // Raids → Logs, reutilizado acá para el informe del historial). Devuelve
  // `attendance: null` cuando esa noche no tiene log guardado, que es distinto de
  // "no vino nadie".
  app.get(
    "/guilds/:guildId/events/:eventId/attendance",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { eventId?: string; guildId?: string };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "eventos"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const event = await getEvent(params.guildId, params.eventId);
      if (!event) {
        return reply
          .code(404)
          .send({ ok: false, error: "Evento no encontrado" });
      }

      // Los que tenían que responder y no lo hicieron: son parte del informe (una
      // fila más cada uno) y el cruce necesita sus personajes para saber si
      // aparecieron igual.
      const members = await fetchAllGuildMembers(params.guildId).catch(() => []);
      const roster =
        expectedRoster(
          members,
          event,
          benchRoleForGame(
            event.game,
            await benchRoleIdFor(params.guildId),
          ),
        )?.missing ?? [];

      const attendance = await attendanceForEvent(
        params.guildId,
        params.eventId,
        event,
        roster,
      ).catch(() => null);

      return {
        ok: true,
        attendance,
        eventId: params.eventId,
        guildId: params.guildId,
      };
    },
  );

  // ── Roster de raids ────────────────────────────────────────────────
  // Lista actual: cada rango (Raid/Bench/Raid Officer) se llena con los miembros
  // que tienen el rol de Discord mapeado, y cada uno carga su ficha (clase,
  // spec actual y las off que domina). Las fichas usan las claves del catálogo
  // RaidSpec, de donde salen los emojis.

  // Valida la ficha contra el catálogo del juego: la spec principal tiene que
  // existir y las off son specs de la MISMA clase (hasta 6).
  async function validateRosterProfile(
    guildId: string,
    body: unknown,
  ): Promise<{ error: string } | { alts: RosterAlt[]; profile: RosterProfile }> {
    const raw = (body ?? {}) as Record<string, unknown>;
    const className = String(raw.className ?? "").trim();
    const specName = String(raw.specName ?? "").trim();
    if (!className || !specName) {
      return { error: "Falta la clase o la spec" };
    }

    const game = "wow";
    const active = raw.active !== false;
    const specs = await listRaidSpecs(guildId, game);
    const main = specs.find(
      (spec) => spec.className === className && spec.specName === specName,
    );
    if (!main) {
      return { error: "Esa clase o spec no está en el catálogo" };
    }

    const offSpecs: string[] = [];
    const requested = Array.isArray(raw.offSpecs) ? raw.offSpecs : [];
    for (const entry of requested) {
      const name = String(entry ?? "").trim();
      if (
        !name ||
        name === specName ||
        offSpecs.includes(name) ||
        !specs.some(
          (spec) => spec.className === className && spec.specName === name,
        )
      ) {
        continue;
      }
      offSpecs.push(name);
      if (offSpecs.length >= 6) {
        break;
      }
    }

    const tags: RosterTag[] = Array.isArray(raw.tags)
      ? raw.tags
          .filter((entry): entry is Record<string, unknown> =>
            Boolean(entry && typeof entry === "object"),
          )
          .map((entry) => ({
            color: String(entry.color ?? "#6aa8ff"),
            label: String(entry.label ?? "")
              .trim()
              .slice(0, 24),
          }))
          .filter((entry) => entry.label)
          .slice(0, 8)
      : [];

    // Clases secundarias: misma validación que la principal y tope de 4. Se
    // descartan las que repiten la clase principal o vienen dos veces.
    const alts: RosterAlt[] = [];
    const requestedAlts = Array.isArray(raw.alts) ? raw.alts : [];
    for (const entry of requestedAlts) {
      const alt = (entry ?? {}) as Record<string, unknown>;
      const altClass = String(alt.className ?? "").trim();
      const altSpec = String(alt.specName ?? "").trim();
      if (
        !altClass ||
        !altSpec ||
        altClass === className ||
        alts.some((alt) => alt.className === altClass) ||
        !specs.some(
          (spec) => spec.className === altClass && spec.specName === altSpec,
        )
      ) {
        continue;
      }
      alts.push({
        className: altClass,
        game: main.game,
        // Las off del alter se cargan más adelante; el modelo ya las tiene.
        offSpecs: [],
        specName: altSpec,
      });
      if (alts.length >= 4) {
        break;
      }
    }

    return {
      alts,
      profile: {
        active,
        className,
        game: main.game,
        offSpecs,
        specName,
        tags,
      },
    };
  }

  app.get("/guilds/:guildId/roster", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const config = await getGuildConfig(params.guildId);
    const mappings = await listGuildMappings(params.guildId);
    const rankRoles = resolveRosterRankRoles(mappings, config);
    const [members, profiles, altsByUser, specs] = await Promise.all([
      fetchAllGuildMembers(params.guildId).catch(() => []),
      listRosterProfiles(params.guildId),
      listRosterAlts(params.guildId),
      listRaidSpecs(params.guildId, "wow"),
    ]);

    // El estado (raid/bench) y ser Raid Officer son cosas distintas: alguien
    // puede ser Raid Officer y estar inactivo a la vez. Compartir el mismo
    // campo hacía que el Raid Officer tapara el estado, o que se perdiera.
    const stateByRole = new Map<string, RosterRankKey>();
    for (const key of ROSTER_STATE_RANKS) {
      const roleId = rankRoles[key];
      if (roleId) {
        stateByRole.set(roleId, key);
      }
    }
    const raidOfficerRoleId = rankRoles.guild;

    const rows = members
      .map((member) => {
        const userId = member.user?.id;
        if (!userId || member.user?.bot) {
          return null;
        }
        const roles = member.roles ?? [];
        const rankKey =
          roles
            .map((roleId) => stateByRole.get(roleId))
            .find((key): key is RosterRankKey => Boolean(key)) ?? null;
        const isRaidOfficer =
          Boolean(raidOfficerRoleId) &&
          roles.includes(raidOfficerRoleId as string);
        const profile = profiles.get(userId) ?? null;
        // Fuera del roster: sin rol de estado, sin Raid Officer y sin ficha
        // (activa o no). Ojo: una ficha `active: false` es alguien que se quitó
        // del roster y SÍ se muestra, como "Inactivo": así se ve quién está
        // afuera sin perder su clase, su spec ni sus alters.
        if (!rankKey && !isRaidOfficer && !profile) {
          return null;
        }
        return {
          alts: altsByUser.get(userId) ?? [],
          displayName:
            member.nick ??
            member.user?.global_name ??
            member.user?.username ??
            userId,
          isRaidOfficer,
          profile,
          rankKey,
          userId,
        };
      })
      .filter((row) => row !== null)
      .sort((left, right) => left.displayName.localeCompare(right.displayName));

    return {
      ok: true,
      classEmojis: resolveClassEmojisWithFallback(mappings, specs),
      games: [{ key: "wow", label: "World of Warcraft" }],
      guildId: params.guildId,
      members: rows,
      ranks: ROSTER_RANKS.map(({ key, label }) => ({
        key,
        label,
        roleId: rankRoles[key],
      })),
      // Los mapeos ya están cargados en este handler, así que no hace falta
      // volver a la base (ver resolveEventRolesFor).
      roles: applyEventRoleEmojis(
        resolveEventRoles(config, "wow"),
        "wow",
        mappings,
      ),
      specs,
    };
  });

  // Ficha propia: cualquier miembro de la guild puede cargar la suya.
  app.put("/guilds/:guildId/roster/me", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const validation = await validateRosterProfile(
      params.guildId,
      request.body,
    );
    if ("error" in validation) {
      return reply.code(400).send({ ok: false, error: validation.error });
    }

    // La ficha guarda clase, spec, offs y tags. El rango y su rol de Discord
    // se cambian aparte, desde el selector de estado de la tarjeta.
    const profile = await upsertRosterProfile(
      params.guildId,
      String(session.user.id),
      validation.profile,
    );
    const alts = await replaceRosterAlts(
      params.guildId,
      String(session.user.id),
      validation.alts,
    );
    return { alts, ok: true, profile };
  });

  // Ficha de otro miembro: solo staff del módulo de raids.
  app.put("/guilds/:guildId/roster/:userId", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string; userId?: string };
    if (!params.guildId || !params.userId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "raids"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const validation = await validateRosterProfile(
      params.guildId,
      request.body,
    );
    if ("error" in validation) {
      return reply.code(400).send({ ok: false, error: validation.error });
    }

    // La ficha guarda clase, spec, offs y tags. El rango y su rol de Discord
    // se cambian aparte, desde el selector de estado de la tarjeta.
    const profile = await upsertRosterProfile(
      params.guildId,
      params.userId,
      validation.profile,
    );
    const alts = await replaceRosterAlts(
      params.guildId,
      params.userId,
      validation.alts,
    );
    const member = await fetchGuildMemberRecord(params.guildId, params.userId);
    await logAdminAction(session, params.guildId, "roster:profile", {
      details: `Ficha de ${memberLogName(member) ?? params.userId}: ${profile.className} ${profile.specName}${alts.length > 0 ? ` (+${alts.length} alter)` : ""}`,
      targetId: params.userId,
      targetType: "user",
    });
    return { alts, ok: true, profile };
  });

  // Sumar al roster a alguien que todavía no tiene ficha: se crea **vacía** (sin
  // clase ni spec) para poder marcarle el estado (Raid/Bench) y completarla
  // después desde su tarjeta. Sin esto, la única forma de que apareciera era que
  // la persona se cargara su propia ficha.
  app.post("/guilds/:guildId/roster/members", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    const body = (request.body ?? {}) as { userId?: unknown };
    const userId = String(body.userId ?? "").trim();
    if (!params.guildId || !/^\d{5,}$/.test(userId)) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "raids"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    // Tiene que ser alguien del servidor: sumar por id suelto dejaría fichas de
    // gente que no está en la guild.
    const member = await fetchGuildMemberRecord(params.guildId, userId);
    if (!member) {
      return reply
        .code(404)
        .send({ ok: false, error: "Ese usuario no está en el servidor" });
    }

    const profile = await upsertRosterProfile(params.guildId, userId, {
      active: true,
      className: "",
      game: "wow",
      offSpecs: [],
      specName: "",
      tags: [],
    });
    await logAdminAction(session, params.guildId, "roster:add", {
      details: `${memberLogName(member) ?? userId} agregado al roster (ficha vacía)`,
      targetId: userId,
      targetType: "user",
    });

    return { ok: true, profile };
  });

  app.delete("/guilds/:guildId/roster/:userId", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string; userId?: string };
    if (!params.guildId || !params.userId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "raids"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const deleted = await deleteRosterProfile(params.guildId, params.userId);
    await deleteRosterAlts(params.guildId, params.userId);
    await logAdminAction(session, params.guildId, "roster:delete", {
      details: `Ficha de ${await memberLogLabel(params.guildId, params.userId)} eliminada.`,
      targetId: params.userId,
      targetType: "user",
    });
    return { ok: true, deleted };
  });

  // Estado de una ficha: Activo (Raid), Bench o fuera del roster. Es lo único
  // que mueve los roles del roster en Discord.
  app.put("/guilds/:guildId/roster/:userId/rank", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string; userId?: string };
    if (!params.guildId || !params.userId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "raids"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const raw = (request.body ?? {}) as { rank?: unknown };
    const rank = parseRosterRank(raw.rank);
    if (rank === "invalid") {
      return reply.code(400).send({ ok: false, error: "Rango inválido" });
    }

    const config = await getGuildConfig(params.guildId);
    const mappings = await listGuildMappings(params.guildId);
    const roleSync = await syncRosterRankRole(
      params.guildId,
      params.userId,
      resolveRosterRankRoles(mappings, config),
      rank,
    );
    // Volver al roster (raid o bench) reactiva la ficha de quien se había
    // quitado: si no, seguiría oculta por `active: false`. Al revés no: elegir
    // "Inactivo" solo saca los roles, así se sigue viendo quién está afuera.
    const reactivated = rank ? await setRosterProfileActive(params.guildId, params.userId, true) : false;
    // El nombre se resuelve antes de tirar la caché de miembros: sale de la lista
    // que ya estaba en memoria, sin un fetch extra a Discord.
    const memberName = await memberLogLabel(params.guildId, params.userId);
    if (reactivated) {
      await logAdminAction(session, params.guildId, "roster:restore", {
        details: `Ficha de ${memberName} reactivada (estado ${rank}).`,
        targetId: params.userId,
        targetType: "user",
      });
    }
    // Los roles cambiaron en Discord: la lista de miembros cacheada quedó vieja.
    invalidateGuildMembers(params.guildId);

    await logAdminAction(session, params.guildId, "roster:rank", {
      details: `Rango de ${memberName}: ${rank ?? "fuera del roster"}${roleSync.ok ? "" : ` (rol no sincronizado: ${roleSync.detail ?? "sin detalle"})`}`,
      targetId: params.userId,
      targetType: "user",
    });

    return {
      ok: true,
      rank,
      reactivated,
      roleSyncError: roleSync.ok ? undefined : roleSync.detail,
    };
  });

  // Quitar a alguien del roster: le saca los roles de estado (Raid y Bench) en
  // Discord y deja su ficha inactiva, así desaparece de la lista sin perder la
  // clase, la spec ni los alters (volver a ponerle un rol de estado la
  // reactiva sola).
  app.post(
    "/guilds/:guildId/roster/:userId/remove",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string; userId?: string };
      if (!params.guildId || !params.userId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "raids"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const config = await getGuildConfig(params.guildId);
      const mappings = await listGuildMappings(params.guildId);
      const roleSync = await syncRosterRankRole(
        params.guildId,
        params.userId,
        resolveRosterRankRoles(mappings, config),
        null,
      );
      const profileActive = (await setRosterProfileActive(
        params.guildId,
        params.userId,
        false,
      ))
        ? false
        : undefined;
      // Los roles cambiaron en Discord: la lista de miembros cacheada quedó
      // vieja y, sin esto, la persona seguía apareciendo hasta 4 minutos más.
      // El nombre se resuelve antes, con la lista que todavía está en memoria.
      const memberName = await memberLogLabel(params.guildId, params.userId);
      invalidateGuildMembers(params.guildId);

      await logAdminAction(session, params.guildId, "roster:remove", {
        details: `${memberName} fuera del roster (roles de Raid/Bench quitados${profileActive === false ? ", ficha inactiva" : ""})${roleSync.ok ? "" : ` (rol no sincronizado: ${roleSync.detail ?? "sin detalle"})`}`,
        targetId: params.userId,
        targetType: "user",
      });

      return {
        ok: true,
        profileActive,
        rank: null,
        roleSyncError: roleSync.ok ? undefined : roleSync.detail,
      };
    },
  );

  // Rol de Discord que representa cada rango del roster.
  app.put("/guilds/:guildId/roster/ranks", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "raids"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const raw = (request.body ?? {}) as { ranks?: unknown };
    const config = await upsertGuildConfig(params.guildId, {
      rosterRanks: normalizeRosterRanks(raw.ranks) ?? {},
    });
    await logAdminAction(session, params.guildId, "roster:ranks", {
      details: "Rangos del roster actualizados.",
    });
    return {
      ok: true,
      ranks: ROSTER_RANKS.map(({ key, label }) => ({
        key,
        label,
        roleId: config.rosterRanks?.[key],
      })),
    };
  });

  // Registro central: entidad → rol/emoji de Discord. Lo consume el roster
  // (rangos) y los módulos que se sumen después.
  app.get("/guilds/:guildId/mappings", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "config"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const [mappings, specs] = await Promise.all([
      listGuildMappings(params.guildId),
      listRaidSpecs(params.guildId, "wow"),
    ]);
    const allClasses: string[] = [
      ...WOW_CLASSES,
      ...specs.map((spec) => spec.className),
    ];
    const classes = [...new Set(allClasses)].sort((left, right) =>
      left.localeCompare(right, "en"),
    );

    return {
      ok: true,
      groups: buildMappingGroups(
        mappings,
        classes,
        resolveClassEmojisWithFallback(mappings, specs),
        specs,
      ),
    };
  });

  app.put("/guilds/:guildId/mappings", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "config"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const raw = (request.body ?? {}) as { mappings?: unknown };
    const incoming = Array.isArray(raw.mappings) ? raw.mappings : [];
    const mappings: GuildMapping[] = incoming
      .filter((entry): entry is Record<string, unknown> =>
        Boolean(entry && typeof entry === "object"),
      )
      .map((entry) => ({
        emoji: entry.emoji as MappingEmoji | undefined,
        key: String(entry.key ?? ""),
        roleId: entry.roleId == null ? undefined : String(entry.roleId),
      }));

    try {
      await saveGuildMappings(params.guildId, mappings);
    } catch (error) {
      return reply.code(400).send({
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudieron guardar los mapeos.",
      });
    }
    await logAdminAction(session, params.guildId, "mappings:save", {
      details: `${mappings.length} vínculo/s guardados.`,
    });
    return { ok: true };
  });

  app.post("/guilds/:guildId/events", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "eventos"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as {
      birthdayUserId?: string;
      characterEnabled?: boolean;
      description?: string;
      discord?: {
        createScheduledEvent?: boolean;
        entityType?: string;
        location?: string;
        publishChannelId?: string;
        publishMessage?: boolean;
        recurrence?: string;
        voiceChannelId?: string;
      };
      durationMinutes?: number;
      discordCleanupOnComplete?: boolean;
      game?: string;
      imageUrl?: string;
      paused?: boolean;
      pollHours?: number;
      recurrenceEnabled?: boolean;
      recurrenceEvery?: number;
      recurrenceEveryDays?: number;
      recurrenceUnit?: string;
      recurrencePublishDaysBefore?: number;
      reminderHours?: number[];
      requiredRoleId?: string;
      signupDeadline?: string;
      signupEnabled?: boolean;
      startsAt?: string;
      tags?: { color?: string; label?: string }[];
      title?: string;
      type?: string;
    };

    const title = body.title?.trim();
    const startsAt = body.startsAt?.trim();
    if (!title || !startsAt || Number.isNaN(new Date(startsAt).getTime())) {
      return reply.code(400).send({
        ok: false,
        error: "Faltan título o fecha/hora válida",
      });
    }
    if (
      body.signupDeadline &&
      Number.isNaN(new Date(body.signupDeadline).getTime())
    ) {
      return reply.code(400).send({
        ok: false,
        error: "Fecha de cierre de inscripciones inválida",
      });
    }

    const type = EVENT_TYPES.includes(body.type as never) ? body.type! : "raid";
    const user = session.user as {
      global_name?: string | null;
      id?: string;
      username?: string | null;
    };
    const createConfig = await getGuildConfig(params.guildId);
    const game = resolveGameKey(createConfig, body.game);
    if (!game) {
      return reply
        .code(400)
        .send({ ok: false, error: "Tipo de evento inválido" });
    }

    const event = await createEvent({
      birthdayUserId: body.birthdayUserId?.trim() || null,
      characterEnabled: body.characterEnabled !== false,
      createdByUserId: user.id,
      createdByUsername: user.global_name ?? user.username ?? undefined,
      description: body.description?.trim() || undefined,
      discordCleanupOnComplete: body.discordCleanupOnComplete === true,
      durationMinutes: body.durationMinutes,
      game,
      guildId: params.guildId,
      imageUrl: body.imageUrl?.trim() || undefined,
      paused: body.paused === true,
      pollHours: normalizePollHours(body.pollHours),
      recurrenceEnabled: body.recurrenceEnabled === true,
      recurrenceEvery: normalizeRecurrenceDays(body.recurrenceEvery),
      recurrenceEveryDays: normalizeRecurrenceDays(body.recurrenceEveryDays),
      recurrenceUnit: body.recurrenceUnit,
      recurrencePublishDaysBefore: normalizeRecurrenceDays(
        body.recurrencePublishDaysBefore,
      ),
      reminderHours: normalizeReminderHours(body.reminderHours),
      requiredRoleId: body.requiredRoleId?.trim() || null,
      signupDeadline: body.signupDeadline?.trim() || undefined,
      signupEnabled: body.signupEnabled !== false,
      startsAt,
      tags: body.tags,
      title,
      type,
    });

    // Publicación en Discord (scheduled event y/o aviso en canal).
    const discordOpts = normalizeDiscordOptions(body.discord);
    let discordError: string | undefined;
    let savedEvent = event;
    if (discordOpts) {
      const validationError = validateDiscordOptions(discordOpts);
      if (validationError) {
        return reply.code(400).send({ ok: false, error: validationError });
      }
      // Un cumpleaños con fecha futura todavía no anuncia: el aviso sale el día.
      // El evento agendado de Discord sí se crea ahora, con la fecha real.
      const synced = await syncAndStoreEventDiscord({
        discordOpts,
        event,
        skipAnnouncement:
          event.type === BIRTHDAY_EVENT_TYPE &&
          event.startsAt.getTime() > Date.now(),
      });
      discordError = synced.discordError;
      if (synced.event) {
        savedEvent = synced.event;
      }
    }

    await logAdminAction(session, params.guildId, "event:create", {
      details: `Evento creado: ${title}`,
      targetType: "event",
      targetId: event.id,
    });

    const createRoleNames = await fetchGuildRoleNames(params.guildId);
    return {
      ok: true,
      guildId: params.guildId,
      event: {
        ...savedEvent,
        requiredRoleName: savedEvent.requiredRoleId
          ? (createRoleNames.get(savedEvent.requiredRoleId) ?? undefined)
          : undefined,
      },
      discordError,
    };
  });

  app.patch("/guilds/:guildId/events/:eventId", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { eventId?: string; guildId?: string };
    if (!params.guildId || !params.eventId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "eventos"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as {
      birthdayUserId?: string;
      characterEnabled?: boolean;
      description?: string;
      discord?: {
        createScheduledEvent?: boolean;
        entityType?: string;
        location?: string;
        publishChannelId?: string;
        publishMessage?: boolean;
        recurrence?: string;
        voiceChannelId?: string;
      };
      durationMinutes?: number | null;
      discordCleanupOnComplete?: boolean;
      game?: string;
      imageUrl?: string;
      paused?: boolean;
      pollHours?: number | null;
      recurrenceEnabled?: boolean;
      recurrenceEvery?: number;
      recurrenceEveryDays?: number;
      recurrenceUnit?: string;
      recurrencePublishDaysBefore?: number;
      reminderHours?: number[];
      requiredRoleId?: string;
      signupDeadline?: string | null;
      signupEnabled?: boolean;
      startsAt?: string;
      status?: string;
      tags?: { color?: string; label?: string }[];
      title?: string;
      type?: string;
    };

    if (body.startsAt && Number.isNaN(new Date(body.startsAt).getTime())) {
      return reply.code(400).send({ ok: false, error: "Fecha inválida" });
    }
    if (
      body.signupDeadline &&
      Number.isNaN(new Date(body.signupDeadline).getTime())
    ) {
      return reply.code(400).send({
        ok: false,
        error: "Fecha de cierre de inscripciones inválida",
      });
    }

    // Publicación en Discord: si la config de publicación NO cambió,
    // actualizamos lo que ya está publicado en el lugar (parcheamos el
    // scheduled event y editamos el aviso) para que los cambios se reflejen
    // sin borrar/republicar. Si cambió (otro canal, otra sala, otro tipo…),
    // limpiamos lo viejo y publicamos de nuevo.
    const discordOpts = normalizeDiscordOptions(body.discord);
    const previous = await getEvent(params.guildId, params.eventId);
    // Juego: si lo mandan tiene que existir (config de la guild o plantilla).
    const patchConfig = await getGuildConfig(params.guildId);
    let game: string | undefined;
    if (body.game !== undefined) {
      const resolved = resolveGameKey(patchConfig, body.game);
      if (!resolved) {
        return reply
          .code(400)
          .send({ ok: false, error: "Tipo de evento inválido" });
      }
      game = resolved;
    }
    let existingPublication:
      | {
          discordEventId?: string;
          messageIds?: string[];
          pollMessageId?: string;
          publishChannelId?: string;
        }
      | undefined;
    if (discordOpts) {
      const validationError = validateDiscordOptions(discordOpts);
      if (validationError) {
        return reply.code(400).send({ ok: false, error: validationError });
      }
      if (previous) {
        const previousConfig = previous.discordEventConfig;
        const samePublication =
          (previous.publishChannelId ?? null) ===
            (discordOpts.publishMessage
              ? (discordOpts.publishChannelId ?? null)
              : null) &&
          (previousConfig?.createScheduledEvent ?? false) ===
            discordOpts.createScheduledEvent &&
          (previousConfig?.entityType ?? "voice") === discordOpts.entityType &&
          (previousConfig?.location ?? "") === (discordOpts.location ?? "") &&
          (previous.voiceChannelId ?? null) ===
            (discordOpts.createScheduledEvent &&
            discordOpts.entityType === "voice"
              ? (discordOpts.voiceChannelId ?? null)
              : null) &&
          (previousConfig?.recurrence ?? "none") === discordOpts.recurrence;
        if (samePublication) {
          existingPublication = {
            discordEventId: previous.discordEventId,
            messageIds: previous.discordMessageIds,
            pollMessageId: previous.discordPollMessageId,
            publishChannelId: previous.publishChannelId,
          };
        } else {
          const cleanup = await cleanupEventDiscord({
            discordEventId: previous.discordEventId,
            discordMessageIds: previous.discordMessageIds,
            guildId: params.guildId,
            pollMessageId: previous.discordPollMessageId,
            publishChannelId: previous.publishChannelId,
            reminderMessageIds: previous.reminderMessageIds,
          });
          if (cleanup.failed.length) {
            console.warn(
              `[eventos] al cambiar la publicación no se pudo borrar todo: ${cleanup.failed.join(" | ")}`,
            );
          }
        }
      }
    }

    const event = await updateEvent(params.guildId, params.eventId, {
      birthdayUserId:
        body.birthdayUserId === undefined
          ? undefined
          : body.birthdayUserId.trim() || null,
      characterEnabled:
        body.characterEnabled === undefined
          ? undefined
          : body.characterEnabled !== false,
      description: body.description?.trim() || undefined,
      discordCleanupOnComplete:
        body.discordCleanupOnComplete === undefined
          ? undefined
          : body.discordCleanupOnComplete === true,
      durationMinutes: body.durationMinutes ?? null,
      game,
      imageUrl: body.imageUrl?.trim() || undefined,
      paused: body.paused === undefined ? undefined : body.paused === true,
      pollHours:
        body.pollHours === undefined
          ? undefined
          : normalizePollHours(body.pollHours),
      recurrenceEnabled:
        body.recurrenceEnabled === undefined
          ? undefined
          : body.recurrenceEnabled === true,
      recurrenceEveryDays:
        body.recurrenceEveryDays === undefined
          ? undefined
          : normalizeRecurrenceDays(body.recurrenceEveryDays),
      recurrenceEvery:
        body.recurrenceEvery === undefined
          ? undefined
          : normalizeRecurrenceDays(body.recurrenceEvery),
      recurrenceUnit: body.recurrenceUnit,
      recurrencePublishDaysBefore:
        body.recurrencePublishDaysBefore === undefined
          ? undefined
          : normalizeRecurrenceDays(body.recurrencePublishDaysBefore),
      reminderHours:
        body.reminderHours === undefined
          ? undefined
          : normalizeReminderHours(body.reminderHours),
      requiredRoleId:
        body.requiredRoleId === undefined
          ? undefined
          : body.requiredRoleId.trim() || null,
      signupDeadline: body.signupDeadline ?? null,
      signupEnabled: body.signupEnabled,
      startsAt: body.startsAt,
      status: body.status,
      tags: body.tags,
      title: body.title?.trim() || undefined,
      type: body.type
        ? EVENT_TYPES.includes(body.type as never)
          ? body.type
          : undefined
        : undefined,
    });

    if (!event) {
      return reply.code(404).send({ ok: false, error: "Evento no encontrado" });
    }

    let discordError: string | undefined;
    // Nota extra para el registro cuando la API cierra la ocurrencia de una
    // serie (el diff de campos ya muestra la fecha nueva).
    let occurrenceNote: string | null = null;
    let savedEvent = event;

    // Auto-limpieza en Discord al marcarlo Completado: el registro ya quedó
    // guardado (completedAt + historial), así que si el evento lo tenía
    // activado borramos el evento agendado y el aviso, y limpiamos sus ids.
    // Los efectos viven en applyEventCompletion (los comparte el cierre
    // automático de eventos que ya terminaron).
    const completedNow =
      event.status === "completed" && previous?.status !== "completed";
    if (completedNow) {
      const completion = await applyEventCompletion(params.guildId, event);
      savedEvent = completion.event;
      discordError = completion.discordError;
      occurrenceNote = completion.note;
    } else if (discordOpts) {
      const synced = await syncAndStoreEventDiscord({
        discordOpts,
        event,
        existing: existingPublication,
        // Un cumpleaños con fecha futura todavía no anuncia: el aviso sale el
        // día. El evento agendado de Discord se crea igual.
        skipAnnouncement:
          event.type === BIRTHDAY_EVENT_TYPE &&
          event.startsAt.getTime() > Date.now(),
      });
      discordError = synced.discordError;
      if (synced.event) {
        savedEvent = synced.event;
      }
    }

    // El detalle se calcula sobre el estado FINAL guardado (savedEvent), así
    // incluye lo que movió la propia API, como la fecha nueva de una serie al
    // cerrar la ocurrencia.
    const eventDetails = describeEventChanges(
      previous,
      savedEvent,
      await fetchAuditNames(params.guildId),
    );

    const details = [eventDetails, occurrenceNote]
      .filter((part): part is string => Boolean(part))
      .join(" · ");

    if (details) {
      await logAdminAction(session, params.guildId, "event:update", {
        details,
        targetId: event.id,
        targetType: "event",
      });
    }

    const updateRoleNames = await fetchGuildRoleNames(params.guildId);
    return {
      ok: true,
      guildId: params.guildId,
      event: {
        ...savedEvent,
        requiredRoleName: savedEvent.requiredRoleId
          ? (updateRoleNames.get(savedEvent.requiredRoleId) ?? undefined)
          : undefined,
      },
      discordError,
    };
  });

  app.delete("/guilds/:guildId/events/:eventId", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { eventId?: string; guildId?: string };
    if (!params.guildId || !params.eventId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "eventos"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    // Limpiamos en Discord (scheduled event + avisos) antes de borrar.
    const existing = await getEvent(params.guildId, params.eventId);
    const cleanup = existing
      ? await cleanupEventDiscord({
          discordEventId: existing.discordEventId,
          discordMessageIds: existing.discordMessageIds,
          guildId: params.guildId,
          pollMessageId: existing.discordPollMessageId,
          publishChannelId: existing.publishChannelId,
          reminderMessageIds: existing.reminderMessageIds,
        })
      : { failed: [] };

    const deleted = await deleteEvent(params.guildId, params.eventId);
    console.log(
      `[eventos] delete ${params.eventId} (guild ${params.guildId}): encontrado=${Boolean(existing)} borrado=${deleted} fallosDiscord=${cleanup.failed.length}`,
    );

    await logAdminAction(session, params.guildId, "event:delete", {
      details: cleanup.failed.length
        ? `Evento eliminado. Discord rechazó borrar: ${cleanup.failed.join(" | ")}`
        : "Evento eliminado.",
      targetType: "event",
      targetId: params.eventId,
    });

    return {
      ok: true,
      guildId: params.guildId,
      deleted,
      discordFailed: cleanup.failed,
    };
  });

  // Limpia la ocurrencia de una serie: borra en Discord el aviso/recordatorios
  // de ESA fecha, la archiva en el historial (con su roster) y mueve el molde a
  // la próxima fecha libre de la serie. El molde conserva su config, su
  // recurrencia y su publicación.
  app.post(
    "/guilds/:guildId/events/:eventId/reset-occurrence",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { eventId?: string; guildId?: string };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "eventos"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const event = await getEvent(params.guildId, params.eventId);
      if (!event) {
        return reply
          .code(404)
          .send({ ok: false, error: "Evento no encontrado" });
      }
      if (!event.recurrenceEnabled || !event.recurrenceEveryDays) {
        return reply.code(400).send({
          ok: false,
          error: "El evento no es el molde de una serie (no tiene recurrencia)",
        });
      }

      const result = await resetSeriesOccurrence(params.guildId, event);

      await logAdminAction(session, params.guildId, "event:occurrence-reset", {
        details: `Ocurrencia cerrada de "${event.title}" (${result.removedSignups} inscripciones). Próxima: ${result.nextStartsAt.toISOString().slice(0, 10)}.`,
        targetType: "event",
        targetId: params.eventId,
      });

      return {
        ok: true,
        guildId: params.guildId,
        archivedId: result.archived?.id,
        discordError: result.discordError,
        discordFailed: result.discordFailed,
        event: result.event,
        removedSignups: result.removedSignups,
      };
    },
  );

  // ── Plantillas de juego (presets de roles + catálogo) ──
  // Listado de plantillas disponibles: lo ve el staff de eventos (Sub Officer en
  // adelante), porque es la referencia de qué roles trae cada tipo de evento.
  // Aplicarlas sí es configuración (ver el POST de abajo).
  app.get("/guilds/:guildId/events/templates", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "eventos"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    return {
      ok: true,
      guildId: params.guildId,
      templates: EVENT_TEMPLATES.map(summarizeEventTemplate),
    };
  });

  // Aplica una plantilla: configura los roles y ejes del módulo y precarga el
  // catálogo de clases/specs (solo agrega las filas que faltan: no borra nada
  // de lo que ya tenga la guild, así no se pierden los emojis cargados).
  app.post(
    "/guilds/:guildId/events/templates/:templateKey/apply",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        guildId?: string;
        templateKey?: string;
      };
      if (!params.guildId) {
        return reply.code(400).send({ ok: false, error: "Missing guildId" });
      }

      if (!(await canManageModule(session, params.guildId, "config"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const template = findEventTemplate(params.templateKey);
      if (!template) {
        return reply
          .code(404)
          .send({ ok: false, error: "Plantilla no encontrada" });
      }

      // Agrega (o actualiza) ESE juego en la config, sin tocar los otros: se
      // pueden tener WoW y LoL configurados a la vez y cada evento elige uno.
      const currentConfig = await getGuildConfig(params.guildId);
      const games: EventGameConfig[] = resolveEventGames(currentConfig)
        .filter((entry) => entry.key !== template.key)
        .map(({ key, label, roles }) => ({ key, label, roles }));
      games.push({
        key: template.key,
        label: template.label,
        roles: template.roles,
      });
      const config = await upsertGuildConfig(params.guildId, {
        eventGames: games,
      });

      // Precarga del catálogo: comparamos por rol + clase + spec dentro del
      // juego de la plantilla para no duplicar filas ni pisar los emojis ya
      // cargados (ni las filas de otros juegos).
      const existingSpecs = await listRaidSpecs(params.guildId, template.key);
      const existingKeys = new Set(
        existingSpecs.map(
          (spec) => `${spec.role}|${spec.className}|${spec.specName}`,
        ),
      );
      let created = 0;
      for (const spec of template.specs) {
        const specKey = `${spec.role}|${spec.className}|${spec.specName}`;
        if (existingKeys.has(specKey)) {
          continue;
        }
        const row = await createRaidSpec({
          animated: false,
          className: spec.className,
          game: template.key,
          guildId: params.guildId,
          role: spec.role,
          specName: spec.specName,
        });
        if (row) {
          created += 1;
          existingKeys.add(specKey);
        }
      }

      refreshUpcomingAnnouncements(params.guildId);

      await logAdminAction(session, params.guildId, "event:template-apply", {
        details: `Se aplicó la plantilla ${template.label} (${created} filas nuevas de catálogo).`,
      });

      return {
        ok: true,
        guildId: params.guildId,
        applied: summarizeEventTemplate(template),
        config,
        created,
        specs: await listRaidSpecs(params.guildId, template.key),
      };
    },
  );

  // ── Catálogo de specs de inscripción (RaidSpec, estilo Raid Helper) ──
  // Cualquier miembro puede leerlo (lo usa el selector de inscripción).
  // Con `?game=` devuelve solo ese juego; sin el, todos (la web filtra por el
  // juego del evento en el cliente, así hace una sola consulta).
  app.get("/guilds/:guildId/events/specs", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const query = request.query as { game?: string };
    const specs = await listRaidSpecs(params.guildId, query.game);
    return { ok: true, guildId: params.guildId, specs };
  });

  // Juegos disponibles del módulo de eventos: los configurados por la guild y
  // las plantillas del código (wow/lol). El evento elige uno y de ahí salen
  // sus roles de inscripción y su catálogo.
  app.get("/guilds/:guildId/events/games", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const config = await getGuildConfig(params.guildId);
    const mappings = await listGuildMappings(params.guildId);
    return {
      ok: true,
      guildId: params.guildId,
      games: resolveEventGames(config).map((game) => ({
        ...game,
        roles: applyEventRoleEmojis(game.roles, game.key, mappings),
      })),
    };
  });

  // Juegos que se juegan en el server: los acumula el bot con presenceUpdate.
  // Si todavía no hay actividad registrada, cae a los juegos configurados del
  // módulo de eventos (sin las plantillas de encuesta) para que el panel no
  // arranque vacío.
  app.get("/guilds/:guildId/games/activity", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const rawDays = Number((request.query as { days?: string })?.days);
    const days = Number.isFinite(rawDays)
      ? Math.min(90, Math.max(1, Math.trunc(rawDays)))
      : 30;

    const games = await listGuildGameActivity({
      days,
      guildId: params.guildId,
    });
    if (games.length > 0) {
      return {
        days,
        games,
        ok: true,
        guildId: params.guildId,
        source: "activity",
      };
    }

    const config = await getGuildConfig(params.guildId);
    return {
      days,
      games: resolveEventGames(config)
        .filter((game) => !game.poll)
        .map((game) => ({ days: 0, name: game.label, players: 0 })),
      ok: true,
      guildId: params.guildId,
      source: "configured",
    };
  });

  // Alta de spec del catálogo (staff con acceso al módulo eventos).
  app.post("/guilds/:guildId/events/specs", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    // Configuración de eventos = admin/super admin (módulo "config"), no officer.
    if (!(await canManageModule(session, params.guildId, "config"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as {
      animated?: boolean;
      className?: string;
      emojiId?: string;
      emojiName?: string;
      game?: string;
      role?: string;
      specName?: string;
    };
    const role = body.role?.trim().toLowerCase();
    const className = body.className?.trim();
    const specName = body.specName?.trim() ?? "";
    const config = await getGuildConfig(params.guildId);
    const game = resolveGameKey(config, body.game);
    if (!game) {
      return reply
        .code(400)
        .send({ ok: false, error: "Tipo de evento inválido" });
    }
    const allowedRoles = resolveEventRoles(config, game);

    if (
      !role ||
      !allowedRoles.some((entry) => entry.key === role) ||
      !className ||
      !specName
    ) {
      return reply.code(400).send({
        ok: false,
        error: `Faltan rol (${allowedRoles.map((entry) => entry.key).join("/")}), clase o spec válidos`,
      });
    }

    const spec = await createRaidSpec({
      animated: Boolean(body.animated),
      className,
      emojiId: body.emojiId?.trim() || undefined,
      emojiName: body.emojiName?.trim() || undefined,
      game,
      guildId: params.guildId,
      role,
      specName,
    });
    if (!spec) {
      return reply.code(409).send({
        ok: false,
        error: "Ese rol/clase/spec ya existe en el catálogo",
      });
    }

    // El catálogo cambia lo que se ve en el roster del aviso (emoji + clase
    // + spec), así que re-renderizamos los avisos ya publicados.
    refreshUpcomingAnnouncements(params.guildId);

    return { ok: true, guildId: params.guildId, spec };
  });

  // Baja de spec del catálogo.
  app.delete(
    "/guilds/:guildId/events/specs/:specId",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string; specId?: string };
      if (!params.guildId || !params.specId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      // Configuración de eventos = admin/super admin (módulo "config").
      if (!(await canManageModule(session, params.guildId, "config"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const deleted = await deleteRaidSpec(params.guildId, params.specId);
      if (deleted) {
        refreshUpcomingAnnouncements(params.guildId);
      }
      return { ok: true, guildId: params.guildId, deleted };
    },
  );

  // Edición de una spec del catálogo.
  app.patch("/guilds/:guildId/events/specs/:specId", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string; specId?: string };
    if (!params.guildId || !params.specId) {
      return reply.code(400).send({ ok: false, error: "Missing params" });
    }

    if (!(await canManageModule(session, params.guildId, "config"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as {
      animated?: boolean;
      className?: string;
      emojiId?: string;
      emojiName?: string;
      game?: string;
      role?: string;
      specName?: string;
    };
    const role = body.role?.trim().toLowerCase();
    const className = body.className?.trim();
    const specName = body.specName?.trim();
    const config = await getGuildConfig(params.guildId);
    const game = resolveGameKey(config, body.game);
    if (!game) {
      return reply
        .code(400)
        .send({ ok: false, error: "Tipo de evento inválido" });
    }
    const allowedRoles = resolveEventRoles(config, game);
    if (role && !allowedRoles.some((entry) => entry.key === role)) {
      return reply.code(400).send({
        ok: false,
        error: `Rol inválido (${allowedRoles.map((entry) => entry.key).join("/")})`,
      });
    }
    if (className !== undefined && !className) {
      return reply.code(400).send({ ok: false, error: "Falta la clase" });
    }
    if (specName !== undefined && !specName) {
      return reply.code(400).send({ ok: false, error: "Falta la spec" });
    }

    const spec = await updateRaidSpec(params.guildId, params.specId, {
      animated: body.animated,
      className: className || undefined,
      emojiId: body.emojiId?.trim() || null,
      emojiName: body.emojiName?.trim() || null,
      role: role || undefined,
      specName: specName || undefined,
    });
    if (!spec) {
      return reply.code(409).send({
        ok: false,
        error: "No se pudo actualizar: puede que esa rol/clase/spec ya exista",
      });
    }
    refreshUpcomingAnnouncements(params.guildId);
    return { ok: true, guildId: params.guildId, spec };
  });

  // Imagen de un evento por URL pública (sin sesión): la usan el embed de
  // Discord y la web para mostrar la portada. El id del evento ya es un
  // identificador difícil de adivinar (cuid) y la respuesta se cachea un día.
  app.get(
    "/public/guilds/:guildId/events/:eventId/image",
    async (request, reply) => {
      const params = request.params as {
        eventId?: string;
        guildId?: string;
      };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }
      const imageUrl = await getEventImageDataUrl(
        params.guildId,
        params.eventId,
      );
      if (!imageUrl?.startsWith("data:image/")) {
        return reply.code(404).send({ ok: false, error: "Not found" });
      }
      const match = imageUrl.match(
        /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/,
      );
      if (!match) {
        return reply.code(400).send({ ok: false, error: "Imagen inválida" });
      }
      const buffer = Buffer.from(match[2], "base64");
      return reply
        .header("Content-Type", match[1])
        .header("Cache-Control", "public, max-age=86400")
        .send(buffer);
    },
  );

  // ── Biblioteca de imágenes de eventos ─────────────────────────────
  app.get("/guilds/:guildId/events/images", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const images = await listEventImages(params.guildId);
    // La biblioteca se pide cada vez que se abre el form: mandar cada imagen
    // como data URL (hasta ~14 MB cada una) era el gasto más grande de egress.
    // Va la ruta; los bytes los sirve `/public/.../events/images/:id` y el
    // navegador los cachea.
    return {
      ok: true,
      guildId: params.guildId,
      images: images.map((image) => ({
        createdAt: image.createdAt,
        id: image.id,
        name: image.name,
        url: eventLibraryImagePath(params.guildId as string, image.id),
      })),
    };
  });

  // Bytes de una imagen de la biblioteca (sin sesión: la usa la web para
  // mostrarla y para elegirla como portada).
  app.get(
    "/public/guilds/:guildId/events/images/:imageId",
    async (request, reply) => {
      const params = request.params as { guildId?: string; imageId?: string };
      if (!params.guildId || !params.imageId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }
      const image = await getEventImageData(params.guildId, params.imageId);
      if (!image) {
        return reply.code(404).send({ ok: false, error: "Not found" });
      }
      return reply
        .header("Content-Type", image.mimeType)
        .header("Cache-Control", "public, max-age=86400")
        .send(image.buffer);
    },
  );

  app.post("/guilds/:guildId/events/images", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "eventos"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as {
      dataUrl?: string;
      name?: string;
    };
    const dataUrl = body.dataUrl?.trim();
    if (!dataUrl || !dataUrl.startsWith("data:image/")) {
      return reply.code(400).send({
        ok: false,
        error: "La imagen debe ser un data URL de imagen válido",
      });
    }
    // Los 10MB del archivo que acepta la web son ~13,4MB en base64: el límite va
    // sobre el data URL, no sobre el archivo.
    if (dataUrl.length > 14_000_000) {
      return reply.code(400).send({
        ok: false,
        error: "La imagen es demasiado grande (máx. 10MB)",
      });
    }

    const image = await createEventImage({
      dataUrl,
      guildId: params.guildId,
      name: body.name?.trim() || undefined,
    });

    // Se devuelve también la ruta: quien la sube ya tiene los bytes en memoria,
    // pero la lista de la biblioteca usa rutas desde ahora.
    return {
      ok: true,
      guildId: params.guildId,
      image: {
        ...image,
        url: eventLibraryImagePath(params.guildId, image.id),
      },
    };
  });

  app.delete(
    "/guilds/:guildId/events/images/:imageId",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string; imageId?: string };
      if (!params.guildId || !params.imageId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "eventos"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const deleted = await deleteEventImage(params.guildId, params.imageId);
      return { ok: true, guildId: params.guildId, deleted };
    },
  );

  // Inscripción del usuario logueado a un evento (upsert).
  app.put(
    "/guilds/:guildId/events/:eventId/signups",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { eventId?: string; guildId?: string };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!isGuildMember(session, params.guildId)) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const event = await getEvent(params.guildId, params.eventId);
      if (!event) {
        return reply
          .code(404)
          .send({ ok: false, error: "Evento no encontrado" });
      }

      if (event.paused) {
        return reply.code(400).send({
          ok: false,
          error: "El evento está pausado.",
        });
      }
      if (event.pendingPublication) {
        return reply.code(400).send({
          ok: false,
          error:
            "El evento todavía no se publicó: las inscripciones abren cuando sale el aviso.",
        });
      }
      if (event.status !== "scheduled") {
        return reply.code(400).send({
          ok: false,
          error: "El evento no está abierto a inscripciones.",
        });
      }
      if (
        event.signupDeadline &&
        new Date(event.signupDeadline).getTime() < Date.now()
      ) {
        return reply.code(400).send({
          ok: false,
          error: "Las inscripciones están cerradas.",
        });
      }

      const user = session.user as {
        global_name?: string | null;
        id?: string;
        username?: string | null;
      };
      if (!user.id) {
        return reply.code(400).send({ ok: false, error: "Falta el usuario" });
      }

      const body = (request.body ?? {}) as {
        character?: string;
        note?: string;
        role?: string;
        spec?: string;
        status?: string;
        wowClass?: string;
      };

      const status = body.status ?? "tentative";
      if (!SIGNUP_STATUSES.includes(status as never)) {
        return reply.code(400).send({ ok: false, error: "Estado inválido" });
      }
      if (
        body.role &&
        !(await isValidEventRole(params.guildId, body.role, event.game))
      ) {
        return reply.code(400).send({ ok: false, error: "Rol inválido" });
      }

      // Guardamos el nick de servidor (o global_name/username como fallback)
      // para que el roster muestre cómo se llama la persona en Discord. De
      // paso usamos sus roles para aplicar el rol mínimo requerido (yes→bench).
      const member = await fetchGuildMemberRecord(params.guildId, user.id);
      const displayName =
        memberDisplayName(member) ??
        user.global_name ??
        user.username ??
        "Miembro";
      const effectiveStatus = applyRequiredRoleStatus(
        status,
        member,
        event.requiredRoleId,
      );
      // Personaje: si el cliente lo manda (aunque sea vacío) se guarda/olvida;
      // si no lo manda, el store hereda el último que usó el jugador.
      const characterInput =
        body.character === undefined ? undefined : body.character.trim();
      const signup = await upsertSignup({
        character: characterInput,
        eventId: params.eventId,
        guildId: params.guildId,
        note: body.note?.trim() || undefined,
        role: body.role?.trim() || undefined,
        spec: body.spec?.trim() || undefined,
        status: effectiveStatus,
        userId: user.id,
        username: displayName,
        wowClass: body.wowClass?.trim() || undefined,
      });

      // Si el evento está publicado en Discord, actualiza su embed (roster).
      await refreshEventAnnouncement(params.guildId, params.eventId);

      return { ok: true, guildId: params.guildId, signup };
    },
  );

  // Quita la propia inscripción.
  app.delete(
    "/guilds/:guildId/events/:eventId/signups/me",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { eventId?: string; guildId?: string };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      const user = session.user as { id?: string };
      if (!user.id) {
        return reply.code(400).send({ ok: false, error: "Falta el usuario" });
      }

      const deleted = await deleteSignup(
        params.guildId,
        params.eventId,
        user.id,
      );

      // Si el evento está publicado en Discord, actualiza su embed (roster).
      await refreshEventAnnouncement(params.guildId, params.eventId);

      return { ok: true, guildId: params.guildId, deleted };
    },
  );

  // Resetear la inscripción propia: borra la inscripción Y el personaje
  // recordado, así la próxima vez se anota desde cero (rol, clase/spec,
  // personaje). Es distinto de "quitar inscripción", que solo la borra.
  app.delete(
    "/guilds/:guildId/events/:eventId/signups/me/reset",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { eventId?: string; guildId?: string };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      const user = session.user as { id?: string };
      if (!user.id) {
        return reply.code(400).send({ ok: false, error: "Falta el usuario" });
      }

      await resetSignup(params.guildId, params.eventId, user.id);
      await refreshEventAnnouncement(params.guildId, params.eventId);

      return { ok: true, guildId: params.guildId, reset: true };
    },
  );

  // ── Aviso al miembro cuando el staff le toca la inscripción ────────
  // Etiquetas de estado del roster (espejo de SIGNUP_OPTIONS de la web).
  const SIGNUP_STATUS_LABELS: Record<string, string> = {
    bench: "🪑 Bench",
    late: "⏰ Llega tarde",
    no: "❌ No asisto",
    tentative: "❔ Tentativo",
    yes: "✅ Asisto",
  };

  // Datos mínimos de una inscripción para armar el aviso (sirve tanto para el
  // registro guardado como para los valores nuevos que manda la web).
  type SignupSnapshot = {
    character?: string | null;
    role?: string | null;
    spec?: string | null;
    status?: string | null;
    wowClass?: string | null;
  };

  const describeLabel = (value?: string | null): string => value || "—";

  const classSpecLabel = (
    wowClass?: string | null,
    spec?: string | null,
  ): string => {
    const parts = [wowClass, spec].filter((value) => Boolean(value));
    return parts.length > 0 ? parts.join(" · ") : "—";
  };

  // Manda un MD al miembro contando qué cambió el staff. Solo avisa si algo
  // cambió de verdad (así un "Guardar" sin tocar nada no molesta a nadie) y
  // devuelve el motivo cuando Discord no dejó entregarlo.
  async function sendStaffSignupDm(input: {
    event: HubEvent;
    next?: SignupSnapshot;
    previous?: SignupSnapshot;
    removed?: boolean;
    userId: string;
  }): Promise<{ error?: string; notified: boolean }> {
    const { event } = input;
    const config = await getGuildConfig(event.guildId);
    const roles = resolveEventRoles(config, event.game);

    const roleLabel = (key?: string | null): string => {
      if (!key) {
        return "Sin rol";
      }
      const found = roles.find((entry) => entry.key === key);
      // Solo el emoji unicode: los custom (`<:nombre:id>`) no se ven igual en
      // todos los clientes y ensucian el mensaje.
      const emoji = found?.emoji && !found.emojiId ? `${found.emoji} ` : "";
      return `${emoji}${found?.label ?? key}`;
    };
    const statusLabel = (status?: string | null): string =>
      status ? (SIGNUP_STATUS_LABELS[status] ?? status) : "—";

    const changes: string[] = [];
    if (input.previous && input.next) {
      const { next, previous } = input;
      if (previous.status !== next.status) {
        changes.push(
          `• **Estado:** ${statusLabel(previous.status)} → ${statusLabel(next.status)}`,
        );
      }
      if ((previous.role ?? "") !== (next.role ?? "")) {
        changes.push(
          `• **Rol:** ${roleLabel(previous.role)} → ${roleLabel(next.role)}`,
        );
      }
      if (
        (previous.wowClass ?? "") !== (next.wowClass ?? "") ||
        (previous.spec ?? "") !== (next.spec ?? "")
      ) {
        changes.push(
          `• **Clase / Spec:** ${classSpecLabel(previous.wowClass, previous.spec)} → ${classSpecLabel(next.wowClass, next.spec)}`,
        );
      }
      if ((previous.character ?? "") !== (next.character ?? "")) {
        changes.push(
          `• **Personaje:** ${describeLabel(previous.character)} → ${describeLabel(next.character)}`,
        );
      }
    }

    if (!input.removed && changes.length === 0) {
      // Nada cambió: no hay nada que avisar.
      return { notified: false };
    }

    const startsAtUnix = Math.floor(event.startsAt.getTime() / 1000);
    const blocks: string[] = [
      `**${event.title}**`,
      `🗓️ <t:${startsAtUnix}:F> · <t:${startsAtUnix}:R>`,
      "",
      input.removed
        ? "El staff quitó tu inscripción a este evento."
        : `**Cambios del staff**\n${changes.join("\n")}`,
    ];

    if (input.next) {
      blocks.push(
        "",
        "**Tu inscripción ahora**",
        `• **Estado:** ${statusLabel(input.next.status)}`,
        `• **Rol:** ${roleLabel(input.next.role)}`,
        `• **Clase / Spec:** ${classSpecLabel(input.next.wowClass, input.next.spec)}`,
        `• **Personaje:** ${describeLabel(input.next.character)}`,
      );
    }

    const webBase = env.FRONTEND_APP_URL?.trim().replace(/\/+$/, "");
    if (webBase) {
      blocks.push("", `[🌐 Ver los eventos en la web](${webBase}/#/eventos)`);
    }

    const result = await sendDirectMessage(input.userId, {
      embeds: [
        {
          color: 0x6aa8ff,
          description: blocks.join("\n"),
          footer: { text: "Bonafide Hub · Eventos" },
          title: input.removed
            ? "✏️ El staff quitó tu inscripción"
            : "✏️ El staff cambió tu inscripción",
        },
      ],
    });

    return result.ok
      ? { notified: true }
      : { error: result.error, notified: false };
  }

  // MD al que todavía no se anotó: no es un recordatorio de "falta poco" sino
  // uno de compromiso. Lo dispara el staff desde el control del roster, para
  // quien eligió a mano.
  async function sendSignupReminderDm(
    event: HubEvent,
    userId: string,
  ): Promise<{ error?: string; ok: boolean }> {
    const startsAtUnix = Math.floor(event.startsAt.getTime() / 1000);
    const blocks: string[] = [
      `**${event.title}**`,
      `🗓️ <t:${startsAtUnix}:F> · <t:${startsAtUnix}:R>`,
      "",
      "Todavía no te anotaste a este evento.",
      "",
      "Anotarte nos deja armar el roster con tiempo, saber con quiénes contamos y organizar grupos y bench antes de la noche. Sin tu respuesta el lugar queda libre y los oficiales tienen que decidir a ciegas.",
      "",
      "Anotarse a tiempo también habla de tu compromiso con el grupo: es la forma más simple de mostrar que contás con los demás.",
      "",
      "Si no te anotás, no podemos reservarte el puesto de esa noche; y si se repite, los oficiales pueden tomar medidas.",
    ];

    const webBase = env.FRONTEND_APP_URL?.trim().replace(/\/+$/, "");
    if (webBase) {
      blocks.push(
        "",
        `[🌐 Anotarme](${webBase}/#/eventos/${encodeURIComponent(event.id)})`,
      );
    }

    return sendDirectMessage(userId, {
      embeds: [
        {
          color: 0xffb454,
          description: blocks.join("\n"),
          footer: { text: "Bonafide Hub · Eventos" },
          title: "📋 Nos falta tu anotación",
        },
      ],
    });
  }

  // ── Edición manual de inscripciones por el staff ───────────────────
  // El staff con acceso al módulo de eventos puede corregir la inscripción de
  // CUALQUIER miembro: estado, rol, clase/spec, personaje y nota. Sirve para
  // arreglar anotaciones mal hechas sin tener que pedirle al jugador que lo
  // haga. No aplicamos el "rol mínimo" automático (yes sin rol → bench): es una
  // corrección manual y manda lo que decide el staff.
  app.put(
    "/guilds/:guildId/events/:eventId/signups/:userId",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        eventId?: string;
        guildId?: string;
        userId?: string;
      };
      if (!params.guildId || !params.eventId || !params.userId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "eventos"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const event = await getEvent(params.guildId, params.eventId);
      if (!event) {
        return reply
          .code(404)
          .send({ ok: false, error: "Evento no encontrado" });
      }

      const body = (request.body ?? {}) as {
        character?: string;
        note?: string;
        // Toggle de la web: avisar por MD al miembro de qué le cambiaron.
        notify?: boolean;
        role?: string;
        spec?: string;
        status?: string;
        wowClass?: string;
      };

      const status = body.status ?? "yes";
      if (!SIGNUP_STATUSES.includes(status as never)) {
        return reply.code(400).send({ ok: false, error: "Estado inválido" });
      }
      if (
        body.role &&
        !(await isValidEventRole(params.guildId, body.role, event.game))
      ) {
        return reply.code(400).send({ ok: false, error: "Rol inválido" });
      }

      // El nombre visible es el que ya tenía la inscripción (no lo pisamos con
      // el del staff) o, si es una inscripción nueva, el de Discord.
      const existing = event.signups.find(
        (signup) => signup.userId === params.userId,
      );
      let username = existing?.username;
      if (!username) {
        const member = await fetchGuildMemberRecord(
          params.guildId,
          params.userId,
        );
        username = memberDisplayName(member) ?? params.userId;
      }

      const characterInput =
        body.character === undefined ? undefined : body.character.trim();
      const signup = await upsertSignup({
        character: characterInput,
        eventId: params.eventId,
        guildId: params.guildId,
        note: body.note?.trim() || undefined,
        role: body.role?.trim() || undefined,
        spec: body.spec?.trim() || undefined,
        status,
        userId: params.userId,
        username,
        wowClass: body.wowClass?.trim() || undefined,
      });

      // Si el evento está publicado en Discord, actualiza su embed (roster).
      await refreshEventAnnouncement(params.guildId, params.eventId);

      // Aviso opcional al miembro. Va DESPUÉS de guardar (y de refrescar el
      // embed): si Discord falla, la corrección igual quedó hecha y la web
      // muestra el motivo del aviso fallido.
      let notified = false;
      let notifyError: string | undefined;
      if (body.notify) {
        const result = await sendStaffSignupDm({
          event,
          next: {
            character: signup.character,
            role: signup.role,
            spec: signup.spec,
            status: signup.status,
            wowClass: signup.wowClass,
          },
          previous: existing,
          userId: params.userId,
        });
        notified = result.notified;
        notifyError = result.error;
      }

      await logAdminAction(session, params.guildId, "event:signup-edit", {
        details: `Inscripción editada a mano: ${username} (${status})${notified ? " + aviso por MD" : ""}`,
        targetId: params.userId,
        targetType: "event-signup",
      });

      return {
        ok: true,
        guildId: params.guildId,
        notified,
        notifyError,
        signup,
      };
    },
  );

  // El staff quita la inscripción de otro miembro.
  app.delete(
    "/guilds/:guildId/events/:eventId/signups/:userId",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        eventId?: string;
        guildId?: string;
        userId?: string;
      };
      if (!params.guildId || !params.eventId || !params.userId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "eventos"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      // `?notify=1` = avisar por MD al miembro (toggle de la web). Se lee el
      // evento ANTES de borrar para saber a quién y qué avisar.
      const query = request.query as { notify?: string };
      const shouldNotify = query.notify === "1" || query.notify === "true";
      const event = await getEvent(params.guildId, params.eventId);
      if (!event) {
        return reply
          .code(404)
          .send({ ok: false, error: "Evento no encontrado" });
      }
      const existing = event.signups.find(
        (signup) => signup.userId === params.userId,
      );

      const deleted = await deleteSignup(
        params.guildId,
        params.eventId,
        params.userId,
      );
      await refreshEventAnnouncement(params.guildId, params.eventId);

      let notified = false;
      let notifyError: string | undefined;
      if (shouldNotify && existing) {
        const result = await sendStaffSignupDm({
          event,
          removed: true,
          previous: existing,
          userId: params.userId,
        });
        notified = result.notified;
        notifyError = result.error;
      }

      await logAdminAction(session, params.guildId, "event:signup-remove", {
        details: `Inscripción quitada a mano: ${existing?.username ?? (await memberLogLabel(params.guildId, params.userId))}${notified ? " + aviso por MD" : ""}`,
        targetId: params.userId,
        targetType: "event-signup",
      });

      return {
        ok: true,
        guildId: params.guildId,
        deleted,
        notified,
        notifyError,
      };
    },
  );

  // Recordatorio por MD a los que todavía no se anotaron. El staff elige a mano
  // desde el control del roster (no se manda a todos de una: es un mensaje
  // firme y personal, no una notificación masiva).
  app.post(
    "/guilds/:guildId/events/:eventId/remind",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { eventId?: string; guildId?: string };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "eventos"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const event = await getEvent(params.guildId, params.eventId);
      if (!event) {
        return reply
          .code(404)
          .send({ ok: false, error: "Evento no encontrado" });
      }
      if (event.status !== "scheduled") {
        return reply
          .code(400)
          .send({ ok: false, error: "El evento ya no está programado." });
      }
      if (
        event.signupDeadline &&
        event.signupDeadline.getTime() < Date.now()
      ) {
        return reply
          .code(400)
          .send({ ok: false, error: "Ya cerró la inscripción." });
      }

      const body = (request.body ?? {}) as { userIds?: unknown };
      const userIds = Array.isArray(body.userIds)
        ? [
            ...new Set(
              body.userIds.filter(
                (id): id is string => typeof id === "string" && id.length > 0,
              ),
            ),
          ]
        : [];
      if (userIds.length === 0) {
        return reply
          .code(400)
          .send({ ok: false, error: "No elegiste a quién avisarle." });
      }
      // Tope por pedido: el MD es uno por miembro y Discord castiga las ráfagas.
      const MAX_REMINDERS = 25;
      if (userIds.length > MAX_REMINDERS) {
        return reply.code(400).send({
          ok: false,
          error: `Máximo ${MAX_REMINDERS} recordatorios por vez.`,
        });
      }

      const failed: Array<{ error: string; userId: string }> = [];
      let sent = 0;
      for (const userId of userIds) {
        const result = await sendSignupReminderDm(event, userId);
        if (result.ok) {
          sent += 1;
        } else {
          failed.push({ error: result.error ?? "Error desconocido", userId });
        }
      }

      if (sent > 0) {
        await logAdminAction(session, params.guildId, "event:signup-remind", {
          details: `Recordatorio de anotarse a "${event.title}": ${sent} MD${failed.length > 0 ? ` (${failed.length} sin entregar)` : ""}`,
          targetId: params.eventId,
          targetType: "event",
        });
      }

      return { ok: true, guildId: params.guildId, failed, sent };
    },
  );

  // ── Inscripciones desde Discord (bot) ──────────────────────────────
  // El bot llama estos endpoints internos (x-bot-token) cuando un miembro
  // toca los botones del embed del evento. Reutilizan la misma lógica que
  // la web y refrescan el aviso publicado en Discord.

  app.get("/internal/guilds/:guildId/events/specs", async (request, reply) => {
    if (!env.BOT_API_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "BOT_API_TOKEN is not configured",
      });
    }
    if (!isAuthorizedBotRequest(request)) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }
    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }
    // `?game=` es el juego del evento que el bot está anotando: define los
    // roles del asistente y el catálogo de clases/specs.
    const query = request.query as { game?: string };
    const config = await getGuildConfig(params.guildId);
    const game = resolveGameKey(config, query.game);
    if (!game) {
      return reply
        .code(400)
        .send({ ok: false, error: "Tipo de evento inválido" });
    }
    const specs = await listRaidSpecs(params.guildId, game);
    // El bot arma el asistente de inscripción con esto: roles del juego del
    // evento y etiquetas de los ejes del catálogo.
    return {
      ok: true,
      guildId: params.guildId,
      classLabel: config.eventClassLabel ?? "Clase",
      game,
      roles: await resolveEventRolesFor(params.guildId, game, config),
      specLabel: config.eventSpecLabel ?? "Spec",
      specs,
    };
  });

  // El bot necesita el evento (con sus signups) para decidir si abre el
  // asistente de rol/spec o aplica el estado directo.
  app.get(
    "/internal/guilds/:guildId/events/:eventId",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }
      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }
      const params = request.params as { eventId?: string; guildId?: string };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }
      const event = await getEvent(params.guildId, params.eventId);
      if (!event) {
        return reply
          .code(404)
          .send({ ok: false, error: "Evento no encontrado" });
      }
      // Con `?userId=` el bot recibe además lo que ya sabemos del jugador:
      // personaje recordado (y su clase) y la clase/spec/rol con los que se
      // anotó la última vez, así no se los vuelve a preguntar en cada evento y
      // sólo los pide cuando cambia de clase.
      const query = request.query as { userId?: string };
      const profile = query.userId
        ? await getEventPlayerProfile(
            params.guildId,
            query.userId,
            event.game,
          )
        : {};
      return {
        ok: true,
        guildId: params.guildId,
        event: {
          ...event,
          playerCharacter: profile.character ?? null,
          playerCharacterClass: profile.wowClass ?? null,
          playerClass: profile.wowClass ?? null,
          playerRole: profile.role ?? null,
          playerSpec: profile.spec ?? null,
        },
      };
    },
  );

  // Control de asistencia (lo consume el bot periódicamente): eventos que ya
  // tienen un recordatorio por enviar (con las horas vencidas) y eventos
  // completados con informe de "no se anotaron" pendiente.
  app.get(
    "/internal/guilds/:guildId/events/control",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }
      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }
      const params = request.params as { guildId?: string };
      if (!params.guildId) {
        return reply.code(400).send({ ok: false, error: "Missing guildId" });
      }
      const [reminders, reports, config, mappings] = await Promise.all([
        listReminderDueEvents(params.guildId),
        listReportPendingEvents(params.guildId),
        getGuildConfig(params.guildId),
        listGuildMappings(params.guildId),
      ]);
      const rankRoles = resolveRosterRankRoles(mappings, config);
      // El bench del roster lo decide el API: el bot solo lo usa. Solo aplica a
      // los eventos del juego del roster (WoW).
      const withBench = <T extends { game?: string }>(event: T) => ({
        ...event,
        benchRoleId: benchRoleForGame(event.game, rankRoles.bench),
      });
      // La portada del evento es una data URL (hasta ~1 MB en base64) y el bot
      // no la usa: este endpoint se pide cada minuto, así que mandarla era
      // egress puro.
      const forBot = <T extends { game?: string; imageUrl?: string }>(
        event: T,
      ) => {
        const { imageUrl: _imageUrl, ...rest } = withBench(event);
        void _imageUrl;
        return rest;
      };
      return {
        ok: true,
        guildId: params.guildId,
        reports: reports.map(forBot),
        reminders: reminders.map((item) => ({
          ...item,
          event: forBot(item.event),
        })),
        // A dónde va el informe de asistencia (se configura en el panel): un
        // canal de texto, sin menciones.
        report: {
          channelId: config.eventReportChannelId,
        },
      };
    },
  );

  // El bot avisa que ya envió los recordatorios indicados (horas) del evento.
  app.post(
    "/internal/guilds/:guildId/events/:eventId/reminders-sent",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }
      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }
      const params = request.params as { eventId?: string; guildId?: string };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }
      const body = (request.body ?? {}) as {
        hours?: number[];
        messageIds?: string[];
      };
      const messageIds = Array.isArray(body.messageIds)
        ? body.messageIds.filter(
            (id): id is string => typeof id === "string" && id.length > 0,
          )
        : [];
      const event = await markEventRemindersSent(
        params.guildId,
        params.eventId,
        normalizeReminderHours(body.hours),
        messageIds,
      );
      if (!event) {
        return reply
          .code(404)
          .send({ ok: false, error: "Evento no encontrado" });
      }
      return { ok: true, guildId: params.guildId, event };
    },
  );

  // El bot avisa que ya envió el informe de asistencia del evento completado.
  app.post(
    "/internal/guilds/:guildId/events/:eventId/report-sent",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }
      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }
      const params = request.params as { eventId?: string; guildId?: string };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }
      const event = await markEventReportSent(params.guildId, params.eventId);
      if (!event) {
        return reply
          .code(404)
          .send({ ok: false, error: "Evento no encontrado" });
      }
      return { ok: true, guildId: params.guildId, event };
    },
  );

  app.put(
    "/internal/guilds/:guildId/events/:eventId/signups",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }
      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }
      const params = request.params as { eventId?: string; guildId?: string };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }
      const body = (request.body ?? {}) as {
        character?: string;
        role?: string;
        spec?: string;
        status?: string;
        userId?: string;
        username?: string;
        wowClass?: string;
      };
      if (!body.userId || !body.username?.trim()) {
        return reply.code(400).send({ ok: false, error: "Falta el usuario" });
      }

      const event = await getEvent(params.guildId, params.eventId);
      if (!event) {
        return reply
          .code(404)
          .send({ ok: false, error: "Evento no encontrado" });
      }
      if (event.paused) {
        return reply.code(400).send({
          ok: false,
          error: "El evento está pausado.",
        });
      }
      if (event.pendingPublication) {
        return reply.code(400).send({
          ok: false,
          error:
            "El evento todavía no se publicó: las inscripciones abren cuando sale el aviso.",
        });
      }
      if (event.status !== "scheduled") {
        return reply.code(400).send({
          ok: false,
          error: "El evento no está abierto a inscripciones.",
        });
      }
      if (
        event.signupDeadline &&
        new Date(event.signupDeadline).getTime() < Date.now()
      ) {
        return reply.code(400).send({
          ok: false,
          error: "Las inscripciones están cerradas.",
        });
      }

      const status = body.status ?? "yes";
      if (!SIGNUP_STATUSES.includes(status as never)) {
        return reply.code(400).send({ ok: false, error: "Estado inválido" });
      }
      if (
        body.role &&
        !(await isValidEventRole(params.guildId, body.role, event.game))
      ) {
        return reply.code(400).send({ ok: false, error: "Rol inválido" });
      }

      // Aplicamos el rol mínimo requerido del evento (yes sin rol → bench).
      const member = await fetchGuildMemberRecord(params.guildId, body.userId);
      const effectiveStatus = applyRequiredRoleStatus(
        status,
        member,
        event.requiredRoleId,
      );

      const characterInput =
        body.character === undefined ? undefined : body.character.trim();
      const signup = await upsertSignup({
        character: characterInput,
        eventId: params.eventId,
        guildId: params.guildId,
        role: body.role?.trim() || undefined,
        spec: body.spec?.trim() || undefined,
        status: effectiveStatus,
        userId: body.userId,
        username: body.username.trim(),
        wowClass: body.wowClass?.trim() || undefined,
      });

      await refreshEventAnnouncement(params.guildId, params.eventId);
      return { ok: true, guildId: params.guildId, signup };
    },
  );

  app.delete(
    "/internal/guilds/:guildId/events/:eventId/signups",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }
      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }
      const params = request.params as { eventId?: string; guildId?: string };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }
      const body = (request.body ?? {}) as { userId?: string };
      if (!body.userId) {
        return reply.code(400).send({ ok: false, error: "Falta el usuario" });
      }

      const deleted = await deleteSignup(
        params.guildId,
        params.eventId,
        body.userId,
      );
      await refreshEventAnnouncement(params.guildId, params.eventId);
      return { ok: true, guildId: params.guildId, deleted };
    },
  );

  // Resetear la inscripción de un miembro (botones del embed de Discord):
  // borra la inscripción + el personaje recordado.
  app.delete(
    "/internal/guilds/:guildId/events/:eventId/signups/reset",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }
      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }
      const params = request.params as { eventId?: string; guildId?: string };
      if (!params.guildId || !params.eventId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }
      const body = (request.body ?? {}) as { userId?: string };
      if (!body.userId) {
        return reply.code(400).send({ ok: false, error: "Falta el usuario" });
      }

      await resetSignup(params.guildId, params.eventId, body.userId);
      await refreshEventAnnouncement(params.guildId, params.eventId);
      return { ok: true, guildId: params.guildId, reset: true };
    },
  );

  // Registro de posesión de cartas raras (alimentado por `kv` del bot).
  // Lectura pública para miembros.
  app.get("/guilds/:guildId/karuta/cards", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const cards = await listOwnedKarutaCards(params.guildId);
    // Refresco "lazy": cachea el arte que falte (el próximo poll ya lo muestra
    // servido por nosotros y no roto por la URL vencida de Discord).
    void refreshStaleKarutaCardImages(cards);
    const cachedCardIds = await listCachedKarutaCardIds(
      cards.map((card) => card.id),
    );

    return {
      ok: true,
      guildId: params.guildId,
      cards: withCachedCardImageUrls(cards, cachedCardIds),
    };
  });

  // Arte de una carta servido por el API (sin sesión): son los bytes que
  // cacheamos, así el navegador no depende del CDN de Discord.
  app.get(
    "/public/guilds/:guildId/karuta/cards/:cardId/image",
    async (request, reply) => {
      const params = request.params as { cardId?: string; guildId?: string };
      if (!params.guildId || !params.cardId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }
      const image = await getKarutaCardImage(params.guildId, params.cardId);
      if (!image) {
        return reply.code(404).send({ ok: false, error: "Not found" });
      }
      return reply
        .header("Content-Type", image.mimeType)
        .header("Cache-Control", "public, max-age=3600")
        .send(image.data);
    },
  );

  // Quitar manualmente una carta del registro (admin/owner). Red de seguridad
  // cuando el bot no puede deducir un burn/trade automáticamente.
  app.delete(
    "/guilds/:guildId/karuta/cards/:cardId",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        cardId?: string;
        guildId?: string;
      };
      if (!params.guildId || !params.cardId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "config"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const deleted = await deleteKarutaCard(params.guildId, params.cardId);

      await logAdminAction(session, params.guildId, "karuta-card:delete", {
        details: "Carta de Karuta eliminada del registro de posesión.",
        targetId: params.cardId,
        targetType: "karuta-card",
      });

      return { ok: true, guildId: params.guildId, deleted };
    },
  );

  // Upsert de posesión desde el bot (kv → "Owned by X"). Una carta (code)
  // tiene un único dueño actual.
  app.post("/internal/guilds/:guildId/karuta/cards", async (request, reply) => {
    if (!env.BOT_API_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "BOT_API_TOKEN is not configured",
      });
    }

    if (!isAuthorizedBotRequest(request)) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    const body = (request.body ?? {}) as {
      cardName?: string;
      code?: string;
      edition?: number;
      imageUrl?: string;
      ownerUserId?: string;
      ownerUsername?: string;
      printNumber?: number;
      series?: string;
      wishlistCount?: number;
    };

    if (!body.code) {
      return reply.code(400).send({ ok: false, error: "Missing code" });
    }

    const card = await upsertKarutaCard({
      cardName: body.cardName,
      code: body.code,
      edition: body.edition,
      guildId: params.guildId,
      imageUrl: body.imageUrl,
      ownerUserId: body.ownerUserId,
      ownerUsername: body.ownerUsername,
      printNumber: body.printNumber,
      series: body.series,
      wishlistCount: body.wishlistCount,
    });

    // Cacheamos el arte en segundo plano: así la carta deja de depender de la
    // URL firmada de Discord (que vence y la hacía "desaparecer").
    if (card.imageUrl) {
      void cacheKarutaCardImage(params.guildId, card.id, card.imageUrl);
    }

    return {
      ok: true,
      guildId: params.guildId,
      card,
    };
  });

  // Baja por burn desde el bot (kb → "The card has been burned.").
  // Best-effort: kb no muestra el code, se matchea por dueño (+nombre si hay).
  app.post(
    "/internal/guilds/:guildId/karuta/cards/burn",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }

      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string };
      if (!params.guildId) {
        return reply.code(400).send({ ok: false, error: "Missing guildId" });
      }

      const body = (request.body ?? {}) as {
        cardName?: string;
        ownerUsername?: string;
      };

      const card = await burnKarutaCard({
        cardName: body.cardName,
        guildId: params.guildId,
        ownerUsername: body.ownerUsername,
      });

      return {
        ok: true,
        guildId: params.guildId,
        burned: card !== null,
        card,
      };
    },
  );

  // Grab de una carta ya registrada (mensaje "@X took the <name> card `<code>`!").
  // Si el code está en la colección, transfiere la posesión al grabber.
  app.post("/internal/guilds/:guildId/karuta/grabs", async (request, reply) => {
    if (!env.BOT_API_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "BOT_API_TOKEN is not configured",
      });
    }

    if (!isAuthorizedBotRequest(request)) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    const body = (request.body ?? {}) as {
      cardName?: string;
      code?: string;
      grabberUserId?: string;
      grabberUsername?: string;
      sourceMessageId?: string;
      wishlistCount?: number;
    };

    if (!body.code) {
      return reply.code(400).send({ ok: false, error: "Missing code" });
    }
    if (!body.sourceMessageId) {
      return reply
        .code(400)
        .send({ ok: false, error: "Missing sourceMessageId" });
    }

    const result = await processKarutaGrab({
      code: body.code,
      grabberUserId: body.grabberUserId,
      grabberUsername: body.grabberUsername,
      guildId: params.guildId,
      wishlistCount: body.wishlistCount,
    });

    return {
      ok: true,
      guildId: params.guildId,
      processed: result.processed,
    };
  });

  // Transferencia aceptada (kg): cambia el dueño de una carta registrada.
  app.post(
    "/internal/guilds/:guildId/karuta/transfers",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }

      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string };
      if (!params.guildId) {
        return reply.code(400).send({ ok: false, error: "Missing guildId" });
      }

      const body = (request.body ?? {}) as {
        code?: string;
        toUserId?: string;
        toUsername?: string;
      };

      if (!body.code) {
        return reply.code(400).send({ ok: false, error: "Missing code" });
      }

      const result = await processKarutaTransfer({
        code: body.code,
        guildId: params.guildId,
        toUserId: body.toUserId,
        toUsername: body.toUsername,
      });

      return {
        ok: true,
        guildId: params.guildId,
        processed: result.processed,
      };
    },
  );

  // ── Wishlists conocidas (♡ de Card Companion) ─────────────────────
  // El bot manda los avisos de Card Companion y después consulta acá cuando
  // alguien mira (`kv`) o agarra (`k`) una carta: Karuta no muestra la
  // wishlist en kv, así que sin esta memoria el criterio de wishlist solo
  // valía durante los minutos siguientes al drop.
  app.post(
    "/internal/guilds/:guildId/karuta/wishlists",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }

      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string };
      if (!params.guildId) {
        return reply.code(400).send({ ok: false, error: "Missing guildId" });
      }

      const body = (request.body ?? {}) as {
        items?: Array<{
          displayName?: string;
          nameKey?: string;
          series?: string;
          wishlistCount?: number;
        }>;
      };

      const items = (body.items ?? [])
        .map((item) => ({
          displayName: String(item.displayName ?? "").trim(),
          nameKey: String(item.nameKey ?? "").trim(),
          series: item.series ? String(item.series).trim() : undefined,
          wishlistCount: Number(item.wishlistCount ?? 0),
        }))
        .filter((item) => item.nameKey && item.displayName);

      const saved = await upsertKarutaWishlists(params.guildId, items);

      return { ok: true, guildId: params.guildId, saved };
    },
  );

  // `?names=` = claves normalizadas separadas por coma (lo que el bot busca).
  app.get(
    "/internal/guilds/:guildId/karuta/wishlists",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }

      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string };
      if (!params.guildId) {
        return reply.code(400).send({ ok: false, error: "Missing guildId" });
      }

      const query = request.query as { names?: string };
      const names = (query.names ?? "")
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean);

      const wishlists = await listKarutaWishlists(params.guildId, names);

      return { ok: true, guildId: params.guildId, wishlists };
    },
  );

  // Álbum de Karuta (ka): el bot lo sube cuando alguien ve su colección.
  app.post(
    "/internal/guilds/:guildId/karuta/albums",
    async (request, reply) => {
      if (!env.BOT_API_TOKEN) {
        return reply.code(503).send({
          ok: false,
          error: "BOT_API_TOKEN is not configured",
        });
      }

      if (!isAuthorizedBotRequest(request)) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string };
      if (!params.guildId) {
        return reply.code(400).send({ ok: false, error: "Missing guildId" });
      }

      const body = (request.body ?? {}) as {
        albumName?: string;
        background?: string;
        channelId?: string;
        imageUrl?: string;
        messageId?: string;
        ownerUserId?: string;
        ownerUsername?: string;
        page?: number;
        totalPages?: number;
      };

      if (!body.albumName) {
        return reply.code(400).send({ ok: false, error: "Missing albumName" });
      }

      const album = await upsertKarutaAlbum({
        albumName: body.albumName,
        background: body.background,
        channelId: body.channelId,
        guildId: params.guildId,
        imageUrl: body.imageUrl,
        messageId: body.messageId,
        ownerUserId: body.ownerUserId,
        ownerUsername: body.ownerUsername,
        page: body.page,
        totalPages: body.totalPages,
      });

      // Cacheamos los bytes de la página en segundo plano: así la imagen deja
      // de depender de la URL firmada de Discord (que vence). Respondemos ya
      // para no hacer esperar al bot (tiene timeout de 4s).
      if (album.imageUrl) {
        void cacheKarutaAlbumPageImage(
          params.guildId,
          album.id,
          album.page ?? 1,
          album.imageUrl,
        );
      }

      return { ok: true, guildId: params.guildId, album };
    },
  );

  // Listado de álbumes (ka) para la sección Colección. Lectura para miembros.
  app.get("/guilds/:guildId/karuta/albums", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const albums = await listKarutaAlbums(params.guildId);
    // Refresco "lazy": cachea/re-firma las páginas que todavía falten. La
    // respuesta ya sale con las URLs propias de las páginas cacheadas.
    void refreshStaleKarutaAlbumImages(albums);
    const cachedPages = await listCachedKarutaAlbumPages(
      albums.map((album) => album.id),
    );

    return {
      ok: true,
      guildId: params.guildId,
      albums: withCachedAlbumImageUrls(albums, cachedPages),
    };
  });

  // Imagen de una página de álbum servida por el API (sin sesión): son los
  // bytes que cacheamos, así el navegador no depende del CDN de Discord.
  app.get(
    "/public/guilds/:guildId/karuta/albums/:albumId/pages/:page/image",
    async (request, reply) => {
      const params = request.params as {
        albumId?: string;
        guildId?: string;
        page?: string;
      };
      const page = Number.parseInt(params.page ?? "", 10);
      if (!params.guildId || !params.albumId || !Number.isFinite(page)) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }
      const image = await getKarutaAlbumPageImage(
        params.guildId,
        params.albumId,
        page,
      );
      if (!image) {
        return reply.code(404).send({ ok: false, error: "Not found" });
      }
      // Cache corto: la página puede actualizarse (se agregan cartas) y no
      // queremos que el navegador muestre una versión vieja por mucho tiempo.
      return reply
        .header("Content-Type", image.mimeType)
        .header("Cache-Control", "public, max-age=3600")
        .send(image.data);
    },
  );

  // Borrar un álbum de la Colección (admin/owner). Red para quitar entradas
  // incorrectas.
  app.delete(
    "/guilds/:guildId/karuta/albums/:albumId",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        albumId?: string;
        guildId?: string;
      };
      if (!params.guildId || !params.albumId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "config"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const deleted = await deleteKarutaAlbum(params.guildId, params.albumId);

      await logAdminAction(session, params.guildId, "karuta-album:delete", {
        details: "Álbum de Karuta eliminado de la Colección.",
        targetId: params.albumId,
        targetType: "karuta-album",
      });

      return { ok: true, guildId: params.guildId, deleted };
    },
  );

  app.get("/guilds/:guildId/config", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const config = await getGuildConfig(params.guildId);

    return {
      ok: true,
      guildId: params.guildId,
      config,
    };
  });

  // Qué módulos del panel Admin puede usar el usuario logueado: el owner
  // tiene acceso total; el staff solo los módulos de sus roles.
  app.get("/guilds/:guildId/admin-access", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    if (canManageGuild(session, params.guildId)) {
      return {
        ok: true,
        guildId: params.guildId,
        owner: true,
        modules: [],
      };
    }

    const roles = await fetchMemberRoles(params.guildId, session.user.id);
    if (!roles) {
      return {
        ok: true,
        guildId: params.guildId,
        owner: false,
        modules: [],
      };
    }

    const config = await getGuildConfig(params.guildId);
    const modules = new Set<string>();
    for (const rule of config.adminRoleModules ?? []) {
      if (roles.includes(rule.roleId)) {
        for (const module of rule.modules) {
          modules.add(module);
        }
      }
    }

    return {
      ok: true,
      guildId: params.guildId,
      owner: false,
      modules: [...modules],
    };
  });

  app.get("/guilds/:guildId/audit-logs", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    // El registro es readonly y solo lo puede ver el owner de la guild.
    if (!isGuildOwner(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    // 100 entradas (el máximo del store): con el detalle campo por campo,
    // más historial es más útil que menos.
    const logs = await listAuditLogEntries(params.guildId, 100);

    // Los registros viejos guardaron ids crudos ("Rango de 2312512311: Activo")
    // porque en su momento no se pudo resolver el nombre. Se traduce al leer, que
    // es donde se muestra, así el historial ya cargado también queda legible; los
    // que ya tienen nombre no se tocan. La lista de miembros está cacheada.
    const members = await fetchAllGuildMembers(params.guildId).catch(() => []);
    const nameById = new Map<string, string>();
    for (const member of members) {
      const userId = member.user?.id;
      const name = memberLogName(member);
      if (userId && name) {
        nameById.set(userId, name);
      }
    }

    return {
      ok: true,
      guildId: params.guildId,
      logs: logs.map((entry) => ({
        ...entry,
        actorName:
          entry.actorName ??
          (entry.actorUserId ? (nameById.get(entry.actorUserId) ?? null) : null),
        details:
          entry.details && entry.targetId
            ? entry.details
                .split(entry.targetId)
                .join(nameById.get(entry.targetId) ?? entry.targetId)
            : entry.details,
      })),
    };
  });

  app.patch("/guilds/:guildId/config", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "config"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    // Campos reservados al owner: el staff no puede tocar módulos,
    // destinatario de sugerencias ni los permisos de staff.
    const isOwner = isGuildOwner(session, params.guildId);
    const body = request.body as Partial<GuildConfig>;
    const allowedBody: GuildConfig = {};

    if (body.logsWatchGuild !== undefined) {
      allowedBody.logsWatchGuild = body.logsWatchGuild;
    }

    if (body.logsWatchEnabled !== undefined) {
      allowedBody.logsWatchEnabled = body.logsWatchEnabled;
    }

    if (body.logsWatchRegion !== undefined) {
      allowedBody.logsWatchRegion = body.logsWatchRegion;
    }

    if (body.logsWatchServer !== undefined) {
      allowedBody.logsWatchServer = body.logsWatchServer;
    }

    if (body.logsChannelId !== undefined) {
      allowedBody.logsChannelId = body.logsChannelId;
    }

    if (body.karutaChannelId !== undefined) {
      allowedBody.karutaChannelId = body.karutaChannelId;
    }

    if (body.karutaWatchEnabled !== undefined) {
      allowedBody.karutaWatchEnabled = body.karutaWatchEnabled;
    }

    if (body.karutaRarePrintMax !== undefined) {
      allowedBody.karutaRarePrintMax = body.karutaRarePrintMax;
    }

    if (body.karutaRareWishlistMin !== undefined) {
      allowedBody.karutaRareWishlistMin = body.karutaRareWishlistMin;
    }

    if (body.karutaSuperRarePrintMax !== undefined) {
      allowedBody.karutaSuperRarePrintMax = body.karutaSuperRarePrintMax;
    }

    if (body.karutaSuperRareWishlistMin !== undefined) {
      allowedBody.karutaSuperRareWishlistMin = body.karutaSuperRareWishlistMin;
    }

    if (body.karutaUltraRarePrintMax !== undefined) {
      allowedBody.karutaUltraRarePrintMax = body.karutaUltraRarePrintMax;
    }

    if (body.karutaUltraRareWishlistMin !== undefined) {
      allowedBody.karutaUltraRareWishlistMin = body.karutaUltraRareWishlistMin;
    }

    if (body.dailyMessagesChannelId !== undefined) {
      allowedBody.dailyMessagesChannelId = body.dailyMessagesChannelId;
    }

    if (body.dailyMessagesEnabled !== undefined) {
      allowedBody.dailyMessagesEnabled = body.dailyMessagesEnabled;
    }

    if (body.dailyMessagesMinMinutes !== undefined) {
      allowedBody.dailyMessagesMinMinutes = body.dailyMessagesMinMinutes;
    }

    if (body.dailyMessagesMaxMinutes !== undefined) {
      allowedBody.dailyMessagesMaxMinutes = body.dailyMessagesMaxMinutes;
    }

    if (body.memberLogChannelId !== undefined) {
      allowedBody.memberLogChannelId = body.memberLogChannelId;
    }

    if (body.dynamicVoiceCreateChannelId !== undefined) {
      allowedBody.dynamicVoiceCreateChannelId =
        body.dynamicVoiceCreateChannelId;
    }

    if (body.dynamicVoiceCategoryId !== undefined) {
      allowedBody.dynamicVoiceCategoryId = body.dynamicVoiceCategoryId;
    }

    if (body.defaultRoleId !== undefined) {
      allowedBody.defaultRoleId = body.defaultRoleId;
    }

    if (isOwner && body.enabledModules !== undefined) {
      allowedBody.enabledModules = body.enabledModules;
    }

    if (body.eventGames !== undefined) {
      allowedBody.eventGames = body.eventGames;
    }

    if (body.eventRoles !== undefined) {
      allowedBody.eventRoles = body.eventRoles;
    }

    // Informe de asistencia: lo configura quien maneja eventos. Al ser un
    // select, la web manda "" para limpiar (no puede mandar undefined, que
    // JSON descarta), así que acá se traduce a undefined para que el guardado
    // efectivamente borre el valor.
    if (body.eventReportChannelId !== undefined) {
      allowedBody.eventReportChannelId = body.eventReportChannelId || undefined;
    }

    if (body.eventReportRoleId !== undefined) {
      allowedBody.eventReportRoleId = body.eventReportRoleId || undefined;
    }

    if (body.musicEnabled !== undefined) {
      allowedBody.musicEnabled = body.musicEnabled;
    }

    if (body.musicRoleIds !== undefined) {
      allowedBody.musicRoleIds = body.musicRoleIds;
    }

    if (body.bannedVoiceRoleIds !== undefined) {
      allowedBody.bannedVoiceRoleIds = body.bannedVoiceRoleIds;
    }

    if (body.jailedVoiceRoleIds !== undefined) {
      allowedBody.jailedVoiceRoleIds = body.jailedVoiceRoleIds;
    }

    if (isOwner && body.suggestionsDmTiers !== undefined) {
      allowedBody.suggestionsDmTiers = body.suggestionsDmTiers;
    }

    if (isOwner && body.adminRoleModules !== undefined) {
      allowedBody.adminRoleModules = body.adminRoleModules;
    }

    // Config previa para poder detallar el cambio en el registro de auditoría.
    const previousConfig = await getGuildConfig(params.guildId);
    const config = await upsertGuildConfig(params.guildId, allowedBody);

    // Si cambió algo que se ve en los avisos de Discord (roles de
    // inscripción de los juegos), re-renderizamos los avisos de los próximos
    // eventos publicados.
    if (
      allowedBody.eventGames !== undefined ||
      allowedBody.eventRoles !== undefined
    ) {
      refreshUpcomingAnnouncements(params.guildId);
    }

    // Detalle campo por campo: canal, umbral y lista que cambiaron, con los
    // permisos de staff nombre por nombre. Si no cambió nada (el panel manda
    // la config entera al guardar) no se registra: sería una entrada vacía.
    const configDetails = describeGuildConfigChanges(
      previousConfig,
      config,
      await fetchAuditNames(params.guildId, { withUsers: true }),
      STAFF_TIER_MODULES,
    );

    if (configDetails) {
      await logAdminAction(session, params.guildId, "update:guild-config", {
        details: configDetails,
      });
    }

    return {
      ok: true,
      guildId: params.guildId,
      config,
    };
  });

  // Sugerencias del hub: llegan como DM al staff según los rangos configurados.
  app.post("/guilds/:guildId/suggestions", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!isGuildMember(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as { text?: unknown; title?: unknown };
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!title || !text) {
      return reply.code(400).send({
        ok: false,
        error: "Título y texto son obligatorios.",
      });
    }
    if (title.length > 120 || text.length > 2000) {
      return reply.code(400).send({
        ok: false,
        error:
          "El título no puede pasar de 120 caracteres ni el texto de 2000.",
      });
    }

    if (!env.DISCORD_BOT_TOKEN) {
      return reply.code(503).send({
        ok: false,
        error: "DISCORD_BOT_TOKEN is not configured",
      });
    }

    const config = await getGuildConfig(params.guildId);

    // Destinatarios: únicamente los rangos tildados.
    const recipients = new Set<string>();
    const tiers = config.suggestionsDmTiers ?? [];
    if (tiers.length > 0) {
      const needOwner = tiers.includes("owner");
      const staffTiers = tiers.filter(
        (tier): tier is "admin" | "officer" | "subofficer" =>
          tier === "admin" || tier === "officer" || tier === "subofficer",
      );

      let ownerId: string | null = null;
      if (needOwner || staffTiers.length > 0) {
        const guildResponse = await fetch(
          `https://discord.com/api/v10/guilds/${encodeURIComponent(params.guildId)}`,
          {
            headers: {
              Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
            },
          },
        ).catch(() => null);
        const guildData = guildResponse?.ok
          ? ((await guildResponse.json()) as { owner_id?: string })
          : null;
        ownerId = guildData?.owner_id?.trim() ?? null;
      }

      if (needOwner && ownerId) {
        recipients.add(ownerId);
      }

      if (staffTiers.length > 0) {
        // Roles que tienen cada rango (según adminRoleModules).
        const roleIdsByTier: Record<string, string[]> = {};
        for (const rule of config.adminRoleModules ?? []) {
          const modules = [...rule.modules].sort().join(",");
          for (const tier of staffTiers) {
            const expected = [...STAFF_TIER_MODULES[tier]].sort().join(",");
            if (modules === expected) {
              (roleIdsByTier[tier] ??= []).push(rule.roleId);
            }
          }
        }
        const wantedRoleIds = new Set(
          staffTiers.flatMap((tier) => roleIdsByTier[tier] ?? []),
        );

        if (wantedRoleIds.size > 0) {
          // Una página de 1000 miembros cubre guilds chicas/medianas.
          const membersResponse = await fetchWithDiscordRetry(
            `https://discord.com/api/v10/guilds/${encodeURIComponent(params.guildId)}/members?limit=1000`,
            {
              headers: {
                Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
              },
            },
          );
          if (membersResponse.ok) {
            const members = (await membersResponse.json()) as Array<{
              roles?: string[];
              user?: { id?: string };
            }>;
            for (const member of members) {
              if (
                member.user?.id &&
                (member.roles ?? []).some((roleId) => wantedRoleIds.has(roleId))
              ) {
                recipients.add(member.user.id);
              }
            }
          }
        }
      }
    }

    if (recipients.size === 0) {
      // Fallback: dueño del server.
      const guildResponse = await fetch(
        `https://discord.com/api/v10/guilds/${encodeURIComponent(params.guildId)}`,
        {
          headers: {
            Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
          },
        },
      ).catch(() => null);
      const guildData = guildResponse?.ok
        ? ((await guildResponse.json()) as { owner_id?: string })
        : null;
      const ownerId = guildData?.owner_id?.trim();
      if (ownerId) {
        recipients.add(ownerId);
      }
    }

    if (recipients.size === 0) {
      return reply.code(502).send({
        ok: false,
        error: "No se pudo resolver el destinatario de la sugerencia.",
      });
    }

    const senderName = session.user.username || "Alguien";
    const embed = {
      color: 0x6aa8ff,
      author: {
        name: `💡 Sugerencia de ${senderName}`,
        url: `https://discord.com/users/${session.user.id}`,
      },
      title,
      description: text,
      timestamp: new Date().toISOString(),
      footer: { text: "Bonafide Hub · Sugerencias" },
    };

    let sentCount = 0;
    for (const recipientId of recipients) {
      const dmChannelResponse = await fetchWithDiscordRetry(
        "https://discord.com/api/v10/users/@me/channels",
        {
          method: "POST",
          headers: {
            Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ recipient_id: recipientId }),
        },
      );
      if (!dmChannelResponse.ok) {
        continue;
      }
      const dmChannel = (await dmChannelResponse.json()) as { id: string };

      const messageResponse = await fetchWithDiscordRetry(
        `https://discord.com/api/v10/channels/${dmChannel.id}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ embeds: [embed] }),
        },
      );
      if (messageResponse.ok) {
        sentCount += 1;
      }
    }

    if (sentCount === 0) {
      return reply.code(502).send({
        ok: false,
        error: "No se pudo enviar el DM a ningún destinatario.",
      });
    }

    return {
      ok: true,
      guildId: params.guildId,
      sent: true,
      recipients: sentCount,
    };
  });

  app.get(
    "/guilds/:guildId/communications/published",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as { guildId?: string };
      if (!params.guildId) {
        return reply.code(400).send({ ok: false, error: "Missing guildId" });
      }

      if (!isGuildMember(session, params.guildId)) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const communications = await listPublishedCommunications(params.guildId);

      return {
        ok: true,
        guildId: params.guildId,
        communications,
      };
    },
  );

  app.get("/guilds/:guildId/communications", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "comunicados"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const communications = await listCommunications(params.guildId);

    return {
      ok: true,
      guildId: params.guildId,
      communications,
    };
  });

  app.post("/guilds/:guildId/communications", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "comunicados"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = request.body as {
      authorName?: string;
      channelId?: string;
      content?: string;
      tags?: unknown;
      title?: string;
    };

    const title = body.title?.trim();
    const content = body.content?.trim();
    if (!title || !content) {
      return reply
        .code(400)
        .send({ ok: false, error: "Faltan title o content" });
    }

    const communication = await createCommunication({
      authorName: body.authorName ?? session.user?.global_name ?? undefined,
      channelId: body.channelId,
      content,
      guildId: params.guildId,
      tags: body.tags,
      title,
    });

    await logAdminAction(session, params.guildId, "create:communication", {
      details: `Comunicado creado: ${title}`,
      targetType: "communication",
      targetId: communication.id,
    });

    return { ok: true, communication };
  });

  // Orden de las tarjetas del tablero del hub. La web lo manda después de un
  // arrastre; el índice de cada id pasa a ser su `position`.
  app.put("/guilds/:guildId/communications/order", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!(await canManageModule(session, params.guildId, "comunicados"))) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = (request.body ?? {}) as { ids?: unknown };
    const ids = Array.isArray(body.ids)
      ? body.ids
          .filter((id): id is string => typeof id === "string")
          .slice(0, 500)
      : [];
    if (ids.length === 0) {
      return reply.code(400).send({ ok: false, error: "Faltan ids" });
    }

    await reorderCommunications(params.guildId, ids);
    await logAdminAction(session, params.guildId, "reorder:communication", {
      details: `Tablero de comunicados reordenado (${ids.length}).`,
    });
    return { ok: true };
  });

  app.patch(
    "/guilds/:guildId/communications/:communicationId",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        communicationId?: string;
        guildId?: string;
      };
      if (!params.guildId || !params.communicationId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "comunicados"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const existing = await getCommunication(params.communicationId);
      if (!existing || existing.guildId !== params.guildId) {
        return reply.code(404).send({ ok: false, error: "Not found" });
      }

      const body = request.body as {
        authorName?: string;
        channelId?: string;
        content?: string;
        tags?: unknown;
        title?: string;
      };

      const communication = await updateCommunication({
        authorName: body.authorName,
        channelId: body.channelId,
        content: body.content?.trim(),
        id: params.communicationId,
        tags: body.tags,
        title: body.title?.trim(),
      });

      if (!communication) {
        return reply
          .code(500)
          .send({ ok: false, error: "No se pudo actualizar" });
      }

      // Si ya está publicado en Discord y cambió el texto, el mensaje se edita
      // en su lugar (el comunicado y lo publicado son lo mismo). Si cambió el
      // canal, el mensaje viejo se borra y se publica en el nuevo: un mensaje no
      // se puede mover de canal.
      let discordError: string | undefined;
      let savedCommunication = communication;
      const contentChanged =
        body.content !== undefined &&
        communication.content !== existing.content;

      if (contentChanged && communication.discordMessageIds.length > 0) {
        const channelChanged =
          (existing.channelId ?? "") !== (communication.channelId ?? "");

        if (channelChanged) {
          const token = env.DISCORD_BOT_TOKEN;
          if (token) {
            await deleteMessages(
              token,
              existing.channelId ?? "",
              existing.discordMessageIds,
            );
          }
          const posted = await postCommunicationToDiscord(communication);
          discordError = posted.error;
          if (posted.messageIds) {
            const republished = await setCommunicationPublication({
              discordMessageIds: posted.messageIds,
              id: communication.id,
            });
            if (republished) {
              savedCommunication = republished;
            }
          }
        } else {
          const edited = await editCommunicationInDiscord(communication);
          discordError = edited.error;
          if (edited.messageIds) {
            const updated = await setCommunicationPublication({
              discordMessageIds: edited.messageIds,
              id: communication.id,
            });
            if (updated) {
              savedCommunication = updated;
            }
          }
        }
      }

      // El registro guarda qué cambió (título, etiqueta, canal, texto) y con
      // qué quedó la publicación en Discord. Un guardado sin cambios no deja
      // entrada: el editor manda el formulario completo cada vez.
      const communicationDetails = describeCommunicationChanges(
        existing,
        savedCommunication,
        await fetchAuditNames(params.guildId),
      );

      if (communicationDetails) {
        await logAdminAction(session, params.guildId, "update:communication", {
          details: communicationDetails,
          targetId: savedCommunication.id,
          targetType: "communication",
        });
      }

      return { ok: true, communication: savedCommunication, discordError };
    },
  );

  app.delete(
    "/guilds/:guildId/communications/:communicationId",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        communicationId?: string;
        guildId?: string;
      };
      if (!params.guildId || !params.communicationId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "comunicados"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const existing = await getCommunication(params.communicationId);
      if (!existing || existing.guildId !== params.guildId) {
        return reply.code(404).send({ ok: false, error: "Not found" });
      }

      // Borrar el comunicado también borra su mensaje en Discord.
      const token = env.DISCORD_BOT_TOKEN;
      if (token && existing.discordMessageIds.length > 0) {
        await deleteMessages(
          token,
          existing.channelId ?? "",
          existing.discordMessageIds,
        );
      }

      const deleted = await deleteCommunication(params.communicationId);

      await logAdminAction(session, params.guildId, "delete:communication", {
        details: [
          `Comunicado eliminado: "${snippetText(existing.title, 60)}"`,
          existing.publishedAt
            ? `estaba publicado en Discord (${existing.discordMessageIds.length} mensaje${existing.discordMessageIds.length === 1 ? "" : "s"})`
            : "todavía era borrador",
        ].join(" · "),
        targetId: params.communicationId,
        targetType: "communication",
      });

      return { ok: true, deleted };
    },
  );

  app.post(
    "/guilds/:guildId/communications/:communicationId/publish",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        communicationId?: string;
        guildId?: string;
      };
      if (!params.guildId || !params.communicationId) {
        return reply.code(400).send({ ok: false, error: "Missing params" });
      }

      if (!(await canManageModule(session, params.guildId, "comunicados"))) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const existing = await getCommunication(params.communicationId);
      if (!existing || existing.guildId !== params.guildId) {
        return reply.code(404).send({ ok: false, error: "Not found" });
      }

      const token = env.DISCORD_BOT_TOKEN;
      const channelId = existing.channelId?.trim();

      // Publicar dos veces NO crea un segundo mensaje: si ya está publicado en
      // Discord, se actualiza el mensaje existente (mismo texto que el hub).
      if (existing.discordMessageIds.length > 0) {
        const edited = await editCommunicationInDiscord(existing);
        if (edited.error || !edited.messageIds) {
          return reply.code(502).send({
            ok: false,
            error: edited.error ?? "No se pudo actualizar en Discord.",
          });
        }

        const updated = await setCommunicationPublication({
          discordMessageIds: edited.messageIds,
          id: existing.id,
        });

        await logAdminAction(session, params.guildId, "publish:communication", {
          details: `Comunicado actualizado en Discord: ${existing.title}`,
          targetType: "communication",
          targetId: existing.id,
        });

        return { ok: true, communication: updated, updated: true };
      }

      // Sin canal → publicación solo web: el comunicado aparece únicamente
      // en el hub, sin mensaje en Discord.
      let messageIds: string[] = [];
      if (channelId) {
        if (!token) {
          return reply.code(502).send({
            ok: false,
            error: "DISCORD_BOT_TOKEN no está configurado",
          });
        }

        const chunks = splitForDiscord(
          await resolveMentions(existing.content, existing.guildId),
        );
        messageIds = await postMessages(token, channelId, chunks);

        if (messageIds.length === 0) {
          return reply.code(502).send({
            ok: false,
            error: "No se pudo publicar el comunicado en Discord.",
          });
        }
      }

      const communication = await setCommunicationPublication({
        channelId: channelId ?? undefined,
        discordMessageIds: messageIds,
        id: existing.id,
        publishedAt: existing.publishedAt ?? new Date(),
      });

      await logAdminAction(session, params.guildId, "publish:communication", {
        details: `Comunicado publicado: ${existing.title}`,
        targetType: "communication",
        targetId: existing.id,
      });

      return { ok: true, communication };
    },
  );

  app.get("/guilds/:guildId/reminders", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!canManageGuild(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const reminders = await listGuildReminders(params.guildId);

    return {
      ok: true,
      guildId: params.guildId,
      reminders,
    };
  });

  app.post("/guilds/:guildId/reminders", async (request, reply) => {
    const session = await requireSession(request);
    if (!session) {
      return reply.code(401).send({ ok: false, error: "Unauthorized" });
    }

    const params = request.params as { guildId?: string };
    if (!params.guildId) {
      return reply.code(400).send({ ok: false, error: "Missing guildId" });
    }

    if (!canManageGuild(session, params.guildId)) {
      return reply.code(403).send({ ok: false, error: "Forbidden" });
    }

    const body = request.body as {
      channelId?: string;
      message?: string;
      minutesFromCreation?: number;
      roleId?: string;
    };

    const channelId = body.channelId?.trim();
    const message = body.message?.trim();
    const minutesFromCreation = body.minutesFromCreation;
    const roleId = body.roleId?.trim() || undefined;

    if (!channelId || !message || !minutesFromCreation) {
      return reply.code(400).send({
        ok: false,
        error: "channelId, message y minutesFromCreation son requeridos",
      });
    }

    if (!Number.isInteger(minutesFromCreation) || minutesFromCreation < 1) {
      return reply.code(400).send({
        ok: false,
        error: "minutesFromCreation debe ser entero positivo",
      });
    }

    const reminder = await createReminder({
      channelId,
      createdByUserId: session.user.id,
      guildId: params.guildId,
      message,
      minutesFromCreation,
      roleId,
    });

    return reply.code(201).send({
      ok: true,
      guildId: params.guildId,
      reminderScheduledFor: reminder.dueAt,
    });
  });

  app.delete(
    "/guilds/:guildId/reminders/:reminderId",
    async (request, reply) => {
      const session = await requireSession(request);
      if (!session) {
        return reply.code(401).send({ ok: false, error: "Unauthorized" });
      }

      const params = request.params as {
        guildId?: string;
        reminderId?: string;
      };
      if (!params.guildId || !params.reminderId) {
        return reply
          .code(400)
          .send({ ok: false, error: "Missing guildId/reminderId" });
      }

      if (!canManageGuild(session, params.guildId)) {
        return reply.code(403).send({ ok: false, error: "Forbidden" });
      }

      const deleted = await cancelReminder(params.guildId, params.reminderId);
      if (!deleted) {
        return reply.code(404).send({
          ok: false,
          error: "Reminder not found",
        });
      }

      return {
        ok: true,
        guildId: params.guildId,
        reminderId: params.reminderId,
      };
    },
  );

  app.post("/auth/logout", async (request, reply) => {
    const cookies = parseCookieHeader(request.headers.cookie);
    const signedSessionId = cookies[getSessionCookieName()];
    const sessionId = verifySignedSessionId(
      signedSessionId,
      env.SESSION_SECRET,
    );

    if (sessionId) {
      await clearDiscordSession(sessionId);
    }

    reply.header("Set-Cookie", [
      buildClearCookie(getSessionCookieName()),
      buildClearCookie(getStateCookieName()),
    ]);

    return { ok: true };
  });

  startEventCloseSync();
  startEventRecurrenceSync();
  startBirthdayAnnounceSync();
  startEventAutoCompleteSync();
  startKarutaAlbumImageSync();
  startKarutaCardImageSync();
  startRaidLogSync();
  startXpExMemberCleanup();
  startXpDecaySweep();

  return app;
}
