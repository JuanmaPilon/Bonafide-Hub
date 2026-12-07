import { prisma } from "../db/prisma.js";
import {
  DEFAULT_DECAY_MULTIPLIERS,
  type DecayMultipliers,
  normalizeDecayMultipliers,
} from "./xp-decay.js";

export type XpRoleMultiplier = {
  multiplier: number;
  // Adorno del nick para quien tenga este rol (se agrega después del de nivel).
  nicknamePrefix?: string;
  roleId: string;
};

export type XpRoleRule = {
  addRoleIds: string[];
  level: number;
  nicknamePrefix?: string;
  removeRoleIds: string[];
  roleId: string;
  stacking: "stack" | "replace";
};

function normalizeColor(raw: unknown): string | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }

  const trimmed = raw.trim();
  return /^#[0-9a-f]{6}$/i.test(trimmed) ? trimmed.toLowerCase() : undefined;
}

export type XpConfig = {
  cooldownSeconds: number;
  // Decaimiento por inactividad (ver xp-decay.ts).
  decayEnabled: boolean;
  decayGraceDays: number;
  decayLevelsPerWeek: number;
  decayMultipliers: DecayMultipliers;
  // Expulsar del servidor a quien se queda sin XP. Apagado por defecto.
  decayExpelEnabled: boolean;
  // Se escribe sola al encender el decaimiento: es el piso del primer descuento.
  decayStartedAt: string | null;
  guildId: string;
  levelBaseXp: number;
  levelRoles: XpRoleRule[];
  maxLevel: number;
  messageXp: number;
  roleMultipliers: XpRoleMultiplier[];
  roleStacking: "stack" | "replace";
  voiceXpPerMinute: number;
};

const DEFAULT_CONFIG: Omit<XpConfig, "guildId"> = {
  cooldownSeconds: 60,
  decayEnabled: false,
  decayGraceDays: 7,
  decayLevelsPerWeek: 1,
  decayMultipliers: DEFAULT_DECAY_MULTIPLIERS,
  decayExpelEnabled: false,
  decayStartedAt: null,
  levelBaseXp: 100,
  levelRoles: [],
  maxLevel: 0,
  messageXp: 15,
  roleMultipliers: [],
  roleStacking: "stack",
  voiceXpPerMinute: 3,
};

type XpConfigRecord = {
  cooldownSeconds: number;
  decayEnabled: boolean;
  decayGraceDays: number;
  decayLevelsPerWeek: number;
  decayMultipliers: unknown;
  decayExpelEnabled: boolean;
  decayStartedAt: Date | null;
  guildId: string;
  levelBaseXp: number;
  levelRoles: unknown;
  maxLevel: number;
  messageXp: number;
  roleMultipliers: unknown;
  roleStacking: string;
  voiceXpPerMinute: number;
};

function normalizeRoleIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw.map((entry) => String(entry).trim()).filter(Boolean);
}

function toXpConfig(record: XpConfigRecord | null): XpConfig {
  const levelRoles = Array.isArray(record?.levelRoles)
    ? (record.levelRoles as unknown[])
        .filter(
          (entry): entry is Record<string, unknown> =>
            typeof entry === "object" && entry !== null,
        )
        .map((entry) => ({
          addRoleIds: normalizeRoleIds(entry.addRoleIds),
          level: Number(entry.level) || 0,
          nicknamePrefix:
            typeof entry.nicknamePrefix === "string" &&
            entry.nicknamePrefix.trim()
              ? entry.nicknamePrefix.trim()
              : undefined,
          removeRoleIds: normalizeRoleIds(entry.removeRoleIds),
          roleId: String(entry.roleId ?? ""),
          stacking: (entry.stacking === "replace"
            ? "replace"
            : record?.roleStacking === "replace"
              ? "replace"
              : "stack") as "stack" | "replace",
        }))
        .filter((entry) => entry.level >= 0 && entry.roleId)
        .sort((left, right) => left.level - right.level)
    : [];

  const roleMultipliers = Array.isArray(record?.roleMultipliers)
    ? (record.roleMultipliers as unknown[])
        .filter(
          (entry): entry is Record<string, unknown> =>
            typeof entry === "object" && entry !== null,
        )
        .map((entry) => ({
          multiplier: Math.max(1, Number(entry.multiplier) || 1),
          nicknamePrefix:
            typeof entry.nicknamePrefix === "string" &&
            entry.nicknamePrefix.trim()
              ? entry.nicknamePrefix.trim()
              : undefined,
          roleId: String(entry.roleId ?? "").trim(),
        }))
        .filter((entry) => entry.roleId)
    : [];

  return {
    cooldownSeconds: record?.cooldownSeconds ?? DEFAULT_CONFIG.cooldownSeconds,
    decayEnabled: record?.decayEnabled ?? DEFAULT_CONFIG.decayEnabled,
    decayGraceDays: record?.decayGraceDays ?? DEFAULT_CONFIG.decayGraceDays,
    decayLevelsPerWeek:
      record?.decayLevelsPerWeek ?? DEFAULT_CONFIG.decayLevelsPerWeek,
    decayMultipliers: normalizeDecayMultipliers(
      record?.decayMultipliers ?? DEFAULT_CONFIG.decayMultipliers,
    ),
    decayExpelEnabled:
      record?.decayExpelEnabled ?? DEFAULT_CONFIG.decayExpelEnabled,
    decayStartedAt: record?.decayStartedAt?.toISOString() ?? null,
    guildId: record?.guildId ?? "",
    levelBaseXp: record?.levelBaseXp ?? DEFAULT_CONFIG.levelBaseXp,
    levelRoles,
    maxLevel: record?.maxLevel ?? DEFAULT_CONFIG.maxLevel,
    messageXp: record?.messageXp ?? DEFAULT_CONFIG.messageXp,
    roleMultipliers,
    roleStacking: record?.roleStacking === "replace" ? "replace" : "stack",
    voiceXpPerMinute:
      record?.voiceXpPerMinute ?? DEFAULT_CONFIG.voiceXpPerMinute,
  };
}

export async function getXpConfig(guildId: string): Promise<XpConfig> {
  const record = await prisma.xpConfig.findUnique({ where: { guildId } });
  return toXpConfig(record);
}

function normalizeLevelRoles(
  levelRoles: XpRoleRule[] | undefined,
): XpRoleRule[] {
  if (!levelRoles) {
    return [];
  }

  return levelRoles
    .map((rule) => ({
      addRoleIds: normalizeRoleIds(rule.addRoleIds),
      level: Math.max(0, Math.floor(Number(rule.level) || 0)),
      nicknamePrefix:
        typeof rule.nicknamePrefix === "string" && rule.nicknamePrefix.trim()
          ? rule.nicknamePrefix.trim()
          : undefined,
      removeRoleIds: normalizeRoleIds(rule.removeRoleIds),
      roleId: String(rule.roleId ?? "").trim(),
      stacking: (rule.stacking === "replace" ? "replace" : "stack") as
        | "stack"
        | "replace",
    }))
    .filter((rule) => rule.roleId)
    .sort((left, right) => left.level - right.level);
}

function normalizeRoleMultipliers(
  roleMultipliers: XpRoleMultiplier[] | undefined,
): XpRoleMultiplier[] {
  if (!roleMultipliers) {
    return [];
  }

  return roleMultipliers
    .map((entry) => ({
      multiplier: Math.max(1, Number(entry.multiplier) || 1),
      nicknamePrefix:
        typeof entry.nicknamePrefix === "string" && entry.nicknamePrefix.trim()
          ? entry.nicknamePrefix.trim()
          : undefined,
      roleId: String(entry.roleId ?? "").trim(),
    }))
    .filter((entry) => entry.roleId);
}

export async function upsertXpConfig(input: {
  guildId: string;
  cooldownSeconds?: number;
  decayEnabled?: boolean;
  decayGraceDays?: number;
  decayLevelsPerWeek?: number;
  decayMultipliers?: DecayMultipliers;
  decayExpelEnabled?: boolean;
  levelBaseXp?: number;
  levelRoles?: XpRoleRule[];
  maxLevel?: number;
  messageXp?: number;
  roleMultipliers?: XpRoleMultiplier[];
  roleStacking?: "stack" | "replace";
  voiceXpPerMinute?: number;
}): Promise<XpConfig> {
  const current = await getXpConfig(input.guildId);
  // Encender el decaimiento arranca el reloj; apagarlo lo borra, así volver a
  // encenderlo no descuenta el tiempo que estuvo apagado.
  const nextEnabled = input.decayEnabled ?? current.decayEnabled;
  const decayStartedAt = !nextEnabled
    ? null
    : current.decayEnabled
      ? (current.decayStartedAt ?? new Date().toISOString())
      : new Date().toISOString();
  const next = {
    cooldownSeconds: input.cooldownSeconds ?? current.cooldownSeconds,
    decayEnabled: nextEnabled,
    decayGraceDays: input.decayGraceDays ?? current.decayGraceDays,
    decayLevelsPerWeek: input.decayLevelsPerWeek ?? current.decayLevelsPerWeek,
    decayMultipliers: input.decayMultipliers
      ? normalizeDecayMultipliers(input.decayMultipliers)
      : current.decayMultipliers,
    decayExpelEnabled: input.decayExpelEnabled ?? current.decayExpelEnabled,
    decayStartedAt,
    levelBaseXp: input.levelBaseXp ?? current.levelBaseXp,
    levelRoles: input.levelRoles
      ? normalizeLevelRoles(input.levelRoles)
      : current.levelRoles,
    maxLevel: input.maxLevel ?? current.maxLevel,
    messageXp: input.messageXp ?? current.messageXp,
    roleMultipliers: input.roleMultipliers
      ? normalizeRoleMultipliers(input.roleMultipliers)
      : current.roleMultipliers,
    roleStacking: input.roleStacking ?? current.roleStacking,
    voiceXpPerMinute: input.voiceXpPerMinute ?? current.voiceXpPerMinute,
  };

  await prisma.xpConfig.upsert({
    where: { guildId: input.guildId },
    update: {
      cooldownSeconds: next.cooldownSeconds,
      decayEnabled: next.decayEnabled,
      decayGraceDays: next.decayGraceDays,
      decayLevelsPerWeek: next.decayLevelsPerWeek,
      decayMultipliers: next.decayMultipliers,
      decayExpelEnabled: next.decayExpelEnabled,
      decayStartedAt: next.decayStartedAt
        ? new Date(next.decayStartedAt)
        : null,
      levelBaseXp: next.levelBaseXp,
      levelRoles: next.levelRoles,
      maxLevel: next.maxLevel,
      messageXp: next.messageXp,
      roleMultipliers: next.roleMultipliers,
      roleStacking: next.roleStacking,
      voiceXpPerMinute: next.voiceXpPerMinute,
    },
    create: {
      guildId: input.guildId,
      ...next,
      decayStartedAt: next.decayStartedAt
        ? new Date(next.decayStartedAt)
        : null,
    },
  });

  return {
    guildId: input.guildId,
    ...next,
  };
}

/**
 * XP total acumulada necesaria para alcanzar un nivel dado.
 * Formula: base * N * (N + 1) / 2
 *
 * Nivel 1 -> base
 * Nivel 2 -> 3 * base
 * Nivel 3 -> 6 * base
 * Nivel 4 -> 10 * base
 * ...
 */
export function xpRequiredForLevel(level: number, levelBaseXp: number): number {
  const n = Math.max(1, Math.floor(level));
  return (levelBaseXp * (n * (n + 1))) / 2;
}

/**
 * Calcula el nivel actual a partir de la XP acumulada total.
 */
export function levelForXp(totalXp: number, levelBaseXp: number): number {
  if (totalXp <= 0) {
    return 0;
  }

  let level = 0;
  while (xpRequiredForLevel(level + 1, levelBaseXp) <= totalXp) {
    level += 1;
  }

  return level;
}

export type LevelProgress = {
  // Nivel que viene (el que se alcanza al llegar a `nextLevelXp`).
  level: number;
  // XP total acumulada con la que arranca el nivel actual.
  levelXp: number;
  // XP total acumulada que pide el nivel que viene.
  nextLevelXp: number;
  // Lo que falta desde `xp` hasta `nextLevelXp`.
  remaining: number;
};

/**
 * Progreso dentro del nivel actual: con qué XP arranca, cuánto pide el
 * siguiente y cuánto falta. `null` cuando no hay siguiente nivel (tope de
 * `maxLevel` o base inválida): ahí no hay barra que dibujar.
 */
export function levelProgress(
  xp: number,
  level: number,
  levelBaseXp: number,
  maxLevel: number,
): LevelProgress | null {
  if (levelBaseXp <= 0) {
    return null;
  }
  if (maxLevel > 0 && level >= maxLevel) {
    return null;
  }

  const nextLevel = level + 1;
  const nextLevelXp = xpRequiredForLevel(nextLevel, levelBaseXp);
  return {
    level: nextLevel,
    // El nivel 0 arranca en 0 XP, no en `base`: la fórmula no acepta n = 0 y lo
    // sube a 1, así que sin este caso la primera barra nacería vacía ("0/0").
    levelXp: level <= 0 ? 0 : xpRequiredForLevel(level, levelBaseXp),
    nextLevelXp,
    remaining: Math.max(0, nextLevelXp - xp),
  };
}
