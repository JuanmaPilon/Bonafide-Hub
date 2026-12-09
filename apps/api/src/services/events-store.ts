import { Prisma, prisma } from "../db/prisma.js";
import { GUILD_TIME_ZONE } from "./guild-time.js";
import {
  advanceByUnit,
  parseRecurrenceUnit,
} from "./event-recurrence.js";
import { listTemplateSpecs } from "./event-templates.js";
import { applySpecMappings, listGuildMappings } from "./mappings-store.js";
import {
  listRosterProfiles,
  type RosterProfile,
} from "./roster-store.js";
import {
  DEFAULT_TAG_COLOR,
  MAX_TAGS,
  normalizeTags,
  tagsFromRecord,
  type Tag,
} from "./tags.js";

// Etiquetas de un evento: los helpers viven en tags.ts (los comparte con los
// comunicados). Se mantienen los nombres viejos para no tocar los call sites.
export const MAX_EVENT_TAGS = MAX_TAGS;
export const DEFAULT_EVENT_TAG_COLOR = DEFAULT_TAG_COLOR;
export const normalizeEventTags = normalizeTags;
export type EventTag = Tag;

const DAY_MS = 24 * 60 * 60 * 1000;
// Margen que se le da a un evento después de su hora de fin antes de cerrarlo
// solo (ver eventAutoCompleteAt). Vive acá arriba porque también marca el final
// del día de un cumpleaños.
const EVENT_AUTO_COMPLETE_GRACE_MS = 60 * 60 * 1000;

// ¿Ya salió a la luz? Un evento cuenta como publicado cuando tiene el aviso en
// Discord o el evento agendado. Los que no publican nada (evento sólo del hub)
// están siempre visibles: no hay ventana que esperar.
export function eventIsPublished(event: {
  discordEventId?: string | null;
  discordMessageIds?: string[] | null;
  discordPollMessageId?: string | null;
}): boolean {
  return Boolean(
    event.discordEventId ||
      event.discordPollMessageId ||
      (event.discordMessageIds ?? []).length > 0,
  );
}

// ¿Esta configurada para salir a Discord? Un evento que solo vive en el hub
// nunca espera ventana de publicación.
export function eventPublishesToDiscord(event: {
  discordEventConfig?: EventDiscordConfig;
  publishChannelId?: string | null;
}): boolean {
  return (
    Boolean(event.publishChannelId) ||
    event.discordEventConfig?.createScheduledEvent === true
  );
}

// Días antes del cumpleaños en que aparece en el hub (la grilla y el menú del
// nav). Es una fecha fija, no un evento que se publica: más lejos sería una
// línea suelta en la lista de próximos, y el aviso en Discord sale el mismo día.
export const BIRTHDAY_VISIBILITY_DAYS = 7;

// Cuándo termina un cumpleaños: el día entero (+ la misma hora de gracia del
// cierre automático). NO se usa la duración guardada: los cumpleaños viejos no
// tienen `durationMinutes` y con el default de 3 h la ventana se cerraba a las
// 03:00, así que ni el aviso salía ni el evento quedaba visible el resto del día.
export function birthdayWindowEnd(event: { startsAt: Date }): Date {
  return new Date(
    event.startsAt.getTime() + DAY_MS + EVENT_AUTO_COMPLETE_GRACE_MS,
  );
}

// Un evento está pendiente de publicación cuando es el molde de una serie que
// publica en Discord y todavía no entró en su ventana (X días antes del inicio).
// Es una sola fuente: el scheduler que publica y la API que lista usan esto, así
// no se puede dar el caso de uno esconder lo que el otro publica.
export function isEventPendingPublication(
  event: {
    discordEventConfig?: EventDiscordConfig;
    discordEventId?: string | null;
    discordMessageIds?: string[] | null;
    discordPollMessageId?: string | null;
    publishChannelId?: string | null;
    recurrenceEnabled: boolean;
    recurrencePublishDaysBefore?: number | null;
    startsAt: Date;
    type?: string;
  },
  now = Date.now(),
): boolean {
  // Un cumpleaños no espera publicación (el aviso sale el día), pero tampoco se
  // muestra desde que se carga: entra al hub en su semana.
  if (event.type === BIRTHDAY_EVENT_TYPE) {
    return event.startsAt.getTime() - BIRTHDAY_VISIBILITY_DAYS * DAY_MS > now;
  }
  if (!event.recurrenceEnabled || eventIsPublished(event)) {
    return false;
  }
  if (!eventPublishesToDiscord(event)) {
    return false;
  }
  const days = Math.max(1, event.recurrencePublishDaysBefore ?? 1);
  return event.startsAt.getTime() - days * DAY_MS > now;
}

// ── Catálogo de opciones del Módulo X ───────────────────────────────
// Clases de WoW, roles de combate y tipos de evento. Se definen acá como
// fuente de verdad y se exponen a la web para poblar los selects.

export const WOW_CLASSES = [
  "Death Knight",
  "Demon Hunter",
  "Druid",
  "Evoker",
  "Hunter",
  "Mage",
  "Monk",
  "Paladin",
  "Priest",
  "Rogue",
  "Shaman",
  "Warlock",
  "Warrior",
] as const;

// Roles de combate estilo Raid Helper (4 ejes). "dps" queda como valor
// legacy aceptado en inscripciones viejas pero no se ofrece en el catálogo.
export const RAID_ROLES = ["tank", "healer", "melee", "ranged"] as const;
export const COMBAT_ROLES = RAID_ROLES;
export const SIGNUP_ROLES = [...RAID_ROLES, "dps"] as const;

export const EVENT_TYPES = [
  "raid",
  "mplus",
  "pvp",
  "social",
  // Cumpleaños: no se anota nadie, el bot le da el rol a la persona ese día.
  "birthday",
] as const;

export type WowClass = (typeof WOW_CLASSES)[number];
export type RaidRole = (typeof RAID_ROLES)[number];
export type CombatRole = RaidRole;
export type EventType = (typeof EVENT_TYPES)[number];

// Tipo del evento de cumpleaños: se usa para forzar el modo informativo aunque
// el registro guardado tenga la inscripción abierta.
export const BIRTHDAY_EVENT_TYPE = "birthday";

// Estados posibles de una inscripción. "tentative" queda como default
// (legacy) pero la UI ofrece todos los estados.
export const SIGNUP_STATUSES = [
  "yes",
  "tentative",
  "bench",
  "late",
  "no",
] as const;
export type SignupStatus = (typeof SIGNUP_STATUSES)[number];

// ── Catálogo de specs configurable por guild (RaidSpec) ─────────────

export type RaidSpec = {
  animated: boolean;
  className: string;
  createdAt: Date;
  emojiId?: string;
  emojiName?: string;
  // Emoji unicode elegido en el Mapeo del Admin para esta spec, cuando no hay
  // uno custom de Discord: es el respaldo que muestra la web (Discord necesita
  // id + nombre). No vive en la base: lo agrega `listRaidSpecs` al leer.
  emojiUnicode?: string;
  // Juego al que pertenece la fila (wow | lol | ...).
  game: string;
  guildId: string;
  id: string;
  position: number;
  role: string;
  specName: string;
  updatedAt: Date;
};

type RaidSpecRecord = {
  animated: boolean;
  className: string;
  createdAt: Date;
  emojiId: string | null;
  emojiName: string | null;
  game: string;
  guildId: string;
  id: string;
  position: number;
  role: string;
  specName: string;
  updatedAt: Date;
};

function toRaidSpec(record: RaidSpecRecord): RaidSpec {
  return {
    animated: record.animated,
    className: record.className,
    createdAt: record.createdAt,
    emojiId: record.emojiId ?? undefined,
    emojiName: record.emojiName ?? undefined,
    game: record.game,
    guildId: record.guildId,
    id: record.id,
    position: record.position,
    role: record.role,
    specName: record.specName,
    updatedAt: record.updatedAt,
  };
}

// Catálogo de clases/specs de un juego. La BASE sale del CÓDIGO
// (event-templates): así no depende de que alguien lo cargue a mano en la base.
// Las filas guardadas se agregan solo si NO están en la plantilla, así una guild
// que ya tenía sus propias clases/specs no pierde nada.
// Sin `game` devuelve TODOS los juegos (la web filtra por el juego del evento
// en el cliente, así hace una sola consulta).
export async function listRaidSpecs(
  guildId: string,
  game?: string | null,
): Promise<RaidSpec[]> {
  const key = game?.trim().toLowerCase();
  const records = await prisma.raidSpec.findMany({
    where: key ? { game: key, guildId } : { guildId },
    orderBy: [{ position: "asc" }, { className: "asc" }, { specName: "asc" }],
  });
  const stored = records.map(toRaidSpec);
  const storedByKey = new Map(
    stored.map((spec) => [
      `${spec.game}|${spec.className}|${spec.specName}`,
      spec,
    ]),
  );

  // La plantilla define QUÉ clases/specs existen y en qué orden. Si la guild ya
  // tenía guardada esa fila, se conserva lo suyo (emoji, id, fechas): el emoji
  // por spec que hayan cargado antes no se pierde.
  const codeKeys = new Set<string>();
  const fromCode: RaidSpec[] = listTemplateSpecs(key).map((spec) => {
    const mappingKey = `${spec.game}|${spec.className}|${spec.specName}`;
    codeKeys.add(mappingKey);
    const saved = storedByKey.get(mappingKey);
    return {
      animated: saved?.animated ?? false,
      className: spec.className,
      createdAt: saved?.createdAt ?? new Date(),
      emojiId: saved?.emojiId,
      emojiName: saved?.emojiName,
      game: spec.game,
      guildId,
      // El id de las del código es derivado y estable: no son filas de la tabla.
      id: saved?.id ?? mappingKey,
      position: saved?.position ?? 0,
      role: spec.role,
      specName: spec.specName,
      updatedAt: saved?.updatedAt ?? new Date(),
    };
  });

  // Lo que la guild tenga cargado y NO esté en la plantilla se agrega al final.
  const specs = [
    ...fromCode,
    ...stored.filter(
      (spec) =>
        !codeKeys.has(`${spec.game}|${spec.className}|${spec.specName}`),
    ),
  ];
  // El emoji del Mapeo del Admin manda sobre el del catálogo. Se aplica acá y no
  // en cada consumidor: todos (el aviso de Discord, el roster, el asistente del
  // bot y la web) leen el catálogo por esta función.
  return applySpecMappings(specs, await listGuildMappings(guildId));
}

export async function createRaidSpec(input: {
  animated?: boolean;
  className: string;
  emojiId?: string;
  emojiName?: string;
  game?: string;
  guildId: string;
  role: string;
  specName: string;
}): Promise<RaidSpec | null> {
  const game = input.game?.trim().toLowerCase() || "wow";
  const position =
    (await prisma.raidSpec.count({ where: { game, guildId: input.guildId } })) +
    1;
  try {
    const record = await prisma.raidSpec.create({
      data: {
        animated: input.animated ?? false,
        className: input.className,
        emojiId: input.emojiId,
        emojiName: input.emojiName,
        game,
        guildId: input.guildId,
        position,
        role: input.role,
        specName: input.specName,
      },
    });
    return toRaidSpec(record);
  } catch {
    // Duplicado (guildId+game+role+className+specName ya existe).
    return null;
  }
}

export async function deleteRaidSpec(
  guildId: string,
  specId: string,
): Promise<boolean> {
  const result = await prisma.raidSpec.deleteMany({
    where: { id: specId, guildId },
  });
  return result.count > 0;
}

// Edita una spec del catálogo (rol, clase, spec y/o emoji). Devuelve null si
// no existe o si el cambio choca con otra fila (rol+clase+spec duplicados).
export async function updateRaidSpec(
  guildId: string,
  specId: string,
  input: {
    animated?: boolean;
    className?: string;
    emojiId?: string | null;
    emojiName?: string | null;
    role?: string;
    specName?: string;
  },
): Promise<RaidSpec | null> {
  const data: Record<string, unknown> = {};
  if (input.animated !== undefined) {
    data.animated = input.animated;
  }
  if (input.className !== undefined) {
    data.className = input.className;
  }
  if (input.emojiId !== undefined) {
    data.emojiId = input.emojiId;
  }
  if (input.emojiName !== undefined) {
    data.emojiName = input.emojiName;
  }
  if (input.role !== undefined) {
    data.role = input.role;
  }
  if (input.specName !== undefined) {
    data.specName = input.specName;
  }
  try {
    const updated = await prisma.raidSpec.updateMany({
      where: { id: specId, guildId },
      data,
    });
    if (updated.count === 0) {
      return null;
    }
    const fresh = await prisma.raidSpec.findFirst({
      where: { id: specId, guildId },
    });
    return fresh ? toRaidSpec(fresh) : null;
  } catch {
    return null;
  }
}

export type HubEvent = {
  // Si se pide (y se recuerda) el nombre de personaje al anotarse.
  characterEnabled: boolean;
  // Persona que cumple (plantilla "cumple"). Es el vínculo entre la fecha y a
  // quién hay que darle el rol el día del evento.
  birthdayUserId?: string;
  completedAt?: Date;
  createdAt: Date;
  createdByUserId?: string;
  createdByUsername?: string;
  description?: string;
  discordEventConfig?: EventDiscordConfig;
  discordEventId?: string;
  discordMessageIds: string[];
  // Mensaje de la encuesta nativa de Discord (plantilla "encuesta").
  discordPollMessageId?: string;
  // Si está activo, al marcar el evento como Completado se borra de Discord
  // (evento agendado + aviso) una vez guardado el registro/informe.
  discordCleanupOnComplete: boolean;
  durationMinutes?: number;
  // Juego del evento: decide roles de inscripción y catálogo.
  game: string;
  guildId: string;
  // false = evento informativo: sin inscripción, roster ni recordatorios.
  signupEnabled: boolean;
  id: string;
  imageUrl?: string;
  paused: boolean;
  publishChannelId?: string;
  // Duración de la encuesta en horas (vacío = la de Discord: 24 h).
  pollHours?: number;
  recurrenceEnabled: boolean;
  // LEGACY: series creadas antes de recurrenceEvery/Unit.
  recurrenceEveryDays?: number;
  recurrenceEvery?: number;
  recurrenceUnit?: string;
  recurrenceNextAt?: Date;
  recurrencePublishDaysBefore?: number;
  reminderMessageIds: string[];
  reminderHours: number[];
  reminderSentHours: number[];
  // Rol de Discord mínimo para entrar al roster principal: quien no lo tiene
  // y marca "Voy" se guarda como Bench (estilo Raid Helper).
  requiredRoleId?: string;
  reportSentAt?: Date;
  signupClosedAt?: Date;
  signupDeadline?: Date;
  startsAt: Date;
  status: string;
  tags: EventTag[];
  title: string;
  type: string;
  updatedAt: Date;
  voiceChannelId?: string;
  signups: EventSignup[];
  // El molde de una serie se publica unos días antes de su fecha: hasta que se
  // abre esa ventana existe en la base (para poder editarlo) pero no se muestra
  // a los miembros ni acepta inscripciones.
  pendingPublication: boolean;
};

// Config guardada de la publicación en Discord de un evento.
export type EventDiscordConfig = {
  createScheduledEvent?: boolean;
  entityType?: "voice" | "external";
  location?: string;
  publishMessage?: boolean;
  recurrence?: string;
};

export type EventSignup = {
  character?: string;
  createdAt: Date;
  guildId: string;
  id: string;
  note?: string;
  role?: string;
  // Clase del roster de quien no eligió una al anotarse: en Discord el botón
  // de "no asisto" no abre el asistente, así que sin esto queda sin emoji en
  // el aviso. Es sólo para mostrar (el emoji del aviso y de la web): no cambia
  // la columna del roster ni lo que está guardado.
  rosterClass?: { className: string; specName: string };
  spec?: string;
  status: string;
  updatedAt: Date;
  userId: string;
  username: string;
  wowClass?: string;
};

type EventRecord = {
  birthdayUserId: string | null;
  characterEnabled: boolean;
  completedAt: Date | null;
  createdAt: Date;
  createdByUserId: string | null;
  createdByUsername: string | null;
  description: string | null;
  discordEventConfig: unknown;
  discordEventId: string | null;
  discordMessageIds: string[];
  discordPollMessageId: string | null;
  discordCleanupOnComplete: boolean;
  durationMinutes: number | null;
  game: string;
  guildId: string;
  id: string;
  imageUrl: string | null;
  paused: boolean;
  pollHours: number | null;
  publishChannelId: string | null;
  recurrenceEnabled: boolean;
  recurrenceEveryDays: number | null;
  recurrenceEvery: number | null;
  recurrenceUnit: string | null;
  recurrenceNextAt: Date | null;
  signupEnabled: boolean;
  recurrencePublishDaysBefore: number | null;
  reminderMessageIds: string[];
  reminderHours: number[];
  reminderSentHours: number[];
  reportSentAt: Date | null;
  requiredRoleId: string | null;
  signupClosedAt: Date | null;
  signupDeadline: Date | null;
  startsAt: Date;
  status: string;
  tags: unknown;
  tagColor: string | null;
  tagLabel: string | null;
  title: string;
  type: string;
  updatedAt: Date;
  voiceChannelId: string | null;
  signups: SignupRecord[];
};

type SignupRecord = {
  character: string | null;
  createdAt: Date;
  guildId: string;
  id: string;
  note: string | null;
  role: string | null;
  spec: string | null;
  status: string;
  updatedAt: Date;
  userId: string;
  username: string;
  wowClass: string | null;
};

function toSignup(
  record: SignupRecord,
  roster?: Map<string, RosterProfile>,
  game?: string,
): EventSignup {
  // Sólo para quien no eligió clase: el emoji del aviso sale del roster, que es
  // la ficha que la guild ya tiene cargada.
  const profile = record.wowClass ? undefined : roster?.get(record.userId);
  return {
    character: record.character ?? undefined,
    createdAt: record.createdAt,
    guildId: record.guildId,
    id: record.id,
    note: record.note ?? undefined,
    role: record.role ?? undefined,
    rosterClass:
      profile && profile.game === game
        ? { className: profile.className, specName: profile.specName }
        : undefined,
    spec: record.spec ?? undefined,
    status: record.status,
    updatedAt: record.updatedAt,
    userId: record.userId,
    username: record.username,
    wowClass: record.wowClass ?? undefined,
  };
}

// Etiquetas de un evento: la lista guardada y, si está vacía, la etiqueta
// única del modelo viejo (así los eventos anteriores siguen mostrando la suya
// sin migrar la base).
function eventTags(record: EventRecord): EventTag[] {
  return tagsFromRecord(record);
}

function toEvent(
  record: EventRecord,
  roster?: Map<string, RosterProfile>,
): HubEvent {
  return {
    birthdayUserId: record.birthdayUserId ?? undefined,
    characterEnabled: record.characterEnabled,
    completedAt: record.completedAt ?? undefined,
    createdAt: record.createdAt,
    createdByUserId: record.createdByUserId ?? undefined,
    createdByUsername: record.createdByUsername ?? undefined,
    description: record.description ?? undefined,
    discordEventConfig:
      (record.discordEventConfig as EventDiscordConfig | null) ?? undefined,
    discordEventId: record.discordEventId ?? undefined,
    discordMessageIds: record.discordMessageIds,
    discordPollMessageId: record.discordPollMessageId ?? undefined,
    discordCleanupOnComplete: record.discordCleanupOnComplete,
    durationMinutes: record.durationMinutes ?? undefined,
    game: record.game,
    guildId: record.guildId,
    id: record.id,
    imageUrl: publicEventImage(record),
    paused: record.paused,
    pollHours: record.pollHours ?? undefined,
    publishChannelId: record.publishChannelId ?? undefined,
    recurrenceEnabled: record.recurrenceEnabled,
    recurrenceEveryDays: record.recurrenceEveryDays ?? undefined,
    recurrenceEvery: record.recurrenceEvery ?? undefined,
    recurrenceUnit: record.recurrenceUnit ?? undefined,
    recurrenceNextAt: record.recurrenceNextAt ?? undefined,
    // Un cumpleaños es informativo por definición, tenga el flag que tenga: los
    // que se crearon antes de existir `signupEnabled` quedaron en true y la web
    // les mostraba roster e inscripción.
    signupEnabled:
      record.signupEnabled && record.type !== BIRTHDAY_EVENT_TYPE,
    // Un cumpleaños se anuncia cuando empieza: su ventana de publicación es 0
    // días. El scheduler lo usa también para decidir cuándo publicar.
    recurrencePublishDaysBefore:
      record.type === BIRTHDAY_EVENT_TYPE
        ? 0
        : (record.recurrencePublishDaysBefore ?? undefined),
    reminderMessageIds: record.reminderMessageIds,
    reminderHours: record.reminderHours,
    reminderSentHours: record.reminderSentHours,
    reportSentAt: record.reportSentAt ?? undefined,
    requiredRoleId: record.requiredRoleId ?? undefined,
    signupClosedAt: record.signupClosedAt ?? undefined,
    signupDeadline: record.signupDeadline ?? undefined,
    startsAt: record.startsAt,
    status: record.status,
    tags: eventTags(record),
    title: record.title,
    type: record.type,
    updatedAt: record.updatedAt,
    voiceChannelId: record.voiceChannelId ?? undefined,
    signups: record.signups.map((signup) =>
      toSignup(signup, roster, record.game),
    ),
    pendingPublication: isEventPendingPublication({
      discordEventConfig:
        (record.discordEventConfig as EventDiscordConfig | null) ?? undefined,
      discordEventId: record.discordEventId,
      discordMessageIds: record.discordMessageIds,
      discordPollMessageId: record.discordPollMessageId,
      publishChannelId: record.publishChannelId,
      recurrenceEnabled: record.recurrenceEnabled,
      recurrencePublishDaysBefore: record.recurrencePublishDaysBefore,
      startsAt: record.startsAt,
      type: record.type,
    }),
  };
}

// Ficha del roster por persona, sólo si alguna inscripción quedó sin clase: en
// el caso normal no cuesta una consulta de más.
async function rosterClassesFor(
  records: Array<{ signups: Array<{ wowClass?: string | null }> }>,
  guildId: string,
): Promise<Map<string, RosterProfile> | undefined> {
  const haceFalta = records.some((record) =>
    record.signups.some((signup) => !signup.wowClass),
  );
  return haceFalta ? await listRosterProfiles(guildId) : undefined;
}

export async function listEvents(guildId: string): Promise<HubEvent[]> {
  const records = await prisma.hubEvent.findMany({
    where: { guildId },
    orderBy: { startsAt: "asc" },
    include: { signups: { orderBy: { createdAt: "asc" } } },
  });
  const roster = await rosterClassesFor(records, guildId);
  const now = Date.now();
  return (
    records
      .map((record) => toEvent(record, roster))
      // El cumpleaños es una fecha, no una ocurrencia que se archiva: se muestra
      // hasta que TERMINA el día, no hasta que empieza. Antes desaparecía a las
      // 00:00 del propio día (o a las 03:00, con la duración por defecto) y el
      // hub se quedaba sin el cumpleaños justo cuando había que festejarlo.
      // Después lo mueve el scheduler a su próxima fecha (rolloverBirthday).
      .filter(
        (event) =>
          event.type !== BIRTHDAY_EVENT_TYPE ||
          birthdayWindowEnd(event).getTime() > now,
      )
  );
}

// Cumpleaños de la guild, para el bot: **sin** el filtro de fecha que usa la
// grilla. El día del cumpleaños el evento ya empezó (00:00) y es justo el
// momento en que el bot tiene que dar el rol; con la lista de la web (que
// esconde los cumpleaños pasados) el barrido no veía a nadie.
export async function listBirthdayEvents(guildId: string): Promise<HubEvent[]> {
  const records = await prisma.hubEvent.findMany({
    include: { signups: { orderBy: { createdAt: "asc" } } },
    orderBy: { startsAt: "asc" },
    where: { guildId, status: "scheduled", type: BIRTHDAY_EVENT_TYPE },
  });
  return records.map((record) => toEvent(record));
}

// Cumpleaños EN CURSO (empezaron y todavía no terminó el día), de todas las
// guilds en una sola consulta. Es lo que mira el barrido del aviso cada minuto:
// así el costo es una consulta chica y acotada por fecha, no una por guild ni un
// escaneo de la tabla entera.
export async function listBirthdaysInProgress(
  now: Date = new Date(),
): Promise<HubEvent[]> {
  const records = await prisma.hubEvent.findMany({
    include: { signups: { orderBy: { createdAt: "asc" } } },
    orderBy: { startsAt: "asc" },
    where: {
      // Ventana en SQL (gruesa y con índice por startsAt): lo fino lo hace
      // birthdayWindowEnd en memoria, porque depende del día y no de la duración.
      startsAt: {
        gt: new Date(now.getTime() - DAY_MS - EVENT_AUTO_COMPLETE_GRACE_MS),
        lte: now,
      },
      status: "scheduled",
      type: BIRTHDAY_EVENT_TYPE,
    },
  });
  return records
    .map((record) => toEvent(record))
    .filter((event) => birthdayWindowEnd(event).getTime() > now.getTime());
}

// Ruta pública de la portada de un evento. La imagen se guarda como data URL
// (Discord la necesita así para el embed), pero mandarla embebida en cada
// respuesta era el mayor gasto de egress del proyecto: una portada son hasta
// ~14 MB de base64, y la lista las manda todas juntas. La web la pide por esta
// ruta y el navegador la cachea (`?v=` cambia cuando cambia el evento).
export function eventImagePath(
  guildId: string,
  eventId: string,
  updatedAt: Date,
): string {
  return `/public/guilds/${encodeURIComponent(guildId)}/events/${encodeURIComponent(eventId)}/image?v=${updatedAt.getTime()}`;
}

// Lo que ve el cliente: la ruta en vez de la data URL. Una URL externa pegada a
// mano se deja igual.
function publicEventImage(record: {
  guildId: string;
  id: string;
  imageUrl: string | null;
  updatedAt: Date;
}): string | undefined {
  const value = record.imageUrl;
  if (!value) {
    return undefined;
  }
  return value.startsWith("data:")
    ? eventImagePath(record.guildId, record.id, record.updatedAt)
    : value;
}

// La data URL de verdad (solo para Discord y para el endpoint que sirve la
// imagen). El resto del API entrega la ruta.
export async function getEventImageDataUrl(
  guildId: string,
  eventId: string,
): Promise<string | undefined> {
  const record = await prisma.hubEvent.findFirst({
    select: { imageUrl: true },
    where: { guildId, id: eventId },
  });
  const value = record?.imageUrl;
  return value?.startsWith("data:") ? value : undefined;
}

// Horas de recordatorio que existen hoy: las dos que ofrece el form (24 h y
// 2 h antes). Vive acá y no en el endpoint porque la lista de vencidos y el
// "ya se envió" tienen que hablar del MISMO conjunto: cuando el normalizador
// descartaba horas que la lista sí devolvía (un evento viejo con 48 h), el bot
// mandaba el aviso y el marcador nunca se guardaba → el recordatorio se repetía
// cada minuto.
export const EVENT_REMINDER_HOURS = [24, 2] as const;

// Deja solo horas válidas, sin duplicados y de mayor a menor.
export function normalizeEventReminderHours(value: unknown): number[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const hours = new Set<number>();
  for (const item of value) {
    if (typeof item !== "number" || !Number.isFinite(item)) {
      continue;
    }
    const hour = Math.round(item);
    if ((EVENT_REMINDER_HOURS as readonly number[]).includes(hour)) {
      hours.add(hour);
    }
  }
  return Array.from(hours).sort((a, b) => b - a);
}

// Eventos próximos que ya tienen un recordatorio "vencido" por enviar (falta
// X horas para startsAt y ese aviso todavía no se mandó). El bot los consume
// periódicamente para avisar en el canal del aviso a quienes tienen el rol
// requerido y no se anotaron. Devuelve evento + las horas vencidas a enviar.
export async function listReminderDueEvents(
  guildId: string,
  now: Date = new Date(),
): Promise<Array<{ dueHours: number[]; event: HubEvent }>> {
  const records = await prisma.hubEvent.findMany({
    where: { guildId, status: "scheduled", paused: false },
    include: { signups: { orderBy: { createdAt: "asc" } } },
  });
  const nowMs = now.getTime();
  const due: Array<{ dueHours: number[]; event: HubEvent }> = [];
  for (const record of records) {
    const event = toEvent(record);
    if (!event.requiredRoleId || !event.publishChannelId) {
      continue;
    }
    // Un evento viejo puede tener 48 h guardadas: se ignora esa hora en vez de
    // devolverla (no hay forma de marcarla como enviada).
    const reminderHours = normalizeEventReminderHours(event.reminderHours);
    if (reminderHours.length === 0) {
      continue;
    }
    const startsMs = event.startsAt.getTime();
    if (startsMs <= nowMs) {
      continue;
    }
    // Si hay cierre de inscripciones, no tiene sentido avisar después de que
    // ya no se puede anotar.
    const deadlineMs = event.signupDeadline?.getTime();
    if (deadlineMs !== undefined && nowMs > deadlineMs) {
      continue;
    }
    const dueHours = reminderHours.filter((hours) => {
      if (event.reminderSentHours.includes(hours)) {
        return false;
      }
      const dueAtMs = startsMs - hours * 60 * 60 * 1000;
      return nowMs >= dueAtMs && nowMs < startsMs;
    });
    if (dueHours.length > 0) {
      due.push({ event, dueHours });
    }
  }
  return due;
}

// Eventos cuyo informe de asistencia (quienes tenían el rol y no se anotaron)
// todavía no se envió. Se dispara apenas CIERRAN las inscripciones (mientras el
// evento todavía no empezó), no al terminar; si el evento no tenía cierre de
// inscripciones cargado, queda el fallback de mandarlo al completarse.
export async function listReportPendingEvents(
  guildId: string,
  now: Date = new Date(),
): Promise<HubEvent[]> {
  const records = await prisma.hubEvent.findMany({
    where: {
      guildId,
      OR: [
        {
          paused: false,
          signupDeadline: { lte: now, not: null },
          startsAt: { gt: now },
          status: "scheduled",
        },
        { completedAt: { not: null }, status: "completed" },
      ],
      reportSentAt: null,
      requiredRoleId: { not: null },
    },
    include: { signups: { orderBy: { createdAt: "asc" } } },
  });
  return records.map((record) => toEvent(record));
}

export async function getEvent(
  guildId: string,
  eventId: string,
): Promise<HubEvent | null> {
  const record = await prisma.hubEvent.findFirst({
    where: { id: eventId, guildId },
    include: { signups: { orderBy: { createdAt: "asc" } } },
  });
  if (!record) {
    return null;
  }
  const roster = await rosterClassesFor([record], guildId);
  return toEvent(record, roster);
}

export async function createEvent(input: {
  birthdayUserId?: string | null;
  createdByUserId?: string;
  createdByUsername?: string;
  characterEnabled?: boolean;
  description?: string;
  discordCleanupOnComplete?: boolean;
  durationMinutes?: number;
  game?: string;
  guildId: string;
  imageUrl?: string;
  paused?: boolean;
  pollHours?: number | null;
  recurrenceEnabled?: boolean;
  recurrenceEveryDays?: number | null;
  recurrenceEvery?: number | null;
  recurrenceUnit?: string | null;
  recurrencePublishDaysBefore?: number | null;
  reminderHours?: number[];
  requiredRoleId?: string | null;
  signupDeadline?: string;
  // false = evento informativo (sin inscripción).
  signupEnabled?: boolean;
  startsAt: string;
  tags?: unknown;
  title: string;
  type: string;
}): Promise<HubEvent> {
  // La cantidad vive en recurrenceEvery; recurrenceEveryDays es el fallback de
  // las series viejas. Se guarda en el campo nuevo salvo que la unidad sea
  // "days", donde se escribe también en el viejo para que cualquier lectura que
  // no conozca la unidad siga funcionando.
  const unit = input.recurrenceUnit?.trim().toLowerCase() || "days";
  const every = input.recurrenceEvery ?? input.recurrenceEveryDays ?? null;
  const everyDays = unit === "days" ? every : null;
  const record = await prisma.hubEvent.create({
    data: {
      birthdayUserId: input.birthdayUserId ?? null,
      characterEnabled: input.characterEnabled ?? true,
      createdByUserId: input.createdByUserId,
      createdByUsername: input.createdByUsername,
      description: input.description,
      discordCleanupOnComplete: input.discordCleanupOnComplete ?? false,
      durationMinutes: input.durationMinutes,
      game: input.game?.trim().toLowerCase() || "wow",
      guildId: input.guildId,
      imageUrl: input.imageUrl,
      paused: input.paused ?? false,
      pollHours: input.pollHours ?? null,
      recurrenceEnabled: input.recurrenceEnabled ?? false,
      recurrenceEveryDays: everyDays,
      recurrenceEvery: every,
      recurrenceUnit: input.recurrenceEnabled ? unit : null,
      recurrencePublishDaysBefore: input.recurrencePublishDaysBefore ?? null,
      recurrenceNextAt:
        input.recurrenceEnabled && every && every > 0
          ? advanceByUnit(
              new Date(input.startsAt),
              every,
              parseRecurrenceUnit(unit) ?? "days",
            )
          : null,
      reminderHours: input.reminderHours ?? [],
      requiredRoleId: input.requiredRoleId ?? null,
      signupDeadline: input.signupDeadline
        ? new Date(input.signupDeadline)
        : null,
      signupEnabled:
        input.signupEnabled !== false && input.type !== BIRTHDAY_EVENT_TYPE,
      startsAt: new Date(input.startsAt),
      tags: normalizeEventTags(input.tags),
      title: input.title,
      type: input.type,
    },
    include: { signups: true },
  });
  return toEvent(record);
}

export async function updateEvent(
  guildId: string,
  eventId: string,
  input: {
    birthdayUserId?: string | null;
    characterEnabled?: boolean;
    description?: string;
    discordCleanupOnComplete?: boolean;
    durationMinutes?: number | null;
    game?: string;
    imageUrl?: string;
    paused?: boolean;
    pollHours?: number | null;
    recurrenceEnabled?: boolean;
    recurrenceEveryDays?: number | null;
    recurrenceEvery?: number | null;
    recurrenceUnit?: string | null;
    recurrencePublishDaysBefore?: number | null;
    reminderHours?: number[];
    requiredRoleId?: string | null;
    signupDeadline?: string | null;
    signupEnabled?: boolean;
    startsAt?: string;
    status?: string;
    tags?: unknown;
    title?: string;
    type?: string;
  },
): Promise<HubEvent | null> {
  const current = await prisma.hubEvent.findFirst({
    where: { id: eventId, guildId },
    select: {
      recurrenceEnabled: true,
      recurrenceEvery: true,
      recurrenceEveryDays: true,
      recurrenceNextAt: true,
      recurrenceUnit: true,
      startsAt: true,
    },
  });
  if (!current) {
    return null;
  }

  // Recurrencia: si se activa (o cambia el intervalo/unidad/fecha base)
  // recalculamos la próxima publicación. Si está apagada, se limpia. Editar
  // otros campos no reancla la serie (conserva recurrenceNextAt).
  const nextEnabled = input.recurrenceEnabled ?? current.recurrenceEnabled;
  const nextUnitIn =
    input.recurrenceUnit !== undefined
      ? (parseRecurrenceUnit(input.recurrenceUnit) ?? "days")
      : (parseRecurrenceUnit(current.recurrenceUnit) ?? "days");
  const nextEvery =
    input.recurrenceEvery !== undefined
      ? input.recurrenceEvery
      : input.recurrenceEveryDays !== undefined
        ? input.recurrenceEveryDays
        : (current.recurrenceEvery ?? current.recurrenceEveryDays);
  const nextStartsAt = input.startsAt
    ? new Date(input.startsAt)
    : current.startsAt;
  const recurrenceChanged =
    nextEnabled !== current.recurrenceEnabled ||
    nextEvery !== (current.recurrenceEvery ?? current.recurrenceEveryDays) ||
    nextUnitIn !== (parseRecurrenceUnit(current.recurrenceUnit) ?? "days") ||
    (input.startsAt !== undefined &&
      nextStartsAt.getTime() !== current.startsAt.getTime());
  let recurrenceNextAt = current.recurrenceNextAt;
  if (!nextEnabled || !nextEvery || nextEvery <= 0) {
    recurrenceNextAt = null;
  } else if (!current.recurrenceNextAt || recurrenceChanged) {
    recurrenceNextAt = advanceByUnit(nextStartsAt, nextEvery, nextUnitIn);
  }

  const record = await prisma.hubEvent.updateMany({
    where: { id: eventId, guildId },
    data: {
      birthdayUserId: input.birthdayUserId,
      characterEnabled: input.characterEnabled,
      completedAt: input.status === "completed" ? new Date() : undefined,
      description: input.description,
      discordCleanupOnComplete: input.discordCleanupOnComplete,
      durationMinutes: input.durationMinutes,
      game: input.game?.trim().toLowerCase() || undefined,
      imageUrl: input.imageUrl,
      paused: input.paused,
      pollHours:
        input.pollHours === undefined ? undefined : input.pollHours || null,
      recurrenceEnabled: input.recurrenceEnabled,
      // Se escribe en el campo nuevo y, cuando la unidad es días, también en el
      // viejo: así cualquier lectura que no conozca recurrenceUnit sigue viendo
      // el intervalo correcto.
      recurrenceEveryDays:
        input.recurrenceEvery !== undefined ||
        input.recurrenceEveryDays !== undefined
          ? nextUnitIn === "days"
            ? nextEvery
            : null
          : input.recurrenceEveryDays,
      recurrenceEvery: input.recurrenceEvery,
      recurrenceUnit: input.recurrenceUnit,
      recurrencePublishDaysBefore: input.recurrencePublishDaysBefore,
      recurrenceNextAt,
      reminderHours: input.reminderHours,
      requiredRoleId:
        input.requiredRoleId === undefined
          ? undefined
          : input.requiredRoleId || null,
      // Si cambia (o se limpia) el cierre de inscripciones, reseteamos el
      // marcador de "aviso ya actualizado por cierre": si vuelve a ser
      // futuro se re-abre, y si vuelve a pasar se re-renderiza de nuevo.
      signupClosedAt: input.signupDeadline !== undefined ? null : undefined,
      signupEnabled: input.signupEnabled,
      signupDeadline:
        input.signupDeadline === null
          ? null
          : input.signupDeadline
            ? new Date(input.signupDeadline)
            : undefined,
      startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
      status: input.status,
      // Al guardar etiquetas se limpian las columnas viejas: si no, una lista
      // vacía haría reaparecer la etiqueta única del modelo anterior.
      tagColor: input.tags === undefined ? undefined : null,
      tagLabel: input.tags === undefined ? undefined : null,
      tags:
        input.tags === undefined ? undefined : normalizeEventTags(input.tags),
      title: input.title,
      type: input.type,
    },
  });
  if (record.count === 0) {
    return null;
  }
  return getEvent(guildId, eventId);
}

// Marca como enviados ciertos recordatorios (horas) de un evento. Devuelve
// el evento actualizado o null si no existe. Las horas se guardan tal como las
// reporta el bot (deduplicadas y redondeadas, sin filtrar): si el bot mandó un
// aviso, el marcador tiene que quedar guardado aunque esa hora ya no esté en el
// form. Filtrarlas acá dejaba al bot repitiendo el aviso para siempre.
export async function markEventRemindersSent(
  guildId: string,
  eventId: string,
  hours: number[],
  messageIds: string[] = [],
): Promise<HubEvent | null> {
  const current = await prisma.hubEvent.findFirst({
    where: { id: eventId, guildId },
    select: { reminderMessageIds: true, reminderSentHours: true },
  });
  if (!current) {
    return null;
  }
  const mergedHours = Array.from(
    new Set([
      ...current.reminderSentHours,
      ...hours
        .filter((hour) => Number.isFinite(hour))
        .map((hour) => Math.round(hour)),
    ]),
  );
  const mergedMessages = Array.from(
    new Set([...current.reminderMessageIds, ...messageIds]),
  );
  await prisma.hubEvent.updateMany({
    where: { id: eventId, guildId },
    data: {
      reminderMessageIds: mergedMessages,
      reminderSentHours: mergedHours,
    },
  });
  return getEvent(guildId, eventId);
}

// Marca como enviado el informe de asistencia de un evento completado.
export async function markEventReportSent(
  guildId: string,
  eventId: string,
): Promise<HubEvent | null> {
  const record = await prisma.hubEvent.updateMany({
    where: { id: eventId, guildId },
    data: { reportSentAt: new Date() },
  });
  if (record.count === 0) {
    return null;
  }
  return getEvent(guildId, eventId);
}

// Eventos publicados cuyo cierre de inscripciones ya pasó y a los que todavía
// no se les re-renderizó el aviso (embed rojo + botones deshabilitados).
// Solo miramos cierres de las últimas 24 h para no perseguir eventos viejos.
export async function listEventsPendingCloseAnnouncement(
  now: Date = new Date(),
): Promise<HubEvent[]> {
  const records = await prisma.hubEvent.findMany({
    where: {
      publishChannelId: { not: null },
      signupClosedAt: null,
      signupDeadline: {
        gte: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        lte: now,
      },
      status: "scheduled",
    },
    include: { signups: { orderBy: { createdAt: "asc" } } },
  });
  return records.map((record) => toEvent(record));
}

// Margen después del final para dar por terminado un evento (por si se
// estira) y duración asumida cuando el evento no la tiene cargada.
const EVENT_DEFAULT_DURATION_MINUTES = 180;

// Momento en que el evento ya terminó: inicio + duración (o 3 h) + 1 h. Es la
// referencia del cierre automático: nadie marca "Completado" solo, así que sin
// esto el evento quedaba en la grilla y su aviso en Discord para siempre.
export function eventAutoCompleteAt(event: HubEvent): Date {
  const minutes = event.durationMinutes ?? EVENT_DEFAULT_DURATION_MINUTES;
  return new Date(
    event.startsAt.getTime() + minutes * 60_000 + EVENT_AUTO_COMPLETE_GRACE_MS,
  );
}

// Eventos que ya terminaron y siguen "scheduled" (los que hay que completar
// solos). Quedan afuera:
//  - los pausados: pausar congela el evento a propósito;
//  - los moldes de una serie (recurrenceEnabled) SIN limpieza en Discord: ahí
//    cerrar la ocurrencia no aporta nada (no hay nada que borrar) y la tarjeta
//    desaparecería de la grilla hasta que se publique la próxima ocurrencia.
//    Con la limpieza activada sí se cierran: el cierre archiva la ocurrencia,
//    mueve la serie y la re-publica sola (ver applyEventCompletion).
export async function listEventsPendingAutoComplete(
  now: Date = new Date(),
): Promise<HubEvent[]> {
  const records = await prisma.hubEvent.findMany({
    where: {
      // Un cumpleaños no se completa: se mueve solo a su próxima fecha (ver el
      // scheduler de recurrencia). Completarlo lo congelaría en el día que pasó
      // y la web no lo mostraría nunca más.
      type: { not: BIRTHDAY_EVENT_TYPE },
      OR: [{ recurrenceEnabled: false }, { discordCleanupOnComplete: true }],
      paused: false,
      // Filtro grueso en SQL (descarta los que ni empezaron) y fino en memoria,
      // porque el final depende de la duración de cada evento.
      startsAt: { lte: new Date(now.getTime() - EVENT_AUTO_COMPLETE_GRACE_MS) },
      status: "scheduled",
    },
    include: { signups: { orderBy: { createdAt: "asc" } } },
  });
  return records
    .map((record) => toEvent(record))
    .filter((event) => eventAutoCompleteAt(event).getTime() <= now.getTime());
}

// Eventos ya publicados en Discord que todavía no empezaron. Se usan para
// re-renderizar los avisos cuando cambia algo global del módulo (roles, ejes
// o emojis del catálogo): el roster del embed queda "congelado" hasta que
// alguien se anota, así que hay que refrescarlo a mano.
export async function listPublishedUpcomingEvents(
  guildId: string,
  now: Date = new Date(),
): Promise<HubEvent[]> {
  const records = await prisma.hubEvent.findMany({
    where: {
      guildId,
      publishChannelId: { not: null },
      startsAt: { gt: now },
      status: "scheduled",
    },
    include: { signups: { orderBy: { createdAt: "asc" } } },
    orderBy: { startsAt: "asc" },
    take: 25,
  });
  return records.map((record) => toEvent(record));
}

// Guilds que tienen algún evento cargado. Se usa al arrancar el API para
// re-renderizar los avisos ya publicados: el embed queda "congelado" con el
// formato con el que se publicó hasta que alguien se anota (o se guarda el
// evento), así que un cambio de layout no se ve hasta el próximo refresco.
export async function listGuildIdsWithEvents(): Promise<string[]> {
  const rows = await prisma.hubEvent.findMany({
    select: { guildId: true },
    distinct: ["guildId"],
  });
  return rows.map((row) => row.guildId);
}

// Marca que el aviso ya fue actualizado por cierre de inscripciones.
export async function markEventSignupClosed(
  guildId: string,
  eventId: string,
): Promise<void> {
  await prisma.hubEvent.updateMany({
    where: { id: eventId, guildId },
    data: { signupClosedAt: new Date() },
  });
}

// Series de recurrencia activas (recurrenceEnabled y no pausadas). No filtra
// por fecha: el scheduler decide en cada tick si ya entró en la ventana de
// publicación (X días antes de la fecha del evento) y crea la ocurrencia.
export async function listRecurrenceSeries(): Promise<HubEvent[]> {
  const records = await prisma.hubEvent.findMany({
    where: {
      // El intervalo puede estar en recurrenceEvery (nuevo) o en
      // recurrenceEveryDays (series viejas): hay que aceptar los dos.
      OR: [
        { recurrenceEvery: { not: null } },
        { recurrenceEveryDays: { not: null } },
      ],
      paused: false,
      recurrenceEnabled: true,
      recurrenceNextAt: { not: null },
    },
    include: { signups: { orderBy: { createdAt: "asc" } } },
  });
  return records.map((record) => toEvent(record));
}

// Avanza la próxima publicación de una serie recurrente.
export async function setEventRecurrenceNext(
  guildId: string,
  eventId: string,
  nextAt: Date,
): Promise<void> {
  await prisma.hubEvent.updateMany({
    where: { id: eventId, guildId },
    data: { recurrenceNextAt: nextAt },
  });
}

// Guarda (o limpia) la info de publicación en Discord de un evento. Se usa
// después de sincronizar con Discord para persistir los ids resultantes.
export async function setEventDiscordInfo(
  guildId: string,
  eventId: string,
  input: {
    discordEventConfig?: EventDiscordConfig | null;
    discordEventId?: string | null;
    discordMessageIds?: string[] | null;
    discordPollMessageId?: string | null;
    publishChannelId?: string | null;
    reminderMessageIds?: string[] | null;
    voiceChannelId?: string | null;
  },
): Promise<HubEvent | null> {
  const data: Record<string, unknown> = {};
  if (input.discordEventConfig !== undefined) {
    data.discordEventConfig = input.discordEventConfig;
  }
  if (input.discordEventId !== undefined) {
    data.discordEventId = input.discordEventId;
  }
  if (input.discordMessageIds !== undefined) {
    data.discordMessageIds = input.discordMessageIds ?? [];
  }
  if (input.discordPollMessageId !== undefined) {
    data.discordPollMessageId = input.discordPollMessageId;
  }
  if (input.publishChannelId !== undefined) {
    data.publishChannelId = input.publishChannelId;
  }
  if (input.reminderMessageIds !== undefined) {
    data.reminderMessageIds = input.reminderMessageIds ?? [];
  }
  if (input.voiceChannelId !== undefined) {
    data.voiceChannelId = input.voiceChannelId;
  }

  const record = await prisma.hubEvent.updateMany({
    where: { id: eventId, guildId },
    data,
  });
  if (record.count === 0) {
    return null;
  }
  return getEvent(guildId, eventId);
}

export async function deleteEvent(
  guildId: string,
  eventId: string,
): Promise<boolean> {
  const result = await prisma.hubEvent.deleteMany({
    where: { id: eventId, guildId },
  });
  return result.count > 0;
}

// ¿Es la misma clase? Se compara sin distinguir mayúsculas ni espacios, y
// cuando falta algún dato se considera que SÍ lo es (no invalidamos nada por
// falta de información).
function sameClass(left?: string | null, right?: string | null): boolean {
  const a = left?.trim().toLowerCase();
  const b = right?.trim().toLowerCase();
  if (!a || !b) {
    return true;
  }
  return a === b;
}

// Personaje recordado de un jugador en la guild (para precargar los signups).
// `wowClass` es la clase con la que se está anotando AHORA: si cambió de clase
// el nombre viejo no aplica (juega otro personaje) y devolvemos undefined para
// que se lo vuelvan a pedir.
export async function getEventPlayerCharacter(
  guildId: string,
  userId: string,
  wowClass?: string,
): Promise<string | undefined> {
  const record = await prisma.eventPlayerProfile.findUnique({
    where: { guildId_userId: { guildId, userId } },
    select: { character: true, wowClass: true },
  });
  const character = record?.character?.trim();
  if (!character || !sameClass(record?.wowClass, wowClass)) {
    return undefined;
  }
  return character;
}

// Datos recordados del jugador, para que el asistente del bot no le pregunte
// clase y spec en cada evento: la ficha del roster (clase + spec, del mismo
// juego) o, si no tiene ficha, cómo se anotó la última vez. El rol sale del
// catálogo, porque la ficha no lo guarda.
// `character` es el personaje recordado (con SU clase: el bot compara las dos
// para saber si el nombre viejo sigue sirviendo).
export type EventPlayerMemory = {
  character?: string;
  role?: string;
  spec?: string;
  wowClass?: string;
};

export async function getEventPlayerProfile(
  guildId: string,
  userId: string,
  game?: string,
): Promise<EventPlayerMemory> {
  const [saved, profile, lastSignup] = await Promise.all([
    prisma.eventPlayerProfile.findUnique({
      where: { guildId_userId: { guildId, userId } },
      select: {
        character: true,
        resetAt: true,
        role: true,
        spec: true,
        wowClass: true,
      },
    }),
    prisma.rosterProfile.findUnique({
      where: { guildId_userId: { guildId, userId } },
      select: { className: true, game: true, specName: true, updatedAt: true },
    }),
    prisma.eventSignup.findFirst({
      where: {
        event: game ? { game } : undefined,
        guildId,
        userId,
        wowClass: { not: null },
      },
      orderBy: { updatedAt: "desc" },
      select: { role: true, spec: true, updatedAt: true, wowClass: true },
    }),
  ]);

  // Con "Resetear registro" se marca la hora: lo que sea anterior a esa marca no
  // se usa para precargar. Así el reset se sostiene aunque el roster o una
  // inscripción vieja todavía tengan la clase de antes.
  const resetAt = saved?.resetAt?.getTime() ?? 0;
  const isFresh = (date?: Date | null): boolean =>
    Boolean(date && date.getTime() > resetAt);

  // El REGISTRO manda: es la última clase/spec/rol que la persona eligió en una
  // inscripción (asistente del bot o formulario de la web). La ficha del roster
  // y las inscripciones son de dónde salió esa elección la primera vez, pero no
  // pueden pisarla: si no, cambiar de PJ en un evento y volver a anotarse
  // devolvía la clase de la ficha.
  const memory: EventPlayerMemory = {
    role: saved?.role ?? undefined,
    spec: saved?.spec ?? undefined,
    wowClass: saved?.wowClass?.trim() || undefined,
  };

  // 1) Sin registro (nunca eligió o lo reseteó): la ficha del roster, que es la
  // clase y la spec que el miembro mantiene para raidear. Sólo vale si es del
  // mismo juego que el evento.
  const profileGame = profile?.game?.trim();
  const profileClass = profile?.className?.trim();
  const profileSpec = profile?.specName?.trim();
  if (
    !memory.wowClass &&
    profileClass &&
    profileSpec &&
    (!game || profileGame === game) &&
    isFresh(profile?.updatedAt)
  ) {
    const specs = await listRaidSpecs(guildId, game ?? profileGame);
    const row = specs.find(
      (spec) =>
        spec.className === profileClass && spec.specName === profileSpec,
    );
    if (row) {
      memory.wowClass = profileClass;
      memory.role = row.role;
      memory.spec = profileSpec;
    }
  }

  // 2) Sin registro ni ficha (o con una spec que ya no está en el catálogo): la
  // última inscripción del mismo juego, si es posterior al reset. Cuando el
  // registro ya tiene clase, la inscripción sólo completa la spec de ESA misma
  // clase: si no, una fila vieja de otro PJ devolvía la clase cambiada.
  if (
    !memory.spec &&
    lastSignup?.wowClass &&
    isFresh(lastSignup.updatedAt) &&
    (!memory.wowClass || sameClass(memory.wowClass, lastSignup.wowClass))
  ) {
    memory.wowClass = lastSignup.wowClass;
    memory.role = lastSignup.role ?? undefined;
    memory.spec = lastSignup.spec ?? undefined;
  }

  // El personaje recordado sólo sirve para la clase con la que se anotó: si el
  // jugador cambió de clase juega otro PJ y el bot se lo vuelve a pedir.
  if (sameClass(saved?.wowClass, memory.wowClass)) {
    memory.character = saved?.character?.trim() || undefined;
  }

  return memory;
}

// Guarda (o borra, con null) el personaje recordado del jugador.
// `wowClass === undefined` deja la clase guardada como estaba.
async function setEventPlayerCharacter(
  guildId: string,
  userId: string,
  character: string | null,
  wowClass?: string | null,
): Promise<void> {
  const classValue =
    wowClass === undefined ? undefined : wowClass?.trim() || null;
  await prisma.eventPlayerProfile.upsert({
    where: { guildId_userId: { guildId, userId } },
    create: { character, guildId, userId, wowClass: classValue ?? null },
    update:
      classValue === undefined
        ? { character }
        : { character, wowClass: classValue },
  });
}

// Guarda la clase/spec/rol elegidos (el asistente del bot o el formulario de la
// web). Es la elección explícita que después precarga el resto de los eventos:
// por eso se guarda aunque no haya personaje, y por eso sobrevive a "Quitar
// inscripción" (que borra la fila del evento, no la memoria).
async function setEventPlayerChoice(
  guildId: string,
  userId: string,
  choice: { role?: string; spec?: string; wowClass: string },
): Promise<void> {
  const existing = await prisma.eventPlayerProfile.findUnique({
    where: { guildId_userId: { guildId, userId } },
    select: { wowClass: true },
  });
  const storedClass = existing?.wowClass?.trim();
  // Si cambió de clase, el personaje guardado era de la otra y se olvida: si no,
  // el nombre viejo se ofrecería como PJ de la clase nueva.
  const classChanged = Boolean(storedClass && !sameClass(storedClass, choice.wowClass));
  await prisma.eventPlayerProfile.upsert({
    where: { guildId_userId: { guildId, userId } },
    create: {
      character: null,
      guildId,
      role: choice.role ?? null,
      spec: choice.spec ?? null,
      userId,
      wowClass: choice.wowClass,
    },
    update: {
      ...(classChanged ? { character: null } : {}),
      role: choice.role ?? null,
      spec: choice.spec ?? null,
      wowClass: choice.wowClass,
    },
  });
}

// Upsert de la inscripción del usuario actual. Devuelve la inscripción.
// El personaje se recuerda por jugador (es el REGISTRO): si no viene en el
// request se hereda el último que usó, con la clase elegida, y si el registro ya
// no tiene uno la copia de este evento se anula. Así el registro manda: cambiar
// o borrar el personaje se sostiene en la próxima anotación en vez de volver
// desde la fila vieja del evento.
export async function upsertSignup(input: {
  character?: string;
  eventId: string;
  guildId: string;
  note?: string;
  role?: string;
  spec?: string;
  status: string;
  userId: string;
  username: string;
  wowClass?: string;
}): Promise<EventSignup> {
  // La clase/spec/rol que llegan en este PUT son una elección explícita (el
  // asistente del bot o el formulario de la web), así que se guardan en el
  // registro: es lo que precarga la próxima inscripción incluso si después se
  // quita la inscripción de este evento. Va antes del personaje porque, si la
  // clase cambió, invalida el PJ que había.
  if (input.wowClass?.trim()) {
    await setEventPlayerChoice(input.guildId, input.userId, {
      role: input.role,
      spec: input.spec,
      wowClass: input.wowClass.trim(),
    });
  }

  const providedCharacter = input.character?.trim();
  let character: string | null;
  if (providedCharacter) {
    // Vino un personaje: se guarda en la inscripción y se recuerda CON la
    // clase que eligió, para saber más adelante si sigue siendo el mismo PJ.
    // Sin clase en el request se conserva la que ya tenía el registro.
    character = providedCharacter;
    await setEventPlayerCharacter(
      input.guildId,
      input.userId,
      character,
      input.wowClass,
    );
  } else if (input.character !== undefined) {
    // Lo vaciaron a propósito: se olvida el personaje (la clase y la spec
    // quedan: eso se borra con "Resetear registro"). No se mira la inscripción
    // de este evento, porque si esa fila todavía no tenía personaje el
    // "olvidalo" no hacía nada y el recordado volvía.
    character = null;
    await setEventPlayerCharacter(input.guildId, input.userId, null);
  } else {
    // No lo mandaron: heredamos el del registro para ESA MISMA clase. Si el
    // registro ya no tiene personaje (se borró o es de otra clase) queda null,
    // así la copia del evento no conserva uno que el jugador ya cambió.
    character =
      (await getEventPlayerCharacter(
        input.guildId,
        input.userId,
        input.wowClass,
      )) ?? null;
  }
  const record = await prisma.eventSignup.upsert({
    where: {
      eventId_userId: { eventId: input.eventId, userId: input.userId },
    },
    create: {
      character,
      eventId: input.eventId,
      guildId: input.guildId,
      note: input.note,
      role: input.role,
      spec: input.spec,
      status: input.status,
      userId: input.userId,
      username: input.username,
      wowClass: input.wowClass,
    },
    update: {
      character,
      note: input.note,
      role: input.role,
      spec: input.spec,
      status: input.status,
      username: input.username,
      wowClass: input.wowClass,
    },
  });
  return toSignup(record);
}

export async function deleteSignup(
  guildId: string,
  eventId: string,
  userId: string,
): Promise<boolean> {
  const result = await prisma.eventSignup.deleteMany({
    where: { guildId, eventId, userId },
  });
  return result.count > 0;
}

// Sin tildes y en mayúsculas: el título lo escribe una persona ("MIERCOLES")
// y el día que devuelve Intl viene con tilde ("miércoles").
function normalizeDay(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

function archivedEventTitle(title: string, startsAt: Date): string {
  // En la zona de la guild: el servidor corre en UTC y un evento de las 21:00
  // cae en el día siguiente si se formatea en otra zona (el raid del miércoles
  // se archivaba como jueves).
  const dateParts = new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: GUILD_TIME_ZONE,
    weekday: "long",
    year: "numeric",
  }).formatToParts(startsAt);
  const getPart = (type: string): string =>
    dateParts.find((part) => part.type === type)?.value ?? "";

  const cleaned = title.trim();
  const date = `${getPart("day")}/${getPart("month")}/${getPart("year")}`;
  const weekday = getPart("weekday").toUpperCase();

  // "Raid MIERCOLES - MIÉRCOLES 25/11" se lee como un rango de dos días: si el
  // título ya dice el día, la fecha sola alcanza para distinguir la ocurrencia.
  if (normalizeDay(cleaned).includes(normalizeDay(weekday))) {
    return `${cleaned} - ${date}`;
  }

  return `${cleaned} - ${weekday} ${date}`;
}

// Archiva la ocurrencia que terminó: crea una fila "completed" con los datos de
// esa fecha y MUEVE las inscripciones, así el historial del admin conserva el
// roster de cada ocurrencia aunque el molde de la serie siga avanzando.
export async function archiveEventOccurrence(
  guildId: string,
  eventId: string,
): Promise<HubEvent | null> {
  const event = await prisma.hubEvent.findFirst({
    where: { id: eventId, guildId },
  });
  if (!event) {
    return null;
  }

  const archived = await prisma.hubEvent.create({
    data: {
      characterEnabled: event.characterEnabled,
      completedAt: new Date(),
      createdByUserId: event.createdByUserId,
      createdByUsername: event.createdByUsername,
      description: event.description,
      durationMinutes: event.durationMinutes,
      game: event.game,
      guildId,
      imageUrl: event.imageUrl,
      // La copia del historial no repite la serie ni su publicación.
      recurrenceEnabled: false,
      reminderHours: [],
      requiredRoleId: event.requiredRoleId,
      signupDeadline: event.signupDeadline,
      startsAt: event.startsAt,
      status: "completed",
      tags: (event.tags ?? []) as Prisma.InputJsonValue,
      title: archivedEventTitle(event.title, event.startsAt),
      type: event.type,
    },
  });

  await prisma.eventSignup.updateMany({
    data: { eventId: archived.id },
    where: { eventId, guildId },
  });

  return getEvent(guildId, archived.id);
}

// ¿Ya hay otro evento de la misma serie en esa fecha exacta? El molde no debe
// pisar una ocurrencia ya publicada (quedarían dos avisos para la misma fecha).
export async function eventExistsAt(
  guildId: string,
  startsAt: Date,
  title: string,
  excludeEventId: string,
): Promise<boolean> {
  const found = await prisma.hubEvent.findFirst({
    where: {
      guildId,
      id: { not: excludeEventId },
      startsAt,
      title,
    },
    select: { id: true },
  });
  return Boolean(found);
}

// Limpia la ocurrencia de una serie: borra el rastro en Discord de esa fecha y
// reinicia los marcadores, conservando el molde (config, recurrencia y
// publicación) y moviéndolo a la próxima fecha de la serie.
export async function resetEventOccurrence(
  guildId: string,
  eventId: string,
  input: {
    recurrenceNextAt: Date;
    // El cierre de inscripciones viaja con la serie (mismo offset respecto del
    // inicio): si no, queda en el pasado y el evento aparece "cerrado".
    signupDeadline: Date | null;
    startsAt: Date;
  },
): Promise<HubEvent | null> {
  const result = await prisma.hubEvent.updateMany({
    where: { id: eventId, guildId },
    data: {
      completedAt: null,
      discordEventId: null,
      discordMessageIds: [],
      discordPollMessageId: null,
      recurrenceNextAt: input.recurrenceNextAt,
      reminderMessageIds: [],
      // Si no se limpian, la ocurrencia nueva nunca manda sus recordatorios.
      reminderSentHours: [],
      reportSentAt: null,
      signupClosedAt: null,
      signupDeadline: input.signupDeadline,
      startsAt: input.startsAt,
      status: "scheduled",
    },
  });
  if (result.count === 0) {
    return null;
  }
  return getEvent(guildId, eventId);
}

// Resetear la inscripción: borra la fila de este evento Y olvida el personaje
// recordado del jugador, así la próxima vez se anota desde cero (rol,
// clase/spec y personaje). Distinto de "quitar inscripción", que solo borra la
// fila (el personaje recordado se mantiene).
export async function resetSignup(
  guildId: string,
  eventId: string,
  userId: string,
): Promise<boolean> {
  const deleted = await deleteSignup(guildId, eventId, userId);
  // Se olvida TODO el registro (personaje, clase, spec y rol) y se deja la hora:
  // lo anterior a esta marca —la ficha del roster y las inscripciones viejas— no
  // se vuelve a usar para precargar, así el bot pregunta de nuevo en vez de
  // devolver la clase que la persona acaba de borrar.
  const resetAt = new Date();
  await prisma.eventPlayerProfile.upsert({
    where: { guildId_userId: { guildId, userId } },
    create: {
      character: null,
      guildId,
      resetAt,
      role: null,
      spec: null,
      userId,
      wowClass: null,
    },
    update: {
      character: null,
      resetAt,
      role: null,
      spec: null,
      wowClass: null,
    },
  });
  return deleted;
}

export type EventImage = {
  createdAt: Date;
  dataUrl: string;
  guildId: string;
  id: string;
  name?: string;
  updatedAt: Date;
};

export async function listEventImages(guildId: string): Promise<EventImage[]> {  const records = await prisma.eventImage.findMany({    where: { guildId },
    orderBy: { createdAt: "desc" },
  });
  return records.map((record) => ({
    createdAt: record.createdAt,
    dataUrl: record.dataUrl,
    guildId: record.guildId,
    id: record.id,
    name: record.name ?? undefined,
    updatedAt: record.updatedAt,
  }));
}

// Ruta pública de una imagen de la biblioteca y sus bytes. La lista entrega la
// ruta (no la data URL): la biblioteca viajaba entera en cada apertura del form
// de eventos.
export function eventLibraryImagePath(
  guildId: string,
  imageId: string,
): string {
  return `/public/guilds/${encodeURIComponent(guildId)}/events/images/${encodeURIComponent(imageId)}`;
}

export async function getEventImageData(
  guildId: string,
  imageId: string,
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const record = await prisma.eventImage.findFirst({
select: { dataUrl: true },
where: { guildId, id: imageId },
  });
  const match = record?.dataUrl.match(
/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/,
  );
  if (!match) {
return null;
  }
  return { buffer: Buffer.from(match[2], "base64"), mimeType: match[1] };
}

export async function createEventImage(input: {
  dataUrl: string;
  guildId: string;
  name?: string;
}): Promise<EventImage> {
  const record = await prisma.eventImage.create({
    data: {
      dataUrl: input.dataUrl,
      guildId: input.guildId,
      name: input.name,
    },
  });
  return {
    createdAt: record.createdAt,
    dataUrl: record.dataUrl,
    guildId: record.guildId,
    id: record.id,
    name: record.name ?? undefined,
    updatedAt: record.updatedAt,
  };
}

export async function deleteEventImage(
  guildId: string,
  imageId: string,
): Promise<boolean> {
  const result = await prisma.eventImage.deleteMany({
    where: { id: imageId, guildId },
  });
  return result.count > 0;
}
