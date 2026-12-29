import { prisma } from "../db/prisma.js";
import { computeDecay, DECAY_EXPEL_WARNING_DAYS } from "./xp-decay.js";
import {
  getXpConfig,
  levelForXp,
  xpRequiredForLevel,
} from "./xp-config-store.js";

export type XpProfile = {
  guildId: string;
  level: number;
  messageCount: number;
  updatedAt: string;
  userId: string;
  voiceMinutes: number;
  xp: number;
};

export type AddXpResult = {
  level: number;
  leveledUp: boolean;
  previousLevel: number;
  profile: XpProfile;
  xp: number;
};

// Clave del mes calendario en UTC: `YYYY-MM`. El ranking mensual de Home se
// apoya en esto, así que el corte es siempre UTC (no la zona del servidor).
export function xpMonthKey(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function toXpProfile(record: {
  guildId: string;
  level: number;
  messageCount: number;
  updatedAt: Date;
  userId: string;
  voiceMinutes: number;
  xp: number;
}): XpProfile {
  return {
    guildId: record.guildId,
    level: record.level,
    messageCount: record.messageCount,
    updatedAt: record.updatedAt.toISOString(),
    userId: record.userId,
    voiceMinutes: record.voiceMinutes,
    xp: record.xp,
  };
}

export async function getXpProfile(
  guildId: string,
  userId: string,
): Promise<XpProfile | null> {
  const record = await prisma.xpProfile.findUnique({
    where: { guildId_userId: { guildId, userId } },
  });

  return record ? toXpProfile(record) : null;
}

/**
 * Registra XP acumulada para un usuario en una guild y recalcula su nivel.
 * La XP es acumulativa: se suma al total y el nivel se deriva de la formula.
 * Si hay un cap de nivel (maxLevel > 0), el nivel no sube mas alla del cap,
 * pero la XP, mensajes y minutos se siguen acumulando.
 */
export async function addXp(input: {
  amount: number;
  guildId: string;
  // XP sin los multiplicadores de rol. Si no viene (consumidores viejos), se
  // toma igual a `amount`: cuenta como si no hubiera habido multiplicador.
  rawAmount?: number;
  source?: "message" | "voice";
  userId: string;
}): Promise<AddXpResult> {
  const safeAmount = Math.max(0, Math.floor(input.amount));
  const safeRawAmount = Math.max(
    0,
    Math.floor(input.rawAmount ?? input.amount),
  );
  const source = input.source ?? "message";

  const existing = await getXpProfile(input.guildId, input.userId);
  const xpConfig = await getXpConfig(input.guildId);

  if (safeAmount === 0) {
    const profile = existing ?? {
      guildId: input.guildId,
      level: 0,
      messageCount: 0,
      updatedAt: new Date().toISOString(),
      userId: input.userId,
      voiceMinutes: 0,
      xp: 0,
    };

    return {
      level: profile.level,
      leveledUp: false,
      previousLevel: profile.level,
      profile,
      xp: profile.xp,
    };
  }

  const previousXp = existing?.xp ?? 0;
  const previousLevel = existing?.level ?? 0;
  const nextXp = previousXp + safeAmount;

  let nextLevel = levelForXp(nextXp, xpConfig.levelBaseXp);
  if (xpConfig.maxLevel > 0) {
    nextLevel = Math.min(nextLevel, xpConfig.maxLevel);
  }

  const nextMessageCount =
    (existing?.messageCount ?? 0) + (source === "message" ? 1 : 0);
  const nextVoiceMinutes =
    (existing?.voiceMinutes ?? 0) + (source === "voice" ? 1 : 0);
  // Marca de actividad por tipo: es lo que alimenta el decaimiento (la voz
  // protege más que el mensaje, y las dos juntas más que cualquiera sola).
  const activityNow = new Date();
  const activityMark =
    source === "voice"
      ? { lastVoiceAt: activityNow }
      : { lastMessageAt: activityNow };

  const record = await prisma.xpProfile.upsert({
    where: {
      guildId_userId: {
        guildId: input.guildId,
        userId: input.userId,
      },
    },
    update: {
      ...activityMark,
      level: nextLevel,
      messageCount: nextMessageCount,
      voiceMinutes: nextVoiceMinutes,
      xp: nextXp,
    },
    create: {
      ...activityMark,
      guildId: input.guildId,
      level: nextLevel,
      messageCount: nextMessageCount,
      userId: input.userId,
      voiceMinutes: nextVoiceMinutes,
      xp: nextXp,
    },
  });

  // Corte del mes: el total histórico no sirve para premiar a quien se sumó
  // ahora, así que la misma XP se acumula también en el mes en curso. El puesto
  // del mes se mide por `rawXp` (sin multiplicadores), así que las dos cifras se
  // guardan por separado.
  const month = xpMonthKey();
  await prisma.xpMonthlyProfile.upsert({
    where: {
      guildId_userId_month: {
        guildId: input.guildId,
        month,
        userId: input.userId,
      },
    },
    update: {
      messageCount: { increment: source === "message" ? 1 : 0 },
      rawXp: { increment: safeRawAmount },
      voiceMinutes: { increment: source === "voice" ? 1 : 0 },
      xp: { increment: safeAmount },
    },
    create: {
      guildId: input.guildId,
      messageCount: source === "message" ? 1 : 0,
      month,
      rawXp: safeRawAmount,
      userId: input.userId,
      voiceMinutes: source === "voice" ? 1 : 0,
      xp: safeAmount,
    },
  });

  return {
    level: nextLevel,
    leveledUp: nextLevel > previousLevel,
    previousLevel,
    profile: toXpProfile(record),
    xp: nextXp,
  };
}

/**
 * Devuelve el XP necesario para alcanzar el proximo nivel a partir del actual.
 */
export async function xpToNextLevel(
  guildId: string,
  userId: string,
): Promise<number | null> {
  const xpConfig = await getXpConfig(guildId);
  const profile = await getXpProfile(guildId, userId);

  if (!profile) {
    return xpRequiredForLevel(1, xpConfig.levelBaseXp);
  }

  return (
    xpRequiredForLevel(profile.level + 1, xpConfig.levelBaseXp) - profile.xp
  );
}

export type LeaderboardEntry = {
  lastKnownAvatarUrl?: string;
  lastKnownName?: string;
  level: number;
  messageCount: number;
  rank: number;
  userId: string;
  voiceMinutes: number;
  xp: number;
};

// Tope de filas del ranking de XP. El dashboard lo muestra completo; el límite
// está para que la lista no crezca sin fin si el servidor se llena.
export const LEADERBOARD_MAX_ROWS = 70;

export async function getLeaderboard(
  guildId: string,
  limit = LEADERBOARD_MAX_ROWS,
): Promise<LeaderboardEntry[]> {
  const records = await prisma.xpProfile.findMany({
    // Un perfil en 0 no está en el ranking: el que se quedó sin XP por
    // inactividad (y por eso fue expulsado) seguía figurando al final de la
    // lista para siempre, con nivel 0 y sin nada que lo justifique.
    where: { guildId, xp: { gt: 0 } },
    orderBy: [{ xp: "desc" }],
    take: Math.min(LEADERBOARD_MAX_ROWS, Math.max(1, limit)),
  });

  return records.map((record, index) => ({
    lastKnownAvatarUrl: record.lastKnownAvatarUrl ?? undefined,
    lastKnownName: record.lastKnownName ?? undefined,
    level: record.level,
    messageCount: record.messageCount,
    rank: index + 1,
    userId: record.userId,
    voiceMinutes: record.voiceMinutes,
    xp: record.xp,
  }));
}

/**
 * Ranking del mes en curso (o del mes que se pida): top de XP sumando chat y
 * voz. El nivel y la última identidad conocida salen de `XpProfile`, porque el
 * corte mensual solo guarda la actividad.
 *
 * Ordena y muestra `rawXp`: la XP del mes SIN los multiplicadores de rol. Con
 * los multiplicadores adentro, el que tiene el rol x3 le gana el puesto a quien
 * participó más, sólo por tener el rol.
 */
export async function getMonthlyLeaderboard(
  guildId: string,
  options: { limit?: number; month?: string } = {},
): Promise<LeaderboardEntry[]> {
  const month = options.month ?? xpMonthKey();
  const records = await prisma.xpMonthlyProfile.findMany({
    orderBy: [{ rawXp: "desc" }, { messageCount: "desc" }, { userId: "asc" }],
    take: Math.min(25, Math.max(1, options.limit ?? 5)),
    where: { guildId, month, rawXp: { gt: 0 } },
  });

  if (records.length === 0) {
    return [];
  }

  const profiles = await prisma.xpProfile.findMany({
    where: { guildId, userId: { in: records.map((record) => record.userId) } },
  });
  const profilesByUser = new Map(
    profiles.map((profile) => [profile.userId, profile]),
  );

  return records.map((record, index) => {
    const profile = profilesByUser.get(record.userId);

    return {
      lastKnownAvatarUrl: profile?.lastKnownAvatarUrl ?? undefined,
      lastKnownName: profile?.lastKnownName ?? undefined,
      level: profile?.level ?? 0,
      messageCount: record.messageCount,
      rank: index + 1,
      userId: record.userId,
      voiceMinutes: record.voiceMinutes,
      xp: record.rawXp,
    };
  });
}

// Guarda la última identidad vista de cada miembro (nombre + avatar) en los
// perfiles que cambiaron. Es lo que evita que el leaderboard muestre "@id"
// cuando alguien sale del server o cuando Discord nos rate-limitea: la próxima
// carga ya tiene el último nombre/avatar conocido. Best-effort.
export async function saveLeaderboardIdentities(
  guildId: string,
  identities: Array<{
    avatarUrl?: string | null;
    name?: string | null;
    userId: string;
  }>,
): Promise<void> {
  if (identities.length === 0) {
    return;
  }

  const records = await prisma.xpProfile.findMany({
    select: {
      lastKnownAvatarUrl: true,
      lastKnownName: true,
      userId: true,
    },
    where: { guildId, userId: { in: identities.map((row) => row.userId) } },
  });
  const current = new Map(records.map((row) => [row.userId, row]));

  const updates = identities.filter((identity) => {
    const existing = current.get(identity.userId);
    if (!existing) {
      return false;
    }
    const name = identity.name?.trim() || null;
    const avatarUrl = identity.avatarUrl ?? null;
    return (
      existing.lastKnownName !== name ||
      existing.lastKnownAvatarUrl !== avatarUrl
    );
  });

  if (updates.length === 0) {
    return;
  }

  await prisma.$transaction(
    updates.map((identity) =>
      prisma.xpProfile.update({
        data: {
          lastKnownAvatarUrl: identity.avatarUrl ?? null,
          lastKnownName: identity.name?.trim() || null,
        },
        where: { guildId_userId: { guildId, userId: identity.userId } },
      }),
    ),
  );
}

/**
 * Lista todos los perfiles de XP de una guild (para exportar/migrar).
 */
export async function listXpProfiles(guildId: string): Promise<XpProfile[]> {
  const records = await prisma.xpProfile.findMany({
    where: { guildId },
    orderBy: [{ xp: "desc" }],
  });

  return records.map(toXpProfile);
}

export type XpImportEntry = {
  messageCount?: number;
  userId: string;
  voiceMinutes?: number;
  xp?: number;
  level?: number;
};

/**
 * Fija (upsert) el perfil de XP de un usuario con valores absolutos.
 * El nivel se recalcula desde la XP (respetando el cap si existe).
 */
export async function setXpProfile(input: {
  guildId: string;
  messageCount?: number;
  userId: string;
  voiceMinutes?: number;
  xp: number;
}): Promise<XpProfile> {
  const safeXp = Math.max(0, Math.floor(input.xp));
  const xpConfig = await getXpConfig(input.guildId);

  let nextLevel = levelForXp(safeXp, xpConfig.levelBaseXp);
  if (xpConfig.maxLevel > 0) {
    nextLevel = Math.min(nextLevel, xpConfig.maxLevel);
  }

  const existing = await getXpProfile(input.guildId, input.userId);
  const nextMessageCount = input.messageCount ?? existing?.messageCount ?? 0;
  const nextVoiceMinutes = input.voiceMinutes ?? existing?.voiceMinutes ?? 0;

  const record = await prisma.xpProfile.upsert({
    where: {
      guildId_userId: { guildId: input.guildId, userId: input.userId },
    },
    update: {
      level: nextLevel,
      messageCount: nextMessageCount,
      voiceMinutes: nextVoiceMinutes,
      xp: safeXp,
    },
    create: {
      guildId: input.guildId,
      level: nextLevel,
      messageCount: nextMessageCount,
      userId: input.userId,
      voiceMinutes: nextVoiceMinutes,
      xp: safeXp,
    },
  });

  return toXpProfile(record);
}

/**
 * Importa una lista de perfiles de XP (migración estilo Enguage/MEE6).
 * Si la entrada trae xp, se usa directo; si no, se deriva del level.
 */
export async function importXpEntries(
  guildId: string,
  entries: XpImportEntry[],
): Promise<{ imported: number }> {
  const xpConfig = await getXpConfig(guildId);
  let imported = 0;

  for (const entry of entries) {
    const userId = entry.userId?.trim();
    if (!userId) {
      continue;
    }

    const xp =
      typeof entry.xp === "number" && entry.xp >= 0
        ? Math.floor(entry.xp)
        : xpRequiredForLevel(
            Math.max(1, Math.floor(entry.level ?? 0)),
            xpConfig.levelBaseXp,
          );

    await setXpProfile({
      guildId,
      messageCount: entry.messageCount,
      userId,
      voiceMinutes: entry.voiceMinutes,
      xp,
    });

    imported += 1;
  }

  return { imported };
}

/**
 * Fija el nivel de un usuario calculando la XP acumulada correspondiente.
 * Respeta el cap de nivel (maxLevel) si existe.
 */
export async function setXpLevel(
  guildId: string,
  userId: string,
  level: number,
): Promise<XpProfile> {
  const xpConfig = await getXpConfig(guildId);
  let safeLevel = Math.max(0, Math.floor(level));
  if (xpConfig.maxLevel > 0) {
    safeLevel = Math.min(safeLevel, xpConfig.maxLevel);
  }

  const xp = xpRequiredForLevel(safeLevel, xpConfig.levelBaseXp);
  return setXpProfile({ guildId, userId, xp });
}

/**
 * Reinicia el perfil de XP de un usuario a cero (nivel, XP, mensajes y voz).
 */
export async function resetXpProfile(
  guildId: string,
  userId: string,
): Promise<XpProfile> {
  return setXpProfile({
    guildId,
    messageCount: 0,
    userId,
    voiceMinutes: 0,
    xp: 0,
  });
}

/**
 * Elimina todos los perfiles de XP de una guild (reset total del leaderboard).
 */
export async function resetAllXp(guildId: string): Promise<{ reset: number }> {
  const result = await prisma.xpProfile.deleteMany({
    where: { guildId },
  });

  return { reset: result.count };
}

/**
 * Borra los perfiles de XP indicados (se usa para limpiar a quienes ya no
 * están en el servidor).
 */
export async function deleteXpProfiles(
  guildId: string,
  userIds: string[],
): Promise<number> {
  if (userIds.length === 0) {
    return 0;
  }
  const result = await prisma.xpProfile.deleteMany({
    where: { guildId, userId: { in: userIds } },
  });
  return result.count;
}

/**
 * Guilds que tienen perfiles de XP (para la limpieza periódica).
 */
export async function listXpGuildIds(): Promise<string[]> {
  const rows = await prisma.xpProfile.groupBy({ by: ["guildId"] });
  return rows.map((row) => row.guildId);
}

/**
 * Recalcula el nivel guardado de todos los perfiles desde su XP.
 *
 * El nivel es una función de la XP y de `levelBaseXp`, pero se guarda en la fila
 * y sólo se reescribe cuando el perfil gana XP o decae. Cambiar la XP base (o el
 * cap) dejaba a medio servidor con un nivel que ya no correspondía: en
 * producción, pasar de 50 a 60 dejó 31 de 68 perfiles desfasados y 4 con un rol
 * que no les tocaba. Con el decaimiento encendido eso además miente sobre cuánto
 * les falta para bajar, así que al cambiar la base hay que recalcular.
 */
export async function recalcXpLevels(
  guildId: string,
): Promise<{ updated: number }> {
  const xpConfig = await getXpConfig(guildId);
  const profiles = await prisma.xpProfile.findMany({
    select: { level: true, userId: true, xp: true },
    where: { guildId },
  });

  let updated = 0;
  for (const profile of profiles) {
    let nextLevel = levelForXp(profile.xp, xpConfig.levelBaseXp);
    if (xpConfig.maxLevel > 0) {
      nextLevel = Math.min(nextLevel, xpConfig.maxLevel);
    }
    if (nextLevel === profile.level) {
      continue;
    }
    await prisma.xpProfile.update({
      data: { level: nextLevel },
      where: { guildId_userId: { guildId, userId: profile.userId } },
    });
    updated += 1;
  }

  return { updated };
}

/**
 * Siembra las marcas de actividad de una guild con la última fecha conocida de
 * cada perfil (`updatedAt`).
 *
 * Existe sólo para el día que se enciende el decaimiento: los perfiles creados
 * antes no tienen `lastMessageAt`/`lastVoiceAt`, y sin marca el decaimiento los
 * ignora (el cálculo devuelve `null` para quien nunca participó). Se siembran
 * los dos con la misma fecha porque el acumulado no dice cuándo fue cada cosa.
 *
 * Sólo toca los que no tienen marca: correrlo dos veces no pisa datos buenos.
 */
export async function seedXpActivityMarks(guildId: string): Promise<number> {
  const result = await prisma.$executeRaw`
    update xp_profiles
       set "lastMessageAt" = "updatedAt",
           "lastVoiceAt" = "updatedAt"
     where "guildId" = ${guildId}
       and "lastMessageAt" is null
       and "lastVoiceAt" is null`;
  return Number(result);
}

export type DecaySummary = {
  // Perfiles a los que se les descontó algo.
  decayed: number;
  // Perfiles que bajaron de nivel (el bot tiene que re-aplicar roles).
  levelDown: number;
  // Avisos nuevos (bajas de rango y expulsiones) para que el bot los publique.
  notices: number;
};

/**
 * Rangos por nivel de la config, ordenados de mayor a menor, para saber qué
 * hito se pierde al bajar. Sólo cuenta los que tienen rol asignado.
 */
function rankMilestones(xpConfig: {
  levelRoles: Array<{ level: number; roleId: string }>;
}): number[] {
  return xpConfig.levelRoles
    .filter((rule) => rule.roleId)
    .map((rule) => rule.level)
    .sort((left, right) => right - left);
}

/**
 * Aplica el decaimiento por inactividad de una guild.
 *
 * Es idempotente y no tiene catch-up: el tramo se cuenta desde `lastDecayAt` (o
 * desde el final de la gracia la primera vez), así que correrlo dos veces el
 * mismo día no descuenta dos veces y un barrido que no corrió no acumula deuda.
 *
 * Los `immuneUserIds` son los que no decaen: hoy, los boosters de Nitro. Sostienen
 * el servidor con la suscripción, así que se los considera activos aunque no
 * escriban (ni se les manda el MD de inactividad ni se los expulsa).
 *
 * La XP NUNCA baja del piso del nivel 0 y el ranking mensual no se toca: es un
 * corte de "quién hizo algo este mes", no un acumulado.
 */
export async function applyXpDecay(
  guildId: string,
  now = new Date(),
  immuneUserIds: ReadonlySet<string> = new Set(),
): Promise<DecaySummary> {
  const xpConfig = await getXpConfig(guildId);
  const summary: DecaySummary = { decayed: 0, levelDown: 0, notices: 0 };
  if (!xpConfig.decayEnabled) {
    return summary;
  }

  const milestones = rankMilestones(xpConfig);
  const rankAtOrBelow = (level: number): number | null =>
    milestones.find((entry) => entry <= level) ?? null;

  const profiles = await prisma.xpProfile.findMany({
    select: {
      lastDecayAt: true,
      lastMessageAt: true,
      lastVoiceAt: true,
      level: true,
      userId: true,
      xp: true,
    },
    where: { guildId },
  });

  // La inmunidad es tiempo activo a los ojos del decaimiento: se corre la marca
  // de los inmunes para que el tramo que pasaron siéndolo no se les cobre
  // después. Si no, el día que un booster deja de serlo el barrido mediría todo
  // ese tiempo de una y le descontaría de golpe (hasta la expulsión). Lo que NO
  // se toca es `lastMessageAt` / `lastVoiceAt`: esos miden participación real,
  // no inmunidad, y definen la velocidad con la que decaen si algún día vuelven
  // a estar inactivos.
  if (immuneUserIds.size > 0) {
    await prisma.xpProfile.updateMany({
      data: { lastDecayAt: now },
      where: { guildId, userId: { in: [...immuneUserIds] } },
    });
  }

  for (const profile of profiles) {
    if (immuneUserIds.has(profile.userId)) {
      continue;
    }
    const decay = computeDecay({
      enabled: true,
      graceDays: xpConfig.decayGraceDays,
      lastDecayAt: profile.lastDecayAt,
      lastMessageAt: profile.lastMessageAt,
      lastVoiceAt: profile.lastVoiceAt,
      level: profile.level,
      levelBaseXp: xpConfig.levelBaseXp,
      levelsPerWeek: xpConfig.decayLevelsPerWeek,
      multipliers: xpConfig.decayMultipliers,
      now,
      startedAt: xpConfig.decayStartedAt
        ? new Date(xpConfig.decayStartedAt)
        : null,
      xp: profile.xp,
    });
    if (!decay) {
      continue;
    }

    const lastActivityAt = new Date(
      Math.max(
        profile.lastMessageAt?.getTime() ?? 0,
        profile.lastVoiceAt?.getTime() ?? 0,
      ),
    );
    // Un aviso por episodio de inactividad: si ya se le avisó después de su
    // última actividad no se repite; si volvió a participar y volvió a caer, el
    // aviso es nuevo.
    const notifiedSince = async (kind: string): Promise<boolean> =>
      Boolean(
        await prisma.xpDecayNotice.findFirst({
          orderBy: { createdAt: "desc" },
          select: { id: true },
          where: {
            createdAt: { gte: lastActivityAt },
            guildId,
            kind,
            userId: profile.userId,
          },
        }),
      );

    // Se quedó sin nada que descontar: si la expulsión está pedida, el aviso va
    // una sola vez por persona. Mirar sólo los avisos sin enviar no alcanzaba:
    // el perfil se queda en 0 para siempre, así que cada barrido creaba una
    // expulsión nueva de la misma persona.
    if (decay.amount === 0 && profile.xp <= 0) {
      if (xpConfig.decayExpelEnabled && !(await notifiedSince("expel"))) {
        await prisma.xpDecayNotice.create({
          data: {
            fromLevel: profile.level,
            guildId,
            kind: "expel",
            toLevel: profile.level,
            userId: profile.userId,
          },
        });
        summary.notices += 1;
      }
      continue;
    }

    // El aviso de "estás inactivo" sale al empezar a decaer, aunque el monto
    // todavía redondee a 0: es el momento en que la marca del dashboard aparece.
    if (!(await notifiedSince("inactive"))) {
      await prisma.xpDecayNotice.create({
        data: {
          fromLevel: profile.level,
          guildId,
          kind: "inactive",
          toLevel: profile.level,
          userId: profile.userId,
        },
      });
      summary.notices += 1;
    }

    // Última llamada antes de la expulsión: cuántos días de XP le quedan a la
    // tasa actual. Se avisa una vez, al cruzar el umbral.
    const perDay =
      (xpConfig.decayLevelsPerWeek *
        xpConfig.levelBaseXp *
        Math.max(1, profile.level) *
        xpConfig.decayMultipliers[decay.pattern]) /
      7;
    const daysLeft =
      perDay > 0 ? Math.ceil(profile.xp / perDay) : Number.POSITIVE_INFINITY;
    if (
      xpConfig.decayExpelEnabled &&
      daysLeft <= DECAY_EXPEL_WARNING_DAYS &&
      !(await notifiedSince("expel-warn"))
    ) {
      await prisma.xpDecayNotice.create({
        data: {
          daysLeft: Math.max(0, daysLeft),
          fromLevel: profile.level,
          guildId,
          kind: "expel-warn",
          toLevel: profile.level,
          userId: profile.userId,
        },
      });
      summary.notices += 1;
    }

    const nextXp = Math.max(0, profile.xp - decay.amount);
    if (nextXp === profile.xp) {
      continue;
    }
    const nextLevel = levelForXp(nextXp, xpConfig.levelBaseXp);

    await prisma.xpProfile.update({
      data: { lastDecayAt: decay.from, level: nextLevel, xp: nextXp },
      where: { guildId_userId: { guildId, userId: profile.userId } },
    });

    summary.decayed += 1;
    if (nextLevel < profile.level) {
      summary.levelDown += 1;

      // Sólo se avisa cuando cambia el RANGO (el hito con rol), no en cada
      // nivel: los hitos están cada 15-20 niveles y avisar cada nivel sería
      // ruido.
      const rankBefore = rankAtOrBelow(profile.level);
      const rankAfter = rankAtOrBelow(nextLevel);
      if (rankBefore !== null && rankBefore !== rankAfter) {
        await prisma.xpDecayNotice.create({
          data: {
            fromLevel: profile.level,
            fromRankLevel: rankBefore,
            guildId,
            kind: "demote",
            toLevel: nextLevel,
            toRankLevel: rankAfter,
            userId: profile.userId,
          },
        });
        summary.notices += 1;
      }
    }
  }

  return summary;
}

type DecayNoticeKind = "demote" | "expel" | "expel-warn" | "inactive";

function isDecayNoticeKind(value: string): value is DecayNoticeKind {
  return (
    value === "demote" ||
    value === "expel" ||
    value === "expel-warn" ||
    value === "inactive"
  );
}

/**
 * Avisos del decaimiento que el bot todavía no publicó. Una fila por persona y
 * por hecho: los `demote` y los `expel` van al canal, los `inactive` y los
 * `expel-warn` son mensajes directos al miembro.
 */
export async function listPendingDecayNotices(
  guildId: string,
  limit = 25,
): Promise<
  Array<{
    daysLeft: number | null;
    fromLevel: number;
    fromRankLevel: number | null;
    id: string;
    kind: DecayNoticeKind;
    toLevel: number;
    toRankLevel: number | null;
    userId: string;
  }>
> {
  const rows = await prisma.xpDecayNotice.findMany({
    orderBy: { createdAt: "asc" },
    take: Math.min(100, Math.max(1, limit)),
    where: { guildId, sentAt: null },
  });
  return rows.map((row) => ({
    daysLeft: row.daysLeft,
    fromLevel: row.fromLevel,
    fromRankLevel: row.fromRankLevel,
    id: row.id,
    kind: isDecayNoticeKind(row.kind) ? row.kind : "demote",
    toLevel: row.toLevel,
    toRankLevel: row.toRankLevel,
    userId: row.userId,
  }));
}

/** El bot confirma qué avisos ya publicó (o descartó). */
export async function markDecayNoticesSent(
  guildId: string,
  ids: string[],
): Promise<number> {
  if (ids.length === 0) {
    return 0;
  }
  const result = await prisma.xpDecayNotice.updateMany({
    data: { sentAt: new Date() },
    where: { guildId, id: { in: ids }, sentAt: null },
  });
  return result.count;
}
