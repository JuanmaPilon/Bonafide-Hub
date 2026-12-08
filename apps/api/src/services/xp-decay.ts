// Decaimiento de XP por inactividad.
//
// La unidad no es la XP sino el NIVEL. Con la fórmula del proyecto
// (`xpRequiredForLevel`) cada nivel n cuesta `base * n`, que crece lineal con el
// nivel: un monto fijo de XP por semana es el 18 % del nivel 10 pero el 0,09 %
// del acumulado de un nivel 100, así que castiga al chico y no toca al grande.
// Perder una fracción del nivel actual se siente igual en todos los niveles:
// con `1 / tasa` semanas de inactividad se baja exactamente un nivel, sea el 8
// o el 70.
//
// El patrón de actividad modula la velocidad: la voz prueba presencia real en el
// server (no se puede escribir desde el teléfono mientras se está en otra cosa),
// así que protege más que los mensajes, y hacer las dos cosas protege más que
// cualquiera sola.

export type DecayPattern = "both" | "message" | "none" | "voice";

export type DecayMultipliers = Record<DecayPattern, number>;

// Lo que dura "activo" una marca de actividad para clasificar el patrón. Más
// largo que la gracia a propósito: la gracia dice CUÁNDO empieza a decaer, esto
// dice CÓMO es la persona.
export const DECAY_PATTERN_WINDOW_DAYS = 30;

// Con cuántos días de XP restantes se avisa que la expulsión está cerca. El
// aviso es una sola vez por episodio: sirve de última llamada, no de cuenta
// regresiva.
export const DECAY_EXPEL_WARNING_DAYS = 3;

export const DEFAULT_DECAY_MULTIPLIERS: DecayMultipliers = {
  both: 0.25,
  message: 1,
  none: 1.5,
  voice: 0.5,
};

// Los multiplicadores vienen de la base como Json sin forma; se normalizan a
// números >= 0 y se completan con los defaults.
export function normalizeDecayMultipliers(value: unknown): DecayMultipliers {
  const raw = (value ?? {}) as Partial<Record<DecayPattern, unknown>>;
  const read = (key: DecayPattern): number => {
    const parsed = Number(raw[key]);
    return Number.isFinite(parsed) && parsed >= 0
      ? parsed
      : DEFAULT_DECAY_MULTIPLIERS[key];
  };
  return {
    both: read("both"),
    message: read("message"),
    none: read("none"),
    voice: read("voice"),
  };
}

/**
 * Patrón de actividad de alguien, mirando sus dos últimas marcas. `null` en
 * ambas es "none" (nunca participó).
 */
export function decayPattern(input: {
  lastMessageAt: Date | null;
  lastVoiceAt: Date | null;
  now: Date;
  windowDays?: number;
}): DecayPattern {
  const windowMs =
    (input.windowDays ?? DECAY_PATTERN_WINDOW_DAYS) * 24 * 60 * 60 * 1000;
  const since = input.now.getTime() - windowMs;
  const spoke = Boolean(
    input.lastVoiceAt && input.lastVoiceAt.getTime() >= since,
  );
  const wrote = Boolean(
    input.lastMessageAt && input.lastMessageAt.getTime() >= since,
  );
  if (spoke && wrote) {
    return "both";
  }
  if (spoke) {
    return "voice";
  }
  return wrote ? "message" : "none";
}

const DAY_MS = 24 * 60 * 60 * 1000;

export type DecayStatus = {
  // Días desde la última actividad registrada (mensaje o voz).
  inactiveDays: number;
  // Días que le quedan antes de empezar a perder XP (0 = ya está perdiendo).
  graceLeftDays: number;
  // Ya pasó la gracia: hoy le están descontando.
  decaying: boolean;
};

/**
 * Estado de inactividad de un perfil, para marcarlo en la web.
 *
 * Usa las mismas marcas y la misma gracia que el cálculo del decaimiento, así el
 * icono de peligro del dashboard no puede decir algo distinto de lo que el
 * barrido está haciendo. `null` si nunca participó o si el decaimiento está
 * apagado: sin castigo activo no hay nada que advertir.
 */
export function decayStatus(input: {
  enabled: boolean;
  graceDays: number;
  lastMessageAt: Date | null;
  lastVoiceAt: Date | null;
  now: Date;
}): DecayStatus | null {
  if (!input.enabled) {
    return null;
  }
  const activity = [input.lastMessageAt, input.lastVoiceAt]
    .filter((date): date is Date => Boolean(date))
    .reduce<Date | null>(
      (latest, date) =>
        !latest || date.getTime() > latest.getTime() ? date : latest,
      null,
    );
  if (!activity) {
    return null;
  }

  const graceDays = Math.max(0, input.graceDays);
  const inactiveDays = Math.floor(
    (input.now.getTime() - activity.getTime()) / DAY_MS,
  );
  const graceLeftDays = Math.max(0, graceDays - inactiveDays);

  return {
    decaying: inactiveDays > graceDays,
    graceLeftDays,
    inactiveDays,
  };
}

export type DecayResult = {
  // Días que se están descontando (ya sin la gracia).
  days: number;
  // XP a restar, redondeada hacia arriba para que nunca sea 0 mientras haya
  // inactividad (con tasas chicas y niveles bajos el redondeo la anulaba).
  amount: number;
  // Fecha desde la que se cuenta. Se guarda como `lastDecayAt`.
  from: Date;
  pattern: DecayPattern;
};

/**
 * Cuánto XP corresponde descontar por el tramo de inactividad que va desde
 * `lastDecayAt` (o desde el fin de la gracia) hasta `now`.
 *
 * Devuelve `null` cuando no hay nada que descontar: todavía está en gracia, no
 * hay actividad previa registrada, el decay está apagado o no hay XP.
 *
 * No hace catch-up retroactivo: el tramo arranca como muy temprano cuando se
 * encendió el decaimiento (`startedAt`), nunca antes. Sin eso, el primer barrido
 * le descontaba a un inactivo todo el tiempo que llevaba sin jugar.
 */
export function computeDecay(input: {
  enabled: boolean;
  graceDays: number;
  lastDecayAt: Date | null;
  lastMessageAt: Date | null;
  lastVoiceAt: Date | null;
  levelsPerWeek: number;
  level: number;
  levelBaseXp: number;
  multipliers: DecayMultipliers;
  now: Date;
  // Cuándo se encendió el decaimiento. Es el piso del primer descuento: sin él,
  // alguien inactivo desde hace meses perdería todo de golpe el primer día.
  startedAt: Date | null;
  xp: number;
}): DecayResult | null {
  if (!input.enabled || !input.startedAt) {
    return null;
  }

  const activity = [input.lastMessageAt, input.lastVoiceAt]
    .filter((date): date is Date => Boolean(date))
    .reduce<Date | null>(
      (latest, date) =>
        !latest || date.getTime() > latest.getTime() ? date : latest,
      null,
    );
  // Nunca participó: no hay "última actividad" contra la cual medir, y descontar
  // por un reloj que arranca en la creación del perfil sería castigar por no
  // haber existido.
  if (!activity) {
    return null;
  }

  const graceMs = Math.max(0, input.graceDays) * DAY_MS;
  const graceEndsAt = activity.getTime() + graceMs;
  if (input.now.getTime() <= graceEndsAt) {
    return null;
  }

  // Sin catch-up: el tramo nunca arranca antes de que el sistema existiera. Si
  // el barrido no corrió, arranca donde quedó `lastDecayAt` (o al encenderse).
  const fromMs = Math.max(
    graceEndsAt,
    input.lastDecayAt?.getTime() ?? 0,
    input.startedAt.getTime(),
  );
  const days = (input.now.getTime() - fromMs) / DAY_MS;
  if (days <= 0) {
    return null;
  }

  const pattern = decayPattern({
    lastMessageAt: input.lastMessageAt,
    lastVoiceAt: input.lastVoiceAt,
    now: input.now,
  });
  const multiplier = input.multipliers[pattern];

  // Un nivel cuesta `base * n`: es lo mismo que `xpRequiredForLevel(n) -
  // xpRequiredForLevel(n-1)`, escrito sin la resta para no depender del redondeo.
  const levelCost = input.levelBaseXp * Math.max(1, input.level);
  const weekly = Math.max(0, input.levelsPerWeek) * levelCost;
  // El tramo se mide con el nivel ACTUAL. Con un barrido por hora son horas y no
  // se nota, pero si el proceso estuvo caído el tramo es largo y el nivel real
  // habría bajado en el medio: se capea a la XP que hay para no descontar de más.
  //
  // `amount` puede ser 0 con `days > 0`: significa que el tramo corresponde pero
  // no queda XP que sacar. El barrido usa eso para saber que corresponde la
  // expulsión (si está pedida), en vez de leerlo como "todavía en gracia".
  //
  // Se redondea hacia ABAJO a propósito: redondear hacia arriba convertía
  // 0,36 XP/hora en 1 XP/hora, así que un nivel 0 perdía casi 3 niveles por
  // semana en vez de 1 y una persona con 3 XP se quedaba sin nada en 3 horas.
  const amount = Math.min(
    Math.floor(weekly * multiplier * (days / 7)),
    Math.max(0, input.xp),
  );

  // `from` no siempre es `now`: con un barrido por hora y niveles bajos toca
  // menos de 1 XP por barrido, y adelantar la marca hasta ahora tiraría el resto
  // (un nivel 0 perdía 1,4 niveles por semana en vez de 1). La marca avanza sólo
  // lo que representa el monto descontado, así lo que sobra se acumula.
  const msPerXp =
    weekly > 0 && multiplier > 0
      ? (7 * DAY_MS) / (weekly * multiplier)
      : Number.POSITIVE_INFINITY;
  const from =
    amount > 0 ? new Date(fromMs + amount * msPerXp) : input.now;

  return { amount, days, from, pattern };
}
