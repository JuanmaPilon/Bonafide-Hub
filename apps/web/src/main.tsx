import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowsClockwise,
  BellRinging,
  Broadcast,
  Calendar,
  CalendarDots,
  CardsThree,
  CaretDown,
  CaretUp,
  CaretUpDown,
  ChatCircleDots,
  Clock,
  ClockCounterClockwise,
  Confetti,
  CopySimple,
  Diamond,
  DownloadSimple,
  EyeSlash,
  Fire,
  Flag,
  GameController,
  GearSix,
  Heart,
  HourglassSimple,
  IdentificationCard,
  ImageSquare,
  Key,
  Lightning,
  List,
  ListChecks,
  LockSimple,
  MapPin,
  Moon,
  MusicNotes,
  Pause,
  PencilSimple,
  Play,
  Plus,
  Quotes,
  Repeat,
  ShieldCheck,
  Skull,
  Sliders,
  Sun,
  Sword,
  Tag,
  Trash,
  Trophy,
  UserPlus,
  Users,
  WarningOctagon,
  X,
} from "@phosphor-icons/react";
import { RaidLogsBoard } from "./RaidLogsBoard";
import { FormSwitch } from "./FormSwitch";
import { NumberInput } from "./NumberInput";
import {
  brightenHex,
  darkenHex,
  roleChipClass,
  roleChipStyle,
  roleColorHex,
  roleNameStyle as levelColorsStyle,
  tintHex,
} from "./roles";
import { XpSection } from "./XpSection";
import { copyToClipboard } from "./clipboard";
import { hoursFromMinutes, minutesFromHours } from "./duration";
import {
  buildEventReport,
  eventGameLabel,
  eventReportCsv,
  eventReportFileName,
  eventReportPdf,
  type EventReportRow,
} from "./event-report";
import {
  formatDate24,
  formatDateTime24,
  formatDayMonthShort,
  formatTime24,
  pad2,
  toDateOrNull,
} from "./datetime";
import {
  EVENT_IMAGE_MAX_BYTES,
  EVENT_IMAGE_MAX_LABEL,
  padImageForEmbed,
  shrinkImageForUpload,
} from "./embed-image";import { createMarquee } from "./marquee";
import { marked } from "marked";
import DOMPurify from "dompurify";
import {
  createCommunication,
  createDailyMessage,
  createRaidLog,
  deleteCommunication,
  reorderCommunications,
  deleteDailyMessage,
  deleteRaidLogPermanent,
  exportXpData,
  getAuditLogs,
  getEventAttendance,
  getEventRoster,
  getEventImageDataUrl,
  remindEventSignups,
  getGuildBoosters,
  getGuildGameActivity,
  getRaidLeads,
  getGuildConfig,
  getGuildRoles,
  listGuildTags,
  createGuildTag,
  updateGuildTag,
  deleteGuildTag,
  getGuilds,
  getGuildTextChannels,
  getGuildCategories,
  getGuildVoiceChannels,
  getGuildWidgetStatus,
  getRaidLogAnalysis,
  getLeaderboard,
  getMe,
  getMemberProfile,
  getMonthlyLeaderboard,
  getNewMembers,
  getPublicLeaderboard,
  getXpConfig,
  deleteKarutaCard,
  getKarutaCards,
  getKarutaAlbums,
  deleteKarutaAlbum,
  hideRaidLog,
  importXpData,
  listCommunications,
  listDailyMessages,
  listHiddenRaidLogs,
  listPublishedCommunications,
  listRaidLogs,
  restoreRaidLog,
  loginUrl,
  logout,
  getAdminAccess,
  publishCommunication,
  requestXpSync,
  resetAllXp,
  saveGuildConfig,
  saveGuildMappings,
  saveXpConfig,
  submitSuggestion,
  updateCommunication,
  updateDailyMessage,
  EVENT_TYPES,
  classColor,
  classTintColor,
  classEmoji,
  addRosterMember,
  createEvent,
  createGuildRole,
  deleteMemberRosterProfile,
  deleteEvent,
  deleteEventImage,
  deleteGuildRole,
  deleteMyEventSignup,
  deleteMemberEventSignup,
  resetMyEventSignup,
  apiAssetUrl,
  DEFAULT_EVENT_ROLES,
  discordEmojiUrl,
  eventRoleMeta,
  getEventImages,
  getEventSpecs,
  getEventGames,
  getEventTemplates,
  getEvents,
  getGuildEmojis,
  getGuildMappings,
  getGuildMembers,
  getGuildRolesDetailed,
  getGuildRoster,
  publishRaidLog,
  ROLE_META,
  resetEventOccurrence,
  saveMemberRosterProfile,
  saveMyRosterProfile,
  saveRaidLogAlias,
  removeRosterMember,
  setRosterRank,
  scanRaidLogs,
  updateEvent,
  updateGuildRole,
  updateRaidLogMessage,
  uploadEventImage,
  upsertEventSignup,
  upsertMemberEventSignup,
  type ApiGuild,
  type AdminAccess,
  type AuditLogEntry,
  type BoosterRoleColors,
  type Communication,
  type CommunicationInput,
  type DailyMessage,
  type GuildBooster,
  type GuildChannel,
  type GuildConfig,
  type GuildEmoji,
  type GuildMemberCard,
  type GuildGameActivityResponse,
  type GuildMember,
  type GuildRole,
  type GuildTag,
  type MappingGroup,
  type MappingEmoji,
  type GuildRoleDetail,
  type NewMemberCard,
  type GuildRoster,
  type GuildWidgetStatus,
  type LeaderboardEntry,
  type MemberProfile,
  type PublicLeaderboardEntry,
  type RaidLog,
  type RaidLogAnalysis,
  type RaidLogAttendance,
  type KarutaCard,
  type KarutaAlbum,
  type XpConfig,
  type XpImportEntry,
  type XpRoleRule,
  type RaidSpec,
  type EventGameOption,
  type EventRoleOption,
  type EventTemplateSummary,
  type EventDiscordOptions,
  type EventSignup,
  type EventRoster,
  type EventImage,
  type EventTag,
  type HubEvent,
  type RosterAlt,
  type RosterMember,
  type RosterProfile,
  type RosterProfileInput,
  type RosterRankKey,
} from "./api";
import "./styles.css";

// Renderiza markdown de forma segura (sanitizado) para el contenido de
// los comunicados en el hub. breaks:true respeta los saltos de línea.
function renderMarkdown(text: string): string {
  const html = marked.parse(text, { async: false, breaks: true });
  return DOMPurify.sanitize(typeof html === "string" ? html : "");
}

type HubTab =
  | "home"
  | "dashboard"
  | "comunicados"
  | "raids"
  | "eventos"
  | "karuta"
  | "torneos"
  | "perfil"
  | "admin";

const VALID_TABS: HubTab[] = [
  "home",
  "dashboard",
  "comunicados",
  "raids",
  "eventos",
  "karuta",
  "torneos",
  "perfil",
  "admin",
];

// Módulos que el admin puede activar/desactivar desde el panel. Inicio y
// Admin siempre están visibles (no son módulos desactivables).
type HubModule = Exclude<HubTab, "home" | "admin">;

const HUB_MODULES: Array<{
  key: HubModule;
  label: string;
  description: string;
}> = [
  {
    key: "dashboard",
    label: "Dashboard",
    description: "Resumen con el podio, actividad y estado del servidor.",
  },
  {
    key: "comunicados",
    label: "Comunicados",
    description: "Anuncios y comunicados de la comunidad.",
  },
  {
    key: "raids",
    label: "Raids",
    description: "Logs de raids y próximas incursiones.",
  },
  {
    key: "eventos",
    label: "Eventos",
    description: "Calendario y organización de eventos.",
  },
  {
    key: "karuta",
    label: "Karuta",
    description: "Cartas raras, colecciones y guía de comandos de Karuta.",
  },
  {
    key: "torneos",
    label: "Torneos",
    description: "Torneos de la comunidad (en mantenimiento).",
  },
];

// Rangos de staff, de mayor a menor: cada uno tiene un set de módulos fijo
// definido acá (desde el código); el owner solo elige qué rango darle a cada
// rol de Discord. Los COLORES de cada rango viven en styles.css (--tier-*).
//
// El chip de cada tarjeta del panel es el rango MÁS BAJO que puede usar su
// módulo: si un módulo entra o sale de un rango, hay que mover también el chip
// (y la clase admin-card--*) de esa tarjeta. Hoy: comunicados/eventos/raids →
// Sub Officer; daily/karuta → Officer; config/xp → Admin.
type StaffTier = "admin" | "officer" | "subofficer";
type AccessTier = "owner" | StaffTier;
const ACCESS_TIER_ORDER: Record<AccessTier, number> = {
  owner: 0,
  admin: 1,
  officer: 2,
  subofficer: 3,
};

function accessTierLabel(tier: AccessTier): string {
  return tier === "subofficer"
    ? "Sub Officer"
    : tier[0].toUpperCase() + tier.slice(1);
}

// ¿El refresco trae lo mismo que ya está en pantalla? El dashboard se refresca
// solo cada minuto: sin esta comparación, un payload idéntico igual provoca un
// objeto nuevo y React vuelve a renderizar todo (incluido el carrusel).
function samePayload(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

const STAFF_TIERS: Record<
  StaffTier,
  { label: string; description: string; modules: string[] }
> = {
  admin: {
    label: "Admin",
    description:
      "Casi todo: configuración, comunicados, raids, loro, XP, Karuta y eventos.",
    modules: [
      "config",
      "comunicados",
      "raids",
      "daily",
      "xp",
      "karuta",
      "eventos",
    ],
  },
  officer: {
    label: "Officer",
    description:
      "Operativo: comunicados, raids/logs, mensajes diarios, Karuta y eventos.",
    modules: ["comunicados", "raids", "daily", "karuta", "eventos"],
  },
  subofficer: {
    label: "Sub Officer",
    description: "Base: comunicados, eventos y logs de raid.",
    modules: ["comunicados", "eventos", "raids"],
  },
};

// Devuelve el rango de un rol según sus módulos guardados (para el selector).
// Si no coincide con un rango exacto, devuelve null.
function tierForModules(modules: string[]): StaffTier | null {
  const sortKey = (list: string[]): string => [...list].sort().join(",");
  if (sortKey(modules) === sortKey(STAFF_TIERS.admin.modules)) {
    return "admin";
  }
  if (sortKey(modules) === sortKey(STAFF_TIERS.officer.modules)) {
    return "officer";
  }
  if (sortKey(modules) === sortKey(STAFF_TIERS.subofficer.modules)) {
    return "subofficer";
  }
  return null;
}

// Un rol mostrado como chip: nombre para mostrar y su color de Discord para
// pintarlo (con degradado si el rol tiene dos colores).
type StaffRoleChip = {
  color?: number;
  id: string;
  name: string;
  secondaryColor?: number;
};

// Chips de roles + selector "Agregar rol…". Se usa en las plaquitas de la
// jerarquía (el rol entra con TODOS los permisos de ese rango) y en la lista
// por permiso (el rol entra con ese permiso suelto). Sin `onAdd` solo lista y
// permite quitar.
function StaffRoleControls({
  assigned,
  disabled,
  guildRoles,
  label,
  onAdd,
  onRemove,
}: {
  assigned: StaffRoleChip[];
  disabled: boolean;
  guildRoles: GuildRole[];
  label: string;
  onAdd?: (roleId: string) => void;
  onRemove: (roleId: string) => void;
}) {
  const assignedIds = new Set(assigned.map((role) => role.id));
  return (
    <div className="staff-permission-roles">
      {assigned.map((role) => (
        <span
          className={roleChipClass(role)}
          key={role.id}
          style={roleChipStyle(role)}
        >
          <span className="role-chip-name">{role.name}</span>
          <button
            aria-label={`Quitar ${role.name}`}
            className="staff-permission-remove"
            disabled={disabled}
            onClick={() => onRemove(role.id)}
            title={`Quitar ${role.name}`}
            type="button"
          >
            ✕
          </button>
        </span>
      ))}
      {onAdd ? (
        <select
          aria-label={`Agregar rol: ${label}`}
          className="select staff-permission-add"
          disabled={disabled}
          onChange={(event) => {
            const roleId = event.target.value;
            event.target.value = "";
            if (roleId) {
              onAdd(roleId);
            }
          }}
          value=""
        >
          <option value="">Agregar rol…</option>
          {guildRoles
            .filter((role) => !assignedIds.has(role.id))
            .map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
        </select>
      ) : null}
    </div>
  );
}

// El perfil NO es un módulo activable: se accede desde el chip de usuario
// (arriba a la derecha) y nunca se oculta ni aparece en la navegación.

// Si enabledModules está vacío/ausente, todos los módulos quedan activos
// (comportamiento por defecto, evita romper guilds ya configuradas).
function isModuleEnabled(config: GuildConfig, moduleKey: string): boolean {
  const enabled = config.enabledModules;
  if (!enabled || enabled.length === 0) {
    return true;
  }
  // "muro" era el nombre anterior de "karuta": si una guild ya configuró
  // sus módulos antes del rename, seguimos respetando esa elección.
  if (moduleKey === "karuta" && enabled.includes("muro")) {
    return true;
  }
  return enabled.includes(moduleKey);
}

type KarutaSection = "raras" | "coleccion" | "guia";

// Slugs de URL de las páginas de Karuta (se mantienen para no romper los
// enlaces que ya se compartieron).
const KARUTA_SECTION_SLUGS: Record<KarutaSection, string> = {
  raras: "raras",
  coleccion: "coleccion",
  guia: "guia-de-comandos",
};

// Slug de URL de una sub-página. Por defecto es la clave de la sección
// (#/raids/roster, #/raids/logs).
function sectionSlug(tab: HubTab, key: string): string {
  if (tab === "karuta") {
    return KARUTA_SECTION_SLUGS[key as KarutaSection] ?? key;
  }
  return key;
}

// Clave de la sección a partir del slug de la URL (lo que va después de la
// pestaña).
function sectionFromSlug(tab: HubTab, slug: string): string | null {
  const sections = TAB_SECTIONS[tab];
  if (!sections) {
    return null;
  }
  return (
    sections.find((section) => sectionSlug(tab, section.key) === slug)?.key ??
    null
  );
}

// Convierte un título a slug de URL (p. ej. "Sistema de Loot y Addons" →
// "sistema-de-loot-y-addons").
function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Slug legible de un evento: la URL sale del título ("Raid JUEVES" →
// "raid-jueves") para que se pueda leer y compartir. Una serie repite el título
// todas las semanas, así que cuando dos eventos quedan con el mismo slug el
// primero (activo, y entre activos el más próximo) se queda con la URL limpia y
// el resto se desempata con un sufijo corto del id.
function eventSlug(event: HubEvent, all: HubEvent[]): string {
  const base = slugifyTitle(event.title) || event.id;
  const candidates = all
    .filter((entry) => (slugifyTitle(entry.title) || entry.id) === base)
    .sort(
      (left, right) =>
        Number(left.status === "completed") -
          Number(right.status === "completed") ||
        new Date(left.startsAt).getTime() - new Date(right.startsAt).getTime(),
    );
  if (candidates.length <= 1 || candidates[0]?.id === event.id) {
    return base;
  }
  return `${base}-${event.id.slice(-4)}`;
}

// Descarga un texto como archivo (lo usa el informe de asistencia en CSV).
function downloadCsvFile(name: string, content: string): void {
  downloadBlob(name, new Blob([content], { type: "text/csv;charset=utf-8" }));
}

// Descarga un archivo ya armado en memoria. El <a> se agrega al documento antes
// de clickearlo a propósito: un <a> suelto (sin colgar del DOM) no dispara la
// descarga en todos los navegadores —Firefox, por ejemplo, la ignora en
// silencio—, que es lo que hacía que el PDF no bajara.
function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // El revoke va después del click: si se revoca antes, algunos navegadores ya
  // no encuentran el archivo.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Baja la primera letra de un texto del informe ("Jugó (12 pulls)" → "jugó (12
// pulls)") sin tocar el resto, que puede traer un nombre propio.
function lowerFirst(value: string): string {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

// Parsea el hash:
//   #/raids/logs → tab "raids" + sección "logs"
//   #/karuta/guia-de-comandos → tab "karuta" + sección "guia"
//   #/comunicados/sistema-de-loot-y-addons → tab "comunicados" + slug
//   #/eventos/clx123abc → tab "eventos" + la página de ese evento
function parseLocationHash(): {
  comunicadoSlug: string | null;
  // Id del evento abierto como página propia (null = la lista de eventos).
  eventKey: string | null;
  section: string | null;
  tab: HubTab;
} {
  const raw = window.location.hash.replace(/^#\/?/, "").trim();
  const parts = raw.split("/").filter(Boolean);
  const tab = (VALID_TABS as string[]).includes(parts[0]?.toLowerCase() ?? "")
    ? (parts[0].toLowerCase() as HubTab)
    : "home";
  const slug = parts[1]?.toLowerCase() ?? "";
  const section = slug ? sectionFromSlug(tab, slug) : null;
  const comunicadoSlug = tab === "comunicados" && slug ? slug : null;
  // El id del evento va tal cual, sin pasar a minúsculas: es una clave, no un
  // slug legible (los de comunicados sí, porque se arman del título).
  const eventKey = tab === "eventos" && parts[1] ? parts[1] : null;
  return { comunicadoSlug, eventKey, section, tab };
}

function tabFromHash(): HubTab {
  return parseLocationHash().tab;
}

// Resumen para la tarjeta del board: saca el marcado más obvio para que el
// texto se lea como prosa. El comunicado completo se ve en el modal.
function comunicadoExcerpt(content: string, max = 170): string {
  const plain = content
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[>\-*+]\s+/gm, "")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > max ? `${plain.slice(0, max).trimEnd()}…` : plain;
}

type ToastKind = "success" | "error";

type ToastItem = {
  id: number;
  kind: ToastKind;
  message: string;
};

function ToastViewport({ toasts }: { toasts: ToastItem[] }) {
  return (
    <div className="toast-viewport" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.kind}`}>
          {toast.message}
        </div>
      ))}
    </div>
  );
}

// Spinner de carga reutilizable (estado de carga de secciones).
function LoadingState({ label = "Cargando…" }: { label?: string }) {
  return (
    <div className="loading-state">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

// Los overlays van SIEMPRE por portal al body: el panel de contenido tiene
// `backdrop-filter`, y eso lo convierte en el contenedor de los
// `position: fixed` de adentro. Sin el portal el fondo del modal desenfoca
// sólo el recuadro del panel en vez de toda la página.
function ModalPortal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body);
}

// Switch chico para los formularios: ver FormSwitch.tsx.

// Tarjeta de álbum de Karuta (Colección). Un álbum de Karuta tiene una
// imagen por página (ka muestra "Showing page N of M"), así que mostrarlas
// todas apiladas hacía la tarjeta enorme y deformaba la grilla. Esta tarjeta
// muestra UNA página por vez con flechas para navegar (‹ ›). El estado de la
// página visible es local de la tarjeta y se reinicia al cambiar de álbum
// (React lo hace solo porque usamos key={album.id} en el map).
// Limpia el markdown residual que Karuta a veces deja en los textos de un
// álbum (p. ej. el fondo puede venir como "**Rockin' Robin Cafe**").
function cleanKarutaText(value?: string): string | undefined {
  const cleaned = value
    ?.replace(/[`*_~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || undefined;
}

function KarutaAlbumCard({
  album,
  canDelete,
  onDelete,
}: {
  album: KarutaAlbum;
  canDelete: boolean;
  onDelete: (album: KarutaAlbum) => void;
}) {
  const urls =
    album.images.length > 0
      ? album.images.map((image) => apiAssetUrl(image.url))
      : album.imageUrl
        ? [apiAssetUrl(album.imageUrl)]
        : [];
  const [pageIndex, setPageIndex] = useState(0);
  // URLs que ya fallaron (los links de Discord expiran): evitamos el ícono de
  // imagen rota y, si hay otra página que sí cargue, saltamos a esa.
  const [brokenUrls, setBrokenUrls] = useState<string[]>([]);
  const albumName = cleanKarutaText(album.albumName) ?? "Álbum";
  const albumBackground = cleanKarutaText(album.background);
  const pageCount = urls.length;
  const pageNumber = pageCount > 0 ? pageIndex + 1 : 0;
  const currentUrl = pageCount > 0 ? urls[pageIndex] : undefined;
  const showImage =
    Boolean(currentUrl) && !brokenUrls.includes(currentUrl as string);

  const markBroken = (failedUrl: string) => {
    setBrokenUrls((previous) =>
      previous.includes(failedUrl) ? previous : [...previous, failedUrl],
    );
    const alternative = urls.findIndex(
      (url) => url !== failedUrl && !brokenUrls.includes(url),
    );
    if (alternative >= 0) {
      setPageIndex(alternative);
    }
  };

  return (
    <article className="karuta-drop-card">
      <div className="karuta-album-images">
        {showImage && currentUrl ? (
          <img
            className="karuta-album-image"
            src={currentUrl}
            alt={`${albumName} · página ${pageNumber}`}
            loading="lazy"
            onError={() => markBroken(currentUrl)}
          />
        ) : (
          <div className="karuta-album-image karuta-album-image-empty">
            {currentUrl
              ? `No se pudo cargar la imagen · ${albumName}`
              : "Sin imagen"}
          </div>
        )}
        {pageCount > 1 ? (
          <div className="karuta-album-nav">
            <button
              aria-label="Página anterior"
              className="karuta-album-nav-btn"
              disabled={pageIndex === 0}
              onClick={() => setPageIndex((index) => Math.max(0, index - 1))}
              type="button"
            >
              ‹
            </button>
            <span className="karuta-album-nav-counter">
              {pageNumber} / {pageCount}
            </span>
            <button
              aria-label="Página siguiente"
              className="karuta-album-nav-btn"
              disabled={pageIndex >= pageCount - 1}
              onClick={() =>
                setPageIndex((index) => Math.min(pageCount - 1, index + 1))
              }
              type="button"
            >
              ›
            </button>
          </div>
        ) : null}
      </div>
      <div className="karuta-drop-body">
        <strong>{albumName}</strong>
        {albumBackground ? (
          <span className="karuta-drop-series">{albumBackground}</span>
        ) : null}
        <span className="karuta-drop-user">
          {album.ownerUsername ?? "Desconocido"}
        </span>
        {album.totalPages != null ? (
          <div className="karuta-drop-reasons">
            <span className="karuta-drop-badge">
              {album.totalPages} página{album.totalPages === 1 ? "" : "s"}
            </span>
          </div>
        ) : null}
        {canDelete ? (
          <button
            className="ghost-button danger"
            onClick={() => onDelete(album)}
            type="button"
          >
            Quitar
          </button>
        ) : null}
      </div>
    </article>
  );
}

// Frases random de Karpindomo en el widget flotante (humor "anuncios"). Una
// sola línea y siempre con el mismo molde ("Señor, …"), como los demás
// repertorios del mayordomo.
//
// El tono es de mayordomo con mala leche: habla en "usted" y se queja de los
// demás, pero la crudeza va en su opinión, no en el color local. Nada de
// regionalismos ni de comida típica (jato, pata, floro, chamba, ceviche):
// convertían al personaje en un chiste de costumbres. Lo que sí entra es el
// insulto directo y la queja seca. Al final del array van las de doble sentido y
// las de la pestaña abierta: el chiste está en lo que no se dice, nunca en
// describir ni en nombrar nada.
const KARPINDOMO_LINES: string[] = [
  "Señor, ese imbécil volvió a pedir el cargo de administrador",
  "Señor, alguien dijo que esto es una mierda y sigue acá",
  "Señor, este hijo de su madre dejó el micrófono abierto otra vez",
  "Señor, a quien me llamó «huevón» le reservé la silla más incómoda del salón",
  "Señor, la reunión fue un desastre y todos culpan al que faltó",
  "Señor, un idiota borró el canal y le echó la culpa al gato",
  "Señor, hay un pelotudo preguntando si esto es gratis",
  "Señor, ese imbécil se cambió el nombre y ahora no sé quién es",
  "Señor, alguien volvió a insultar al mayordomo. Queda anotado.",
  "Señor, el de siempre prometió traer gente y trajo excusas",
  "Señor, ese hijo de su madre se ofreció a moderar y pidió sueldo",
  "Señor, alguien ensució el salón y se retiró silbando",
  "Señor, hay un idiota discutiendo con una pared desde ayer",
  "Señor, dos caballeros discuten y ninguno tiene razón",
  "Señor, ese imbécil pide permisos que ya tiene",
  "Señor, alguien lleva media hora explicando algo que nadie preguntó",
  "Señor, un hijo de su madre cambió la foto del server sin permiso",
  "Señor, el mayordomo fue llamado «inútil» por alguien que no sabe llenar un formulario",
  "Señor, ese idiota jura que la culpa fue del lag",
  "Señor, alguien dejó el volumen al máximo y se fue",
  "Señor, hay quien escribe en mayúsculas para sentirse importante",
  "Señor, ese imbécil se ofendió por un emoji y juró no volver",
  "Señor, la mitad del salón está en silencio y la otra mitad se insulta",
  "Señor, un caballero acaba de llamar «imbécil» al mayordomo y después pidió una toalla",
  "Señor, alguien lleva tres horas mirando la puerta sin entrar",
  "Señor, ese hijo de su madre borró el aviso que él mismo pidió",
  "Señor, hay un idiota mandando audios de nueve minutos",
  "Señor, alguien responde «ya fue» a todo y no hace nada",
  "Señor, el de siempre culpa al mayordomo de sus propios errores",
  "Señor, ese imbécil preguntó otra vez lo que está escrito en la puerta",
  "Señor, alguien entró, pidió dinero y se retiró",
  "Señor, un idiota se quedó dormido con el micrófono abierto",
  "Señor, hay quien pide silencio mientras grita",
  "Señor, ese hijo de su madre tiene el aviso en visto desde marzo",
  "Señor, alguien se apagó en medio de una frase y nunca la terminó",
  "Señor, dos imbéciles se pelearon por un apodo",
  "Señor, el mayordomo fue acusado de favoritismo por alguien que llegó ayer",
  "Señor, hay un idiota que escribe «hola» y espera respuesta desde ayer",
  "Señor, alguien dejó la puerta abierta y entró cualquiera",
  "Señor, ese imbécil jura que en su otra casa esto era mejor",
  "Señor, la cocina quedó hecha un desastre y nadie confiesa",
  "Señor, alguien cambia de opinión cada tres mensajes y siempre con seguridad",
  "Señor, hay quien insulta en privado y sonríe en público",
  "Señor, ese hijo de su madre se llevó la última silla",
  "Señor, un idiota tiró una idea buena a la basura sin leerla",
  "Señor, hay quien exige respeto a los gritos y después escupe en la alfombra",
  "Señor, el salón está lleno y nadie dice nada",
  "Señor, ese imbécil dejó al mayordomo esperando con la bandeja",
  "Señor, un idiota prometió lamerle el culo al que lo haga administrador",
  "Señor, un caballero sostiene que el problema es el mayordomo",
  "Señor, alguien confundió al mayordomo con la mucama y va a aprender la diferencia",
  "Señor, ese imbécil tiró la bandeja y le echó la culpa al piso",
  "Señor, el de la esquina presume de algo que no hizo y nadie le cree",
  "Señor, alguien pidió un favor y después se quejó del favor",
  "Señor, ese idiota dejó la puerta abierta para que entre el invierno",
  "Señor, hay quien habla de lealtad y desaparece cuando hay que ayudar",
  "Señor, alguien se anotó a la raid y desapareció sin avisar",
  "Señor, ese imbécil murió en el trash y culpó al que curaba",
  "Señor, hay quien pide el botín y nunca ayudó a matar nada",
  "Señor, alguien llegó al encuentro sin comer y sin leer nada",
  "Señor, ese idiota se ofreció a liderar y perdió dos intentos seguidos",
  "Señor, hay quien explica la estrategia después del wipe",
  "Señor, alguien se cambió de personaje en pleno intento",
  "Señor, ese imbécil dice que el encuentro estaba roto",
  "Señor, hay quien se anota de tanque y muere primero",
  "Señor, alguien mira el medidor de daño desde hace una hora",
  "Señor, el que faltó avisó a las once y la raid era a las nueve",
  "Señor, hay quien pide otra oportunidad por tercera vez",
  "Señor, ese caballero habla mucho de su espada y nunca la desenvaina",
  "Señor, alguien presume de durar toda la noche y a las once ya duerme",
  "Señor, hay quien entra con muchas ganas y se retira en dos minutos",
  "Señor, ese imbécil mide mal las distancias y siempre llega antes de tiempo",
  "Señor, alguien se jacta de su resistencia y se sienta en la primera vuelta",
  "Señor, hay quien presume de tamaño y falla en la puntería",
  "Señor, ese caballero promete el cielo y no termina ni el primer plato",
  "Señor, alguien dejó una pestaña abierta y no era precisamente del trabajo",
  "Señor, hay quien comparte pantalla y olvida cerrar lo que no debía",
  "Señor, ese caballero entró a la sala con el micrófono abierto y la tele de fondo",
  "Señor, alguien dijo que venía a ver el partido y el partido no era de fútbol",
];

// Karpindomo se presenta así desde que el bot dejó el cargo largo: el chiste
// de las siglas se fue con el nombre viejo.
const KARPINDOMO_TITLE = "El mayordomo de la casa";

// Widget de Karpindomo: un botón flotante estilo burbuja de chat (como los
// widgets de ayuda), que se abre con un mensaje random. No usa clases ni
// layout de "popup", así los bloqueadores de publicidad no lo esconden. Desde
// acá también se manda una sugerencia al staff: el módulo del nav se fue y el
// formulario vive en la burbuja, que es donde el mayordomo ya habla.
function KarpindomoWidget({
  msg,
  open,
  onToggle,
  onClose,
  onSuggest,
}: {
  msg: string;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSuggest: () => void;
}) {
  return (
    <div className="karpindomo-widget">
      {open ? (
        <div
          className="karpindomo-bubble"
          role="dialog"
          aria-label="Karpindomo"
        >
          <span className="karpindomo-bubble-tail" aria-hidden="true" />
          <div className="karpindomo-bubble-head">
            <strong>Karpindomo</strong>
            <button
              className="karpindomo-bubble-close"
              onClick={onClose}
              aria-label="Cerrar"
              type="button"
            >
              ✕
            </button>
          </div>
          <span className="karpindomo-bubble-title">{KARPINDOMO_TITLE}</span>
          <p>{msg}</p>
          <button
            className="karpindomo-bubble-action"
            onClick={onSuggest}
            type="button"
          >
            <ChatCircleDots aria-hidden="true" size={16} weight="bold" />
            Mandar una sugerencia
          </button>
        </div>
      ) : null}
      <button
        className={`karpindomo-fab${open ? " open" : ""}`}
        onClick={onToggle}
        aria-label="Karpindomo"
        title="Karpindomo"
        type="button"
      >
        <img className="karpindomo-fab-icon" src="/karpindomo.png" alt="" />
      </button>
    </div>
  );
}

// Ventana de sugerencia: se escribe como en un chat —título grande sin caja y
// cuerpo que crece solo— en vez de dos campos con rótulo. El pie dice a quién
// llega y cuánto queda del límite; el botón no se habilita hasta que hay algo.
function SuggestionModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (title: string, text: string) => Promise<boolean>;
}) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const titleMax = 120;
  const textMax = 2000;
  const canSend = title.trim().length > 0 && text.trim().length > 0;

  // El cuerpo crece con el texto hasta un tope; pasado eso scrollea adentro.
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) {
      return;
    }
    el.style.height = "auto";
    // +2 de aire: con la altura exacta del contenido el navegador redondea para
    // arriba y aparece un scroll de 2 px en cada texto largo.
    el.style.height = `${Math.min(el.scrollHeight + 2, 320)}px`;
  }, [text]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function send(): Promise<void> {
    if (!canSend || sending) {
      return;
    }
    setSending(true);
    const sent = await onSubmit(title.trim(), text.trim());
    setSending(false);
    if (sent) {
      onClose();
    }
  }

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose}>
        <div
          aria-modal="true"
          className="modal suggestion-modal"
          onClick={(event) => event.stopPropagation()}
          role="dialog"
        >
          <header className="modal-head">
            <h4>
              <ChatCircleDots aria-hidden="true" weight="fill" />
              Sugerencia para los admins
            </h4>
            <button
              aria-label="Cerrar"
              className="icon-button"
              onClick={onClose}
              title="Cerrar"
              type="button"
            >
              <X aria-hidden="true" className="icon-button-icon" weight="bold" />
            </button>
          </header>
          <div className="suggestion-composer">
            <input
              autoFocus
              className="suggestion-title"
              maxLength={titleMax}
              onChange={(event) => setTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  bodyRef.current?.focus();
                }
              }}
              placeholder="¿Qué te gustaría proponer?"
              value={title}
            />
            <textarea
              className="suggestion-body"
              maxLength={textMax}
              onChange={(event) => setText(event.target.value)}
              placeholder="Escribinos tu sugerencia acá"
              ref={bodyRef}
              rows={4}
              value={text}
            />
            <div className="suggestion-meta">
              <span>
                {text.length} / {textMax}
              </span>
            </div>
          </div>
          <div className="admin-save">
            <button className="ghost-button small" onClick={onClose} type="button">
              Cancelar
            </button>
            <button
              className="primary-button"
              disabled={sending || !canSend}
              onClick={() => void send()}
              type="button"
            >
              {sending ? "Enviando…" : "Enviar sugerencia"}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

// Valores por defecto de la sección "Publicar en Discord" del form.
// `entityType` queda siempre en "voice": el Scheduled Event con ubicación
// externa se sacó de la UI (no se usaba) y el API sigue aceptándolo para los
// eventos viejos.
function defaultEventDiscord() {
  return {
    createScheduledEvent: false,
    entityType: "voice" as const,
    location: "",
    publishChannelId: "",
    publishMessage: false,
    recurrence: "none" as const,
    voiceChannelId: "",
  };
}

function recurrenceLabel(
  recurrence?: "none" | "daily" | "weekly" | "biweekly" | string,
): string | undefined {
  switch (recurrence) {
    case "daily":
      return "Repite todos los días";
    case "weekly":
      return "Repite semanal";
    case "biweekly":
      return "Repite cada 2 semanas";
    default:
      return undefined;
  }
}

// "Cada 12 meses": el intervalo de la serie según su unidad. Las series viejas
// no tienen unidad y se leen como días.
function recurrenceEveryLabel(event: {
  recurrenceEvery?: number;
  recurrenceEveryDays?: number;
  recurrenceUnit?: string;
}): string {
  const count = event.recurrenceEvery ?? event.recurrenceEveryDays ?? 0;
  const unit = event.recurrenceUnit ?? "days";
  const label =
    unit === "months"
      ? count === 1
        ? "mes"
        : "meses"
      : unit === "weeks"
        ? count === 1
          ? "semana"
          : "semanas"
        : count === 1
          ? "día"
          : "días";
  return `Cada ${count} ${label}`;
}

const SIGNUP_OPTIONS: Array<{
  emoji: string;
  key: "yes" | "late" | "bench" | "no";
  label: string;
}> = [
  { emoji: "✅", key: "yes", label: "Voy" },
  { emoji: "⏰", key: "late", label: "Tarde" },
  { emoji: "🪑", key: "bench", label: "Bench" },
  { emoji: "❌", key: "no", label: "No asisto" },
];

// Horas de recordatorio de asistencia configurables por evento (antes del
// inicio). Con rol mínimo elegido, el bot menciona en el canal del aviso a
// quienes tienen el rol y todavía no se anotaron.
const REMINDER_HOUR_OPTIONS: Array<{ hours: number; label: string }> = [
  { hours: 24, label: "24 h antes" },
  { hours: 2, label: "2 h antes" },
];

// Evento de todo el día (cumpleaños): 24 h desde las 00:00 locales.
const WHOLE_DAY_MINUTES = 24 * 60;

// Convierte una fecha a string local YYYY-MM-DDTHH:mm (sin zona horaria).
function toDateTimeLocal(value: Date | string): string {
  const date = new Date(value);
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// Convierte el string local del formulario (YYYY-MM-DDTHH:mm) al instante
// absoluto en ISO/UTC. IMPORTANTE: si mandáramos el string "pelado", el
// servidor (que corre en UTC) lo interpretaría como UTC y el evento se
// guardaría 3 h corrido; con toISOString() viaja el momento exacto.
function toIsoInstant(value: string): string | undefined {
  if (!value) {
    return undefined;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

// Clave local del día (YYYY-MM-DD) y del mes (YYYY-MM). Se arma con las partes
// locales a propósito: `toISOString()` pasa a UTC, así que un evento de las
// 22:00 caería en el día siguiente.
function localDayKey(value: string | Date | undefined): string {
  const date = toDateOrNull(value);
  if (!date) {
    return "";
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function monthKeyOf(value: string | Date | undefined): string {
  return localDayKey(value).slice(0, 7);
}

// "julio 2026" a partir de una clave YYYY-MM (el CSS lo muestra capitalizado).
function monthKeyLabel(monthKey: string): string {
  const [year, month] = monthKey.split("-");
  return `${MONTH_LABELS[Number(month) - 1] ?? month} ${year}`;
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

// Parte de fecha (dd/mm/aaaa) de un valor local YYYY-MM-DDTHH:mm.
function datePartText(value: string): string {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

// Nombres/etiquetas del almanaque (semana arranca lunes, como acá).
const MONTH_LABELS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
const WEEKDAY_LABELS = ["L", "M", "M", "J", "V", "S", "D"];

function parseDateParts(
  value: string,
): { day: number; month: number; year: number } | null {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) {
    return null;
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return { day, month, year };
}

function currentMonthKey(): string {
  const today = new Date();
  return `${today.getFullYear()}-${pad2(today.getMonth() + 1)}`;
}

// Selector de fecha y hora: se puede tipear dd/mm/aaaa o elegir la fecha en el
// almanaque (mismo formato siempre, sin depender del idioma del navegador) y
// la hora se elige en selects de 24 hs. Emite un valor local YYYY-MM-DDTHH:mm
// (o "" si la fecha está incompleta).
// `dateOnly` (cumpleaños): no hay hora que elegir, el evento dura el día entero;
// emite siempre T00:00.
function EventDateTimeField({
  dateOnly = false,
  onChange,
  value,
}: {
  dateOnly?: boolean;
  onChange: (value: string) => void;
  value: string;
}) {
  const [dateText, setDateText] = useState(() => datePartText(value));
  // Último valor que emitimos: sirve para distinguir un cambio nuestro (no hay
  // que pisar lo que el usuario está tipeando) de uno externo (editar/duplicar).
  const lastEmitted = useRef<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  // Mes que muestra el almanaque (clave YYYY-MM).
  const [calendarMonth, setCalendarMonth] = useState(() =>
    value ? value.slice(0, 7) : currentMonthKey(),
  );
  const hours = value.match(/T(\d{2}):/)?.[1] ?? "00";
  const minutes = value.match(/T\d{2}:(\d{2})/)?.[1] ?? "00";

  // Si el valor cambia desde afuera (editar/duplicar un evento), sincronizamos.
  useEffect(() => {
    if (value === lastEmitted.current) {
      return;
    }
    lastEmitted.current = value;
    setDateText(datePartText(value));
  }, [value]);

  const emit = (
    nextDateText: string,
    nextHours: string,
    nextMinutes: string,
  ) => {
    const match = nextDateText.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!match) {
      lastEmitted.current = "";
      onChange("");
      return;
    }
    const [, day, month, year] = match;
    const iso = dateOnly
      ? `${year}-${month}-${day}T00:00`
      : `${year}-${month}-${day}T${nextHours}:${nextMinutes}`;
    const next = Number.isNaN(new Date(iso).getTime()) ? "" : iso;
    lastEmitted.current = next;
    onChange(next);
  };

  const selected = parseDateParts(dateText);
  const [calendarYear, calendarMonthNumber] = calendarMonth
    .split("-")
    .map(Number);

  // Celdas del mes: huecos del primer día + los días (semana empieza lunes).
  const monthCells = useMemo(() => {
    const firstWeekday =
      (new Date(calendarYear, calendarMonthNumber - 1, 1).getDay() + 6) % 7;
    const totalDays = new Date(calendarYear, calendarMonthNumber, 0).getDate();
    const cells: Array<number | null> = Array.from(
      { length: firstWeekday },
      () => null,
    );
    for (let day = 1; day <= totalDays; day += 1) {
      cells.push(day);
    }
    return cells;
  }, [calendarMonthNumber, calendarYear]);

  const today = new Date();

  const shiftMonth = (delta: number): void => {
    const next = new Date(calendarYear, calendarMonthNumber - 1 + delta, 1);
    setCalendarMonth(`${next.getFullYear()}-${pad2(next.getMonth() + 1)}`);
  };

  const toggleCalendar = (): void => {
    if (!calendarOpen && selected) {
      // Abrimos en el mes de la fecha que ya está puesta.
      setCalendarMonth(`${selected.year}-${pad2(selected.month)}`);
    }
    setCalendarOpen((current) => !current);
  };

  const pickDay = (day: number): void => {
    const next = `${pad2(day)}/${pad2(calendarMonthNumber)}/${calendarYear}`;
    setDateText(next);
    emit(next, hours, minutes);
    setCalendarOpen(false);
  };

  return (
    <div className="event-datetime-field">
      <span className="event-date-input">
        <input
          className="input"
          inputMode="numeric"
          placeholder="dd/mm/aaaa"
          value={dateText}
          onChange={(event) => {
            // Máscara: solo dígitos, con las barras puestas solas.
            const digits = event.target.value.replace(/\D/g, "").slice(0, 8);
            const parts = [
              digits.slice(0, 2),
              digits.slice(2, 4),
              digits.slice(4, 8),
            ].filter(Boolean);
            const nextText = parts.join("/");
            setDateText(nextText);
            emit(nextText, hours, minutes);
          }}
        />
        <button
          aria-expanded={calendarOpen}
          className="event-date-toggle"
          onClick={toggleCalendar}
          title="Elegir la fecha en el almanaque"
          type="button"
        >
          <Calendar weight="fill" aria-hidden="true" />
        </button>
        {calendarOpen ? (
          <>
            <span
              className="event-calendar-backdrop"
              onClick={() => setCalendarOpen(false)}
            />
            <div className="event-calendar">
              <div className="event-calendar-head">
                <button
                  aria-label="Mes anterior"
                  onClick={() => shiftMonth(-1)}
                  type="button"
                >
                  ‹
                </button>
                <span>
                  {MONTH_LABELS[calendarMonthNumber - 1]} {calendarYear}
                </span>
                <button
                  aria-label="Mes siguiente"
                  onClick={() => shiftMonth(1)}
                  type="button"
                >
                  ›
                </button>
              </div>
              <div className="event-calendar-grid">
                {WEEKDAY_LABELS.map((label, index) => (
                  <span
                    className="event-calendar-weekday"
                    key={`${label}-${index}`}
                  >
                    {label}
                  </span>
                ))}
                {monthCells.map((day, index) =>
                  day === null ? (
                    <span key={`hueco-${index}`} />
                  ) : (
                    <button
                      className={[
                        "event-calendar-day",
                        selected &&
                        selected.day === day &&
                        selected.month === calendarMonthNumber &&
                        selected.year === calendarYear
                          ? "selected"
                          : "",
                        today.getDate() === day &&
                        today.getMonth() + 1 === calendarMonthNumber &&
                        today.getFullYear() === calendarYear
                          ? "today"
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      key={day}
                      onClick={() => pickDay(day)}
                      type="button"
                    >
                      {day}
                    </button>
                  ),
                )}
              </div>
            </div>
          </>
        ) : null}
      </span>
      {dateOnly ? null : (
        <>
          <select
            className="select event-time-select"
            value={hours}
            onChange={(event) => emit(dateText, event.target.value, minutes)}
          >
            {Array.from({ length: 24 }, (_value, hour) => (
              <option key={hour} value={pad2(hour)}>
                {pad2(hour)}
              </option>
            ))}
          </select>
          <span aria-hidden="true">:</span>
          <select
            className="select event-time-select"
            value={minutes}
            onChange={(event) => emit(dateText, hours, event.target.value)}
          >
            {Array.from({ length: 60 }, (_value, minute) => (
              <option key={minute} value={pad2(minute)}>
                {pad2(minute)}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}

// ── Tag de comunicados ──────────────────────────────────────────────
// Un comunicado puede llevar una etiqueta corta con color libre (hex).
// Normaliza el color a #rrggbb (acepta #rgb, "abc" o "#aabbcc").
function normalizeHexColor(
  value: string | undefined,
  fallback = "#ff7043",
): string {
  let hex = (value ?? "").trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    hex = hex
      .split("")
      .map((char) => char + char)
      .join("");
  }
  return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toLowerCase()}` : fallback;
}

// Componentes RGB del color del tag (base para el texto de contraste y para
// los tintes del chip de filtro).
function tagRgb(hex: string): [number, number, number] {
  const h = normalizeHexColor(hex).replace("#", "");
  return [
    Number.parseInt(h.slice(0, 2), 16),
    Number.parseInt(h.slice(2, 4), 16),
    Number.parseInt(h.slice(4, 6), 16),
  ];
}

// Texto legible sobre el color pleno del tag (blanco u oscuro según luminancia).
function tagTextColor(hex: string): string {
  const [r, g, b] = tagRgb(hex);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 150 ? "#141b2b" : "#ffffff";
}

// Selector de color COMPARTIDO (roles de Discord, etiquetas de eventos y
// comunicados): la paleta nativa + el HEX escrito a mano. La paleta sirve para
// tantear, el HEX para cuando ya se sabe el color exacto o se copia de afuera.
//
// El color solo se propaga cuando el HEX está completo. Mientras se escribe
// "#a1" no hay color válido que mandar: avisar con cada tecla rompería la vista
// previa y, en el rol, lo que se manda al API.
function ColorControl({
  compact,
  label,
  onChange,
  value,
}: {
  compact?: boolean;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  // El input nativo exige #rrggbb: con un valor a medias el navegador lo pinta
  // negro, así que el cuadrado siempre recibe un color válido.
  const safe = normalizeHexColor(value, "#000000");
  const [draft, setDraft] = useState(value);

  // Si el color cambia desde afuera (la paleta, o el valor que llegó del API)
  // el texto acompaña. Se compara contra el borrador normalizado: así el
  // #rrggbb que se acaba de confirmar no pisa lo que la persona sigue
  // escribiendo (al tipear "#abc" el valor ya es "#aabbcc" y el cursor quedaría
  // saltando).
  useEffect(() => {
    setDraft((current) =>
      normalizeHexColor(current, "") === value ? current : value,
    );
  }, [value]);

  function commit(next: string): void {
    setDraft(next);
    const normalized = normalizeHexColor(next, "");
    if (normalized) {
      onChange(normalized);
    }
  }

  return (
    <div className={`color-control${compact ? " color-control--compact" : ""}`}>
      <span className="color-control-swatch" style={{ backgroundColor: safe }}>
        <input
          aria-label={`${label}: paleta`}
          className="color-control-native"
          onChange={(event) => onChange(event.target.value)}
          type="color"
          value={safe}
        />
      </span>
      <input
        aria-label={`${label}: HEX`}
        className="input color-control-hex"
        maxLength={7}
        onBlur={() => setDraft(value)}
        onChange={(event) => commit(event.target.value)}
        placeholder="#rrggbb"
        spellCheck={false}
        value={draft}
      />
    </div>
  );
}

// El mismo color con transparencia: fondo tenido del chip sin seleccionar.
// Se calcula acá (y no con color-mix en CSS) para que funcione en cualquier
// navegador y se vea igual en los dos temas.
function tagTint(hex: string, alpha: number): string {
  const [r, g, b] = tagRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ── Colores de roles de Discord ─────────────────────────────────────
// Los chips (roleChipClass / roleChipStyle / roleColorHex) salen de roles.ts: la
// misma pieza la usan el perfil, el ranking y el editor de XP.

// Color de TEXTO de un rango (título de tarjeta, nombre en la plaquita): el
// color del rol, ajustado para que se lea sobre el fondo del tema en uso — es
// el equivalente por rol de los --tier-*-text de la paleta fija (que tiene un
// valor para cada tema).
function tierTextColor(hex: string, theme: "dark" | "light"): string {
  const [r, g, b] = tagRgb(hex);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // En claro, cualquier color claro se oscurece; en oscuro, los casi negros
  // (los grises de Discord) se aclaran.
  const factor =
    theme === "light"
      ? luminance > 100
        ? 100 / luminance
        : 1
      : luminance < 60
        ? 1.9
        : 1;
  if (factor === 1) {
    return hex;
  }
  return `#${[r, g, b]
    .map((channel) =>
      Math.min(255, Math.round(channel * factor))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

// Chip del tag: si no hay etiqueta no renderiza nada (uso seguro en cards).
function ComunicadoTag({ color, label }: { color?: string; label?: string }) {
  const text = label?.trim();
  if (!text) {
    return null;
  }
  const background = normalizeHexColor(color);
  return (
    <span
      className="comunicado-tag"
      style={{ backgroundColor: background, color: tagTextColor(background) }}
      title={text}
    >
      {text}
    </span>
  );
}

const MAX_TAGS = 6;
// Color con el que arranca una etiqueta nueva del catálogo (el mismo default
// del API).
const DEFAULT_TAG_HEX = "#6aa8ff";
// Valor del filtro "eventos sin ninguna etiqueta".
const EVENT_TAG_NONE = "__none__";

// ── Registro de auditoría (Admin → Registros) ─────────────────────
// Cada acción del panel se guarda con una clave técnica ("update:guild-config")
// y un detalle de qué cambió. Acá se traduce la clave a algo legible: la clave
// queda como title del elemento, para no perder la traza.
const AUDIT_ACTION_LABELS: Record<string, string> = {
  "create:communication": "Comunicado creado",
  "daily-message:create": "Frase del loro creada",
  "daily-message:delete": "Frase del loro borrada",
  "daily-message:update": "Frase del loro editada",
  "delete:communication": "Comunicado eliminado",
  "event:auto-complete": "Evento cerrado automáticamente",
  "event:create": "Evento creado",
  "event:delete": "Evento eliminado",
  "event:occurrence-reset": "Ocurrencia de evento cerrada",
  "event:signup-edit": "Inscripción editada a mano",
  "event:signup-remove": "Inscripción quitada a mano",
  "event:template-apply": "Plantilla de evento aplicada",
  "event:update": "Evento editado",
  "karuta-album:delete": "Álbum de Karuta eliminado",
  "karuta-card:delete": "Carta de Karuta eliminada",
  "publish:communication": "Comunicado publicado en Discord",
  "raid-log:create": "Log de raid agregado",
  "raid-log:delete": "Log de raid borrado",
  "raid-log:hide": "Log de raid ocultado",
  "raid-log:publish": "Log de raid publicado",
  "raid-log:restore": "Log de raid restaurado",
  "role:create": "Rol creado",
  "role:delete": "Rol eliminado",
  "role:template-delete": "Plantilla de rol eliminada",
  "role:template-save": "Plantilla de rol guardada",
  "role:update": "Rol editado",
  "update:communication": "Comunicado editado",
  "update:guild-config": "Configuración general actualizada",
  "update:xp-config": "Configuración de XP actualizada",
  "xp:import": "XP importada",
  "xp:reset-all": "XP reseteada",
  "xp:sync": "Roles de XP re-sincronizados",
};

function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

// ── Filtros de listas (comunicados, eventos, raids, cartas) ─────────
// Todas las listas comparten el mecanismo: buscador, orden por fecha o
// alfabético y, donde haya etiquetas, chips para filtrar.
type ListOrder = "az" | "board" | "newest" | "oldest" | "za";
type KarutaRarityFilter = "all" | "normal" | "super" | "ultra";

const LIST_ORDER_OPTIONS: Array<{ key: ListOrder; label: string }> = [
  { key: "newest", label: "Más recientes" },
  { key: "oldest", label: "Más antiguos" },
  { key: "az", label: "A-Z" },
  { key: "za", label: "Z-A" },
];

// El tablero de comunicados tiene un orden propio: el que arma el staff
// arrastrando las tarjetas. Solo tiene sentido ahí, por eso no está en la lista
// compartida.
const COMUNICADO_ORDER_OPTIONS: Array<{ key: ListOrder; label: string }> = [
  { key: "board", label: "Orden del tablero" },
  ...LIST_ORDER_OPTIONS,
];

// Los eventos se ordenan como un calendario: primero lo que viene. Es el mismo
// criterio del menú del nav (donde los próximos van de más cerca a más lejos) y
// el orden en que se anuncian en Discord.
const EVENT_ORDER_OPTIONS: Array<{ key: ListOrder; label: string }> = [
  { key: "oldest", label: "Próximos primero" },
  { key: "newest", label: "Más lejanos primero" },
  { key: "az", label: "A-Z" },
  { key: "za", label: "Z-A" },
];

// Chips del filtro de rareza de Karuta: cada uno lleva el MATERIAL que le
// toca (acero la rara, dorado la súper, holográfico la ultra), el mismo que
// usan las cartas. `modifier` es la clase que define ese material; "Todas" no
// es una rareza y va en el gris azulado de "Sin asignar" del roster, pero
// sólido como los otros: un chip tenue entre gradientes se leía como apagado.
const KARUTA_RARITY_FILTERS: Array<{
  key: KarutaRarityFilter;
  label: string;
  modifier: string;
}> = [
  { key: "all", label: "Todas", modifier: "karuta-rarity-chip--all" },
  { key: "normal", label: "Raras", modifier: "karuta-rarity-chip--normal" },
  { key: "super", label: "Súper raras", modifier: "karuta-rarity-chip--super" },
  { key: "ultra", label: "Ultra raras", modifier: "karuta-rarity-chip--ultra" },
];

function matchesSearch(value: string, search: string): boolean {
  const needle = search.trim().toLowerCase();
  return needle.length === 0 || value.toLowerCase().includes(needle);
}

// Una entrada de etiqueta por texto (sin repetir, case-insensitive) con su
// color: alimenta los chips de filtro de cualquier lista con etiquetas.
function tagOptionsFrom(
  items: Array<{ tags?: EventTag[] }>,
): Array<{ color?: string; label: string }> {
  const byLabel = new Map<string, { color?: string; label: string }>();
  for (const item of items) {
    for (const tag of item.tags ?? []) {
      const label = tag.label.trim();
      if (label && !byLabel.has(label.toLowerCase())) {
        byLabel.set(label.toLowerCase(), { color: tag.color, label });
      }
    }
  }
  return [...byLabel.values()].sort((a, b) =>
    a.label.localeCompare(b.label, "es"),
  );
}

// ¿Pasa el filtro de etiquetas? Coincide si tiene ALGUNA de las seleccionadas;
// "sin etiqueta" (EVENT_TAG_NONE) es una opción más.
function matchesTagFilter(tags: EventTag[], filter: string[]): boolean {
  if (filter.length === 0) {
    return true;
  }
  if (tags.length === 0) {
    return filter.includes(EVENT_TAG_NONE);
  }
  return tags.some((tag) => filter.includes(tag.label.trim().toLowerCase()));
}

// Alterna un valor en un filtro de selección múltiple.
function toggleInList(list: string[], key: string): string[] {
  return list.includes(key)
    ? list.filter((entry) => entry !== key)
    : [...list, key];
}

// Selector con emoji del servidor: un `<select>` nativo sólo puede mostrar
// texto, y las clases/specs se identifican por el emoji custom que el staff
// mapeó en el Admin. Es un botón con el valor elegido + una lista desplegable
// con la imagen de cada opción.
function EmojiSelect({
  disabled,
  label,
  onChange,
  options,
  placeholder,
  value,
}: {
  disabled?: boolean;
  label: string;
  onChange: (value: string) => void;
  options: Array<{
    emoji?: MappingEmoji | null;
    fallback?: string;
    label: string;
    value: string;
  }>;
  placeholder: string;
  value: string;
}) {
  const [open, setOpen] = useState(false);
  // El menú va por portal con `position: fixed`: la tarjeta del evento tiene
  // `overflow: hidden` y un desplegable largo quedaba recortado.
  const [anchor, setAnchor] = useState<{
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: MouseEvent): void => {
      const target = event.target as Node;
      if (
        !rootRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    // El ancla se recalcula si la página se mueve, para que el menú siga al
    // disparador en vez de quedar flotando en el lugar viejo.
    const onMove = (): void => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (rect) {
        setAnchor({
          left: rect.left,
          top: rect.bottom + 6,
          width: rect.width,
        });
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open]);

  const toggle = (): void => {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect) {
      setAnchor({
        left: rect.left,
        top: rect.bottom + 6,
        width: rect.width,
      });
    }
    setOpen(true);
  };

  const menu = (
    <div
      className="emoji-select-menu"
      ref={menuRef}
      role="listbox"
      style={
        anchor
          ? { left: anchor.left, top: anchor.top, width: anchor.width }
          : undefined
      }
    >
      {options.map((option) => (
        <button
          aria-selected={option.value === value}
          className={`emoji-select-option${option.value === value ? " active" : ""}`}
          key={option.value}
          onClick={() => {
            setOpen(false);
            onChange(option.value);
          }}
          role="option"
          type="button"
        >
          <DiscordEmojiImage
            animated={option.emoji?.animated}
            emojiId={option.emoji?.emojiId}
            fallback={option.emoji?.unicode ?? option.fallback ?? "❔"}
            name={option.label}
            size={20}
          />
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="emoji-select" ref={rootRef}>
      <span className="event-signup-field-label">{label}</span>
      <button
        aria-expanded={open}
        aria-label={label}
        className={`emoji-select-trigger${selected ? "" : " empty"}`}
        disabled={disabled}
        onClick={toggle}
        type="button"
      >
        {selected ? (
          <>
            <DiscordEmojiImage
              animated={selected.emoji?.animated}
              emojiId={selected.emoji?.emojiId}
              fallback={selected.emoji?.unicode ?? selected.fallback}
              name={selected.label}
              size={20}
            />
            <span>{selected.label}</span>
          </>
        ) : (
          <span>{placeholder}</span>
        )}
        <span aria-hidden="true" className="emoji-select-caret">
          ▾
        </span>
      </button>
      {open ? createPortal(menu, document.body) : null}
    </div>
  );
}

// Buscador de una persona del servidor. Es un `<select>` con búsqueda: la lista
// del servidor es larga y encontrar un nombre scrolleando era más lento que
// escribir tres letras. Reusa el patrón de `EmojiSelect` (menú por portal con
// `position: fixed`, cierra con click afuera y Escape) porque el formulario del
// evento vive dentro de un modal con `overflow`, que recortaría la lista.
function MemberSearchField({
  label,
  members,
  onChange,
  placeholder,
  value,
}: {
  label: string;
  members: GuildMember[];
  onChange: (userId: string) => void;
  placeholder: string;
  value: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [anchor, setAnchor] = useState<{
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const selected = members.find((member) => member.id === value);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: MouseEvent): void => {
      const target = event.target as Node;
      if (
        !rootRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    const onMove = (): void => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (rect) {
        setAnchor({ left: rect.left, top: rect.bottom + 6, width: rect.width });
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open]);

  const abrir = (): void => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect) {
      setAnchor({ left: rect.left, top: rect.bottom + 6, width: rect.width });
    }
    setOpen(true);
  };

  const normalizar = (texto: string): string =>
    texto
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const filtrados = members
    .filter((member) => {
      const texto = normalizar(query.trim());
      if (!texto) {
        return true;
      }
      return (
        normalizar(member.displayName).includes(texto) ||
        normalizar(member.username).includes(texto)
      );
    })
    .sort((left, right) =>
      left.displayName.localeCompare(right.displayName, "es"),
    )
    // Una persona puede venir repetida si el API devuelve la lista con altas
    // duplicadas; sin esto React protesta por `key` repetida y la opción
    // aparece dos veces en el menú.
    .filter(
      (member, index, list) =>
        list.findIndex((other) => other.id === member.id) === index,
    )
    .slice(0, 40);

  const menu = (
    <div
      className="member-search-menu"
      ref={menuRef}
      role="listbox"
      style={
        anchor
          ? { left: anchor.left, top: anchor.top, width: anchor.width }
          : undefined
      }
    >
      {filtrados.length === 0 ? (
        <span className="member-search-empty">Nadie coincide.</span>
      ) : (
        filtrados.map((member) => (
          <button
            aria-selected={member.id === value}
            className={`member-search-option${member.id === value ? " active" : ""}`}
            key={member.id}
            onClick={() => {
              onChange(member.id);
              setOpen(false);
              setQuery("");
            }}
            role="option"
            type="button"
          >
            <span className="member-search-name">{member.displayName}</span>
            <span className="member-search-username">
              @{member.username}
            </span>
          </button>
        ))
      )}
    </div>
  );

  return (
    <div className="member-search" ref={rootRef}>
      <span className="member-search-label">{label}</span>
      <div className="member-search-control">
        <input
          className="input"
          onChange={(event) => {
            setQuery(event.target.value);
            if (!open) {
              abrir();
            }
          }}
          onFocus={() => {
            if (!open) {
              abrir();
            }
          }}
          placeholder={
            selected ? selected.displayName : placeholder
          }
          type="search"
          value={query}
        />
        {selected ? (
          <button
            aria-label="Quitar la persona"
            className="member-search-clear"
            onClick={() => {
              onChange("");
              setQuery("");
            }}
            type="button"
          >
            <X aria-hidden="true" weight="bold" />
          </button>
        ) : null}
      </div>
      {open ? createPortal(menu, document.body) : null}
    </div>
  );
}

// Estados del roster como chips de color: el color es el mismo que usa la
// tarjeta del jugador, y el chip se comporta igual que los de etiqueta (tenue
// sin seleccionar, sólido al seleccionar).
const ROSTER_STATUS_FILTERS: Array<{
  color: string;
  key: string;
  label: string;
}> = [
  { color: "#35b96f", key: "raid", label: "Activo" },
  { color: "#f5b540", key: "bench", label: "Bench" },
  { color: "#e5484d", key: "inactive", label: "Inactivo" },
  { color: "#869ed6", key: "unassigned", label: "Sin asignar" },
];

function rosterStatusLabel(key: string | null): string | null {
  if (!key) {
    return null;
  }
  return (
    ROSTER_STATUS_FILTERS.find((status) => status.key === key)?.label ?? null
  );
}

function sortByOrder<T>(
  items: T[],
  order: ListOrder,
  dateOf: (item: T) => string | undefined,
  labelOf: (item: T) => string,
): T[] {
  const time = (value?: string): number =>
    value ? new Date(value).getTime() : 0;
  // "board": sin reordenar. Deja el orden con el que llegó la lista, que en los
  // comunicados es el del tablero (lo que el staff acomodó arrastrando).
  if (order === "board") {
    return [...items];
  }
  return [...items].sort((a, b) => {
    if (order === "az") {
      return labelOf(a).localeCompare(labelOf(b), "es");
    }
    if (order === "za") {
      return labelOf(b).localeCompare(labelOf(a), "es");
    }
    const diff = time(dateOf(a)) - time(dateOf(b));
    return order === "oldest" ? diff : -diff;
  });
}

// Ranking del dashboard por columna. El `#` es el puesto de XP y no cambia al
// ordenar por otra cosa: es el que decide el podio, así que mirar quién manda
// más mensajes no le mueve la placa a nadie.
type LeaderboardSortKey =
  | "level"
  | "messages"
  | "rank"
  | "user"
  | "voice"
  | "xp";

type LeaderboardSort = {
  direction: "asc" | "desc";
  key: LeaderboardSortKey;
};

// Arranca en nivel: los números de mayor a menor y el nombre de A a Z, que es
// como se lee cada columna.
const LEADERBOARD_SORT_START: Record<LeaderboardSortKey, "asc" | "desc"> = {
  level: "desc",
  messages: "desc",
  rank: "asc",
  user: "asc",
  voice: "desc",
  xp: "desc",
};

const LEADERBOARD_DEFAULT_SORT: LeaderboardSort = { direction: "desc", key: "level" };

function leaderboardName(entry: LeaderboardEntry): string {
  return entry.nickname || entry.username || `@${entry.userId}`;
}

function leaderboardSortValue(
  entry: LeaderboardEntry,
  key: LeaderboardSortKey,
): number | string {
  switch (key) {
    case "user":
      return leaderboardName(entry).toLocaleLowerCase("es");
    case "level":
      return entry.level;
    case "messages":
      return entry.messageCount;
    case "rank":
      return entry.rank;
    case "voice":
      return entry.voiceMinutes;
    case "xp":
      return entry.xp;
  }
}

function sortLeaderboard(
  entries: LeaderboardEntry[],
  sort: LeaderboardSort,
): LeaderboardEntry[] {
  const factor = sort.direction === "asc" ? 1 : -1;
  return [...entries].sort((left, right) => {
    const a = leaderboardSortValue(left, sort.key);
    const b = leaderboardSortValue(right, sort.key);
    const diff =
      typeof a === "number" && typeof b === "number"
        ? a - b
        : String(a).localeCompare(String(b), "es");
    // El puesto cierra todos los empates, así el orden es siempre el mismo
    // aunque la lista llegue en otro orden.
    return diff !== 0 ? diff * factor : left.rank - right.rank;
  });
}

// Encabezado ordenable: el botón hereda la tipografía del `th` para que siga
// leyéndose como encabezado y sólo suma el caret.
function LeaderboardHeader({
  active,
  direction,
  label,
  onSort,
}: {
  active: boolean;
  direction: "asc" | "desc";
  label: string;
  onSort: () => void;
}) {
  const Icon = active ? (direction === "asc" ? CaretUp : CaretDown) : CaretUpDown;
  return (
    <th aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button
        className={`leaderboard-sort${active ? " leaderboard-sort--active" : ""}`}
        onClick={onSort}
        type="button"
      >
        {label}
        <Icon aria-hidden="true" weight="bold" />
      </button>
    </th>
  );
}

// Buscador + selector de orden. Los chips de etiqueta van como children, para
// que cada lista muestre los suyos. Sin `order` la barra queda solo con el
// buscador (listas que ya tienen su propio orden natural, como el ranking).
function ListFilterBar({
  children,
  onOrderChange,
  onSearchChange,
  order,
  orderOptions,
  placeholder,
  search,
}: {
  children?: ReactNode;
  onOrderChange?: (order: ListOrder) => void;
  // Opciones de orden propias de la lista (ej: el tablero de comunicados).
  orderOptions?: Array<{ key: ListOrder; label: string }>;
  onSearchChange: (value: string) => void;
  order?: ListOrder;
  placeholder: string;
  search: string;
}) {
  return (
    <div className="list-filters">
      <input
        className="input list-search"
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder={placeholder}
        type="search"
        value={search}
      />
      {onOrderChange ? (
        <select
          aria-label="Ordenar"
          className="select list-order"
          onChange={(event) => onOrderChange(event.target.value as ListOrder)}
          value={order ?? "newest"}
        >
          {(orderOptions ?? LIST_ORDER_OPTIONS).map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      ) : null}
      {children}
    </div>
  );
}

// Editor de etiquetas (lo usan los eventos y los comunicados). Desde que existe
// el catálogo (Admin → Etiquetas) ya no se escribe la etiqueta acá: se eligen
// los chips de la biblioteca y se marcan/desmarcan. Las etiquetas que un
// registro viejo tenga y que ya no estén en el catálogo se siguen mostrando
// (vienen en `tags`) y se pueden quitar, así editar algo de antes no pierde
// datos.
//
// Recibe `onToggle`/`onRemove` en vez de un `onChange` con la lista ya armada:
// dos clics seguidos (o un click mientras React todavía no re-renderizó)
// calculaban sobre el estado anterior y se perdía el primero.
function TagsField({
  library,
  onRemove,
  onToggle,
  tags,
}: {
  library: GuildTag[];
  onRemove: (label: string) => void;
  onToggle: (tag: GuildTag) => void;
  tags: EventTag[];
}) {
  const knownKeys = useMemo(
    () => new Set(library.map((tag) => tag.label.toLowerCase())),
    [library],
  );
  const selectedKeys = useMemo(
    () => new Set(tags.map((tag) => tag.label.toLowerCase())),
    [tags],
  );

  // Las que el registro tiene pero el catálogo ya no: se listan aparte para que
  // se vea que existen y se puedan sacar.
  const orphans = tags.filter((tag) => !knownKeys.has(tag.label.toLowerCase()));

  return (
    <div className="event-tags-editor">
      {library.length === 0 ? (
        <p className="event-tags-empty">
          Todavía no hay etiquetas. Se crean en Admin → Etiquetas.
        </p>
      ) : (
        <div className="event-tag-list">
          {library.map((tag) => (
            <ColorFilterChip
              active={selectedKeys.has(tag.label.toLowerCase())}
              color={tag.color}
              key={tag.id}
              label={tag.label}
              onToggle={() => onToggle(tag)}
            />
          ))}
        </div>
      )}
      {orphans.length > 0 ? (
        <div className="event-tag-orphans">
          <span className="event-tags-empty">Ya no están en el catálogo:</span>
          {orphans.map((tag) => (
            <span className="event-tag-item" key={tag.label}>
              <ComunicadoTag color={tag.color} label={tag.label} />
              <button
                className="event-tag-remove"
                onClick={() => onRemove(tag.label)}
                title={`Quitar ${tag.label}`}
                type="button"
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// Alterna una etiqueta del catálogo sobre una lista, con las mismas reglas que
// el API: sin repetidos (comparando sin mayúsculas) y con tope.
function toggleTagInList(
  current: EventTag[],
  tag: EventTag,
): EventTag[] {
  const key = tag.label.toLowerCase();
  if (current.some((entry) => entry.label.toLowerCase() === key)) {
    return current.filter((entry) => entry.label.toLowerCase() !== key);
  }
  if (current.length >= MAX_TAGS) {
    return current;
  }
  return [...current, { color: tag.color, label: tag.label }];
}

function removeTagFromList(current: EventTag[], label: string): EventTag[] {
  const key = label.toLowerCase();
  return current.filter((entry) => entry.label.toLowerCase() !== key);
}

// Chips de color del hub: el MISMO chip para las etiquetas y para los estados
// del roster. Sin seleccionar va tenido (el color al 22% + borde al 70%) y al
// seleccionarlo se llena con el color pleno y el texto de contraste, así el
// cambio "tenue → sólido" se lee al toque y el color queda siempre presente.
// Los valores los calcula el JS (--chip-*): nada de color-mix ni de opacity, que
// en modo claro lavaban el chip.
function chipColorVars(color: string | undefined): CSSProperties {
  const background = normalizeHexColor(color);
  return {
    "--chip-border": tagTint(background, 0.7),
    "--chip-color": background,
    "--chip-text": tagTextColor(background),
    // Dos tintes: el 22% alcanza sobre el tema oscuro, pero sobre blanco el
    // chip se lava (el color "apenas se nota"). El 34% es el que usa el tema
    // claro; cuál se aplica lo decide el CSS con `--chip-tint`, así el color
    // sigue calculándose en JS y no con color-mix.
    "--chip-tint": tagTint(background, 0.22),
    "--chip-tint-strong": tagTint(background, 0.34),
  } as CSSProperties;
}

function ColorFilterChip({
  active,
  color,
  label,
  onToggle,
}: {
  active: boolean;
  color?: string;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      className={`event-filter-chip event-filter-chip--color${active ? " active" : ""}`}
      onClick={onToggle}
      style={chipColorVars(color)}
      type="button"
    >
      {active ? "✓ " : ""}
      {label}
    </button>
  );
}

// Los dos chips "de estado" que acompañan a un grupo de chips de color: "Todos"
// (sin filtro) y "Sin X" (registros sin esa cosa). Toman los mismos dos grises
// de los estados del roster —el del texto y el de "Sin asignar"—, así la misma
// idea se ve igual en todos los módulos: no son etiquetas con color propio, son
// estados, y por eso se marcan con relleno y ✓ como el resto.
const FILTER_ALL_COLOR = "#b2bdd8";
const FILTER_NONE_COLOR = "#869ed6";

// "Todos": el chip que limpia el filtro. Donde la fila es de chips de color va
// con el gris de arriba; nunca neutro, porque entre chips de color se leía como
// un botón de otra familia.
function AllFilterChip({
  active,
  label = "Todos",
  onToggle,
}: {
  active: boolean;
  label?: string;
  onToggle: () => void;
}) {
  return (
    <ColorFilterChip
      active={active}
      color={FILTER_ALL_COLOR}
      label={label}
      onToggle={onToggle}
    />
  );
}

function EventTagFilterChip({
  active,
  color,
  label,
  onToggle,
}: {
  active: boolean;
  color?: string;
  label: string;
  onToggle: () => void;
}) {
  // Mismo criterio de color que la tarjeta del evento/comunicado (ComunicadoTag):
  // si la etiqueta no tiene color guardado, los dos caen al mismo default, así
  // el filtro y la tarjeta nunca muestran colores distintos.
  return (
    <ColorFilterChip
      active={active}
      color={color}
      label={label}
      onToggle={onToggle}
    />
  );
}

// Etiquetas de un comunicado: puede tener varias, así que se pintan todas con
// el mismo chip que usan los eventos. Van dentro de su propio contenedor para
// que en un padre grid no hereden el ancho completo (chip estirado).
function ComunicadoTags({ tags }: { tags: EventTag[] }) {
  if (tags.length === 0) {
    return null;
  }
  return (
    <span className="comunicado-tags">
      {tags.map((tag) => (
        <ComunicadoTag color={tag.color} key={tag.label} label={tag.label} />
      ))}
    </span>
  );
}

// ── Tilt 3D de las cartas de Karuta ──────────────────────────────────
// La carta se inclina siguiendo al mouse, como si la sostuvieras, y el
// reflejo holográfico se corre con el cursor. Toda la matemática la hace el
// CSS: acá solo escribimos CSS custom properties en el elemento.
//
// Los handlers van en el arte (`.karuta-card-art-wrap`), que es el elemento
// que se inclina: la ficha del hub que lo rodea (nombre, dueño, código) queda
// quieta. Por eso las medidas se toman del propio arte y no de la tarjeta
// entera: el centro de giro es el de la carta.
//
//   --karuta-tilt-x / --karuta-tilt-y   rotación en grados
//   --karuta-glare-x / --karuta-glare-y posición (%) del reflejo
//
// Sin estado de React a propósito: un setState por cada pointermove
// re-renderizaría la grilla completa decenas de veces por segundo. El frame
// pendiente y el último punto viven en WeakMaps por elemento (se liberan solos
// cuando la carta se desmonta) y los handlers son funciones de módulo, así no
// se asigna un closure por carta en cada render.
//
// Solo actúa con puntero fino (mouse/trackpad): en touch no existe el hover y
// las cartas se quedan con su animación automática de brillo.
//
// El punto del cursor va de -0.5 a 0.5, así que la inclinación real es de
// ±(esta mitad): con 18 se mueve ±9° en los bordes de la carta.
const KARUTA_TILT_MAX_DEG = 18;
const KARUTA_TILT_PROPERTIES = [
  "--karuta-tilt-x",
  "--karuta-tilt-y",
  "--karuta-glare-x",
  "--karuta-glare-y",
];

const karutaTiltFrames = new WeakMap<HTMLElement, number>();
const karutaTiltPoints = new WeakMap<HTMLElement, { x: number; y: number }>();

function karutaTiltEnabled(): boolean {
  return (
    window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function applyKarutaTilt(element: HTMLElement): void {
  karutaTiltFrames.delete(element);
  const point = karutaTiltPoints.get(element);
  if (!point) {
    return;
  }

  const style = element.style;
  style.setProperty(
    "--karuta-tilt-x",
    `${(-point.y * KARUTA_TILT_MAX_DEG).toFixed(2)}deg`,
  );
  style.setProperty(
    "--karuta-tilt-y",
    `${(point.x * KARUTA_TILT_MAX_DEG).toFixed(2)}deg`,
  );
  style.setProperty(
    "--karuta-glare-x",
    `${((point.x + 0.5) * 100).toFixed(1)}%`,
  );
  style.setProperty(
    "--karuta-glare-y",
    `${((point.y + 0.5) * 100).toFixed(1)}%`,
  );
}

function handleKarutaCardPointerEnter(
  event: ReactPointerEvent<HTMLElement>,
): void {
  if (!karutaTiltEnabled()) {
    return;
  }
  event.currentTarget.classList.add("karuta-tilting");
}

function handleKarutaCardPointerMove(
  event: ReactPointerEvent<HTMLElement>,
): void {
  if (!karutaTiltEnabled()) {
    return;
  }

  const element = event.currentTarget;

  // El centro del rect no se mueve al transformar (rotamos y escalamos
  // alrededor del centro), pero el TAMAÑO sí: si midiéramos el rect ya
  // inclinado las coordenadas se retroalimentarían y la carta temblaría. Por
  // eso el tamaño sale de offsetWidth/offsetHeight, que ignora transforms.
  const rect = element.getBoundingClientRect();
  const width = element.offsetWidth || rect.width;
  const height = element.offsetHeight || rect.height;
  if (!width || !height) {
    return;
  }

  // -0.5 = borde izquierdo/arriba · 0 = centro · 0.5 = borde derecho/abajo
  karutaTiltPoints.set(element, {
    x: (event.clientX - (rect.left + rect.width / 2)) / width,
    y: (event.clientY - (rect.top + rect.height / 2)) / height,
  });

  // Un solo rAF por frame: pointermove llega 100+ veces por segundo y no tiene
  // sentido escribir estilos más seguido de lo que el browser pinta.
  if (!karutaTiltFrames.has(element)) {
    karutaTiltFrames.set(
      element,
      requestAnimationFrame(() => applyKarutaTilt(element)),
    );
  }
}

function handleKarutaCardPointerLeave(
  event: ReactPointerEvent<HTMLElement>,
): void {
  const element = event.currentTarget;

  const frame = karutaTiltFrames.get(element);
  if (frame !== undefined) {
    cancelAnimationFrame(frame);
    karutaTiltFrames.delete(element);
  }
  karutaTiltPoints.delete(element);
  element.classList.remove("karuta-tilting");

  // Sin las custom properties el CSS vuelve a sus valores por defecto (carta
  // plana, reflejo centrado); la transición se encarga de que no salte.
  for (const property of KARUTA_TILT_PROPERTIES) {
    element.style.removeProperty(property);
  }
}

// Arte de una carta de Karuta: si la imagen falla (URL caída o sin arte),
// muestra el placeholder con el nombre en vez de un cuadro vacío "roto".
function KarutaCardArt({ name, url }: { name?: string; url?: string }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) {
    return (
      <div className="karuta-drop-image karuta-drop-image-placeholder">
        {name ?? "Carta"}
      </div>
    );
  }
  return (
    <img
      alt={name ?? "Carta"}
      className="karuta-drop-image"
      loading="lazy"
      onError={() => setBroken(true)}
      src={url}
    />
  );
}

// Niveles de rareza "extra" (config del módulo Karuta). Se comparan contra el
// print y/o la wishlist de la carta; en la grilla se pintan con brillos
// distintos: súper = dorado, ultra = holográfico.
const KARUTA_TIER_DEFAULTS = {
  superPrintMax: 3,
  superWishlistMin: 10,
  ultraPrintMax: 1,
  ultraWishlistMin: 25,
} as const;

type KarutaCardTier = "super" | "ultra" | null;

function karutaCardTier(
  card: { printNumber?: number; wishlistCount?: number },
  config: GuildConfig,
): KarutaCardTier {
  const print = card.printNumber;
  const wishlist = card.wishlistCount;

  const matches = (printMax?: number, wishlistMin?: number): boolean => {
    if (print != null && printMax != null && print <= printMax) {
      return true;
    }
    return wishlist != null && wishlistMin != null && wishlist >= wishlistMin;
  };

  const ultra = matches(
    config.karutaUltraRarePrintMax ?? KARUTA_TIER_DEFAULTS.ultraPrintMax,
    config.karutaUltraRareWishlistMin ?? KARUTA_TIER_DEFAULTS.ultraWishlistMin,
  );
  if (ultra) {
    return "ultra";
  }

  const superRare = matches(
    config.karutaSuperRarePrintMax ?? KARUTA_TIER_DEFAULTS.superPrintMax,
    config.karutaSuperRareWishlistMin ?? KARUTA_TIER_DEFAULTS.superWishlistMin,
  );
  return superRare ? "super" : null;
}

// Imagen de un emoji custom de Discord con fallback: si el CDN la rechaza
// (emoji borrado, URL inválida) mostramos el emoji unicode o nada, en vez del
// clásico recuadro de imagen rota.
function DiscordEmojiImage({
  animated,
  className = "signup-spec-emoji",
  emojiId,
  fallback,
  name,
  size,
}: {
  animated?: boolean;
  className?: string;
  emojiId?: string;
  fallback?: string;
  name?: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const url = discordEmojiUrl(emojiId, animated, size);
  if (!url || failed) {
    return fallback ? <span aria-hidden="true">{fallback}</span> : null;
  }
  return (
    <img
      alt={name ?? ""}
      className={className}
      onError={() => setFailed(true)}
      src={url}
    />
  );
}

// Emoji de un rol de evento: custom de Discord (imagen) o unicode.
function EventRoleEmoji({
  role,
  roles,
  size = 18,
}: {
  role: string;
  roles: EventRoleOption[];
  size?: number;
}) {
  const meta = eventRoleMeta(role, roles);
  return (
    <DiscordEmojiImage
      animated={meta?.animated}
      emojiId={meta?.emojiId}
      fallback={meta?.emoji ?? "❔"}
      name={meta?.label}
      size={size}
    />
  );
}

// ── Roster de raids ─────────────────────────────────────────────────
// Lista actual de la guild: cada rango se llena con los miembros que tienen el
// rol de Discord mapeado en el panel, y cada uno carga su ficha (clase, spec
// actual y las off que domina). Las claves de la ficha son las del catálogo
// RaidSpec, que es de donde salen los emojis.
function rosterSpecKey(
  game: string,
  className: string,
  specName: string,
): string {
  return `${game}|${className}|${specName}`;
}

// Panel de la ficha: clase + spec actual + las off que domina (solo specs de
// esa clase).
function RosterSheet({
  alts: initialAlts,
  canDelete,
  games,
  memberName,
  onClose,
  onDelete,
  onSave,
  profile,
  saving,
  seed,
  specs,
}: {
  alts: RosterAlt[];
  canDelete: boolean;
  games: Array<{ key: string; label: string }>;
  memberName: string;
  onClose: () => void;
  onDelete: () => void;
  onSave: (input: RosterProfileInput) => void;
  profile: RosterProfile | null;
  saving: boolean;
  // Clase y spec con las que arranca el panel cuando se abre para corregir una
  // ficha desde el informe de un evento: se precarga lo que esa persona se anotó.
  // Sin seed se arranca de la ficha guardada, que es el camino del roster.
  seed?: { className: string; specName: string } | null;
  specs: RaidSpec[];
}) {
  const [game] = useState("wow");
  const classes = useMemo(
    () => [
      ...new Set(
        specs
          .filter((spec) => spec.game === game)
          .map((spec) => spec.className),
      ),
    ],
    [game, specs],
  );
  // Una ficha vacía (alguien recién sumado al roster, sin clase todavía) no
  // trae clase: se arranca por el catálogo, como una ficha nueva.
  const profileClass = profile?.game === "wow" ? profile.className : "";
  const seedClass =
    seed && classes.includes(seed.className) ? seed.className : "";
  const initialClass = seedClass || profileClass || classes[0] || "";
  const initialSpecs = useMemo(
    () =>
      specs.filter(
        (spec) => spec.game === game && spec.className === initialClass,
      ),
    [game, initialClass, specs],
  );
  // El seed manda solo si su spec existe en el catálogo de esa clase: si el
  // catálogo cambió, precargar un valor que no está en la lista dejaría el
  // selector mostrando una spec y guardando otra.
  const seedSpec = seedClass
    ? initialSpecs.find((spec) => spec.specName === seed?.specName)?.specName
    : undefined;
  const profileSpec =
    profile?.game === "wow" &&
    initialSpecs.some((spec) => spec.specName === profile.specName)
      ? profile.specName
      : "";
  const [className, setClassName] = useState(initialClass);
  const classSpecs = useMemo(
    () =>
      specs.filter(
        (spec) => spec.game === game && spec.className === className,
      ),
    [className, game, specs],
  );
  const [specName, setSpecName] = useState(
    seedSpec || profileSpec || initialSpecs[0]?.specName || "",
  );
  const [offSpecs, setOffSpecs] = useState<string[]>(
    profile?.game === "wow" ? profile.offSpecs : [],
  );
  // Clases secundarias del mazo: la que se elija como main sale de acá y la
  // principal entra en su lugar. Nunca se repite la clase principal.
  const [alts, setAlts] = useState<RosterAlt[]>(() =>
    initialAlts.filter((alt) => alt.game === undefined || alt.game === "wow"),
  );

  function altSpecsFor(target: string): RaidSpec[] {
    return specs.filter(
      (spec) => spec.game === game && spec.className === target,
    );
  }

  function addAlt(): void {
    const used = new Set([className, ...alts.map((alt) => alt.className)]);
    const next = classes.find((entry) => !used.has(entry));
    if (!next) {
      return;
    }
    setAlts((current) => [
      ...current,
      {
        className: next,
        specName: altSpecsFor(next)[0]?.specName ?? "",
      },
    ]);
  }

  function updateAltClass(index: number, next: string): void {
    setAlts((current) =>
      current.map((alt, position) =>
        position === index
          ? { className: next, specName: altSpecsFor(next)[0]?.specName ?? "" }
          : alt,
      ),
    );
  }

  function updateAltSpec(index: number, next: string): void {
    setAlts((current) =>
      current.map((alt, position) =>
        position === index ? { ...alt, specName: next } : alt,
      ),
    );
  }

  function removeAlt(index: number): void {
    setAlts((current) => current.filter((_, position) => position !== index));
  }

  function makeMain(index: number): void {
    const alt = alts[index];
    if (!alt) {
      return;
    }
    const previous: RosterAlt = { className, specName };
    setAlts((current) => [
      ...current.filter((_, position) => position !== index),
      previous,
    ]);
    setClassName(alt.className);
    setSpecName(alt.specName);
    setOffSpecs([]);
  }

  const unusedClasses = classes.filter(
    (entry) =>
      entry !== className && !alts.some((alt) => alt.className === entry),
  );

  function pickClass(next: string): void {
    setClassName(next);
    setSpecName(
      specs.find((spec) => spec.game === game && spec.className === next)
        ?.specName ?? "",
    );
    setOffSpecs([]);
  }

  function toggleOff(name: string): void {
    setOffSpecs((current) =>
      current.includes(name)
        ? current.filter((entry) => entry !== name)
        : [...current, name],
    );
  }

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose}>
        <div
          aria-modal="true"
          className="modal roster-sheet"
          onClick={(event) => event.stopPropagation()}
          role="dialog"
        >
          <h4>{memberName}</h4>
        {/* Sin este aviso, lo que se ve precargado se lee como si ya fuera la
            ficha guardada. */}
        {seedClass ? (
          <p className="roster-sheet-seed">
            Precargado con lo que se anotó en el evento:{" "}
            {seedSpec || seed?.specName} {seedClass}.
          </p>
        ) : null}
        <label className="roster-sheet-field">
          <span>Juego</span>
          <select className="select" disabled value={game}>
            <option value="wow">World of Warcraft</option>
          </select>
        </label>
        <div className="roster-sheet-grid">
          <label className="roster-sheet-field">
            <span>Clase</span>
            <select
              className="select"
              onChange={(event) => pickClass(event.target.value)}
              value={className}
            >
              {classes.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </label>
          <label className="roster-sheet-field">
            <span>Spec actual</span>
            <select
              className="select"
              onChange={(event) => setSpecName(event.target.value)}
              value={specName}
            >
              {classSpecs.map((spec) => (
                <option key={spec.specName} value={spec.specName}>
                  {spec.specName}
                </option>
              ))}
            </select>
          </label>
        </div>
        {classSpecs.length > 1 ? (
          <div className="roster-sheet-offs">
            <span>Off que domina</span>
            <div className="roster-off-picker">
              {classSpecs
                .filter((spec) => spec.specName !== specName)
                .map((spec) => (
                  <button
                    className={`roster-off-chip${offSpecs.includes(spec.specName) ? " roster-off-chip--on" : ""}`}
                    key={spec.specName}
                    onClick={() => toggleOff(spec.specName)}
                    type="button"
                  >
                    <DiscordEmojiImage
                      animated={spec.animated}
                      emojiId={spec.emojiId}
                      fallback={spec.emojiUnicode ?? classEmoji(spec.className)}
                      name={spec.specName}
                      size={16}
                    />
                    {spec.specName}
                  </button>
                ))}
            </div>
          </div>
        ) : null}
        <div className="roster-sheet-alts">
          <span>Clases secundarias</span>
          {alts.map((alt, index) => (
            <div className="roster-alt-row" key={index}>
              <select
                className="select"
                onChange={(event) => updateAltClass(index, event.target.value)}
                value={alt.className}
              >
                {classes
                  .filter((entry) => entry !== className)
                  .filter(
                    (entry) =>
                      entry === alt.className ||
                      !alts.some((other) => other.className === entry),
                  )
                  .map((entry) => (
                    <option key={entry} value={entry}>
                      {entry}
                    </option>
                  ))}
              </select>
              <select
                className="select"
                onChange={(event) => updateAltSpec(index, event.target.value)}
                value={alt.specName}
              >
                {altSpecsFor(alt.className).map((spec) => (
                  <option key={spec.specName} value={spec.specName}>
                    {spec.specName}
                  </option>
                ))}
              </select>
              <button
                className="ghost-button roster-alt-action"
                onClick={() => makeMain(index)}
                title="Pasar esta clase a principal"
                type="button"
              >
                Hacer main
              </button>
              <button
                aria-label={`Quitar ${alt.className}`}
                className="ghost-button roster-alt-action"
                onClick={() => removeAlt(index)}
                type="button"
              >
                ✕
              </button>
            </div>
          ))}
          {unusedClasses.length > 0 && alts.length < 4 ? (
            <button
              className="ghost-button roster-alt-add"
              onClick={addAlt}
              type="button"
            >
              + Agregar clase
            </button>
          ) : null}
        </div>
        <div className="form-actions">
          <button
            className="primary-button"
            disabled={saving || !className || !specName}
            onClick={() =>
              onSave({
                alts,
                className,
                game,
                offSpecs,
                specName,
                tags: profile?.tags ?? [],
              })
            }
            type="button"
          >
            {saving ? "Guardando…" : "Guardar ficha"}
          </button>
          <button
            className="ghost-button cancel-button"
            onClick={onClose}
            type="button"
          >
            Cancelar
          </button>
        </div>
        {canDelete && profile ? (
          <button
            className="danger-button roster-delete-button"
            onClick={onDelete}
            type="button"
          >
            Eliminar ficha
          </button>
        ) : null}
        </div>
      </div>
    </ModalPortal>
  );
}

// Etiqueta del estado del roster. `guild` (officer) no es un estado y se
// muestra aparte, así que acá no tiene etiqueta; sin rol de estado la ficha
// queda "Sin asignar" (no se fue del roster, solo no está en Raid ni Bench).
function rosterRankLabel(rank: RosterRankKey | null): string {
  if (rank === "raid") {
    return "Activo";
  }
  if (rank === "bench") {
    return "Bench";
  }
  return "Sin asignar";
}

// Admin → Mapeo: relaciona una entidad de la app (un rango del roster, una
// clase) con su rol y/o emoji de Discord. El resto de los módulos lee de acá.
function AdminMappingsSection({
  guildId,
  notify,
}: {
  guildId: string;
  notify: (message: string, kind: "error" | "success") => void;
}) {
  const [groups, setGroups] = useState<MappingGroup[]>([]);
  const [roles, setRoles] = useState<GuildRoleDetail[]>([]);
  // Posición del rol más alto del bot: arriba de eso no puede asignar.
  const [botTopPosition, setBotTopPosition] = useState(0);
  const [emojis, setEmojis] = useState<GuildEmoji[]>([]);
  const [draft, setDraft] = useState<
    Record<string, { emojiId?: string; roleId?: string; unicode?: string }>
  >({});
  const [loading, setLoading] = useState(true);
  // El catálogo no cargó: guardar en ese estado borraría los mapeos.
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  // Fila con el selector de emojis abierto: solo una a la vez.
  const [emojiPickerFor, setEmojiPickerFor] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadFailed(false);
    Promise.all([
      getGuildMappings(guildId),
      getGuildRolesDetailed(guildId),
      getGuildEmojis(guildId).catch(() => [] as GuildEmoji[]),
    ])
      .then(([nextGroups, rolesResponse, guildEmojis]) => {
        if (cancelled) {
          return;
        }
        setGroups(nextGroups);
        setRoles(rolesResponse.roles);
        setBotTopPosition(rolesResponse.botTopPosition);
        setEmojis(guildEmojis);
        setDraft(
          Object.fromEntries(
            nextGroups.flatMap((group) =>
              group.rows.map((row) => [
                row.key,
                {
                  emojiId: row.emoji?.emojiId,
                  roleId: row.roleId,
                  // Los emojis unicode se guardan tal cual: si no se
                  // conservan, guardar los borraba (quedaban como "sin emoji").
                  unicode: row.emoji?.unicode,
                },
              ]),
            ),
          ),
        );
      })
      .catch(() => {
        if (!cancelled) {
          setLoadFailed(true);
          notify("No se pudieron cargar los mapeos.", "error");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [guildId, notify]);

  function patch(
    key: string,
    value: { emojiId?: string; roleId?: string; unicode?: string },
  ): void {
    setDraft((current) => ({
      ...current,
      [key]: { ...current[key], ...value },
    }));
  }

  // Por qué el hub no podría mover ese rol en Discord. Sin side effects: mira
  // la lista real de roles y hasta dónde llega el bot.
  function roleWarning(roleId: string | undefined): string | null {
    if (!roleId) {
      return null;
    }
    const role = roles.find((entry) => entry.id === roleId);
    if (!role) {
      return "Ese rol ya no existe en el servidor. Volvé a elegirlo.";
    }
    if (role.managed) {
      return "Es un rol de integración: Discord no deja asignarlo a mano.";
    }
    if (botTopPosition > 0 && role.position >= botTopPosition) {
      return "El rol del bot está más abajo: no puede asignarlo. Subí el rol del bot.";
    }
    return null;
  }

  async function save(): Promise<void> {
    const rows = Object.entries(draft);
    // El API reemplaza el catálogo entero: si llegara vacío, borraría todos los
    // mapeos de la guild. Un guardado sin nada cargado es un error, no un
    // "vaciar todo".
    if (rows.length === 0) {
      notify(
        "No hay mapeos cargados para guardar. Recargá la página.",
        "error",
      );
      return;
    }
    setSaving(true);
    try {
      await saveGuildMappings(
        guildId,
        rows.map(([key, row]) => ({
          emoji: row.emojiId
            ? {
                emojiId: row.emojiId,
                emojiName:
                  emojis.find((emoji) => emoji.id === row.emojiId)?.name ??
                  "emoji",
              }
            : row.unicode
              ? { unicode: row.unicode }
              : undefined,
          key,
          roleId: row.roleId || undefined,
        })),
      );
      notify("Mapeos guardados.", "success");
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "No se pudieron guardar los mapeos.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <LoadingState label="Cargando mapeos…" />;
  }

  return (
    <details open className="admin-card admin-card-acc admin-card--admin">
      <summary className="admin-card-header admin-acc-header">
        <div>
          <h3>
            Mapeo <span className="admin-tier-badge tier-admin">Admin</span>
          </h3>
        </div>
        <span className="admin-acc-chevron" aria-hidden="true">
          ▸
        </span>
      </summary>
      <div className="admin-card-body">
        <section className="admin-group">
          <span className="admin-group-head">
            <Sliders weight="fill" aria-hidden="true" />
            Catálogos del servidor
          </span>
          {groups.map((group) => (
          // Mismos sub-cards que usa el módulo de Eventos (`.admin-sub`): antes
          // eran filas planas separadas por una línea y se veían como otra UI.
          // Todos arrancan colapsados: son 4 catálogos y abrirlos todos deja el
          // panel larguísimo.
          <details className="admin-sub mapping-group" key={group.key}>
            <summary>
              <strong>{group.label}</strong>
              <span className="sub-card-count">
                {group.rows.filter((row) => draft[row.key]?.emojiId).length} de{" "}
                {group.rows.length} con emoji
              </span>
              <span className="admin-acc-chevron" aria-hidden="true">
                ▸
              </span>
            </summary>
            <div className="mapping-group-body">
              <div className="form-grid">
                {group.rows.map((row) => {
                  const emojiId = draft[row.key]?.emojiId;
                  const emoji = emojis.find((entry) => entry.id === emojiId);
                  const warning = roleWarning(draft[row.key]?.roleId);
                  return (
                    <div className="mapping-item" key={row.key}>
                      <label>
                        <span>{row.label}</span>
                        <div className="mapping-field">
                          <select
                            aria-label={`Rol de ${row.label}`}
                            className="select"
                            onChange={(event) =>
                              patch(row.key, { roleId: event.target.value })
                            }
                            value={draft[row.key]?.roleId ?? ""}
                          >
                            <option value="">Sin rol</option>
                            {roles.map((role) => (
                              <option key={role.id} value={role.id}>
                                {role.name}
                              </option>
                            ))}
                          </select>
                          <button
                            className={`mapping-emoji-button${emoji ? " active" : ""}`}
                            onClick={() =>
                              setEmojiPickerFor((current) =>
                                current === row.key ? null : row.key,
                              )
                            }
                            title={emoji ? `:${emoji.name}:` : "Elegir emoji"}
                            type="button"
                          >
                            {emoji ? (
                              <DiscordEmojiImage
                                animated={emoji.animated}
                                emojiId={emoji.id}
                                name={emoji.name}
                                size={20}
                              />
                            ) : (
                              "＋"
                            )}
                          </button>
                        </div>
                      </label>
                      {warning ? (
                        <p className="mapping-warning">{warning}</p>
                      ) : null}
                      {emojiPickerFor === row.key ? (
                        <div className="spec-emoji-grid">
                          {emojis.map((entry) => {
                            const selected = emojiId === entry.id;
                            return (
                              <button
                                className={`spec-emoji-option${selected ? " active" : ""}`}
                                key={entry.id}
                                onClick={() =>
                                  patch(row.key, {
                                    emojiId: selected ? undefined : entry.id,
                                  })
                                }
                                title={
                                  selected
                                    ? `Quitar :${entry.name}:`
                                    : `:${entry.name}:`
                                }
                                type="button"
                              >
                                <DiscordEmojiImage
                                  animated={entry.animated}
                                  emojiId={entry.id}
                                  name={entry.name}
                                  size={22}
                                />
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </details>
        ))}
        </section>
      </div>
      <div className="admin-save">
        {loadFailed ? (
          <p className="admin-note">
            El catálogo no cargó: guardar en este estado borra los mapeos.
            Recargá la página.
          </p>
        ) : null}
        <button
          className="primary-button"
          disabled={saving || loadFailed}
          onClick={() => void save()}
          type="button"
        >
          {saving ? "Guardando…" : "Guardar mapeos"}
        </button>
      </div>
    </details>
  );
}

function RosterSection({
  canEditOthers,
  guildId,
  guildRoles,
  meId,
  notify,
  onOpenProfile,
}: {
  canEditOthers: boolean;
  guildId: string;
  guildRoles: GuildRole[];
  meId?: string;
  notify: (message: string, kind: "error" | "success") => void;
  onOpenProfile: (userId: string) => void;
}) {
  const [roster, setRoster] = useState<GuildRoster | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [sheetFor, setSheetFor] = useState<{
    displayName: string;
    userId: string;
  } | null>(null);
  const [savingSheet, setSavingSheet] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  // Tarjeta con el menú de estado abierto: solo una a la vez.
  const [rankMenuFor, setRankMenuFor] = useState<string | null>(null);
  // Clase que está al frente en el mazo de cada persona (id -> className).
  // Ausente = la principal.
  const [frontSetByUser, setFrontSetByUser] = useState<Record<string, string>>(
    {},
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    getGuildRoster(guildId)
      .then((data) => {
        if (cancelled) {
          return;
        }
        setRoster(data);
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [guildId]);

  // Cierra el menú de estado al clickear en cualquier otro lado.
  useEffect(() => {
    if (!rankMenuFor) {
      return;
    }
    const close = () => setRankMenuFor(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [rankMenuFor]);

  // Después de sumar a alguien el roster cambia: se vuelve a pedir y se limpian
  // los filtros, así la tarjeta nueva queda a la vista.
  async function reloadRoster(): Promise<void> {
    setSearch("");
    setRoleFilter([]);
    setStatusFilter([]);
    setTagFilter([]);
    try {
      setRoster(await getGuildRoster(guildId));
    } catch {
      notify("No se pudo refrescar el roster.", "error");
    }
  }

  const specsByKey = useMemo(() => {
    const map = new Map<string, RaidSpec>();
    for (const spec of roster?.specs ?? []) {
      map.set(rosterSpecKey(spec.game, spec.className, spec.specName), spec);
    }
    return map;
  }, [roster]);

  const query = search.trim().toLowerCase();
  const members = (roster?.members ?? []).filter(
    (member) =>
      member.rankKey === "raid" ||
      member.rankKey === "bench" ||
      member.isRaidOfficer ||
      (member.rankKey === null && member.profile),
  );

  // Color del rol de Raid Officer (el que se mapeó en Admin → Mapeo), para que
  // la etiqueta se vea como el rol en Discord.
  const raidOfficerColors = useMemo(() => {
    const roleId = (roster?.ranks ?? []).find(
      (rank) => rank.key === "guild",
    )?.roleId;
    const role = guildRoles.find((entry) => entry.id === roleId);
    return {
      primary: roleColorHex(role?.color) ?? "#c98a1b",
      secondary: roleColorHex(role?.secondaryColor),
    };
  }, [guildRoles, roster]);

  function memberRole(member: RosterMember): string {
    const profile = member.profile;
    if (!profile) {
      return "unknown";
    }
    return (
      specsByKey.get(
        rosterSpecKey(profile.game, profile.className, profile.specName),
      )?.role ?? "unknown"
    );
  }

  // Estado del filtro: los mismos que muestra la tarjeta. Sin ficha la tarjeta
  // está incompleta y no entra en el filtro de estado.
  function memberStatusKey(member: RosterMember): string | null {
    if (member.rankKey === "raid") {
      return "raid";
    }
    if (member.rankKey === "bench") {
      return "bench";
    }
    if (!member.profile) {
      return null;
    }
    return member.profile.active === false ? "inactive" : "unassigned";
  }

  const availableTags = tagOptionsFrom(
    members.map((member) => ({ tags: member.profile?.tags ?? [] })),
  ).sort((left, right) => left.label.localeCompare(right.label, "es"));
  // Filtros de chip (estado, rol, tags) sin contar la búsqueda: es el total con
  // el que se compara el contador ("X de Y jugadores").
  const candidates = members
    .filter(
      (member) =>
        roleFilter.length === 0 || roleFilter.includes(memberRole(member)),
    )
    .filter((member) => {
      if (statusFilter.length === 0) {
        return true;
      }
      const status = memberStatusKey(member);
      return status !== null && statusFilter.includes(status);
    })
    .filter((member) => matchesTagFilter(member.profile?.tags ?? [], tagFilter));
  const visible = candidates.filter((member) => {
    if (!query) {
      return true;
    }
    return `${member.displayName} ${member.profile?.className ?? ""} ${member.profile?.specName ?? ""} ${(member.profile?.offSpecs ?? []).join(" ")} ${(member.alts ?? []).map((alt) => `${alt.className} ${alt.specName}`).join(" ")} ${(member.profile?.tags ?? []).map((tag) => tag.label).join(" ")}`
      .toLowerCase()
      .includes(query);
  });

  async function saveSheet(input: RosterProfileInput): Promise<void> {
    const target = sheetFor;
    if (!target) {
      return;
    }
    setSavingSheet(true);
    try {
      const saved =
        target.userId === meId
          ? await saveMyRosterProfile(guildId, input)
          : await saveMemberRosterProfile(guildId, target.userId, input);
      const profile = saved.profile;
      setRoster((current) =>
        current
          ? {
              ...current,
              members: current.members.map((member) =>
                member.userId === target.userId
                  ? { ...member, alts: saved.alts ?? [], profile }
                  : member,
              ),
            }
          : current,
      );
      // La carta que estaba al frente puede haber dejado de existir (o pasar a
      // ser la principal): se vuelve a la principal.
      setFrontSetByUser((current) => {
        const next = { ...current };
        delete next[target.userId];
        return next;
      });
      setSheetFor(null);
      notify(
        saved.roleSyncError
          ? `Ficha guardada, pero Discord: ${saved.roleSyncError}`
          : "Ficha guardada.",
        saved.roleSyncError ? "error" : "success",
      );
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "No se pudo guardar la ficha.",
        "error",
      );
    } finally {
      setSavingSheet(false);
    }
  }

  // Cambia el estado de la ficha. El estado ES el rol de Discord del miembro,
  // así que la tarjeta se actualiza con el rango que devuelve el API.
  async function changeProfileRank(
    member: RosterMember,
    rank: RosterRankKey | null,
  ): Promise<void> {
    if (!canEditOthers) {
      return;
    }
    try {
      const result = await setRosterRank(guildId, member.userId, rank);
      setRoster((current) =>
        current
          ? {
              ...current,
              members: current.members.map((row) =>
                row.userId === member.userId
                  ? {
                      ...row,
                      // Volver a Raid o Bench reactiva la ficha en el API: el
                      // estado de la tarjeta tiene que reflejarlo ya.
                      profile:
                        row.profile && result.rank
                          ? { ...row.profile, active: true }
                          : row.profile,
                      rankKey: result.rank,
                    }
                  : row,
              ),
            }
          : current,
      );
      const label = `Estado: ${rosterRankLabel(result.rank)}.`;
      notify(
        result.roleSyncError
          ? `${label} Pero Discord: ${result.roleSyncError}`
          : label,
        result.roleSyncError ? "error" : "success",
      );
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "No se pudo cambiar el estado.",
        "error",
      );
    }
  }

  // Quitar del roster: saca los roles de estado en Discord y deja la ficha
  // inactiva. La tarjeta sigue en la lista como "Inactivo" (la clase, la spec y
  // los alters quedan guardados, y vuelven si se le pone un rol de estado otra
  // vez).
  async function removeFromRoster(member: RosterMember): Promise<void> {
    if (!canEditOthers) {
      return;
    }
    try {
      const result = await removeRosterMember(guildId, member.userId);
      setRoster((current) =>
        current
          ? {
              ...current,
              members: current.members.map((row) =>
                row.userId === member.userId
                  ? {
                      ...row,
                      profile: row.profile
                        ? { ...row.profile, active: false }
                        : row.profile,
                      rankKey: null,
                    }
                  : row,
              ),
            }
          : current,
      );
      notify(
        result.roleSyncError
          ? `Fuera del roster. Pero Discord: ${result.roleSyncError}`
          : "Fuera del roster.",
        result.roleSyncError ? "error" : "success",
      );
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "No se pudo sacar del roster.",
        "error",
      );
    }
  }

  async function deleteProfile(): Promise<void> {
    const target = sheetFor;
    if (!target || !canEditOthers) {
      return;
    }
    if (!window.confirm("¿Eliminar esta ficha del roster?")) {
      return;
    }
    try {
      await deleteMemberRosterProfile(guildId, target.userId);
      setRoster((current) =>
        current
          ? {
              ...current,
              members: current.members.map((member) =>
                member.userId === target.userId
                  ? { ...member, profile: null }
                  : member,
              ),
            }
          : current,
      );
      setSheetFor(null);
      notify("Ficha eliminada.", "success");
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "No se pudo eliminar la ficha.",
        "error",
      );
    }
  }

  function renderMember(member: RosterMember) {
    const profile = member.profile;
    // Mazo de cartas: la principal (RosterProfile) y sus clases secundarias.
    // Los alters son la misma persona, así que no suman a ningún total. Una
    // ficha vacía (alguien recién sumado, sin clase todavía) no tiene cartas.
    const sets = (
      profile
        ? [
            {
              className: profile.className,
              game: profile.game,
              isMain: true,
              offSpecs: profile.offSpecs,
              specName: profile.specName,
            },
            ...(member.alts ?? []).map((alt) => ({
              className: alt.className,
              game: alt.game ?? profile.game,
              isMain: false,
              offSpecs: alt.offSpecs ?? [],
              specName: alt.specName,
            })),
          ]
        : []
    ).filter((set) => set.className);
    const frontSet =
      sets.find((set) => set.className === frontSetByUser[member.userId]) ??
      sets[0] ??
      null;
    const backSets = sets.filter((set) => set !== frontSet);
    const main = frontSet
      ? specsByKey.get(
          rosterSpecKey(frontSet.game, frontSet.className, frontSet.specName),
        )
      : undefined;
    // Emoji de la clase desde el registro central (Admin → Mapeo).
    const classEmojiMeta = frontSet
      ? roster?.classEmojis?.[frontSet.className]
      : undefined;
    const isRaidOfficer = member.isRaidOfficer;
    // El estado va con la ficha, sin importar si es Raid Officer: son cosas
    // distintas y se puede ser Raid Officer e inactivo a la vez. También se
    // muestra sin ficha (alguien con el rol de estado pero sin datos cargados).
    const rosterStatusKey = memberStatusKey(member);
    const rosterStatus = rosterStatusLabel(rosterStatusKey);
    const rosterStatusClass = rosterStatusKey ?? "";
    const canToggleStatus = canEditOthers && rosterStatus !== null;
    // La tarjeta entera abre la edición: el lápiz flotante quedaba descolgado
    // en el medio cuando la tarjeta era ancha.
    const canEditCard = canEditOthers || member.userId === meId;
    return (
      <div
        // Con el menú abierto el mazo sube de capa: si no, la tarjeta de la fila
        // de abajo (se pinta después) le tapa las últimas opciones.
        className={`roster-stack${rankMenuFor === member.userId ? " roster-stack--menu-open" : ""}`}
        key={member.userId}
      >
        {backSets.map((set, index) => (
          <button
            aria-label={`Traer al frente: ${set.className} ${set.specName}`}
            className={`roster-member roster-member--back roster-member--back-${index + 1}`}
            key={set.className}
            onClick={(event) => {
              event.stopPropagation();
              setFrontSetByUser((current) => ({
                ...current,
                [member.userId]: set.className,
              }));
            }}
            style={
              {
                "--roster-class-color": classColor(set.className) ?? "#6aa8ff",
                "--roster-class-tint":
                  classTintColor(set.className) ?? "#6aa8ff",
              } as CSSProperties
            }
            type="button"
          />
        ))}
        <article
          className={`roster-member roster-member--front${member.profile?.active === false ? " roster-member--inactive" : rosterStatusKey === "unassigned" ? " roster-member--unassigned" : ""}${canEditCard ? " roster-member--editable" : ""}`}
          onClick={
            canEditCard
              ? () =>
                  setSheetFor({
                    displayName:
                      member.userId === meId ? "Mi ficha" : member.displayName,
                    userId: member.userId,
                  })
              : undefined
          }
          title={canEditCard ? "Editar ficha" : undefined}
          style={
            {
              "--roster-class-color":
                classColor(frontSet?.className) ?? "#6aa8ff",
              "--roster-class-tint":
                classTintColor(frontSet?.className) ?? "#6aa8ff",
            } as CSSProperties
          }
        >
        {isRaidOfficer ? (
          <span
            className="roster-officer-flag"
            style={
              {
                "--roster-officer-color": raidOfficerColors.primary,
                "--roster-officer-color-2":
                  raidOfficerColors.secondary ?? raidOfficerColors.primary,
              } as CSSProperties
            }
          >
            Raid Officer
          </span>
        ) : null}
        <div className="roster-member-main">
          <button
            className="member-link roster-member-name"
            onClick={(event) => {
              // La tarjeta entera edita: el nombre sigue abriendo el perfil.
              event.stopPropagation();
              onOpenProfile(member.userId);
            }}
            type="button"
          >
            {member.displayName}
          </button>
          {frontSet ? (
            <span className="roster-member-spec">
              {main || classEmojiMeta ? (
                <DiscordEmojiImage
                  animated={
                    main?.emojiId
                      ? main.animated
                      : Boolean(classEmojiMeta?.animated)
                  }
                  emojiId={main?.emojiId ?? classEmojiMeta?.emojiId}
                  fallback={
                    classEmojiMeta?.unicode ?? classEmoji(frontSet.className)
                  }
                  name={main?.specName ?? frontSet.className}
                  size={18}
                />
              ) : null}
              {frontSet.specName}
              {frontSet.isMain ? null : (
                <span className="roster-alt-badge">Alter</span>
              )}
            </span>
          ) : (
            <span className="roster-member-spec">
              {profile ? "Sin clase" : "Sin ficha"}
            </span>
          )}
        </div>
        {frontSet && frontSet.offSpecs.length > 0 ? (
          <div className="roster-member-offs">
            {frontSet.offSpecs.map((off) => {
              const spec = specsByKey.get(
                rosterSpecKey(frontSet.game, frontSet.className, off),
              );
              return (
                <span className="roster-off" key={off}>
                  {spec ? (
                    <DiscordEmojiImage
                      animated={spec.animated}
                      emojiId={spec.emojiId}
                      fallback={classEmoji(frontSet.className)}
                      name={off}
                      size={14}
                    />
                  ) : null}
                  {off}
                </span>
              );
            })}
          </div>
        ) : null}
        {sets.length > 1 ? (
          <div className="roster-set-tabs">
            {sets.map((set) => {
              const spec = specsByKey.get(
                rosterSpecKey(set.game, set.className, set.specName),
              );
              const meta = roster?.classEmojis?.[set.className];
              return (
                <button
                  className={`roster-set-tab${set === frontSet ? " roster-set-tab--on" : ""}${set.isMain ? "" : " roster-set-tab--alter"}`}
                  key={set.className}
                  onClick={(event) => {
                    event.stopPropagation();
                    setFrontSetByUser((current) => ({
                      ...current,
                      [member.userId]: set.className,
                    }));
                  }}
                  style={
                    {
                      "--roster-class-color":
                        classColor(set.className) ?? "#6aa8ff",
                      "--roster-class-tint":
                        classTintColor(set.className) ?? "#6aa8ff",
                    } as CSSProperties
                  }
                  title={`${set.className} ${set.specName}${set.isMain ? " (principal)" : " (alter)"}`}
                  type="button"
                >
                  <DiscordEmojiImage
                    animated={spec?.emojiId ? spec.animated : Boolean(meta?.animated)}
                    emojiId={spec?.emojiId ?? meta?.emojiId}
                    fallback={meta?.unicode ?? classEmoji(set.className)}
                    name={set.specName}
                    size={14}
                  />
                  {set.specName}
                </button>
              );
            })}
          </div>
        ) : null}
        <div className="roster-flags">
          {rosterStatus ? (
            canToggleStatus ? (
              <div className="roster-status-menu">
                <button
                  className={`roster-status-badge roster-status-badge--${rosterStatusClass}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setRankMenuFor((current) =>
                      current === member.userId ? null : member.userId,
                    );
                  }}
                  title="Cambiar estado en el roster"
                  type="button"
                >
                  {rosterStatus}
                </button>
                {rankMenuFor === member.userId ? (
                  <div className="roster-status-options">
                    {(["raid", "bench"] as RosterRankKey[]).map((rank) => (
                      <button
                        className={`roster-status-option roster-status-option--${rank}`}
                        key={rank}
                        onClick={(event) => {
                          event.stopPropagation();
                          setRankMenuFor(null);
                          void changeProfileRank(member, rank);
                        }}
                        type="button"
                      >
                        {rosterRankLabel(rank)}
                      </button>
                    ))}
                    {member.profile?.active === false ? null : (
                      <button
                        className="roster-status-option roster-status-option--inactive"
                        onClick={(event) => {
                          event.stopPropagation();
                          setRankMenuFor(null);
                          void removeFromRoster(member);
                        }}
                        title="Sale del roster: se le sacan los roles de Raid y Bench en Discord (la clase y la spec quedan guardadas)"
                        type="button"
                      >
                        Inactivo
                      </button>
                    )}
                    <span className="roster-status-separator" />
                    <button
                      className="roster-status-option roster-status-option--unassigned"
                      onClick={(event) => {
                        event.stopPropagation();
                        setRankMenuFor(null);
                        void changeProfileRank(member, null);
                      }}
                      title="Sigue en el roster, sin Raid ni Bench; la ficha queda guardada"
                      type="button"
                    >
                      Sin asignar
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <span
                className={`roster-status-badge roster-status-badge--${rosterStatusClass}`}
              >
                {rosterStatus}
              </span>
            )
          ) : null}
        </div>
        </article>
      </div>
    );
  }

  function renderMembers(rows: RosterMember[]) {
    const byRole = new Map<string, RosterMember[]>();
    for (const row of rows) {
      const role = memberRole(row);
      byRole.set(role, [...(byRole.get(role) ?? []), row]);
    }
    const roleOrder = ["melee", "ranged", "healer", "tank", "unknown"];
    return [...byRole.entries()]
      .sort(
        ([left], [right]) => roleOrder.indexOf(left) - roleOrder.indexOf(right),
      )
      .map(([role, roleRows]) => {
        const meta = roster?.roles.find((entry) => entry.key === role);
        const fallback = ROLE_META.find((entry) => entry.key === role);
        const label =
          role === "ranged"
            ? "Ranged"
            : (meta?.label ?? fallback?.label ?? "Sin rol");
        return (
          <div className="roster-role" key={role}>
            <span className="roster-role-title">
              <DiscordEmojiImage
                animated={meta?.animated ?? false}
                emojiId={meta?.emojiId}
                fallback={meta?.emoji ?? fallback?.emoji ?? "❔"}
                name={meta?.emojiName ?? label}
                size={20}
              />
              {label}
              <span className="roster-role-count">{roleRows.length}</span>
            </span>
            {roleRows.map((row) => renderMember(row))}
          </div>
        );
      });
  }

  return (
    <div className="roster-view">
      <div className="module-toolbar">
        <button
          className="primary-button module-toolbar-button"
          disabled={!meId}
          onClick={() =>
            meId && setSheetFor({ displayName: "Mi ficha", userId: meId })
          }
          title="Cargar o editar mi ficha (clase, spec y alters)"
          type="button"
        >
          <IdentificationCard size={16} weight="bold" />
          Agregar/Modificar mi ficha
        </button>
        {canEditOthers ? (
          <button
            className="primary-button module-toolbar-button"
            onClick={() => setAddOpen(true)}
            title="Sumar a alguien del servidor que todavía no tiene tarjeta"
            type="button"
          >
            <UserPlus size={16} weight="bold" />
            Sumar jugador
          </button>
        ) : null}
        <input
          className="list-search"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar jugador, clase o spec…"
          type="search"
          value={search}
        />
        <div className="roster-filter-chips">
          <div className="roster-filter-group">
            <span className="roster-filter-label">Estado</span>
            <AllFilterChip
              active={statusFilter.length === 0}
              onToggle={() => setStatusFilter([])}
            />
            {ROSTER_STATUS_FILTERS.map((status) => (
              <ColorFilterChip
                active={statusFilter.includes(status.key)}
                color={status.color}
                key={status.key}
                label={status.label}
                onToggle={() =>
                  setStatusFilter((current) =>
                    toggleInList(current, status.key),
                  )
                }
              />
            ))}
          </div>
          <div className="roster-filter-group">
            <span className="roster-filter-label">Rol</span>
            <button
              className={`event-filter-chip${roleFilter.length === 0 ? " active" : ""}`}
              onClick={() => setRoleFilter([])}
              type="button"
            >
              Todos
            </button>
            {(roster?.roles ?? ROLE_META).map((role) => (
              <button
                className={`event-filter-chip${roleFilter.includes(role.key) ? " active" : ""}`}
                key={role.key}
                onClick={() =>
                  setRoleFilter((current) => toggleInList(current, role.key))
                }
                type="button"
              >
                {role.label}
              </button>
            ))}
          </div>
          {availableTags.length > 0 ? (
            <div className="roster-filter-group">
              <span className="roster-filter-label">Etiqueta</span>
              {availableTags.map((tag) => (
                <EventTagFilterChip
                  active={tagFilter.includes(tag.label.toLowerCase())}
                  color={tag.color}
                  key={tag.label}
                  label={tag.label}
                  onToggle={() =>
                    setTagFilter((current) =>
                      toggleInList(current, tag.label.toLowerCase()),
                    )
                  }
                />
              ))}
            </div>
          ) : null}
        </div>
        <span
          className="roster-total"
          title={`${members.length} jugadores en el roster`}
        >
          {visible.length} de {candidates.length} jugadores
        </span>
      </div>

      {loading ? (
        <LoadingState label="Cargando roster…" />
      ) : failed ? (
        <p className="muted-text">No se pudo cargar el roster.</p>
      ) : (
        <>
          <div className="roster-list">
            {visible.length > 0 ? (
              renderMembers(visible)
            ) : (
              <p className="muted-text">No hay jugadores que coincidan.</p>
            )}
          </div>
        </>
      )}

      {sheetFor ? (
        <RosterSheet
          alts={
            members.find((member) => member.userId === sheetFor.userId)?.alts ??
            []
          }
          canDelete={canEditOthers}
          games={roster?.games ?? []}
          memberName={sheetFor.displayName}
          onClose={() => setSheetFor(null)}
          onDelete={() => void deleteProfile()}
          onSave={(input) => void saveSheet(input)}
          profile={
            members.find((member) => member.userId === sheetFor.userId)
              ?.profile ?? null
          }
          saving={savingSheet}
          specs={roster?.specs ?? []}
        />
      ) : null}

      {addOpen ? (
        <RosterAddPlayerModal
          guildId={guildId}
          // Los que ya tienen tarjeta no se pueden volver a sumar.
          inRoster={members.map((member) => member.userId)}
          notify={notify}
          onAdded={() => {
            setAddOpen(false);
            void reloadRoster();
          }}
          onClose={() => setAddOpen(false)}
        />
      ) : null}
    </div>
  );
}

// Sumar al roster a alguien que todavía no tiene tarjeta: se crea vacía y desde
// ahí se le marca el estado y se completa la ficha.
function RosterAddPlayerModal({
  guildId,
  inRoster,
  notify,
  onAdded,
  onClose,
}: {
  guildId: string;
  inRoster: string[];
  notify: (message: string, kind: "error" | "success") => void;
  onAdded: () => void;
  onClose: () => void;
}) {
  const [members, setMembers] = useState<GuildMember[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getGuildMembers(guildId)
      .then((rows) => {
        if (!cancelled) {
          setMembers(rows);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [guildId]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const needle = query.trim().toLowerCase();
  const results = useMemo(() => {
    const available = members.filter(
      (member) => !inRoster.includes(member.id),
    );
    const matched = needle
      ? available.filter((member) =>
          `${member.displayName} ${member.username}`
            .toLowerCase()
            .includes(needle),
        )
      : available;
    return matched.slice(0, 60);
  }, [inRoster, members, needle]);

  async function add(member: GuildMember): Promise<void> {
    setAdding(member.id);
    try {
      await addRosterMember(guildId, member.id);
      notify(`${member.displayName} sumado al roster sin clase.`, "success");
      onAdded();
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "No se pudo sumar al roster.",
        "error",
      );
    } finally {
      setAdding(null);
    }
  }

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose}>
        <div
          aria-modal="true"
          className="modal roster-add-modal"
          onClick={(event) => event.stopPropagation()}
          role="dialog"
        >
          <h4>Sumar jugador</h4>
          <input
            autoFocus
          className="list-search"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar por nombre o usuario…"
          type="search"
          value={query}
        />
        <div className="roster-add-list">
          {loading ? (
            <p className="muted-text">Cargando jugadores…</p>
          ) : failed ? (
            <p className="muted-text">No se pudo cargar el servidor.</p>
          ) : results.length === 0 ? (
            <p className="muted-text">
              {members.length === 0
                ? "No hay jugadores en el servidor."
                : "Nadie más del servidor para sumar."}
            </p>
          ) : (
            results.map((member) => (
              <div className="roster-add-row" key={member.id}>
                <span className="roster-add-name">
                  {member.displayName}
                  <span className="roster-add-username">
                    @{member.username}
                  </span>
                </span>
                <button
                  className="primary-button roster-add-button"
                  disabled={adding !== null}
                  onClick={() => void add(member)}
                  type="button"
                >
                  {adding === member.id ? "Sumando…" : "Sumar"}
                </button>
              </div>
            ))
          )}
        </div>
        </div>
      </div>
    </ModalPortal>
  );
}

// ── Informe de asistencia (descarga en CSV o PDF) ───────────────────
type ReportFormat = "csv" | "pdf";

// Elección del formato del informe. Es un modal y no un menú desplegable
// porque la tarjeta del evento tiene `overflow: hidden`: cualquier panel
// flotante adentro quedaría recortado.
function ReportFormatModal({
  busy,
  onClose,
  onSelect,
  title,
}: {
  busy: boolean;
  onClose: () => void;
  onSelect: (format: ReportFormat) => void;
  title: string;
}) {
  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose}>
        <div
          aria-modal="true"
          className="modal report-format-modal"
          onClick={(event) => event.stopPropagation()}
          role="dialog"
        >
          <h4>Descargar informe</h4>
          <p className="confirm-message">{title}</p>
          <div className="report-format-options">
            <button
              className="report-format-option"
              disabled={busy}
              onClick={() => onSelect("csv")}
              type="button"
            >
              <span aria-hidden="true" className="report-format-icon">
                📄
              </span>
              <strong>CSV</strong>
            </button>
            <button
              className="report-format-option"
              disabled={busy}
              onClick={() => onSelect("pdf")}
              type="button"
            >
              <span aria-hidden="true" className="report-format-icon">
                📕
              </span>
              <strong>PDF</strong>
            </button>
          </div>
          <div className="form-actions">
            <button
              className="ghost-button cancel-button"
              onClick={onClose}
              type="button"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

// Tarjeta de evento del Módulo X: muestra info, roster e inscripción del
// usuario logueado (clase, rol, personaje y estado).
// Ícono de un tipo de evento: el mapa de `EVENT_TYPES` trae emoji (lo comparten
// el aviso de Discord y los formularios), pero en el hub los tipos se dibujan
// con íconos, como el resto de la app.
function eventTypeIcon(type: string) {
  switch (type) {
    case "mplus":
      return Key;
    case "pvp":
      return Trophy;
    case "social":
      return Confetti;
    default:
      return Sword;
  }
}

// Tarjeta compacta del listado de eventos: es la puerta de entrada a la página
// del evento (cuándo es, cómo viene la asistencia y mi estado). Todo el detalle
// —roster por rol, mi inscripción, acciones de staff— vive en esa página, que es
// donde entra cómodo; en la grilla cada tarjeta mostraba el evento entero y por
// La portada de un evento puede venir como ruta del API (`/public/...`, lo
// normal: así no viaja embebida en cada respuesta) o como data URL / URL
// externa cuando se acaba de elegir en el form. Para mostrar, siempre se
// resuelve acá.
function eventImageSrc(imageUrl: string | undefined | null): string {
  if (!imageUrl) {
    return "";
  }
  return imageUrl.startsWith("/") ? apiAssetUrl(imageUrl) : imageUrl;
}

// ¿La portada del form es una imagen NUEVA (data URL o URL pegada)? Si viene
// como ruta del API significa que no se tocó y no hay que reenviarla: el API
// conserva la que ya tiene.
function isNewEventImage(imageUrl: string): boolean {
  return imageUrl === "" || !imageUrl.startsWith("/public/");
}

// eso el módulo quedaba apretado.
function EventSummaryCard({
  event,
  meId,
  onOpen,
}: {
  event: HubEvent;
  meId?: string;
  onOpen: (event: HubEvent) => void;
}) {
  const typeMeta =
    EVENT_TYPES.find((entry) => entry.key === event.type) ?? EVENT_TYPES[0];
  const TypeIcon = eventTypeIcon(event.type);
  const counts = {
    bench: event.signups.filter((signup) => signup.status === "bench").length,
    late: event.signups.filter((signup) => signup.status === "late").length,
    no: event.signups.filter((signup) => signup.status === "no").length,
    yes: event.signups.filter((signup) => signup.status === "yes").length,
  };
  const mySignup = meId
    ? event.signups.find((signup) => signup.userId === meId)
    : undefined;
  const myOption = SIGNUP_OPTIONS.find(
    (option) => option.key === mySignup?.status,
  );
  const paused = event.paused === true;
  // Sin publicar: el molde de una serie que todavía no entró en su ventana. No
  // se puede uno anotar hasta que salga el aviso.
  const pending = event.pendingPublication === true;
  const closed =
    paused ||
    pending ||
    event.status !== "scheduled" ||
    Boolean(
      event.signupDeadline &&
      new Date(event.signupDeadline).getTime() < Date.now(),
    );
  const durationHours = event.durationMinutes
    ? `${hoursFromMinutes(event.durationMinutes)} hs`
    : undefined;
  // Evento informativo: el cumpleaños lo es por definición (aunque el registro
  // guardado tenga la inscripción abierta) y el resto cuando se apaga "Pedir
  // asistencia". Sin inscripción no hay roster ni conteos.
  const esCumple = event.type === "birthday";
  const signupEnabled = event.signupEnabled !== false && !esCumple;
  const allDay = esCumple || (event.durationMinutes ?? 0) >= WHOLE_DAY_MINUTES;

  return (
    <button
      className="event-tile"
      onClick={() => onOpen(event)}
      type="button"
    >
      <span className="event-tile-cover">
        {event.imageUrl ? (
          <img alt="" src={eventImageSrc(event.imageUrl)} />
        ) : (
          <span aria-hidden="true" className="event-tile-cover-fallback">
            <TypeIcon weight="fill" />
          </span>
        )}
        <span className="event-tile-type">{typeMeta.label}</span>
      </span>
      <span className="event-tile-body">
        <span className="event-tile-head">
          <strong>{event.title}</strong>
          {paused ||
          pending ||
          event.status !== "scheduled" ||
          (closed && event.status === "scheduled") ? (
            <span className="event-card-badges">
              {paused ? (
                <span className="event-card-status paused">Pausado</span>
              ) : null}
              {pending ? (
                <span className="event-card-status pending">Sin publicar</span>
              ) : null}
              {event.status !== "scheduled" ? (
                <span className={`event-card-status ${event.status}`}>
                  {event.status === "cancelled" ? "Cancelado" : "Completado"}
                </span>
              ) : null}
              {signupEnabled &&
              closed &&
              !paused &&
              !pending &&
              event.status === "scheduled" ? (
                <span className="event-card-status closed">Cerradas</span>
              ) : null}
            </span>
          ) : null}
        </span>
        <span className="event-tile-when">
          {formatDayMonthShort(event.startsAt)}
          {allDay
            ? " · todo el día"
            : ` · ${formatTime24(event.startsAt)}${
                durationHours ? ` · ${durationHours}` : ""
              }`}
        </span>
        {(event.tags ?? []).length > 0 ? (
          <span className="event-tile-tags">
            {(event.tags ?? []).map((tag) => (
              <ComunicadoTag color={tag.color} key={tag.label} label={tag.label} />
            ))}
          </span>
        ) : null}
        <span className="event-tile-foot">
          {signupEnabled ? (
            <span className="event-tile-counts">
              <span className="event-count total">
                <Users aria-hidden="true" weight="fill" />
                {counts.yes}
                {counts.bench + counts.late > 0
                  ? ` (+${counts.bench + counts.late})`
                  : ""}
                {event.expectedCount && event.expectedCount > 0
                  ? ` / ${event.expectedCount}`
                  : ""}
              </span>
            </span>
          ) : (
            <span />
          )}
          {signupEnabled ? (
            <span className={`event-tile-me${mySignup ? "" : " none"}`}>
              {myOption ? `${myOption.emoji} ${myOption.label}` : "Sin anotarte"}
              {mySignup?.character ? ` · ${mySignup.character}` : ""}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  );
}

// Acciones de staff de la página del evento: viven en la tuerquita de la
// cabecera, como en los demás módulos, en vez de una fila de botones dentro de
// la tarjeta.
function EventActionsMenu({
  busy,
  event,
  onDelete,
  onDownload,
  onDuplicate,
  onEdit,
  onResetOccurrence,
}: {
  busy: boolean;
  event: HubEvent;
  onDelete: () => void;
  onDownload: () => void;
  onDuplicate: () => void;
  onEdit: () => void;
  onResetOccurrence: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: MouseEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const run = (action: () => void) => (): void => {
    setOpen(false);
    action();
  };

  return (
    <div className="event-menu" ref={rootRef}>
      <button
        aria-expanded={open}
        aria-label="Acciones del evento"
        className={`icon-button${open ? " active" : ""}`}
        onClick={() => setOpen((current) => !current)}
        title="Acciones del evento"
        type="button"
      >
        <GearSix
          aria-hidden="true"
          className="icon-button-icon"
          weight="fill"
        />
      </button>
      {open ? (
        <div className="event-menu-options" role="menu">
          <button
            className="event-menu-option"
            onClick={run(onEdit)}
            role="menuitem"
            type="button"
          >
            <PencilSimple aria-hidden="true" weight="fill" />
            Editar
          </button>
          <button
            className="event-menu-option"
            onClick={run(onDuplicate)}
            role="menuitem"
            type="button"
          >
            <CopySimple aria-hidden="true" weight="fill" />
            Duplicar
          </button>
          <button
            className="event-menu-option"
            disabled={busy}
            onClick={run(onDownload)}
            role="menuitem"
            type="button"
          >
            <DownloadSimple aria-hidden="true" weight="fill" />
            {busy ? "Generando…" : "Descargar informe"}
          </button>
          {event.recurrenceEnabled ? (
            <button
              className="event-menu-option"
              onClick={run(onResetOccurrence)}
              role="menuitem"
              type="button"
            >
              <ArrowsClockwise aria-hidden="true" weight="fill" />
              Limpiar ocurrencia
            </button>
          ) : null}
          <span className="event-menu-separator" />
          <button
            className="event-menu-option event-menu-option--danger"
            onClick={run(onDelete)}
            role="menuitem"
            type="button"
          >
            <Trash aria-hidden="true" weight="fill" />
            Eliminar evento
          </button>
        </div>
      ) : null}
    </div>
  );
}

// Lista de nombres del control del roster (confirmados, bench o los que
// faltan). Cada nombre abre el perfil; cuando la lista es la de los que faltan,
// además tiene un tilde para elegirlos y mandarles el recordatorio por MD.
function RosterNameList({
  empty,
  entries,
  onOpen,
  onToggle,
  selected,
  title,
}: {
  empty?: string;
  entries: Array<{ bench?: boolean; label: string; userId: string }>;
  onOpen: (userId: string) => void;
  onToggle?: (userId: string) => void;
  selected?: string[];
  title?: string;
}) {
  if (entries.length === 0 && !empty) {
    return null;
  }
  return (
    <div className="roster-name-group">
      {title ? <span className="roster-name-group-title">{title}</span> : null}
      {entries.length === 0 ? (
        <p className="modal-note">{empty}</p>
      ) : (
        <div className="event-roster-missing">
          {entries.map((entry) =>
            onToggle ? (
              <label className="roster-pick" key={entry.userId}>
                <input
                  aria-label={`Seleccionar a ${entry.label}`}
                  checked={selected?.includes(entry.userId) ?? false}
                  className="roster-pick-box"
                  onChange={() => onToggle(entry.userId)}
                  type="checkbox"
                />
                <span
                  className={`member-link${entry.bench ? " roster-missing-bench" : ""}`}
                  title={entry.bench ? "Está en bench" : "Elegir para avisarle"}
                >
                  {entry.bench ? "🪑 " : ""}
                  {entry.label}
                </span>
              </label>
            ) : (
              <button
                className={`member-link${entry.bench ? " roster-missing-bench" : ""}`}
                key={entry.userId}
                onClick={() => onOpen(entry.userId)}
                title={
                  entry.bench
                    ? "Ver su perfil (está en bench)"
                    : "Ver su perfil"
                }
                type="button"
              >
                {entry.bench ? "🪑 " : ""}
                {entry.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

// Filtros del control del roster, con el color de cada grupo (el mismo lenguaje
// que los chips de color del hub).
type RosterModalFilter = "bench" | "confirmed" | "missing";

const ROSTER_MODAL_FILTERS: Array<{
  color: string;
  count: (
    roster: EventRoster,
    confirmed: number,
    bench: number,
  ) => number;
  emoji: string;
  key: RosterModalFilter;
  label: string;
}> = [
  {
    color: "#ffb454",
    count: (roster) => roster.missing.length,
    emoji: "⏳",
    key: "missing",
    label: "Faltan",
  },
  {
    color: "#35b96f",
    count: (_roster, confirmed) => confirmed,
    emoji: "✅",
    key: "confirmed",
    label: "Confirmados",
  },
  {
    color: "#f5b540",
    count: (_roster, _confirmed, bench) => bench,
    emoji: "🪑",
    key: "bench",
    label: "Bench",
  },
];

function EventCard({
  canManage,
  classEmojis,
  config,
  event,
  // Evento de la plantilla de encuesta: la votación vive en Discord (poll
  // nativo), así que la tarjeta no muestra el bloque de inscripción.
  eventPoll,
  guildRoles,
  gameRoles,
  meId,
  onOpenProfile,
  onRemoveSignup,
  onResetSignup,
  onSignup,
  onStaffRemoveSignup,
  onStaffSignup,
  specs,
}: {
  canManage: boolean;
  classEmojis: Record<string, MappingEmoji>;
  config: GuildConfig;
  event: HubEvent;
  // true = el juego del evento publica una encuesta nativa en Discord.
  eventPoll?: boolean;
  guildRoles: GuildRole[];
  // Roles de inscripción del JUEGO del evento.
  gameRoles: EventRoleOption[];
  meId?: string;
  // Abre el perfil del miembro clickeado en el roster.
  onOpenProfile: (userId: string) => void;
  onRemoveSignup: (eventId: string) => Promise<void>;
  onResetSignup: (eventId: string) => Promise<void>;
  onSignup: (
    eventId: string,
    input: {
      character?: string;
      role?: string;
      spec?: string;
      status: string;
      wowClass?: string;
    },
  ) => Promise<void>;
  // Edición manual del staff: cambia la inscripción de cualquier miembro.
  // `notify` = además avisarle por mensaje directo qué le cambió.
  onStaffRemoveSignup: (
    eventId: string,
    userId: string,
    username: string,
    notify: boolean,
  ) => Promise<void>;
  onStaffSignup: (
    eventId: string,
    userId: string,
    input: {
      character?: string;
      notify?: boolean;
      role?: string;
      spec?: string;
      status: string;
      wowClass?: string;
    },
  ) => Promise<void>;
  specs: RaidSpec[];
}) {
  const mySignup = meId
    ? event.signups.find((signup) => signup.userId === meId)
    : undefined;

  // Roles del juego del evento: el catálogo también viene ya filtrado por
  // juego desde la tab Eventos. `characterEnabled` permite ocultar el
  // personaje en juegos que no usan PJ (p. ej. LoL).
  const eventRoles = gameRoles;
  const characterEnabled = event.characterEnabled !== false;
  const roleLabelFor = (key: string): string =>
    eventRoleMeta(key, eventRoles)?.label ?? key;
  // Emoji de clase tal como está mapeado en el servidor; si el staff no lo
  // mapeó, cae al unicode que conoce el hub.
  const classEmojiFor = (className: string): MappingEmoji => {
    const mapped = classEmojis[className];
    if (mapped) {
      return mapped;
    }
    return { emojiName: className, unicode: classEmoji(className) };
  };

  const [wowClass, setWowClass] = useState(mySignup?.wowClass ?? "");
  const [role, setRole] = useState(mySignup?.role ?? "");
  const [spec, setSpec] = useState(mySignup?.spec ?? "");
  // Rol que se está explorando en el selector (empieza por el actual).
  const [catalogRole, setCatalogRole] = useState<string>(
    mySignup?.role && eventRoles.some((entry) => entry.key === mySignup.role)
      ? mySignup.role
      : (eventRoles[0]?.key ?? "tank"),
  );
  const [character, setCharacter] = useState(mySignup?.character ?? "");
  const [status, setStatus] = useState(mySignup?.status ?? "yes");
  const [submitting, setSubmitting] = useState(false);
  // Error de validación del formulario de inscripción (p. ej. falta personaje).
  const [signupError, setSignupError] = useState<string | null>(null);
  // Edición manual del staff: qué miembro y con qué valores.
  const [staffEdit, setStaffEdit] = useState<{
    character: string;
    role: string;
    spec: string;
    status: string;
    userId: string;
    username: string;
    wowClass: string;
  } | null>(null);
  const [staffSaving, setStaffSaving] = useState(false);
  // Avisar por MD al miembro de qué le cambió (arranca encendido: es el
  // motivo por el que el staff abre el editor).
  const [staffNotify, setStaffNotify] = useState(true);
  // Control del roster: el contador "confirmados / esperados" (los que tienen
  // el rol mínimo del evento). La lista de los que faltan se pide recién al
  // abrir el modal: en la API es staff-only, así que si falla se avisa ahí.
  const [roster, setRoster] = useState<EventRoster | null>(null);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  // Qué listas se están mirando en el modal del roster: se combinan y arrancan
  // en "faltan" (es lo único accionable: a quién hay que ir a buscar). Sin
  // ninguna elegida se ven los tres grupos.
  const [rosterFilters, setRosterFilters] = useState<RosterModalFilter[]>([
    "missing",
  ]);
  // A quiénes se les va a mandar el recordatorio por MD (sólo los que faltan).
  const [rosterSelected, setRosterSelected] = useState<string[]>([]);
  const [reminding, setReminding] = useState(false);
  const [reminderResult, setReminderResult] = useState<string | null>(null);

  // Listas del control del roster: los confirmados y el bench salen de las
  // inscripciones del evento; los que faltan, del roster esperado (API).
  const confirmedSignups = event.signups.filter(
    (signup) => signup.status === "yes",
  );
  const benchSignups = event.signups.filter(
    (signup) => signup.status === "bench",
  );

  // El control del roster también vive en la página (el hueco de la columna
  // derecha), así que los que faltan se piden al entrar en vez de esperar a que
  // alguien abra el modal. Sólo staff: el endpoint es staff-only.
  const rosterInline = canManage && (event.expectedCount ?? 0) > 0;
  const rosterRequestedRef = useRef(false);
  useEffect(() => {
    if (!rosterInline || rosterRequestedRef.current) {
      return;
    }
    rosterRequestedRef.current = true;
    void loadRoster();
  }, [rosterInline]);

  function toggleRosterFilter(key: RosterModalFilter): void {
    setRosterFilters((current) =>
      current.includes(key)
        ? current.filter((entry) => entry !== key)
        : [...current, key],
    );
  }

  function toggleRosterSelected(userId: string): void {
    setRosterSelected((current) =>
      current.includes(userId)
        ? current.filter((entry) => entry !== userId)
        : [...current, userId],
    );
  }

  async function sendReminders(): Promise<void> {
    if (rosterSelected.length === 0) {
      return;
    }
    setReminding(true);
    setReminderResult(null);
    try {
      const result = await remindEventSignups(
        event.guildId,
        event.id,
        rosterSelected,
      );
      const parts: string[] = [];
      if (result.sent > 0) {
        parts.push(
          `Recordatorio enviado a ${result.sent} ${result.sent === 1 ? "miembro" : "miembros"}.`,
        );
      }
      if (result.failed.length > 0) {
        parts.push(
          `No se pudo avisar a ${result.failed.length} (${result.failed[0].error}).`,
        );
      }
      setReminderResult(parts.join(" ") || "No se envió ningún recordatorio.");
      setRosterSelected([]);
    } catch (error) {
      setReminderResult(
        error instanceof Error ? error.message : "No se pudo mandar el aviso.",
      );
    } finally {
      setReminding(false);
    }
  }

  async function loadRoster(): Promise<void> {
    if (roster || rosterLoading) {
      return;
    }
    setRosterLoading(true);
    setRosterError(null);
    try {
      setRoster(await getEventRoster(event.guildId, event.id));
    } catch (error) {
      setRosterError(
        error instanceof Error ? error.message : "No se pudo cargar el roster.",
      );
    } finally {
      setRosterLoading(false);
    }
  }

  async function openRoster(): Promise<void> {
    setRosterOpen(true);
    setRosterFilters(["missing"]);
    await loadRoster();
  }

  // Quitar la inscripción de otro miembro es destructivo: pide confirmación.
  const [staffConfirmRemove, setStaffConfirmRemove] = useState(false);
  // Si ya elegí spec y estado muestro un resumen en vez del editor completo;
  // "Cambiar" vuelve a abrir el editor.
  const [editingSignup, setEditingSignup] = useState(false);
  const hasFullSignup = Boolean(
    mySignup?.status && mySignup?.wowClass && mySignup?.spec,
  );
  const showSignupSummary = hasFullSignup && !editingSignup;
  const signupDirty =
    status !== (mySignup?.status ?? "yes") ||
    role !== (mySignup?.role ?? "") ||
    wowClass !== (mySignup?.wowClass ?? "") ||
    spec !== (mySignup?.spec ?? "") ||
    character.trim() !== (mySignup?.character ?? "");

  const typeMeta =
    EVENT_TYPES.find((entry) => entry.key === event.type) ?? EVENT_TYPES[0];
  const TypeIcon = eventTypeIcon(event.type);

  const counts = {
    bench: event.signups.filter((signup) => signup.status === "bench").length,
    late: event.signups.filter((signup) => signup.status === "late").length,
    no: event.signups.filter((signup) => signup.status === "no").length,
    yes: event.signups.filter((signup) => signup.status === "yes").length,
  };

  const paused = event.paused === true;
  const pending = event.pendingPublication === true;
  const isPoll = eventPoll === true;
  // Evento informativo: el cumpleaños lo es por definición y el resto cuando se
  // apaga "Pedir asistencia". Sin inscripción no hay roster ni conteos.
  const esCumple = event.type === "birthday";
  const signupEnabled = event.signupEnabled !== false && !esCumple;
  const allDay = esCumple || (event.durationMinutes ?? 0) >= WHOLE_DAY_MINUTES;
  const signupsClosed =
    paused ||
    pending ||
    event.status !== "scheduled" ||
    Boolean(
      event.signupDeadline &&
      new Date(event.signupDeadline).getTime() < Date.now(),
    );
  const endAt = event.durationMinutes
    ? new Date(
        new Date(event.startsAt).getTime() + event.durationMinutes * 60_000,
      )
    : undefined;
  // Cuánto dura, en horas: va al lado de la hora de fin ("Termina 00:00 (3 hs)").
  const durationHours = event.durationMinutes
    ? `${hoursFromMinutes(event.durationMinutes)} hs`
    : undefined;

  // Todas las clases del catálogo del juego (con sus specs). El rol NO recorta
  // la lista: filtrando por rol el desplegable mostraba sólo las clases que
  // cumplen ese rol, y elegida la clase aparecía una única spec. El rol se
  // deriva de la spec elegida.
  const catalogClasses = useMemo(() => {
    const classes = new Map<string, RaidSpec[]>();
    for (const row of specs) {
      const list = classes.get(row.className) ?? [];
      list.push(row);
      classes.set(row.className, list);
    }
    return [...classes.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [specs]);

  // Specs de la clase elegida: primero las del rol que se está mirando (es el
  // atajo del flujo del bot) y después el resto, para no esconder las off-spec.
  const classSpecs = useMemo(() => {
    if (!wowClass) {
      return [];
    }
    return specs
      .filter((row) => row.className === wowClass)
      .sort((left, right) => {
        const leftMatch = left.role === catalogRole ? 0 : 1;
        const rightMatch = right.role === catalogRole ? 0 : 1;
        return (
          leftMatch - rightMatch || left.specName.localeCompare(right.specName)
        );
      });
  }, [catalogRole, specs, wowClass]);

  // Spec actualmente elegido en el formulario (para mostrar su emoji).
  const currentSpecRow = specs.find(
    (row) =>
      row.role === role &&
      row.className === wowClass &&
      row.specName === (spec ?? ""),
  );

  function chooseSpec(row: RaidSpec): void {
    setRole(row.role);
    setWowClass(row.className);
    setSpec(row.specName);
    setCatalogRole(row.role);
  }

  const submit = async (): Promise<void> => {
    // El evento pide personaje: no se guarda la inscripción sin él (ni en
    // Discord ni acá).
    if (characterEnabled && !character.trim()) {
      setSignupError("Falta el nombre de personaje.");
      return;
    }
    setSignupError(null);
    setSubmitting(true);
    try {
      await onSignup(event.id, {
        character: character.trim(),
        role: role || undefined,
        spec: spec || undefined,
        status,
        wowClass: wowClass || undefined,
      });
      // Si ya quedó completa, volvemos al resumen (no al editor abierto).
      setEditingSignup(false);
    } finally {
      setSubmitting(false);
    }
  };

  // Columnas del roster: los roles configurados, más cualquier rol que
  // aparezca en las inscripciones y no esté en la config (el "dps" viejo, un
  // rol que se borró) y los que se anotaron sin elegir rol. Sin ese último
  // grupo, quien se anota con un botón rápido queda contado en "Asistencia"
  // pero invisible en el roster.
  const rosterColumns = useMemo(() => {
    const confirmed = event.signups.filter((signup) => signup.status === "yes");
    const knownKeys = new Set(eventRoles.map((role) => role.key));
    const extraKeys = [
      ...new Set(
        confirmed
          .map((signup) => signup.role?.trim() ?? "")
          .filter((key) => key === "" || !knownKeys.has(key)),
      ),
    ];
    return [
      ...eventRoles.map((role) => ({
        key: role.key,
        label: role.label,
        role: role.key,
      })),
      ...extraKeys.map((key) => ({
        key: key === "" ? "sin-rol" : key,
        label: key ? (eventRoleMeta(key, eventRoles)?.label ?? key) : "Sin rol",
        role: key,
      })),
    ];
  }, [event.signups, eventRoles]);

  // Render de un miembro del roster: emoji de la spec (si tiene uno
  // configurado) + nick y personaje. El staff además ve el botón para editar
  // esa inscripción a mano.
  const renderRosterEntry = (signup: EventSignup) => {
    const specRow =
      specs.find(
        (row) =>
          row.role === signup.role &&
          row.className === signup.wowClass &&
          row.specName === (signup.spec ?? ""),
      ) ??
      // No eligió clase en el evento (p. ej. sólo marcó "no asisto"): se muestra
      // la del roster, que es la ficha que ya tiene cargada. Mismo emoji: no
      // cambia la columna ni la inscripción.
      (signup.rosterClass
        ? specs.find(
            (row) =>
              row.className === signup.rosterClass?.className &&
              row.specName === signup.rosterClass?.specName,
          )
        : undefined);
    return (
      <span className="event-roster-entry" key={signup.id}>
        <span className="event-roster-member">
          <DiscordEmojiImage
            animated={specRow?.animated}
            emojiId={specRow?.emojiId}
            fallback={specRow?.emojiUnicode}
            name={specRow?.specName}
          />
          <button
            className="member-link"
            onClick={() => onOpenProfile(signup.userId)}
            title="Ver perfil"
            type="button"
          >
            {signup.username}
            {signup.character ? ` (${signup.character})` : ""}
          </button>
        </span>
        {canManage ? (
          <button
            className="event-roster-edit"
            onClick={() => {
              setStaffConfirmRemove(false);
              setStaffNotify(true);
              setStaffEdit({
                character: signup.character ?? "",
                role: signup.role ?? "",
                spec: signup.spec ?? "",
                status: signup.status,
                userId: signup.userId,
                username: signup.username,
                wowClass: signup.wowClass ?? "",
              });
            }}
            title={`Editar la inscripción de ${signup.username}`}
            type="button"
          >
            <PencilSimple aria-hidden="true" weight="fill" />
          </button>
        ) : null}
      </span>
    );
  };

  // Opciones del editor del staff: clases y specs del rol elegido.
  const staffRoleSpecs = staffEdit
    ? specs.filter((row) => row.role === staffEdit.role)
    : [];
  const staffClasses = [
    ...new Set(staffRoleSpecs.map((row) => row.className)),
  ].sort((a, b) => a.localeCompare(b));

  const saveStaffEdit = async (): Promise<void> => {
    if (!staffEdit) {
      return;
    }
    setStaffSaving(true);
    try {
      await onStaffSignup(event.id, staffEdit.userId, {
        character: characterEnabled ? staffEdit.character.trim() : undefined,
        notify: staffNotify,
        role: staffEdit.role || undefined,
        spec: staffEdit.spec || undefined,
        status: staffEdit.status,
        wowClass: staffEdit.wowClass || undefined,
      });
      setStaffEdit(null);
    } finally {
      setStaffSaving(false);
    }
  };

  const removeStaffSignup = async (): Promise<void> => {
    if (!staffEdit) {
      return;
    }
    setStaffSaving(true);
    try {
      await onStaffRemoveSignup(
        event.id,
        staffEdit.userId,
        staffEdit.username,
        staffNotify,
      );
      setStaffConfirmRemove(false);
      setStaffEdit(null);
    } finally {
      setStaffSaving(false);
    }
  };

  return (
    <>
      <article className="event-card">
        {event.imageUrl ? (
          <div
            className="event-card-image-wrap"
            style={
              {
                "--event-image": `url("${eventImageSrc(event.imageUrl)}")`,
              } as CSSProperties
            }
          >
            <img
              className="event-card-image"
              src={eventImageSrc(event.imageUrl)}
              alt={event.title}
            />
          </div>
        ) : (
          <div className="event-card-image event-card-image-placeholder">
            <TypeIcon aria-hidden="true" weight="fill" />
          </div>
        )}
        <div className="event-card-body">
          {/* El título y las etiquetas viven en la cabecera del panel: acá sólo
              quedan los estados, y la fila se omite si no hay ninguno. */}
          {paused || pending || event.status !== "scheduled" ? (
            <div className="event-card-head">
              <div className="event-card-badges">
                {paused ? (
                  <span className="event-card-status paused">
                    <Pause aria-hidden="true" weight="fill" />
                    Pausado
                  </span>
                ) : null}
                {pending ? (
                  <span className="event-card-status pending">
                    <EyeSlash aria-hidden="true" weight="fill" />
                    Sin publicar
                  </span>
                ) : null}
                {event.status !== "scheduled" ? (
                  <span className={`event-card-status ${event.status}`}>
                    {event.status === "cancelled" ? "Cancelado" : "Completado"}
                  </span>
                ) : null}
                {signupEnabled &&
                event.signupDeadline &&
                signupsClosed &&
                !paused &&
                !pending ? (
                  <span className="event-card-status closed">
                    <LockSimple aria-hidden="true" weight="fill" />
                    Cerradas
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
          {/* Misma info que el aviso de Discord (mismos emojis y etiquetas),
            para que la web y el canal cuenten lo mismo. */}
          <div className="event-info-grid">
            <div className="event-info-item">
              <span className="event-info-label">
                <Clock aria-hidden="true" weight="fill" />
                Empieza
              </span>
              <span className="event-info-value">
                {allDay
                  ? `${formatDate24(event.startsAt)} · todo el día`
                  : formatDateTime24(event.startsAt)}
              </span>
            </div>
            {allDay ? null : (
              <div className="event-info-item">
                <span className="event-info-label">
                  <Flag aria-hidden="true" weight="fill" />
                  Termina
                </span>
                <span className="event-info-value">
                  {endAt && durationHours
                    ? `${formatDateTime24(endAt)} (${durationHours})`
                    : "—"}
                </span>
              </div>
            )}{" "}
            {isPoll ? (
              <div className="event-info-item">
                <span className="event-info-label">
                  <ListChecks aria-hidden="true" weight="fill" />
                  Encuesta
                </span>
                <span className="event-info-value">
                  {event.pollHours
                    ? `Abierta ${event.pollHours} h`
                    : "24 h (por defecto)"}
                </span>
              </div>
            ) : null}
            {signupEnabled ? (
              <div className="event-info-item">
                <span className="event-info-label">
                  <LockSimple aria-hidden="true" weight="fill" />
                  Cierre de inscripciones
                </span>
                <span
                  className={`event-info-value${signupsClosed && event.signupDeadline ? " closed" : ""}`}
                >
                  {event.signupDeadline
                    ? `${formatDateTime24(event.signupDeadline)}${
                        signupsClosed ? " · ya cerró" : ""
                      }`
                    : "—"}
                </span>
              </div>
            ) : null}            {event.recurrenceEnabled &&
            (event.recurrenceEvery ?? event.recurrenceEveryDays) ? (
              <div className="event-info-item">
                <span className="event-info-label">
                  <Repeat aria-hidden="true" weight="fill" />
                  Repetición
                </span>
                <span className="event-info-value">
                  {recurrenceEveryLabel(event)}
                </span>
              </div>
            ) : recurrenceLabel(event.discordEventConfig?.recurrence) ? (
              <div className="event-info-item">
                <span className="event-info-label">
                  <Repeat aria-hidden="true" weight="fill" />
                  Repetición
                </span>
                <span className="event-info-value">
                  {recurrenceLabel(event.discordEventConfig?.recurrence)}
                </span>
              </div>
            ) : null}
            {event.discordEventConfig?.entityType === "external" &&
            event.discordEventConfig.location ? (
              <div className="event-info-item">
                <span className="event-info-label">
                  <MapPin aria-hidden="true" weight="fill" />
                  Ubicación
                </span>
                <span className="event-info-value">
                  {event.discordEventConfig.location}
                </span>
              </div>
            ) : null}
            {signupEnabled && event.requiredRoleId ? (
              <div className="event-info-item wide">
                <span className="event-info-label">
                  <Users aria-hidden="true" weight="fill" />
                  Roster principal
                </span>
                <span className="event-info-value">
                  Requiere{" "}
                  <strong>
                    {event.requiredRoleName ??
                      guildRoles.find(
                        (role) => role.id === event.requiredRoleId,
                      )?.name ??
                      "el rol mínimo"}
                  </strong>
                  <em className="event-info-note">
                    Sin el rol, la inscripción queda como Bench.
                  </em>
                </span>
              </div>
            ) : null}
            {event.discordEventId ||
            (event.discordMessageIds?.length ?? 0) > 0 ? (
              <div className="event-info-item wide">
                <span className="event-info-label">
                  <Broadcast aria-hidden="true" weight="fill" />
                  Discord
                </span>
                <span className="event-info-value">
                  {event.discordEventId ? (
                    <a
                      className="raid-log-link"
                      href={`https://discord.com/events/${event.guildId}/${event.discordEventId}`}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Ver evento en Discord
                    </a>
                  ) : (
                    <span className="muted-text">Aviso publicado</span>
                  )}
                </span>
              </div>
            ) : null}
          </div>
          {paused ? (
            <div className="event-deadline paused">
              <Pause aria-hidden="true" weight="fill" />
              Evento pausado
            </div>
          ) : null}
          {event.description?.trim() ? (
            <p className="event-card-desc">{event.description.trim()}</p>
          ) : null}
          {signupEnabled ? (
            <div className="event-card-assistance">
              <div className="event-card-assistance-head">
                <span className="event-info-label">
                  <Users aria-hidden="true" weight="fill" />
                  Asistencia
                </span>
                {canManage && (event.expectedCount ?? 0) > 0 ? (
                  <button
                    className="ghost-button small"
                    onClick={() => void openRoster()}
                    type="button"
                  >
                    <ListChecks aria-hidden="true" size={16} weight="fill" />
                    Ver asistencias
                  </button>
                ) : null}
              </div>
              <div className="event-card-counts">
                {/* El total lleva el contador de control cuando el evento tiene rol
                    mínimo: "confirmados (+tentativos) / esperados". */}
                <span className="event-count total">
                  👥 {counts.yes}
                  {counts.bench + counts.late > 0
                    ? ` (+${counts.bench + counts.late})`
                    : ""}
                  {event.expectedCount && event.expectedCount > 0
                    ? ` / ${event.expectedCount}`
                    : ""}
                </span>
                {SIGNUP_OPTIONS.map((option) => (
                  <span
                    className={`event-count ${option.key}`}
                    key={option.key}
                  >
                    {option.emoji} {counts[option.key]}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {/* Los que faltan anotarse, en el hueco de la columna derecha (entre
            los contadores y mi inscripción). Sin caja ni filtros: es la parte
            accionable del control del roster; el detalle sigue en el modal. */}
          {signupEnabled && rosterInline ? (
            <div className="event-card-missing">
            <span className="event-info-label">
              <UserPlus aria-hidden="true" weight="fill" />
              Faltan anotarse
              {roster ? ` (${roster.missing.length})` : ""}
            </span>
            {rosterLoading ? (
              <span className="event-card-missing-note">Cargando…</span>
            ) : rosterError ? (
              <span className="event-card-missing-note">{rosterError}</span>
            ) : roster ? (
              roster.missing.length === 0 ? (
                <span className="event-card-missing-note">
                  Están todos anotados.
                </span>
              ) : (
                <>
                  <RosterNameList
                    entries={roster.missing.map((member) => ({
                      bench: member.bench,
                      label: member.username,
                      userId: member.userId,
                    }))}
                    onOpen={onOpenProfile}
                    onToggle={toggleRosterSelected}
                    selected={rosterSelected}
                  />
                  {!signupsClosed ? (
                    <div className="roster-remind-bar">
                      <button
                        className="ghost-button small"
                        onClick={() =>
                          setRosterSelected(
                            rosterSelected.length === roster.missing.length
                              ? []
                              : roster.missing.map((member) => member.userId),
                          )
                        }
                        type="button"
                      >
                        {rosterSelected.length === roster.missing.length
                          ? "No seleccionar a nadie"
                          : "Seleccionar a los que faltan"}
                      </button>
                      <button
                        className="primary-button small"
                        disabled={reminding || rosterSelected.length === 0}
                        onClick={() => void sendReminders()}
                        title="Le llega un MD del bot"
                        type="button"
                      >
                        <BellRinging
                          aria-hidden="true"
                          size={16}
                          weight="fill"
                        />
                        {reminding
                          ? "Enviando…"
                          : `Recordar a ${rosterSelected.length}`}
                      </button>
                      {reminderResult ? (
                        <span className="roster-remind-result">
                          {reminderResult}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </>
              )
            ) : null}
          </div>
          ) : null}

          {!signupEnabled ? null : event.signups.length > 0 ? (
            <div className="event-roster">
              {/* Columnas por rol (estilo Raid Helper): cada rol es una columna
                con sus confirmados (nombre, personaje y clase/spec). */}
              <div className="event-roster-columns">
                {rosterColumns.map((entry) => {
                  const roleSignups = event.signups.filter(
                    (signup) =>
                      signup.status === "yes" &&
                      (signup.role?.trim() ?? "") === entry.role,
                  );
                  if (roleSignups.length === 0) {
                    return null;
                  }
                  return (
                    <div className="event-roster-column" key={entry.key}>
                      <span className="event-roster-role">
                        <EventRoleEmoji
                          role={entry.role || "sin-rol"}
                          roles={eventRoles}
                        />{" "}
                        {entry.label} ({roleSignups.length})
                      </span>
                      <div className="event-roster-members">
                        {roleSignups.map((signup) => renderRosterEntry(signup))}
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Grupos por estado (uno por fila, debajo del roster): tarde,
                bench y al final los que no asisten. */}
              <div className="event-roster-statuses">
                {(
                  [
                    ["late", "⏰", "Llegan tarde"],
                    ["bench", "🪑", "Bench"],
                    ["no", "❌", "No asisten"],
                  ] as const
                ).map(([statusKey, emoji, label]) => {
                  const members = event.signups.filter(
                    (signup) => signup.status === statusKey,
                  );
                  if (members.length === 0) {
                    return null;
                  }
                  return (
                    <div className="event-roster-group" key={statusKey}>
                      <span className="event-roster-role">
                        {emoji} {label} ({members.length})
                      </span>
                      <span className="event-roster-group-members">
                        {members.map((signup) => renderRosterEntry(signup))}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="event-roster-empty">Sin inscripciones todavía.</div>
          )}

          {isPoll ? (
            <div className="event-form-note">
              📊 La votación se hace en la encuesta publicada en Discord (✅ SI
              · ❌ NO).
            </div>
          ) : null}
          {signupEnabled && meId && !isPoll ? (
            <div className="event-signup">
              {signupsClosed ? (
                <div className="event-signup-closed">
                  {paused
                    ? "El evento está pausado."
                    : pending
                      ? `Todavía no se publicó: el aviso sale ${Math.max(1, event.recurrencePublishDaysBefore ?? 1)} día${Math.max(1, event.recurrencePublishDaysBefore ?? 1) === 1 ? "" : "s"} antes del inicio y ahí abren las inscripciones.`
                      : "Las inscripciones están cerradas."}
                  {mySignup ? " Tu inscripción actual queda guardada." : ""}
                </div>
              ) : (
                <>
                  {showSignupSummary ? (
                    <div className="event-signup-summary">
                      <div className="event-signup-summary-row">
                        <span className="event-signup-summary-status">
                          {SIGNUP_OPTIONS.find(
                            (option) => option.key === mySignup?.status,
                          )?.emoji ?? "❔"}{" "}
                          {SIGNUP_OPTIONS.find(
                            (option) => option.key === mySignup?.status,
                          )?.label ?? mySignup?.status}
                        </span>
                      </div>
                      {mySignup?.character ? (
                        <div className="event-signup-summary-line">
                          Personaje: {mySignup.character}
                        </div>
                      ) : null}
                      <div className="event-signup-actions">
                        <button
                          className="primary-button"
                          onClick={() => setEditingSignup(true)}
                          type="button"
                        >
                          Cambiar
                        </button>
                        <button
                          className="danger-button"
                          onClick={() => void onRemoveSignup(event.id)}
                          type="button"
                        >
                          Quitar inscripción
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Mismo flujo que el asistente del bot: primero el estado,
                          después el rol, la clase y la spec, y al final el
                          personaje. La clase y la spec son dos desplegables (el
                          catálogo entero como grilla de chips ocupaba media
                          pantalla de alto). */}
                      <div className="event-signup-status">
                        {SIGNUP_OPTIONS.map((option) => (
                          <button
                            className={`event-status-btn ${option.key}${status === option.key ? " active" : ""}`}
                            key={option.key}
                            onClick={() => setStatus(option.key)}
                            title={option.label}
                            type="button"
                          >
                            {option.emoji}
                            <span className="event-status-label">
                              {option.label}
                            </span>
                          </button>
                        ))}
                      </div>
                      <div className="event-signup-picker">
                        <div className="event-signup-role-row">
                          {eventRoles.map((entry) => (
                            <button
                              className={`event-status-btn role${catalogRole === entry.key ? " active" : ""}`}
                              key={entry.key}
                              onClick={() => {
                                setCatalogRole(entry.key);
                                // Cambiar de rol cambia el catálogo: la clase y la
                                // spec elegidas dejan de existir ahí.
                                if (role && role !== entry.key) {
                                  setRole("");
                                  setWowClass("");
                                  setSpec("");
                                }
                              }}
                              title={entry.label}
                              type="button"
                            >
                              <EventRoleEmoji
                                role={entry.key}
                                roles={eventRoles}
                              />
                              <span className="event-status-label">
                                {entry.label}
                              </span>
                            </button>
                          ))}
                        </div>
                        {specs.length === 0 ? (
                          <div className="event-signup-no-catalog">
                            El staff todavía no configuró los roles de evento
                            (Admin → Eventos).
                          </div>
                        ) : catalogClasses.length === 0 ? (
                          <div className="event-signup-no-catalog">
                            Todavía no hay clases cargadas para ese juego.
                          </div>
                        ) : (
                          <div className="event-signup-fields">
                            <EmojiSelect
                              label="Clase"
                              onChange={(className) => {
                                setWowClass(className);
                                setSpec("");
                              }}
                              options={catalogClasses.map(([className]) => ({
                                emoji: classEmojiFor(className),
                                fallback: classEmoji(className),
                                label: className,
                                value: className,
                              }))}
                              placeholder="Elegir…"
                              value={wowClass}
                            />
                            <EmojiSelect
                              disabled={!wowClass}
                              label="Spec"
                              onChange={(specName) => {
                                const chosen = classSpecs.find(
                                  (row) => row.specName === specName,
                                );
                                if (chosen) {
                                  chooseSpec(chosen);
                                }
                              }}
                              options={classSpecs.map((row) => ({
                                emoji: {
                                  animated: row.animated,
                                  emojiId: row.emojiId,
                                  emojiName: row.emojiName,
                                  unicode: row.emojiUnicode,
                                },
                                fallback:
                                  row.emojiUnicode ?? classEmoji(row.className),
                                label: row.specName,
                                value: row.specName,
                              }))}
                              placeholder={
                                wowClass ? "Elegir…" : "Elegí una clase"
                              }
                              value={spec}
                            />
                          </div>
                        )}
                        {characterEnabled ? (
                          <label className="event-signup-field">
                            <span>Personaje</span>
                            <input
                              className="input"
                              value={character}
                              onChange={(event) =>
                                setCharacter(event.target.value)
                              }
                              maxLength={40}
                              placeholder="El nombre como figura en el juego"
                            />
                          </label>
                        ) : null}
                        {signupError ? (
                          <span className="event-signup-error">
                            ⚠️ {signupError}
                          </span>
                        ) : null}
                      </div>
                      <div className="event-signup-actions">
                        <button
                          className="primary-button"
                          onClick={() => void submit()}
                          disabled={
                            submitting || (Boolean(mySignup) && !signupDirty)
                          }
                          type="button"
                        >
                          {submitting ? "Guardando…" : "Guardar inscripción"}
                        </button>
                        {mySignup ? (
                          <>
                            {hasFullSignup ? (
                              <button
                                className="ghost-button"
                                onClick={() => setEditingSignup(false)}
                                type="button"
                              >
                                Cancelar
                              </button>
                            ) : null}
                            <button
                              className="ghost-button"
                              onClick={() => void onResetSignup(event.id)}
                              title="Borra tu inscripción y el personaje recordado"
                              type="button"
                            >
                              🔄 Resetear registro
                            </button>
                            <button
                              className="danger-button"
                              onClick={() => void onRemoveSignup(event.id)}
                              type="button"
                            >
                              Quitar inscripción
                            </button>
                          </>
                        ) : null}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          ) : null}
        </div>
      </article>

      {/* Edición manual del staff: corrige la inscripción de cualquier miembro
          (estado, rol, clase/spec y personaje). El botón de lápiz de cada nombre
          del roster abre este modal (también por portal). */}
      {staffEdit
        ? createPortal(
            <div
              className="modal-overlay"
              onClick={() => {
                setStaffConfirmRemove(false);
                setStaffEdit(null);
              }}
            >
              <div
                className="modal modal-wide"
                onClick={(clickEvent) => clickEvent.stopPropagation()}
                role="dialog"
                aria-modal="true"
              >
            <h4>Editar la inscripción de {staffEdit.username}</h4>

            <div className="staff-edit-row">
              <span className="staff-edit-label">Estado</span>
              <div className="event-signup-status">
                {SIGNUP_OPTIONS.map((option) => (
                  <button
                    className={`event-status-btn ${option.key}${staffEdit.status === option.key ? " active" : ""}`}
                    key={option.key}
                    onClick={() =>
                      setStaffEdit((current) =>
                        current ? { ...current, status: option.key } : current,
                      )
                    }
                    title={option.label}
                    type="button"
                  >
                    {option.emoji} {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="staff-edit-row">
              <span className="staff-edit-label">Rol</span>
              <div className="event-signup-role-row">
                {eventRoles.map((entry) => (
                  <button
                    className={`event-status-btn role${staffEdit.role === entry.key ? " active" : ""}`}
                    key={entry.key}
                    onClick={() =>
                      setStaffEdit((current) =>
                        current
                          ? {
                              ...current,
                              role: entry.key,
                              spec: "",
                              wowClass: "",
                            }
                          : current,
                      )
                    }
                    type="button"
                  >
                    <EventRoleEmoji role={entry.key} roles={eventRoles} />{" "}
                    {entry.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="staff-edit-row">
              <span className="staff-edit-label">Clase y spec</span>
              {staffRoleSpecs.length === 0 ? (
                <span className="muted-text">
                  Ese rol no tiene clases cargadas en el catálogo.
                </span>
              ) : (
                <div className="event-signup-specs">
                  {staffClasses.map((className) => (
                    <div className="event-signup-class" key={className}>
                      <span className="event-signup-class-name">
                        {className}
                      </span>
                      <div className="event-signup-spec-row">
                        {staffRoleSpecs
                          .filter((row) => row.className === className)
                          .map((row) => {
                            const selected =
                              staffEdit.wowClass === row.className &&
                              staffEdit.spec === row.specName;
                            return (
                              <button
                                className={`event-signup-spec${selected ? " active" : ""}`}
                                key={row.id}
                                onClick={() =>
                                  setStaffEdit((current) =>
                                    current
                                      ? {
                                          ...current,
                                          role: row.role,
                                          spec: row.specName,
                                          wowClass: row.className,
                                        }
                                      : current,
                                  )
                                }
                                type="button"
                              >
                                <DiscordEmojiImage
                                  animated={row.animated}
                                  emojiId={row.emojiId}
                                  fallback={row.emojiUnicode}
                                  name={row.specName}
                                  size={24}
                                />
                                <span>{row.specName}</span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {characterEnabled ? (
              <div className="staff-edit-row">
                <span className="staff-edit-label">Personaje</span>
                <input
                  className="input"
                  value={staffEdit.character}
                  onChange={(event) =>
                    setStaffEdit((current) =>
                      current
                        ? { ...current, character: event.target.value }
                        : current,
                    )
                  }
                  maxLength={40}
                  placeholder="Nombre del personaje"
                />
              </div>
            ) : null}

            <label className={`module-toggle${staffNotify ? " checked" : ""}`}>
              <span className="module-toggle-text">
                <strong>🔔 Avisarle por mensaje directo</strong>
              </span>
              <span className="module-switch">
                <input
                  type="checkbox"
                  checked={staffNotify}
                  onChange={() => setStaffNotify((current) => !current)}
                />
                <span className="module-switch-track" aria-hidden="true">
                  <span className="module-switch-thumb" />
                </span>
              </span>
            </label>

            <div className="event-signup-actions">
              <button
                className="primary-button"
                disabled={staffSaving}
                onClick={() => void saveStaffEdit()}
                type="button"
              >
                {staffSaving ? "Guardando…" : "Guardar"}
              </button>
              {staffConfirmRemove ? (
                <>
                  <span className="staff-edit-confirm">
                    ¿Quitar la inscripción de {staffEdit.username}?
                    {staffNotify ? " Se le avisa por MD." : ""}
                  </span>
                  <button
                    className="danger-button"
                    disabled={staffSaving}
                    onClick={() => void removeStaffSignup()}
                    type="button"
                  >
                    Sí, quitar
                  </button>
                  <button
                    className="ghost-button"
                    disabled={staffSaving}
                    onClick={() => setStaffConfirmRemove(false)}
                    type="button"
                  >
                    No
                  </button>
                </>
              ) : (
                <button
                  className="danger-button"
                  disabled={staffSaving}
                  onClick={() => setStaffConfirmRemove(true)}
                  type="button"
                >
                  Quitar inscripción
                </button>
              )}
              <button
                className="ghost-button cancel-button"
                disabled={staffSaving}
                onClick={() => {
                  setStaffConfirmRemove(false);
                  setStaffEdit(null);
                }}
                type="button"
              >
                Cancelar
              </button>
            </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      {/* Control del roster: quiénes tienen el rol mínimo y todavía no
          respondieron. Es de sólo lectura —los tildes y el recordatorio viven en
          la página—, acá se miran los tres grupos con sus filtros. */}
      {rosterOpen
        ? createPortal(
          <div className="modal-overlay" onClick={() => setRosterOpen(false)}>
            <div
              className="modal"
              onClick={(clickEvent) => clickEvent.stopPropagation()}
              role="dialog"
              aria-modal="true"
            >
            <header className="modal-head">
              <h4>
                <ListChecks aria-hidden="true" weight="fill" />
                Asistencias de {event.title}
              </h4>
              <button
                aria-label="Cerrar"
                className="icon-button"
                onClick={() => setRosterOpen(false)}
                title="Cerrar"
                type="button"
              >
                <X
                  aria-hidden="true"
                  className="icon-button-icon"
                  weight="bold"
                />
              </button>
            </header>
            {rosterLoading ? (
              <p className="modal-note">Cargando el roster…</p>
            ) : null}
            {rosterError ? <p className="modal-note">{rosterError}</p> : null}
            {roster ? (
              <>
                {/* Filtros del roster: se combinan entre sí y arrancan en
                    "Faltan" (a quién hay que ir a buscar). Sin ninguno
                    seleccionado se ven los tres grupos, y ahí el único chip
                    encendido es "Todos": con los tres grupos sólidos a la vez
                    la fila decía "está todo elegido" cuando en realidad no hay
                    filtro. */}
                <div className="event-filter-chips">
                  {ROSTER_MODAL_FILTERS.map((entry) => (
                    <ColorFilterChip
                      active={rosterFilters.includes(entry.key)}
                      color={entry.color}
                      key={entry.key}
                      label={`${entry.emoji} ${entry.label} ${entry.count(roster, confirmedSignups.length, benchSignups.length)}`}
                      onToggle={() => toggleRosterFilter(entry.key)}
                    />
                  ))}
                  <AllFilterChip
                    active={rosterFilters.length === 0}
                    onToggle={() => setRosterFilters([])}
                  />
                </div>
                <div className="roster-control">
                  {(rosterFilters.length === 0 ||
                    rosterFilters.includes("missing")) ? (
                    <RosterNameList
                      entries={roster.missing.map((member) => ({
                        bench: member.bench,
                        label: member.username,
                        userId: member.userId,
                      }))}
                      onOpen={(userId) => {
                        setRosterOpen(false);
                        onOpenProfile(userId);
                      }}
                      title={
                        rosterFilters.length !== 1
                          ? `Faltan (${roster.missing.length})`
                          : undefined
                      }
                    />
                  ) : null}
                  {(rosterFilters.length === 0 ||
                    rosterFilters.includes("confirmed")) ? (
                    <RosterNameList
                      empty="Nadie confirmó todavía."
                      entries={confirmedSignups.map((signup) => ({
                        label: signup.username,
                        userId: signup.userId,
                      }))}
                      onOpen={(userId) => {
                        setRosterOpen(false);
                        onOpenProfile(userId);
                      }}
                      title={
                        rosterFilters.length !== 1
                          ? `Confirmados (${confirmedSignups.length})`
                          : undefined
                      }
                    />
                  ) : null}
                  {(rosterFilters.length === 0 ||
                    rosterFilters.includes("bench")) ? (
                    <RosterNameList
                      empty="No hay nadie en bench."
                      entries={benchSignups.map((signup) => ({
                        label: signup.username,
                        userId: signup.userId,
                      }))}
                      onOpen={(userId) => {
                        setRosterOpen(false);
                        onOpenProfile(userId);
                      }}
                      title={
                        rosterFilters.length !== 1
                          ? `Bench (${benchSignups.length})`
                          : undefined
                      }
                    />
                  ) : null}
                </div>
              </>
            ) : null}
            <div className="admin-save">
              <button
                className="ghost-button"
                onClick={() => setRosterOpen(false)}
                type="button"
              >
                Cerrar
              </button>
            </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

// Dropdown multi-select de roles (estilo acordeón) para elegir varios.
function RoleMultiSelect({
  label,
  roles,
  value,
  onChange,
  emptyText,
}: {
  label: string;
  roles: GuildRole[];
  value: string[];
  onChange: (next: string[]) => void;
  emptyText: string;
}) {
  const [open, setOpen] = useState(false);
  // Menú por portal con `position: fixed`, igual que `EmojiSelect`: abrir el
  // desplegable NO puede cambiar el alto del campo, o se corre todo el panel
  // (y el `overflow` de las tarjetas lo recortaría).
  const [anchor, setAnchor] = useState<{
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selectedNames = value
    .map((id) => roles.find((role) => role.id === id)?.name)
    .filter((name): name is string => Boolean(name));

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: MouseEvent): void => {
      const target = event.target as Node;
      if (
        !rootRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    const onMove = (): void => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (rect) {
        setAnchor({
          left: rect.left,
          top: rect.bottom + 6,
          width: rect.width,
        });
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open]);

  const toggleOpen = (): void => {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect) {
      setAnchor({ left: rect.left, top: rect.bottom + 6, width: rect.width });
    }
    setOpen(true);
  };

  // No cierra al elegir: es multi-selección, y cerrar en cada click obliga a
  // reabrir por cada rol.
  const toggleRole = (roleId: string): void => {
    onChange(
      value.includes(roleId)
        ? value.filter((id) => id !== roleId)
        : [...value, roleId],
    );
  };

  const menu = (
    <div
      aria-multiselectable="true"
      className="emoji-select-menu role-multiselect-menu"
      ref={menuRef}
      role="listbox"
      style={
        anchor
          ? { left: anchor.left, top: anchor.top, width: anchor.width }
          : undefined
      }
    >
      {roles.length === 0 ? (
        <div className="role-multiselect-empty">No hay roles disponibles.</div>
      ) : (
        roles.map((role) => {
          const checked = value.includes(role.id);
          return (
            <label className="role-multiselect-option" key={role.id}>
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggleRole(role.id)}
              />
              {/* El chip compartido de roles: ya resuelve el brillo por tema
                  (`.role-chip--pale` en claro), que con el color inline se
                  perdía y quedaba lavado. */}
              <span
                className={`${roleChipClass(role)} role-multiselect-option-name`}
                style={roleChipStyle(role)}
              >
                <span className="role-chip-name">{role.name}</span>
              </span>
            </label>
          );
        })
      )}
    </div>
  );

  return (
    <div className="role-multiselect-field" ref={rootRef}>
      <span>{label}</span>
      <button
        aria-expanded={open}
        aria-label={label}
        className={`select role-multiselect-trigger${selectedNames.length > 0 ? "" : " empty"}`}
        onClick={toggleOpen}
        type="button"
      >
        <span className="role-multiselect-value">
          {selectedNames.length > 0 ? selectedNames.join(", ") : emptyText}
        </span>
        <span aria-hidden="true" className="emoji-select-caret">
          ▾
        </span>
      </button>
      {open ? createPortal(menu, document.body) : null}
    </div>
  );
}

const LANDING_PREVIEW_USERS = [
  "Azzaio",
  "VoiceMaster",
  "Karpindomo",
  "ShadowNova",
  "LunaHex",
  "Ragnar",
  "Myrth",
] as const;

// Orden aleatorio para los chips de la portada: siempre los mismos nombres en el
// mismo orden hacían que la portada pareciera una lista fija. El barajado se hace
// UNA vez por carga (y no en cada render) para que los chips no salten cuando se
// cambia el tema.
function shuffleNames<T>(list: readonly T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

const LANDING_FALLBACK_PILLS = shuffleNames(LANDING_PREVIEW_USERS);

function formatGuildLabel(guild: ApiGuild): string {
  return guild.owner ? `${guild.name} (owner)` : guild.name;
}

function canAccessAdmin(guild: ApiGuild | null): boolean {
  // El panel de admin es solo para gente privilegiada: únicamente el dueño
  // de la guild (aunque otro tenga permiso de Manage Server en Discord).
  return guild?.owner === true;
}

function guildIconUrl(guild: ApiGuild | null): string | null {
  if (!guild?.icon) {
    return null;
  }

  return `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=512`;
}

// URL del avatar de Discord del usuario logueado (gif si es animado).
function userAvatarUrl(user: {
  avatar: string | null;
  id: string;
}): string | undefined {
  if (!user.avatar) {
    return undefined;
  }
  const extension = user.avatar.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${extension}?size=128`;
}

// Sub-secciones de una pestaña: cada una es una página propia y el nav las
// ofrece en un submenú al pasar el mouse. Una pestaña sin entrada acá es una
// sola página.
const TAB_SECTIONS: Partial<
  Record<
    HubTab,
    Array<{ key: string; label: string; module?: string; tier?: AccessTier }>
  >
> = {
  raids: [
    { key: "roster", label: "Roster" },
    { key: "logs", label: "Logs" },
  ],
  karuta: [
    { key: "raras", label: "Raras" },
    { key: "coleccion", label: "Colecciones" },
    { key: "guia", label: "Comandos" },
  ],
  admin: [
    {
      key: "config",
      label: "Configuraciones",
      module: "config",
      tier: "admin",
    },
    { key: "mapeo", label: "Mapeo", module: "config", tier: "admin" },
    { key: "karuta", label: "Karuta", module: "karuta", tier: "officer" },
    { key: "modulos", label: "Módulos", module: "config", tier: "owner" },
    { key: "roles", label: "Roles", module: "config", tier: "admin" },
    {
      key: "permisos",
      label: "Permisos",
      module: "config",
      tier: "owner",
    },
    {
      key: "karpindomo",
      label: "Karpindomo",
      module: "daily",
      tier: "officer",
    },
    { key: "xp", label: "XP", module: "xp", tier: "admin" },
    // Catálogo de etiquetas: cuelga del módulo `eventos` a propósito, porque es
    // el que ya tienen admin, officer y subofficer. Con un módulo propio habría
    // que reconfigurar los roles de todas las guilds (tierForModules compara la
    // lista exacta) y las etiquetas no son más sensibles que un evento.
    { key: "tags", label: "Etiquetas", module: "eventos", tier: "subofficer" },
    {
      key: "registros",
      label: "Registros",
      module: "config",
      tier: "owner",
    },
    // Las claves no cambian con el nombre: los enlaces (#/admin/eventos) siguen
    // abriendo lo mismo.
    { key: "eventos", label: "Plantillas", module: "eventos", tier: "subofficer" },
    {
      key: "historial",
      label: "Eventos",
      module: "eventos",
      tier: "subofficer",
    },
  ],
};

function tabLabel(tab: HubTab): string {
  if (tab === "home") {
    return "Home";
  }

  if (tab === "dashboard") {
    return "Dashboard";
  }

  if (tab === "comunicados") {
    return "Comunicados";
  }

  if (tab === "raids") {
    return "Raids";
  }

  if (tab === "eventos") {
    return "Eventos";
  }

  if (tab === "karuta") {
    return "Karuta";
  }

  if (tab === "torneos") {
    return "Torneos";
  }

  if (tab === "perfil") {
    return "Perfil";
  }

  return "Admin";
}

// Título de la cabecera del módulo: el de la subsección actual, para que
// coincida con dónde estás parado (Roster, Logs de Raid, Raras, Colecciones…).
function currentSectionTitle(
  tab: HubTab,
  section: string,
  fallback: string,
): string {
  if (tab === "raids") {
    return section === "roster"
      ? "Roster"
      : section === "logs"
        ? "Logs de Raid"
        : fallback;
  }
  return (
    TAB_SECTIONS[tab]?.find((entry) => entry.key === section)?.label ?? fallback
  );
}

function panelTitle(tab: HubTab): string {
  if (tab === "home") {
    return "Home";
  }

  if (tab === "dashboard") {
    return "Dashboard";
  }

  if (tab === "comunicados") {
    return "Comunicados";
  }

  if (tab === "raids") {
    return "Raids";
  }

  if (tab === "eventos") {
    return "Eventos";
  }

  if (tab === "karuta") {
    return "Karuta";
  }

  if (tab === "torneos") {
    return "Torneos";
  }

  if (tab === "perfil") {
    return "Perfil";
  }

  return "Panel de Admin";
}

function ServerStats({
  status,
  loading,
}: {
  status: GuildWidgetStatus | null;
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="stats-grid">
        <div className="stat-tile">
          <span className="label">Estado</span>
          <strong>Cargando...</strong>
        </div>
      </div>
    );
  }

  const connected = status?.presenceCount != null ? status.presenceCount : null;
  const totalMembers = status?.memberCount ?? null;
  const boosts = status?.boostCount ?? null;

  return (
    <div className="stats-grid">
      <div className="stat-tile stat-tile-online">
        <span className="label">Conectados</span>
        <strong className="stat-online">
          {connected ?? "—"}
          <span className="online-dots" aria-hidden="true">
            <span className="online-dot" />
            <span className="online-dot" />
            <span className="online-dot" />
          </span>
        </strong>
      </div>
      <div className="stat-tile">
        <span className="label">Miembros totales</span>
        <strong>{totalMembers ?? "—"}</strong>
      </div>
      <div className="stat-tile stat-tile-boost">
        <span className="label">Boosts de Nitro</span>
        <strong className="stat-boost">
          <span className="boost-gem" aria-hidden="true">
            <Diamond weight="fill" />
          </span>
          {boosts ?? "—"}
        </strong>
      </div>
    </div>
  );
}

type ConfirmDialog = {
  kind: "danger" | "default";
  message: string;
  onConfirm: () => void;
  title: string;
};

function ConfirmModal({
  dialog,
  onClose,
}: {
  dialog: ConfirmDialog;
  onClose: () => void;
}) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <h4>{dialog.title}</h4>
        <p className="confirm-message">{dialog.message}</p>
        <div className="form-actions">
          <button
            className="ghost-button cancel-button"
            onClick={onClose}
            type="button"
          >
            Cancelar
          </button>
          <button
            className={
              dialog.kind === "danger" ? "danger-button" : "primary-button"
            }
            onClick={() => {
              onClose();
              dialog.onConfirm();
            }}
            type="button"
          >
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
}

// Permisos que ofrece la tarjeta Roles: los que se usan de verdad (los ~50 de
// Discord no se entienden). OJO: al EDITAR un rol los bits que no están en esta
// lista se conservan, porque el formulario trabaja sobre el bitfield completo
// del rol y solo toca los permisos visibles.
const ROLE_PERMISSION_GROUPS: Array<{
  label: string;
  permissions: Array<{ bit: bigint; label: string }>;
}> = [
  {
    label: "General",
    permissions: [
      { bit: 1n << 3n, label: "Administrador (todo)" },
      { bit: 1n << 5n, label: "Gestionar el servidor" },
      { bit: 1n << 28n, label: "Gestionar roles" },
      { bit: 1n << 4n, label: "Gestionar canales" },
      { bit: 1n << 27n, label: "Gestionar apodos" },
      { bit: 1n << 29n, label: "Gestionar webhooks" },
      { bit: 1n << 33n, label: "Gestionar eventos" },
      { bit: 1n << 7n, label: "Ver la auditoría" },
      { bit: 1n << 0n, label: "Crear invitaciones" },
    ],
  },
  {
    label: "Miembros",
    permissions: [
      { bit: 1n << 1n, label: "Expulsar" },
      { bit: 1n << 2n, label: "Banear" },
      { bit: 1n << 40n, label: "Silenciar (timeout)" },
      { bit: 1n << 26n, label: "Cambiar su apodo" },
    ],
  },
  {
    label: "Mensajes",
    permissions: [
      { bit: 1n << 10n, label: "Ver canales" },
      { bit: 1n << 11n, label: "Escribir" },
      { bit: 1n << 6n, label: "Reaccionar" },
      { bit: 1n << 14n, label: "Insertar enlaces" },
      { bit: 1n << 15n, label: "Adjuntar archivos" },
      { bit: 1n << 16n, label: "Leer el historial" },
      { bit: 1n << 13n, label: "Gestionar mensajes" },
      { bit: 1n << 18n, label: "Emojis externos" },
      { bit: 1n << 31n, label: "Usar comandos" },
      { bit: 1n << 17n, label: "Mencionar @everyone" },
    ],
  },
  {
    label: "Voz",
    permissions: [
      { bit: 1n << 20n, label: "Conectarse" },
      { bit: 1n << 21n, label: "Hablar" },
      { bit: 1n << 9n, label: "Transmitir" },
      { bit: 1n << 8n, label: "Voz prioritaria" },
      { bit: 1n << 22n, label: "Silenciar a otros" },
      { bit: 1n << 23n, label: "Ensordecer a otros" },
      { bit: 1n << 24n, label: "Mover a otros" },
    ],
  },
];

function hexFromRoleColor(color?: number): string {
  return `#${((color ?? 0) & 0xffffff).toString(16).padStart(6, "0")}`;
}

// ── Roles del servidor (Admin → Roles) ───────────────────────────────
// Discord no deja duplicar un rol ni guardar plantillas: crear uno es tedioso
// (permisos uno por uno, color, posición). El hub lo hace por API con el bot.
function RolesCard({
  guildId,
  onConfirm,
  pushToast,
}: {
  guildId: string;
  onConfirm: (dialog: ConfirmDialog) => void;
  pushToast: (message: string, tone: "error" | "success") => void;
}) {
  const blankForm = {
    color: "#6aa8ff",
    hoist: false,
    mentionable: false,
    name: "",
    permissions: 0n,
  };
  const [roles, setRoles] = useState<GuildRoleDetail[]>([]);
  const [botTopPosition, setBotTopPosition] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [compareRoleId, setCompareRoleId] = useState("");
  const [form, setForm] = useState(blankForm);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getGuildRolesDetailed(guildId)
      .then((rolesResponse) => {
        if (cancelled) {
          return;
        }
        setRoles(rolesResponse.roles);
        setBotTopPosition(rolesResponse.botTopPosition);
      })
      .catch(() => {
        if (!cancelled) {
          pushToast("No se pudieron cargar los roles.", "error");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [guildId, pushToast]);

  async function reloadRoles(): Promise<void> {
    const response = await getGuildRolesDetailed(guildId);
    setRoles(response.roles);
    setBotTopPosition(response.botTopPosition);
  }

  function resetForm(): void {
    setEditingId(null);
    setForm(blankForm);
  }

  // Trae a un rol al formulario. `mode: "edit"` lo edita; `mode: "copy"` arma
  // una copia nueva (nombre + " (copia)") que se deja debajo del original.
  function loadRole(role: GuildRoleDetail, mode: "copy" | "edit"): void {
    setEditingId(mode === "edit" ? role.id : null);
    setForm({
      color: hexFromRoleColor(role.color),
      hoist: role.hoist,
      mentionable: role.mentionable,
      name: mode === "copy" ? `${role.name} (copia)` : role.name,
      permissions: BigInt(role.permissions || "0"),
    });
  }

  async function saveRole(): Promise<void> {
    const name = form.name.trim();
    if (!name) {
      pushToast("Falta el nombre del rol.", "error");
      return;
    }
    const payload = {
      color: form.color,
      hoist: form.hoist,
      mentionable: form.mentionable,
      name,
      // Se manda el bitfield completo: los permisos que la tarjeta no muestra
      // quedan como estaban (no se pierden al editar).
      permissions: form.permissions.toString(),
    };
    setSaving(true);
    try {
      if (editingId) {
        const result = await updateGuildRole(guildId, editingId, payload);
        pushToast("Rol actualizado.", "success");
        if (result.positionError) {
          pushToast(result.positionError, "error");
        }
      } else {
        const result = await createGuildRole(guildId, payload);
        pushToast("Rol creado.", "success");
        if (result.positionError) {
          pushToast(result.positionError, "error");
        }
      }
      resetForm();
      await reloadRoles();
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "No se pudo guardar el rol.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeRole(role: GuildRoleDetail): Promise<void> {
    onConfirm({
      kind: "danger",
      message: `Se va a borrar el rol "${role.name}" de Discord. Los miembros que lo tengan lo pierden y los permisos que da en canales se van con él.`,
      onConfirm: () => {
        void (async () => {
          try {
            await deleteGuildRole(guildId, role.id);
            if (editingId === role.id) {
              resetForm();
            }
            pushToast("Rol eliminado.", "success");
            await reloadRoles();
          } catch (error) {
            pushToast(
              error instanceof Error
                ? error.message
                : "No se pudo borrar el rol.",
              "error",
            );
          }
        })();
      },
      title: "Eliminar rol",
    });
  }

  const editable = (role: GuildRoleDetail): boolean =>
    !role.managed && (botTopPosition === 0 || role.position < botTopPosition);
  const compareRole = roles.find((role) => role.id === compareRoleId);

  return (
    <details open className="admin-card admin-card-acc admin-card--admin">
      <summary className="admin-card-header admin-acc-header">
        <div>
          <h3>
            Roles <span className="admin-tier-badge tier-admin">Admin</span>
          </h3>
        </div>
        <span className="admin-acc-chevron" aria-hidden="true">
          ▸
        </span>
      </summary>
      <div className="admin-card-body">
        {loading ? (
          <p className="admin-card-loading">Cargando roles…</p>
        ) : (
          <>
            <section className="admin-group">
              <span className="admin-group-head">
                <PencilSimple weight="fill" aria-hidden="true" />
                Editor de rol
              </span>
              <div className="role-editor">
              <div className="role-editor-head">
                <strong>
                  {editingId
                    ? `Editar ${roles.find((role) => role.id === editingId)?.name ?? "rol"}`
                    : "Nuevo rol"}
                </strong>
                {editingId || form.name ? (
                  <button
                    className="ghost-button small"
                    onClick={resetForm}
                    type="button"
                  >
                    Limpiar
                  </button>
                ) : null}
              </div>
              <div className="form-grid">
                <label>
                  <input
                    className="input"
                    maxLength={100}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                    placeholder="Nombre del rol"
                    value={form.name}
                  />
                </label>
                <label>
                  <span>Color</span>
                  <ColorControl
                    label="Color del rol"
                    onChange={(color) =>
                      setForm((current) => ({ ...current, color }))
                    }
                    value={form.color}
                  />
                </label>
              </div>
              <div className="role-controls-row">
                {roles.length > 0 ? (
                  <div className="role-compare-toolbar">
                    <label htmlFor="role-permission-compare">
                      Comparar permisos
                    </label>
                    <select
                      className="select"
                      id="role-permission-compare"
                      onChange={(event) => setCompareRoleId(event.target.value)}
                      value={compareRoleId}
                    >
                      <option value="">Seleccionar otro rol</option>
                      {roles
                        .filter((role) => role.id !== editingId)
                        .map((role) => (
                          <option key={role.id} value={role.id}>
                            {role.name}
                          </option>
                        ))}
                    </select>
                  </div>
                ) : null}
              </div>
              <div className="role-permissions">
                <div className="role-permission-group">
                  <span className="role-permission-group-title">Opciones</span>
                  <div className="role-permission-list">
                    <label className="role-permission-check">
                      <input
                        checked={form.hoist}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            hoist: event.target.checked,
                          }))
                        }
                        type="checkbox"
                      />
                      <span>Mostrar aparte</span>
                    </label>
                    <label className="role-permission-check">
                      <input
                        checked={form.mentionable}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            mentionable: event.target.checked,
                          }))
                        }
                        type="checkbox"
                      />
                      <span>Se puede mencionar</span>
                    </label>
                  </div>
                </div>
                {ROLE_PERMISSION_GROUPS.map((group) => (
                  <div className="role-permission-group" key={group.label}>
                    <span className="role-permission-group-title">
                      {group.label}
                    </span>
                    <div className="role-permission-list">
                      {group.permissions.map((permission) => {
                        const checked =
                          (form.permissions & permission.bit) !== 0n;
                        return (
                          <label
                            className="role-permission-check"
                            key={permission.label}
                          >
                            <input
                              checked={checked}
                              onChange={() =>
                                setForm((current) => ({
                                  ...current,
                                  permissions: checked
                                    ? current.permissions & ~permission.bit
                                    : current.permissions | permission.bit,
                                }))
                              }
                              type="checkbox"
                            />
                            <span>{permission.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              {compareRole ? (
                <div className="role-permission-compare">
                  <div className="role-compare-apply-row">
                    <button
                      aria-label={`Aplicar ${compareRole.name} al nuevo rol`}
                      className="role-compare-apply"
                      onClick={() =>
                        setForm({
                          color: hexFromRoleColor(compareRole.color),
                          hoist: compareRole.hoist,
                          mentionable: compareRole.mentionable,
                          name: compareRole.name,
                          permissions: BigInt(compareRole.permissions || "0"),
                        })
                      }
                      title="Copiar nombre, color, opciones y permisos al nuevo rol"
                      type="button"
                    >
                      <span>{form.name.trim() || "Nuevo rol"}</span>
                      <span
                        aria-hidden="true"
                        className="role-compare-apply-arrow"
                      >
                        ←
                      </span>
                      <strong>{compareRole.name}</strong>
                    </button>
                  </div>
                  <div className="role-permission-compare-columns">
                    <div className="role-permission-compare-column">
                      <strong>{form.name.trim() || "Nuevo rol"}</strong>
                      <span className="role-compare-color-line">
                        <i
                          className="role-compare-color"
                          style={{ backgroundColor: form.color }}
                        />
                        {form.color}
                      </span>
                      <span className="role-permission-compare-group">
                        Opciones
                      </span>
                      <span
                        className={`role-permission-compare-item${form.hoist ? " enabled" : ""}`}
                      >
                        <span aria-hidden="true">{form.hoist ? "✓" : "·"}</span>
                        Mostrar aparte
                      </span>
                      <span
                        className={`role-permission-compare-item${form.mentionable ? " enabled" : ""}`}
                      >
                        <span aria-hidden="true">
                          {form.mentionable ? "✓" : "·"}
                        </span>
                        Se puede mencionar
                      </span>
                      {ROLE_PERMISSION_GROUPS.map((group) => (
                        <div key={group.label}>
                          <span className="role-permission-compare-group">
                            {group.label}
                          </span>
                          {group.permissions.map((permission) => (
                            <span
                              className={`role-permission-compare-item${(form.permissions & permission.bit) !== 0n ? " enabled" : ""}`}
                              key={permission.label}
                            >
                              <span aria-hidden="true">
                                {(form.permissions & permission.bit) !== 0n
                                  ? "✓"
                                  : "·"}
                              </span>
                              {permission.label}
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                    <div className="role-permission-compare-column">
                      <strong>{compareRole.name}</strong>
                      <span className="role-compare-color-line">
                        <i
                          className="role-compare-color"
                          style={{
                            backgroundColor: hexFromRoleColor(
                              compareRole.color,
                            ),
                          }}
                        />
                        {hexFromRoleColor(compareRole.color)}
                      </span>
                      <span className="role-permission-compare-group">
                        Opciones
                      </span>
                      <span
                        className={`role-permission-compare-item${compareRole.hoist ? " enabled" : ""}`}
                      >
                        <span aria-hidden="true">
                          {compareRole.hoist ? "✓" : "·"}
                        </span>
                        Mostrar aparte
                      </span>
                      <span
                        className={`role-permission-compare-item${compareRole.mentionable ? " enabled" : ""}`}
                      >
                        <span aria-hidden="true">
                          {compareRole.mentionable ? "✓" : "·"}
                        </span>
                        Se puede mencionar
                      </span>
                      {ROLE_PERMISSION_GROUPS.map((group) => (
                        <div key={group.label}>
                          <span className="role-permission-compare-group">
                            {group.label}
                          </span>
                          {group.permissions.map((permission) => {
                            const comparePermissions = BigInt(
                              compareRole.permissions || "0",
                            );
                            const enabled =
                              (comparePermissions & permission.bit) !== 0n;
                            return (
                              <span
                                className={`role-permission-compare-item${enabled ? " enabled" : ""}`}
                                key={permission.label}
                              >
                                <span aria-hidden="true">
                                  {enabled ? "✓" : "·"}
                                </span>
                                {permission.label}
                              </span>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
              <div className="role-editor-actions">
                <button
                  className="primary-button"
                  disabled={saving}
                  onClick={() => void saveRole()}
                  type="button"
                >
                  {saving
                    ? "Guardando…"
                    : editingId
                      ? "Guardar cambios"
                      : "Crear rol"}
                </button>
              </div>
            </div>

            <details className="admin-sub role-list-panel">
              <summary className="role-list-summary">
                <span>Roles del servidor</span>
                <span className="role-list-summary-meta">
                  {roles.length} roles <span aria-hidden="true">▸</span>
                </span>
              </summary>
              <div className="role-list">
                {roles.map((role) => (
                  <div className="role-row" key={role.id}>
                    <span
                      className="role-color-dot"
                      style={{
                        background: role.secondaryColor
                          ? `linear-gradient(90deg, ${hexFromRoleColor(role.color)}, ${hexFromRoleColor(role.secondaryColor)})`
                          : hexFromRoleColor(role.color),
                      }}
                    />
                    <span className="role-row-name">{role.name}</span>
                    <span className="role-row-meta">
                      {role.unicodeEmoji ? `${role.unicodeEmoji} · ` : ""}
                      posición {role.position}
                      {role.hoist ? " · aparte" : ""}
                      {role.mentionable ? " · mencionable" : ""}
                      {role.managed ? " · bot" : ""}
                    </span>
                    <span className="role-row-actions">
                      <button
                        className="ghost-button small"
                        onClick={() => loadRole(role, "copy")}
                        title="Crear una copia con el mismo color y permisos"
                        type="button"
                      >
                        Duplicar
                      </button>
                      <button
                        className="ghost-button small"
                        disabled={!editable(role)}
                        onClick={() => loadRole(role, "edit")}
                        title={
                          editable(role)
                            ? "Editar nombre, color y permisos"
                            : "Discord no deja tocar este rol"
                        }
                        type="button"
                      >
                        Editar
                      </button>
                      <button
                        className="ghost-button small"
                        disabled={!editable(role)}
                        onClick={() => void removeRole(role)}
                        title={
                          editable(role)
                            ? "Eliminar el rol"
                            : "Discord no deja borrar este rol"
                        }
                        type="button"
                      >
                        🗑️
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </details>
            </section>
          </>
        )}
      </div>
    </details>
  );
}

// Etiqueta de cada puesto del podio. El color del puesto lo pone el CSS
// (`.podium-place-N`).
const PODIUM_LABELS = ["1ro", "2do", "3ro", "4to", "5to"];

// Cada cuánto se refresca solo el dashboard. El endpoint de conectados pega
// tres veces contra Discord, así que el intervalo no puede ser corto.
const DASHBOARD_REFRESH_MS = 60_000;
// Los juegos salen de la base y son baratos, así que se refrescan más seguido
// que el estado del widget: el bot manda las presencias cada minuto y así el
// carrusel las sigue de cerca.
const GAMES_REFRESH_MS = 30_000;

// El carrusel de juegos es un marquee, igual que el de la landing: el track se
// repite y se traslada la mitad de su ancho, así el bucle no tiene costura. Dos
// cuidados, porque si no el bucle da un salto chico en cada vuelta:
//   1. las repeticiones van de a pares, para que la mitad del track sea una
//      repetición exacta de la otra mitad (con una cantidad impar la mitad corta
//      una copia al medio y no coinciden);
//   2. la separación entre tarjetas es margen y no `gap` (ver styles.css): con
//      `gap` el ancho de la mitad queda 7px corto y se nota el salto.
// Se apunta a ~24 tarjetas para que la mitad del track (≥1656px) sea más ancha
// que la fila visible (~1224px), que es la condición para que el bucle no deje
// un hueco a la derecha.
const GAME_MARQUEE_TARGET_TILES = 24;
// Velocidad de crucero del carrusel, en px/s.
const GAME_MARQUEE_SPEED = 43;

// Cuántos juegos se marcan como "más jugados" en el carrusel (la llama con la
// cantidad de jugadores). El ranking lo hace el API por jugadores distintos en
// la ventana consultada, así que acá solo se cortan los primeros. El tope es
// alto a propósito: si la guild juega diez cosas, las diez se marcan. Se exigen
// al menos 2 jugadores: con uno solo no hay nada que distinguir (y el respaldo
// sin actividad registrada viene con todo en cero, o sea sin distintivo).
const GAME_HOT_COUNT = 10;
const GAME_HOT_MIN_PLAYERS = 2;

// Lo último que se vio del carrusel, guardado en la sesión del navegador (por
// guild). Al recargar, las portadas aparecen de una —y el refresco va detrás,
// igual que los boosters— en vez de mostrar las tarjetas de carga un instante.
// Vive en `sessionStorage`: dura lo que la pestaña, así que nunca se muestra algo
// viejo de una sesión anterior.
const GAMES_CACHE_KEY = "bonafide-games";

function readGamesCache(guildId: string): GuildGameActivityResponse | null {
  try {
    const raw = sessionStorage.getItem(`${GAMES_CACHE_KEY}:${guildId}`);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as GuildGameActivityResponse;
    return Array.isArray(parsed?.games) ? parsed : null;
  } catch {
    // Modo privado o algo raro guardado: sin caché, se carga normal.
    return null;
  }
}

function writeGamesCache(
  guildId: string,
  activity: GuildGameActivityResponse,
): void {
  try {
    sessionStorage.setItem(
      `${GAMES_CACHE_KEY}:${guildId}`,
      JSON.stringify(activity),
    );
  } catch {
    // Cuota llena: el carrusel funciona igual, solo que sin caché.
  }
}

// Guía de comandos de Karuta con el prefijo del server ("k" + comando). El
// comando se muestra con su sintaxis y el nombre largo va como alias en la
// descripción, para que el buscador lo encuentre. Las variantes que cambian el
// alcance (quemar una carta, un tag, en masa) van como filas propias: en una
// sola fila con "<filtros>" no se entiende qué escribir. Sale del listado
// oficial de Karuta más lo que se usa en el canal (kb t:tag, kmb t:tag,
// kgifts, kevent).
const KARUTA_COMMAND_GROUPS: Array<{
  title: string;
  commands: Array<{ command: string; description: string }>;
}> = [
  {
    title: "Diario y cooldowns",
    commands: [
      {
        command: "kd",
        description:
          "Larga 3 cartas en el canal para que las agarre quien reaccione (alias kdrop)",
      },
      {
        command: "kdaily",
        description: "Recompensa diaria en gold, una vez cada 23.5 horas",
      },
      {
        command: "kvote",
        description:
          "Link para votar por Karuta: 1 ticket por voto, dos votos al día separados por 12 h",
      },
      {
        command: "kcd [user]",
        description:
          "Cuándo se puede volver a agarrar (grab) y a largar (drop), tuyo o de otro usuario (alias ktimers)",
      },
      {
        command: "krm [acción]",
        description:
          "Prende o apaga los recordatorios por MD de una acción: daily, vote, drop, grab, work, visit. Sin acción muestra cuáles tenés (alias kreminders)",
      },
    ],
  },
  {
    title: "Colección",
    commands: [
      {
        command: "kc [user] [filtros]",
        description:
          "Ver una colección: la tuya o la de otro usuario. Con filtro muestra sólo esas cartas: kc t:venta (alias kcollection)",
      },
      {
        command: "kv [código]",
        description:
          "Ver una carta por su código: dueño, estrellas, print, edición y serie (alias kview)",
      },
      {
        command: "kci [código]",
        description:
          "Ficha completa de una carta: quién la dropeó y quién la agarró, cuándo, en qué server y en qué estado (alias kcardinfo)",
      },
      {
        command: "klu [personaje]",
        description:
          "Buscar un personaje: serie, cuántas wishlists lo tienen, cuántas cartas circulan y su claim rate (alias klookup)",
      },
      {
        command: "ktl [user]",
        description: "Los tags que tiene un usuario (alias ktags)",
      },
      {
        command: "kinv [user]",
        description: "Inventario de ítems de un usuario (alias kitems, kinventory)",
      },
      {
        command: "kbi [user]",
        description: "Bits del usuario (alias kbits)",
      },
      {
        command: "kdyes [user]",
        description: "Tintes que tiene un usuario (alias kdc)",
      },
      {
        command: "ksheet [user]",
        description:
          "Exporta la colección a una planilla .xlsx (alias kspreadsheet)",
      },
    ],
  },
  {
    title: "Wishlist",
    commands: [
      {
        command: "kwl [user]",
        description: "Ver la wishlist: la tuya o la de otro usuario (alias kwishlist)",
      },
      {
        command: "kwa <personaje>",
        description:
          "Agrega el personaje a tu wishlist: te mencionan cuando sale en una carta (alias kwishadd)",
      },
      {
        command: "kwr <personaje>",
        description: "Saca un personaje de tu wishlist (alias kwishremove)",
      },
      {
        command: "kww",
        description:
          "Pone este canal a avisar cuando sale algo de tu wishlist (alias kwishwatch)",
      },
      {
        command: "kwu",
        description:
          "Comprar un slot más de wishlist, hasta 40 extra; cada uno sale más caro (alias kwishupgrade)",
      },
    ],
  },
  {
    title: "Quemar cartas",
    commands: [
      {
        command: "kb <código>",
        description:
          "Quema UNA carta por su código y te da gold y dust según sus estrellas (alias kburn)",
      },
      {
        command: "kb t:<tag>",
        description:
          "Quema todas las cartas que tengan ese tag, de una: kb t:venta",
      },
      {
        command: "kmb t:<tag>",
        description:
          "Quema en masa las cartas de un tag: kmb t:venta (alias kmultiburn)",
      },
    ],
  },
  {
    title: "Cartas e ítems",
    commands: [
      {
        command: "kg <user> <código>",
        description:
          "Regalarle una carta a otro usuario: usuario + código de la carta (alias kgive)",
      },
      {
        command: "ktrade <user> <tu carta> <su carta>",
        description:
          "Tradear una carta por otra: usuario, tu código y el que querés; una carta por vez",
      },
      {
        command: "kmt <user>",
        description:
          "Abre una trade múltiple con ese usuario: cartas, ítems o tintes (alias kmultitrade)",
      },
      {
        command: "ku <código>",
        description:
          "Usar un ítem de tu inventario: pasás el código del ítem (alias kuse)",
      },
      {
        command: "kdye <carta> <tinte>",
        description:
          "Aplicar un tinte a una carta en estado mint: código de la carta + código del tinte",
      },
      {
        command: "kdr <tinte> [cantidad]",
        description: "Recargar las cargas de un tinte (alias krefill)",
      },
    ],
  },
  {
    title: "Tags",
    commands: [
      {
        command: "kt <tag> [código]",
        description:
          "Taguea la última carta que agarraste; si pasás códigos, taguea esas (alias ktag)",
      },
      {
        command: "kut [código]",
        description: "Le saca el tag a una carta (alias kuntag)",
      },
      {
        command: "kta <nombre> <emoji>",
        description:
          "Crea un tag con su emoji; el emoji no puede ser uno del server (alias ktagcreate)",
      },
      {
        command: "ktd <nombre>",
        description:
          "Borra un tag y se lo saca a todas tus cartas (alias ktagdelete)",
      },
      {
        command: "t:<tag>",
        description:
          "Filtro por tag para ver o quemar: kc t:venta (ver), kb t:venta (quemar), kmb t:venta (en masa)",
      },
    ],
  },
  {
    title: "Tiendas y economía",
    commands: [
      {
        command: "kshop",
        description: "Tienda de ítems estándar (alias kitemshop)",
      },
      { command: "kgs", description: "Tienda de gemas (alias kgemshop)" },
      {
        command: "kts",
        description: "Tienda de tickets, que se pagan con los de votar (alias kticketshop)",
      },
      {
        command: "kfs",
        description: "Tienda de marcos para las cartas (alias kframeshop)",
      },
      {
        command: "kbuy <código>",
        description: "Comprar un ítem de una tienda: pasás su código (alias kpurchase)",
      },
      {
        command: "kbm",
        description: "Ver lo que hay en el Mercado Negro (alias kblackmarket)",
      },
      { command: "kbid", description: "Ofertar por un ítem del Mercado Negro" },
      {
        command: "kchest",
        description:
          "Cofre del servidor: cuál es la meta y cuánto falta (alias kchestview)",
      },
      { command: "kchestgive", description: "Aportar gemas al cofre del servidor" },
      { command: "kgems", description: "Comprar gemas en la web de Karuta" },
    ],
  },
  {
    title: "Trabajo y nodos",
    commands: [
      {
        command: "kjb [user]",
        description: "Ver el tablero de trabajos (alias kjobboard)",
      },
      {
        command: "kjw <slot> [código]",
        description:
          "Pone una carta en un slot de trabajo; sin código lo vacía (alias kjobworker)",
      },
      {
        command: "kjn <slot> <nodo>",
        description: "Manda un slot del tablero a un nodo (alias kjobnode)",
      },
      { command: "kn", description: "Ver todos los nodos (alias knodes)" },
      {
        command: "kw",
        description: "Poner a trabajar los workers del tablero (alias kwork)",
      },
      {
        command: "kwi [código]",
        description: "Estadísticas de worker de una carta (alias kworkerinfo)",
      },
      { command: "kni <nodo>", description: "Detalle de un nodo (alias knodeinfo)" },
    ],
  },
  {
    title: "Clanes",
    commands: [
      { command: "kcv [user]", description: "Ver el clan de un usuario (alias kclanview)" },
      {
        command: "kcs <user>",
        description: "Jurarte seguidor de alguien y entrar a su clan (alias kclanswear)",
      },
      {
        command: "kcb [user]",
        description:
          "Romper la lealtad con tu maestro, o con un seguidor tuyo (alias kclanbreak)",
      },
      {
        command: "kna <nodo> <poder>",
        description: "Atacar un nodo con el poder de tus seguidores (alias knodeattack)",
      },
      {
        command: "knd <nodo> <poder>",
        description: "Defender un nodo con el poder de tus seguidores (alias knodedefend)",
      },
      {
        command: "knt <nodo> <tasa>",
        description:
          "Fijar el impuesto del nodo que controla tu clan, entre 0% y 100% (alias knodetax)",
      },
      {
        command: "kct",
        description: "Cobrar el impuesto de bits que te deben los nodos (alias kclaimtax)",
      },
    ],
  },
  {
    title: "Eventos",
    commands: [
      { command: "kgifts", description: "Abrir los regalos que te dejó el evento" },
      { command: "kevent", description: "Ver el evento activo y sus tareas" },
    ],
  },
  {
    title: "Info",
    commands: [
      {
        command: "kui [user]",
        description:
          "Perfil de Karuta: estadísticas y efectos activos (alias kuserinfo)",
      },
      { command: "ksi [server]", description: "Datos del servidor (alias kserverinfo)" },
      {
        command: "khelp [comando]",
        description:
          "La lista de comandos de Karuta; con un comando, su detalle (ej. khelp kd)",
      },
      { command: "kinvite", description: "Link para invitar a Karuta a otro server" },
      {
        command: "ksupport",
        description: "Link al server oficial de Karuta (alias kserver)",
      },
    ],
  },
  {
    title: "Configuración del servidor",
    commands: [
      {
        command: "kset",
        description: "Fijar el canal actual como el de drops (sólo staff)",
      },
      {
        command: "kprefix",
        description:
          "Cambiar el prefijo de Karuta; sin nada vuelve a k! (sólo staff)",
      },
      {
        command: "kchestset",
        description: "Fijar el ítem meta del cofre del servidor (sólo staff)",
      },
      {
        command: "kantisnipe [segundos]",
        description:
          "Gracia de 0 a 10 segundos antes de validar los grabs; 0 la apaga (sólo staff)",
      },
    ],
  },
];

// ── Historial de eventos en calendario (Admin → Eventos) ────────────
// Dos vistas del historial: el mes entero (una tarjetita por evento en su día,
// con el acento del tipo) y el detalle de un día. El buscador sirve para las dos:
// en el mes ofrece saltar a los meses con coincidencias y en el día, a los días.

// Tarjetas que entran en un día antes de plegar el resto en "+N más".
const EVENT_MONTH_MAX_CARDS = 3;
// La semana arranca el lunes, como el almanaque del formulario de eventos.
const EVENT_MONTH_WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
// Los mismos días, completos, para el título de la vista de un día.
const EVENT_WEEKDAYS_LONG = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];

type EventMonthCell = {
  date: Date;
  day: number;
  events: HubEvent[];
  inMonth: boolean;
  isToday: boolean;
  key: string;
};

// Celdas del mes: desde el lunes de la semana del día 1 hasta el domingo de la
// semana del último día, así la grilla siempre es rectangular.
function buildEventMonthCells(
  monthKey: string,
  byDay: Map<string, HubEvent[]>,
): EventMonthCell[] {
  const [year, month] = monthKey.split("-").map(Number);
  const first = new Date(year, month - 1, 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const totalCells = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;
  const todayKey = localDayKey(new Date());

  return Array.from({ length: totalCells }, (_, index) => {
    const date = new Date(year, month - 1, 1 - mondayOffset + index);
    const key = localDayKey(date);
    return {
      date,
      day: date.getDate(),
      events: byDay.get(key) ?? [],
      inMonth: date.getMonth() === month - 1,
      isToday: key === todayKey,
      key,
    };
  });
}

// Mes con eventos más cercano al que se está mirando: es el que se muestra solo
// cuando el mes en pantalla no tiene nada.
function nearestMonthKey(fromKey: string, monthKeys: string[]): string {
  const distance = (key: string): number => {
    const [fromYear, fromMonth] = fromKey.split("-").map(Number);
    const [year, month] = key.split("-").map(Number);
    return Math.abs((year - fromYear) * 12 + (month - fromMonth));
  };
  return (
    [...monthKeys].sort(
      (left, right) =>
        distance(left) - distance(right) || right.localeCompare(left),
    )[0] ?? fromKey
  );
}

// Fecha local de una clave de día (YYYY-MM-DD): con `new Date(key)` la fecha se
// leería en UTC y acá todo se muestra en hora local.
function dateFromDayKey(key: string): Date | null {
  const [year, month, day] = key.split("-").map(Number);
  if (!year || !month || !day) {
    return null;
  }
  return new Date(year, month - 1, day);
}

// Día con eventos más cercano al que se está mirando, con el mismo criterio que
// los meses: se usa cuando el día en pantalla no tiene nada.
function nearestDayKey(fromKey: string, dayKeys: string[]): string {
  const distance = (key: string): number => {
    const other = dateFromDayKey(key);
    const from = dateFromDayKey(fromKey);
    if (!other || !from) {
      return Number.MAX_SAFE_INTEGER;
    }
    return Math.abs(other.getTime() - from.getTime());
  };
  return (
    [...dayKeys].sort(
      (left, right) =>
        distance(left) - distance(right) || right.localeCompare(left),
    )[0] ?? fromKey
  );
}

function shiftDayKey(key: string, delta: number): string {
  const date = dateFromDayKey(key);
  if (!date) {
    return key;
  }
  return localDayKey(
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta),
  );
}

// "9 de octubre de 2026": la fecha larga sin el día de la semana (es la que
// entra en una frase).
function longDateLabel(key: string): string {
  const date = dateFromDayKey(key);
  if (!date) {
    return key;
  }
  return `${date.getDate()} de ${
    MONTH_LABELS[date.getMonth()] ?? ""
  } de ${date.getFullYear()}`;
}

// "Jueves 9 de octubre de 2026": el título de la vista de un día. El día de la
// semana va capitalizado a mano porque el título del mes usa
// `text-transform: capitalize`, que acá daría "9 De Octubre De 2026".
function dayKeyLabel(key: string): string {
  const date = dateFromDayKey(key);
  if (!date) {
    return key;
  }
  const weekday = EVENT_WEEKDAYS_LONG[date.getDay()] ?? "";
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${longDateLabel(
    key,
  )}`;
}

// "Jue 09/10/2026": el chip para saltar a un día con coincidencias.
function dayJumpLabel(key: string): string {
  const date = dateFromDayKey(key);
  if (!date) {
    return key;
  }
  return `${EVENT_MONTH_WEEKDAYS[(date.getDay() + 6) % 7]} ${formatDate24(
    date,
  )}`;
}

function EventHistoryCalendar({
  events,
  onOpen,
  onSearchChange,
  search,
}: {
  events: HubEvent[];
  onOpen: (event: HubEvent) => void;
  onSearchChange: (value: string) => void;
  search: string;
}) {
  const [dayKey, setDayKey] = useState(() => localDayKey(new Date()));
  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  const [monthKey, setMonthKey] = useState(() => monthKeyOf(new Date()));
  const [view, setView] = useState<"day" | "month">("month");
  const searching = search.trim().length > 0;
  const inDayView = view === "day";

  // Una sola pasada por los eventos: el día de cada uno (para la grilla) y
  // cuántos hay por mes (para el salto rápido y el salto automático).
  const { byDay, monthCounts } = useMemo(() => {
    const days = new Map<string, HubEvent[]>();
    const months = new Map<string, number>();
    for (const event of events) {
      const dayKey = localDayKey(event.startsAt);
      days.set(dayKey, [...(days.get(dayKey) ?? []), event]);
      const key = dayKey.slice(0, 7);
      months.set(key, (months.get(key) ?? 0) + 1);
    }
    for (const list of days.values()) {
      list.sort(
        (left, right) =>
          new Date(left.startsAt).getTime() - new Date(right.startsAt).getTime(),
      );
    }
    return { byDay: days, monthCounts: months };
  }, [events]);

  const cells = useMemo(
    () => buildEventMonthCells(monthKey, byDay),
    [byDay, monthKey],
  );
  const monthTotal = monthCounts.get(monthKey) ?? 0;
  const dayEvents = useMemo(() => byDay.get(dayKey) ?? [], [byDay, dayKey]);
  // Del más nuevo al más viejo: el orden en el que se busca en el historial.
  const monthsWithEvents = useMemo(
    () => [...monthCounts.keys()].sort().reverse(),
    [monthCounts],
  );
  const daysWithEvents = useMemo(
    () => [...byDay.keys()].sort().reverse(),
    [byDay],
  );

  // Cambiar de vista: al pasar a Día se abre en el día que se está mirando y, si
  // ese día no tiene nada, en el día con eventos más cercano (el mismo criterio
  // que el salto del mes). Volver a Mes muestra el mes de ese día.
  function openDay(nextKey: string): void {
    setExpandedDay(null);
    setDayKey(nextKey);
    setView("day");
  }

  function openMonth(): void {
    setMonthKey(dayKey.slice(0, 7));
    setView("month");
  }

  // Al abrir, si el mes de hoy no tiene nada, se muestra el mes con eventos más
  // cercano (el último raid es más útil que un mes vacío). La decisión se toma
  // UNA vez, cuando ya llegaron los eventos: si después navegás a un mes vacío
  // (o buscás algo que no está en el mes visible) te quedás donde estás, que
  // para eso están los accesos de "Meses con coincidencias".
  const autoJumped = useRef(false);
  useEffect(() => {
    if (autoJumped.current || inDayView || monthsWithEvents.length === 0) {
      return;
    }
    autoJumped.current = true;
    if (monthTotal > 0) {
      return;
    }
    setMonthKey(nearestMonthKey(monthKey, monthsWithEvents));
  }, [inDayView, monthKey, monthTotal, monthsWithEvents]);

  const monthLabel = monthKeyLabel(monthKey);
  // Los saltos del buscador cambian de unidad con la vista: meses o días.
  const jumpKeys = inDayView ? daysWithEvents : monthsWithEvents;
  const jumpCount = (key: string): number =>
    inDayView ? (byDay.get(key)?.length ?? 0) : (monthCounts.get(key) ?? 0);
  const activeKey = inDayView ? dayKey : monthKey;

  return (
    <div className="event-month">
      <div className="event-month-bar">
        <div
          aria-label="Vista del historial"
          className="event-month-views"
          role="group"
        >
          <button
            aria-pressed={!inDayView}
            className={`event-month-view${inDayView ? "" : " is-active"}`}
            onClick={openMonth}
            type="button"
          >
            Mes
          </button>
          <button
            aria-pressed={inDayView}
            className={`event-month-view${inDayView ? " is-active" : ""}`}
            onClick={() =>
              openDay(
                dayEvents.length > 0 || daysWithEvents.length === 0
                  ? dayKey
                  : nearestDayKey(dayKey, daysWithEvents),
              )
            }
            type="button"
          >
            Día
          </button>
        </div>
        <div className="event-month-nav">
          <button
            aria-label={inDayView ? "Día anterior" : "Mes anterior"}
            onClick={() =>
              inDayView
                ? setDayKey(shiftDayKey(dayKey, -1))
                : setMonthKey(shiftMonthKey(monthKey, -1))
            }
            title={inDayView ? "Día anterior" : "Mes anterior"}
            type="button"
          >
            ‹
          </button>
          <strong
            className={`event-month-title${inDayView ? " event-month-title--day" : ""}`}
          >
            {inDayView ? dayKeyLabel(dayKey) : monthLabel}
          </strong>
          <button
            aria-label={inDayView ? "Día siguiente" : "Mes siguiente"}
            onClick={() =>
              inDayView
                ? setDayKey(shiftDayKey(dayKey, 1))
                : setMonthKey(shiftMonthKey(monthKey, 1))
            }
            title={inDayView ? "Día siguiente" : "Mes siguiente"}
            type="button"
          >
            ›
          </button>
        </div>
        <input
          className="input list-search event-month-search"
          onChange={(changeEvent) => onSearchChange(changeEvent.target.value)}
          placeholder="Buscar evento…"
          type="search"
          value={search}
        />
        <div className="event-month-actions">
          {/* En la vista de un día los eventos están a la vista, uno por fila: el
              contador no agrega nada. */}
          {inDayView ? null : (
            <span className="admin-row-tag">
              {monthTotal === 1 ? "1 evento" : `${monthTotal} eventos`}
            </span>
          )}
          <button
            className="ghost-button small"
            onClick={() =>
              inDayView
                ? setDayKey(localDayKey(new Date()))
                : setMonthKey(monthKeyOf(new Date()))
            }
            type="button"
          >
            <Calendar weight="fill" aria-hidden="true" />
            {inDayView ? "Ir a hoy" : "Ir al mes actual"}
          </button>
        </div>
      </div>

      {searching && jumpKeys.length > 0 ? (
        <div className="event-month-jumps">
          <span className="event-month-jumps-label">
            {inDayView ? "Días con coincidencias:" : "Meses con coincidencias:"}
          </span>
          {jumpKeys.slice(0, 8).map((key) => (
            <button
              className={`event-month-jump${key === activeKey ? " is-active" : ""}`}
              key={key}
              onClick={() => (inDayView ? setDayKey(key) : setMonthKey(key))}
              type="button"
            >
              {inDayView ? dayJumpLabel(key) : monthKeyLabel(key)}
              <span>({jumpCount(key)})</span>
            </button>
          ))}
        </div>
      ) : null}

      {inDayView ? (
        <div className="event-day">
          {dayEvents.length === 0 ? (
            <p className="event-month-empty">
              {searching
                ? `Ningún evento coincide con la búsqueda el ${longDateLabel(
                    dayKey,
                  )}.`
                : `Sin eventos terminados el ${longDateLabel(dayKey)}.`}{" "}
              {daysWithEvents.length > 0 ? (
                <button
                  className="ghost-button small"
                  onClick={() => setDayKey(daysWithEvents[0])}
                  type="button"
                >
                  Ir al más reciente
                </button>
              ) : null}
            </p>
          ) : (
            <ul className="event-day-list">
              {dayEvents.map((event) => {
                const meta =
                  EVENT_TYPES.find((entry) => entry.key === event.type) ??
                  EVENT_TYPES[0];
                const attending = event.signups.filter(
                  (signup) => signup.status === "yes",
                ).length;
                return (
                  <li key={event.id}>
                    <button
                      className={`event-day-row event-day-row--${meta.key}`}
                      onClick={() => onOpen(event)}
                      title={`Ver el informe de ${event.title}`}
                      type="button"
                    >
                      <time className="event-day-time" dateTime={event.startsAt}>
                        {formatTime24(event.startsAt)}
                      </time>
                      <span className="event-day-title">
                        <span aria-hidden="true">{meta.emoji}</span>
                        {event.title}
                      </span>
                      <span className="event-day-counts">
                        <span className="event-count total">
                          👥 {event.signups.length}
                        </span>
                        <span className="event-count yes">✅ {attending}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <>
          <div className="event-month-weekdays" aria-hidden="true">
            {EVENT_MONTH_WEEKDAYS.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>

          <div className="event-month-grid" role="grid">
            {cells.map((cell) => {
              const expanded = expandedDay === cell.key;
              const shown = expanded
                ? cell.events
                : cell.events.slice(0, EVENT_MONTH_MAX_CARDS);
              const hidden = cell.events.length - shown.length;
              return (
                <div
                  className={`event-month-day${cell.inMonth ? "" : " is-outside"}${
                    cell.isToday ? " is-today" : ""
                  }${cell.events.length === 0 ? " is-empty" : ""}${
                    expanded ? " is-expanded" : ""
                  }`}
                  data-date={formatDate24(cell.date)}
                  key={cell.key}
                >
                  {/* El número del día lleva al detalle de esa jornada. */}
                  <button
                    className="event-month-date"
                    onClick={() => openDay(cell.key)}
                    title="Ver el día"
                    type="button"
                  >
                    {cell.day}
                  </button>
                  {shown.map((event) => {
                    const meta =
                      EVENT_TYPES.find((entry) => entry.key === event.type) ??
                      EVENT_TYPES[0];
                    const attending = event.signups.filter(
                      (signup) => signup.status === "yes",
                    ).length;
                    return (
                      <button
                        className={`event-month-card event-month-card--${meta.key}`}
                        key={event.id}
                        onClick={() => onOpen(event)}
                        title={`${event.title} · ${formatTime24(event.startsAt)}`}
                        type="button"
                      >
                        <span className="event-month-card-title">
                          <span aria-hidden="true">{meta.emoji}</span>
                          {event.title}
                        </span>
                        <span className="event-month-card-meta">
                          <time dateTime={event.startsAt}>
                            {formatTime24(event.startsAt)}
                          </time>
                          <span>· ✅ {attending}</span>
                        </span>
                      </button>
                    );
                  })}
                  {hidden > 0 ? (
                    <button
                      className="event-month-more"
                      onClick={() => setExpandedDay(cell.key)}
                      type="button"
                    >
                      +{hidden} más
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>

          {monthTotal === 0 ? (
            <p className="event-month-empty">
              {searching
                ? `Ningún evento coincide con la búsqueda en ${monthLabel}.`
                : `Sin eventos terminados en ${monthLabel}.`}{" "}
              {monthsWithEvents.length > 0 ? (
                <button
                  className="ghost-button small"
                  onClick={() => setMonthKey(monthsWithEvents[0])}
                  type="button"
                >
                  Ir al más reciente
                </button>
              ) : null}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

// Fila del informe: el modelo lo arma `event-report.ts`, que es el mismo que
// usan el CSV y el PDF.
type ReportRow = EventReportRow;

// Informe de un evento del historial. Además de los números de la noche, cruza
// cada anotado con su ficha del roster (clase, spec y rol) y marca las
// diferencias: así el staff no tiene que abrir el roster aparte para saber si
// alguien se anotó con un personaje o un rol que no es el de su ficha.
function EventReportModal({
  canEditRoster,
  classEmojis,
  event,
  gameLabel,
  guildId,
  meId,
  notify,
  onClose,
  onDelete,
  onDownload,
  reportBusy,
  roles,
  specs,
}: {
  canEditRoster: boolean;
  classEmojis: Record<string, MappingEmoji>;
  event: HubEvent | null;
  gameLabel: string;
  guildId: string | null;
  meId?: string;
  notify: (message: string, kind: "error" | "success") => void;
  onClose: () => void;
  onDelete: (event: HubEvent) => void;
  onDownload: (event: HubEvent) => void;
  reportBusy: boolean;
  roles: EventRoleOption[];
  specs: RaidSpec[];
}) {
  const [roster, setRoster] = useState<GuildRoster | null>(null);
  const [expected, setExpected] = useState<EventRoster | null>(null);
  const [attendance, setAttendance] = useState<RaidLogAttendance | null>(null);
  // Fila cuya ficha se está corrigiendo: abre el panel del roster acá mismo, sin
  // mandar al staff a buscarla en Raids → Roster.
  const [sheetFor, setSheetFor] = useState<ReportRow | null>(null);
  const [savingSheet, setSavingSheet] = useState(false);
  // Arranca en true: el informe se abre con el cruce ya en camino. Si no, el
  // primer pintado mostraba cada fila como "sin ficha en el roster" y después
  // todo cambiaba de golpe.
  const [loading, setLoading] = useState(true);
  const eventId = event?.id ?? null;

  // El cruce necesita la ficha de cada uno: el roster se pide al abrir (y se
  // olvida al cerrar, así el informe siempre muestra lo último guardado). Del
  // log de esa noche sale quién vino de verdad.
  useEffect(() => {
    if (!eventId || !guildId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setRoster(null);
    setExpected(null);
    setAttendance(null);
    Promise.all([
      getGuildRoster(guildId).catch(() => null),
      getEventRoster(guildId, eventId).catch(() => null),
      getEventAttendance(guildId, eventId).catch(() => null),
    ])
      .then(([nextRoster, nextExpected, nextAttendance]) => {
        if (cancelled) {
          return;
        }
        setRoster(nextRoster);
        setExpected(nextExpected);
        setAttendance(nextAttendance);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, guildId]);

  useEffect(() => {
    if (!eventId) {
      return;
    }
    function onKeyDown(keyEvent: KeyboardEvent): void {
      if (keyEvent.key !== "Escape") {
        return;
      }
      // Con la ficha abierta, Escape cierra la ficha: el informe (y lo que se
      // estaba leyendo) queda donde estaba.
      if (sheetFor) {
        setSheetFor(null);
        return;
      }
      onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [eventId, onClose, sheetFor]);

  // El roster ya trae el catálogo (specs, roles y emojis de clase): se usa ese y
  // los del App quedan de respaldo mientras carga. Sin esto, entrar directo a
  // Admin → Eventos (sin pasar por la tab Eventos) dejaba el catálogo vacío y el
  // cruce de rol no tenía con qué comparar.
  const catalogSpecs = roster?.specs?.length ? roster.specs : specs;
  const catalogRoles = roster?.roles?.length ? roster.roles : roles;
  const catalogClassEmojis = roster?.classEmojis ?? classEmojis;

  const specByKey = useMemo(
    () =>
      new Map(
        catalogSpecs.map((spec) => [
          rosterSpecKey(spec.game, spec.className, spec.specName),
          spec,
        ]),
      ),
    [catalogSpecs],
  );
  const memberByUser = useMemo(
    () =>
      new Map(
        (roster?.members ?? []).map((member) => [member.userId, member]),
      ),
    [roster],
  );

  if (!event) {
    return null;
  }

  const game = event.game ?? "wow";
  const meta =
    EVENT_TYPES.find((entry) => entry.key === event.type) ?? EVENT_TYPES[0];
  // Todo el informe (resumen, chips, filas y avisos) sale del mismo modelo que
  // usan las descargas: la pantalla y el archivo no pueden decir cosas distintas.
  const report = buildEventReport({
    attendance,
    event,
    game,
    gameLabel,
    roster,
    rosterExpected: expected,
    roles,
    specs,
  });

  // Guarda la ficha corregida desde el informe. Se actualiza el roster local con
  // lo que devuelve el API, así el cruce de la fila se rehace solo (los avisos
  // desaparecen sin cerrar y volver a abrir el informe).
  async function saveSheet(input: RosterProfileInput): Promise<void> {
    const target = sheetFor;
    if (!target || !guildId) {
      return;
    }
    setSavingSheet(true);
    try {
      const saved =
        target.userId === meId
          ? await saveMyRosterProfile(guildId, input)
          : await saveMemberRosterProfile(guildId, target.userId, input);
      const profile = saved.profile;
      const alts = saved.alts ?? [];
      setRoster((current) => {
        if (!current) {
          return current;
        }
        const known = current.members.some(
          (member) => member.userId === target.userId,
        );
        return {
          ...current,
          members: known
            ? current.members.map((member) =>
                member.userId === target.userId
                  ? { ...member, alts, profile }
                  : member,
              )
            : // No tenía ficha ni estado en el roster (por eso el aviso decía
              // "sin ficha en el roster"): se agrega para que la fila ya no la
              // pida y su clase cuente en el cruce.
              [
                ...current.members,
                {
                  alts,
                  displayName: target.username,
                  isRaidOfficer: false,
                  profile,
                  rankKey: null,
                  userId: target.userId,
                },
              ],
        };
      });
      setSheetFor(null);
      notify(
        saved.roleSyncError
          ? `Ficha guardada, pero Discord: ${saved.roleSyncError}`
          : "Ficha guardada.",
        saved.roleSyncError ? "error" : "success",
      );
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "No se pudo guardar la ficha.",
        "error",
      );
    } finally {
      setSavingSheet(false);
    }
  }

  // Clase y spec con las que se abre la ficha: lo que la persona se anotó en el
  // evento (el personaje lo declara ella, la ficha es de antes). Sin clase en la
  // inscripción no hay nada que precargar y el panel arranca de la ficha.
  function sheetSeed(row: EventReportRow): {
    className: string;
    specName: string;
  } | null {
    return row.declaredClass && row.declaredSpec
      ? { className: row.declaredClass, specName: row.declaredSpec }
      : null;
  }

  function renderClassChip(
    className: string,
    specName: string,
    size = 15,
  ): ReactNode {
    const specMeta = specByKey.get(rosterSpecKey(game, className, specName));
    const classMeta = catalogClassEmojis[className];
    return (
      <span
        className="event-report-class"
        style={
          {
            "--event-report-class": classColor(className) ?? "#6aa8ff",
          } as CSSProperties
        }
      >
        <DiscordEmojiImage
          animated={
            specMeta?.emojiId ? specMeta.animated : Boolean(classMeta?.animated)
          }
          emojiId={specMeta?.emojiId ?? classMeta?.emojiId}
          fallback={classMeta?.unicode ?? classEmoji(className)}
          name={specName}
          size={size}
        />
        <span>
          {specName !== "?" ? specName : ""} {className !== "?" ? className : ""}
        </span>
        {specName === "?" || className === "?" ? (
          <span className="event-report-muted">sin datos</span>
        ) : null}
      </span>
    );
  }

  // Una fila del informe. Las dos fuentes (inscripción y roster esperado) caen
  // acá, así la ficha, el cruce con el log y los avisos se leen igual en las dos.
  // Mientras el cruce está en camino van esqueletos en las columnas que dependen
  // de él: sin eso la fila aparecía un instante como "sin ficha en el roster" y
  // después cambiaba de golpe.
  function renderRow(row: EventReportRow): ReactNode {
    return (
      <li className="event-report-row" key={row.userId}>
        <span className="event-report-who">
          <strong>{row.username}</strong>
          {row.character ? (
            <span className="event-report-char">{row.character}</span>
          ) : row.declared ? (
            <span className="event-report-muted">sin personaje</span>
          ) : row.bench ? (
            <span className="event-report-muted">bench</span>
          ) : null}
        </span>
        <span className="event-report-spec">
          {loading ? (
            <span className="event-report-skeleton" style={{ width: "78%" }} />
          ) : row.primary ? (
            renderClassChip(row.primary.className, row.primary.specName)
          ) : (
            <span className="event-report-muted">Sin clase ni spec</span>
          )}
          {!loading && row.fromSignup ? (
            <span className="event-report-diff">
              inscripción: {row.fromSignup}
            </span>
          ) : null}
        </span>
        <span className="event-report-role">
          {loading ? (
            <span className="event-report-skeleton" style={{ width: "62%" }} />
          ) : row.declaredRole ? (
            <>
              <EventRoleEmoji
                role={row.declaredRole}
                roles={catalogRoles}
                size={14}
              />
              {row.roleLabel}
            </>
          ) : row.roleLabelFromSheet ? (
            // No eligió rol: se muestra el de su ficha, que es el dato que le
            // sirve a quien arma el grupo.
            <span className="event-report-muted">{row.roleLabel}</span>
          ) : (
            <span className="event-report-muted">—</span>
          )}
        </span>
        <span className="event-report-presence">
          {loading ? (
            <span className="event-report-skeleton" style={{ width: "70%" }} />
          ) : !row.presence ? (
            <span className="event-report-muted">
              {attendance ? "sin datos" : "—"}
            </span>
          ) : (
            <span
              className={
                row.presence.kind === "present"
                  ? "event-report-present"
                  : row.presence.kind === "absent"
                    ? "event-report-absent"
                    : row.presence.kind === "likely"
                      ? "event-report-likely"
                      : "event-report-muted"
              }
            >
              {row.presence.kind === "present"
                ? `✔ ${lowerFirst(row.presence.text)}`
                : row.presence.kind === "absent"
                  ? `✘ ${lowerFirst(row.presence.text)}`
                  : row.presence.text}
            </span>
          )}
        </span>
        <span className="event-report-flags">
          {loading ? (
            <span className="event-report-skeleton" style={{ width: "54%" }} />
          ) : row.flags.length === 0 ? (
            <span className="event-report-ok">✓</span>
          ) : (
            row.flags.map((flag) => (
              <span className="event-report-flag" key={flag}>
                {flag}
              </span>
            ))
          )}
          {/* Solo con algo que revisar y con el roster cargado: el panel
              necesita la ficha real para conservar los tags y los alters al
              guardar. Si el roster no cargó, guardar sería pisar datos a ciegas. */}
          {!loading && roster && canEditRoster && row.flags.length > 0 ? (
            <button
              className="event-report-fix"
              onClick={() => setSheetFor(row)}
              title="Abrir la ficha del roster con lo que se anotó"
              type="button"
            >
              <PencilSimple aria-hidden="true" weight="fill" />
              Corregir ficha
            </button>
          ) : null}
        </span>
      </li>
    );
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        aria-modal="true"
        className="modal modal--report"
        onClick={(clickEvent) => clickEvent.stopPropagation()}
        role="dialog"
      >
        <header className="modal-head">
          <h4>
            <span aria-hidden="true">{meta.emoji}</span>
            {event.title}
          </h4>
          <button
            aria-label="Cerrar"
            className="icon-button"
            onClick={onClose}
            title="Cerrar"
            type="button"
          >
            <X aria-hidden="true" className="icon-button-icon" weight="bold" />
          </button>
        </header>

        <div className="event-report-summary">
          {report.summary.map((item) => (
            <div className="event-report-item" key={item.label}>
              <span className="event-info-label">{item.label}</span>
              <span>
                {item.label === "Convocatoria" && loading
                  ? "Calculando…"
                  : item.value}
              </span>
            </div>
          ))}
        </div>

        <div className="event-report-line">
          <span className="event-info-label">Asistencia</span>
          <div className="event-card-counts">
            {report.declaredChips.map((chip) => (
              <span className={`event-count ${chip.kind}`} key={chip.kind}>
                {chip.text}
              </span>
            ))}
          </div>
          <span className="event-report-note">{report.declaredNote}</span>
        </div>

        {/* Cruce con el log de esa noche: lo que se anotó contra lo que pasó. */}
        <div className="event-report-line">
          <span className="event-info-label">En el log</span>
          {!report.logNotFound ? (
            <>
              <div className="event-card-counts">
                {report.logChips.map((chip) => (
                  <span className={`event-count ${chip.kind}`} key={chip.text}>
                    {chip.text}
                  </span>
                ))}
              </div>
              {report.partial ? (
                <span className="event-report-note">
                  Sin presencia por pull: puede faltar algún healer sin daño.
                </span>
              ) : null}
            </>
          ) : (
            <span
              className={`event-report-note${
                loading ? " event-report-note--busy" : ""
              }`}
            >
              {loading ? (
                <>
                  <span className="spinner spinner-sm" aria-hidden="true" />
                  Buscando el log de esa noche…
                </>
              ) : (
                "No hay un log de raid guardado de esa noche, así que no se puede cruzar quién vino."
              )}
            </span>
          )}
        </div>

        {report.groups.length === 0 ? (
          <p className="muted-text">Sin inscripciones.</p>
        ) : (
          <>
            <div className="event-report-head">
              <span>Anotado</span>
              <span>Clase y spec</span>
              <span>Rol</span>
              <span>En el log</span>
              <span>A revisar</span>
            </div>
            {/* Los grupos ya vienen armados por el modelo (declarados primero y
                "Sin responder" al final), así el archivo dice lo mismo. */}
            {report.groups.map((group) => (
              <section className="event-report-group" key={group.status}>
                <span className="admin-group-head">
                  {group.emoji} {group.label} ({group.rows.length})
                  {report.logNotFound ? "" : ` · ${group.playedInLog} en el log`}
                </span>
                <ul className="event-report-list">{group.rows.map(renderRow)}</ul>
              </section>
            ))}
          </>
        )}

        <div className="event-history-actions">
          <button
            className="ghost-button small"
            disabled={reportBusy}
            onClick={() => onDownload(event)}
            type="button"
          >
            <DownloadSimple weight="fill" aria-hidden="true" />
            {reportBusy ? "Generando…" : "Descargar informe"}
          </button>
          <button
            className="ghost-button small danger"
            onClick={() => onDelete(event)}
            type="button"
          >
            <Trash weight="fill" aria-hidden="true" />
            Eliminar evento
          </button>
        </div>

        {/* Ficha del roster, abierta desde el aviso de una fila: se guarda sin
            salir del informe. No se puede eliminar la ficha desde acá (esa
            acción vive en el roster, con su confirmación). El wrapper corta el
            click: el overlay del informe cierra todo con un click afuera, así
            que sin esto, cerrar la ficha cerraba también el informe. */}
        {sheetFor ? (
          <div onClick={(clickEvent) => clickEvent.stopPropagation()}>
            <RosterSheet
              alts={memberByUser.get(sheetFor.userId)?.alts ?? []}
              canDelete={false}
              games={roster?.games ?? []}
              memberName={sheetFor.username}
              onClose={() => setSheetFor(null)}
              onDelete={() => setSheetFor(null)}
              onSave={(input) => void saveSheet(input)}
              profile={memberByUser.get(sheetFor.userId)?.profile ?? null}
              saving={savingSheet}
              seed={sheetSeed(sheetFor)}
              specs={catalogSpecs}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

// Los miembros nuevos se pintan con el color de su rol más alto. Sin rol con
// color no hay nada que copiar de Discord, así que va el azul genérico del resto
// de la app (el mismo de los roles sin paleta). El acento de los raid leads y
// este azul son tokens (`--home-lead-rgb`, `--home-new-rgb`) porque el mismo
// color que se lee sobre el panel oscuro se pierde sobre el claro.
const HOME_NEW_MEMBER_ACCENT = "var(--home-new-rgb)";

// Color del rol de un miembro nuevo, corregido sólo si sobre el fondo del tema
// en uso no se leería: los roles de Discord van del casi negro ("Unrank") al
// blanco ("Priest") y el nombre es lo único que pinta el acento. Se mezcla con
// el extremo contrario hasta entrar en una banda de luminancia.
//
// Es más agresivo que `tierTextColor` a propósito: aquel ajusta plaquitas por un
// factor y acá el color es el texto de una fila, donde un gris apenas aclarado
// sigue sin leerse.
function readableRoleColor(hex: string, theme: "dark" | "light"): string {
  const dark = theme === "dark";
  const [r, g, b] = tagRgb(hex);
  const luminance = (rgb: number[]): number =>
    0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const target = 120;
  const current = luminance([r, g, b]);
  if (dark ? current >= target : current <= target) {
    return hex;
  }
  for (let step = 1; step <= 20; step += 1) {
    const t = step / 20;
    const mixed = [r, g, b].map((channel) =>
      Math.round(channel + ((dark ? 255 : 0) - channel) * t),
    );
    if (dark ? luminance(mixed) >= target : luminance(mixed) <= target) {
      return `#${mixed
        .map((channel) => channel.toString(16).padStart(2, "0"))
        .join("")}`;
    }
  }
  return dark ? "#ffffff" : "#000000";
}

// Nombre de un booster: los dos colores de su rol en Discord, en degradado. Con
// degradado el relleno es transparente (background-clip: text) y el text-shadow
// rosa de la tarjeta se ve como una mancha detrás de las letras. Como el nombre
// del ranking, pasa por `readableRoleColor`: el color del rol es el que se lee
// en el tema en uso, no el crudo de Discord.
function boosterNameStyle(
  role: BoosterRoleColors | null,
  theme: "dark" | "light",
): CSSProperties | undefined {
  const raw = roleColorHex(role?.color);
  if (!raw) {
    return undefined;
  }
  const color = readableRoleColor(raw, theme);
  const rawSecondary = roleColorHex(role?.secondaryColor) ?? undefined;
  const secondary = rawSecondary
    ? readableRoleColor(rawSecondary, theme)
    : undefined;
  const style = levelColorsStyle(color, secondary);
  if (!style) {
    return undefined;
  }
  return secondary && secondary !== color
    ? { ...style, textShadow: "none" }
    : style;
}

// Colores del rol de Server Booster como variables CSS: las usa el anillo (borde
// del avatar, de la tarjeta y de la fila del ranking) y el tinte de la tarjeta.
// Van en el elemento que envuelve todo lo que se pinta.
function boosterColorVars(
  role: BoosterRoleColors | null,
): CSSProperties | undefined {
  const color = roleColorHex(role?.color);
  if (!color) {
    return undefined;
  }
  const secondary = roleColorHex(role?.secondaryColor) ?? color;
  return {
    "--booster-a": color,
    "--booster-b": secondary,
    // En claro el anillo usa estas: los tonos pastel del rol sobre blanco no
    // se ven.
    "--booster-deep-a": darkenHex(color, 0.28),
    "--booster-deep-b": darkenHex(secondary, 0.28),
    "--booster-shine": brightenHex(color, 0.7),
    "--booster-glow": tintHex(color, 0.5),
    "--booster-glow-soft": tintHex(color, 0.22),
    "--booster-tint-a": tintHex(color, 0.12),
    "--booster-tint-b": tintHex(secondary, 0.12),
  } as CSSProperties;
}

// Fila de miembro de Home: la comparten el podio, los raid leads y los más
// activos del mes (mismo alto, mismo avatar, mismo nombre linkeado al perfil;
// cambia el acento).
function HomeMemberRow({
  accent,
  member,
  meta,
  nameStyle,
  onOpenProfile,
  rank,
}: {
  // Color del grupo, como canales ("244, 127, 255" o `var(--podium-1-rgb)`).
  accent: string;
  member: GuildMemberCard;
  meta?: string;
  nameStyle?: CSSProperties;
  onOpenProfile: (userId: string) => void;
  rank?: string;
}) {
  return (
    <div
      className="home-member-row"
      style={{ "--home-member-rgb": accent } as CSSProperties}
    >
      {rank ? <span className="home-member-rank">{rank}</span> : null}
      {member.avatarUrl ? (
        <img className="home-member-avatar" src={member.avatarUrl} alt="" />
      ) : (
        <span className="home-member-avatar home-member-avatar-placeholder">
          ?
        </span>
      )}
      <span className="home-member-name" style={nameStyle}>
        <button
          className="member-link"
          onClick={() => onOpenProfile(member.userId)}
          title="Ver perfil"
          type="button"
        >
          {member.nickname || member.username || `@${member.userId}`}
        </button>
      </span>
      {meta ? <span className="home-member-meta">{meta}</span> : null}
    </div>
  );
}

// Inicio: la tarjeta principal es la de los boosters (los que bancan el server),
// y abajo van las tres de seguimiento —el podio por XP, los raid leads y los más
// activos del mes—. Las cuatro usan el mismo encabezado y las mismas filas que el
// resto de la app.
function HomeView({
  boostCount,
  boosters,
  boosterRole,
  colorFor,
  leaderboard,
  leads,
  loading,
  monthlyLeaders,
  monthlyLeadersLoading,
  newMembers,
  newMembersLoading,
  onOpenProfile,
  theme,
  username,
}: {
  boostCount: number | null;
  boosters: GuildBooster[];
  boosterRole: BoosterRoleColors | null;
  colorFor: (level: number) => CSSProperties | undefined;
  leaderboard: LeaderboardEntry[];
  leads: GuildMemberCard[];
  loading: boolean;
  monthlyLeaders: LeaderboardEntry[];
  monthlyLeadersLoading: boolean;
  newMembers: NewMemberCard[];
  newMembersLoading: boolean;
  // Abre el perfil del miembro clickeado (podio, boosters y raid leads).
  onOpenProfile: (userId: string) => void;
  theme: "dark" | "light";
  username: string | null;
}) {
  const top5 = leaderboard.slice(0, 5);
  // La tarjeta de raid leads va sólo si hay leads: con la tarjeta de "cargando"
  // la fila se pintaba con cuatro y se acomodaba a tres cuando llegaba la
  // respuesta, y eso se veía como un salto al cargar.
  const showLeads = leads.length > 0;

  return (
    <div className="home-view">
      <section className="home-hero">
        <div className="home-hero-art" aria-hidden="true" />
        <h1 className="brand-gradient">Bienvenido a Bonafide</h1>
        <p>
          Hola <strong className="user-name">{username}</strong>, este es el hub
          de la comunidad.
        </p>
      </section>

      <section
        className="panel content-panel home-panel home-panel--main booster-ring booster-ring--border booster-ring--inside booster-ring--static"
        style={boosterColorVars(boosterRole)}
      >
        <div className="section-header">
          <div>
            <h2>Nitro · Boosts del servidor</h2>
            <p>Los miembros que ayudan a crecer el server.</p>
          </div>
          <span className="boost-count-badge">
            <span className="boost-gem" aria-hidden="true">
              <Diamond weight="fill" />
            </span>
            {boostCount ?? "—"}
          </span>
        </div>
        {loading ? (
          <LoadingState label="Cargando boosters…" />
        ) : boosters.length === 0 ? (
          <p className="admin-empty">Aún no hay boosters registrados.</p>
        ) : (
          <div className="home-card-grid">
            {boosters.map((booster, index) => (
              <article
                className="home-member-card booster-ring booster-ring--border booster-ring--inside"
                key={booster.userId}
                style={{
                  ...boosterColorVars(boosterRole),
                  // Desfase por tarjeta: el neón de la fila no gira al unísono.
                  "--booster-spin-delay": `${-(index * 0.45).toFixed(2)}s`,
                } as CSSProperties}
              >
                {booster.avatarUrl ? (
                  <span className="booster-ring avatar-ring">
                    <img
                      className="home-member-avatar home-member-avatar--booster"
                      src={booster.avatarUrl}
                      alt=""
                    />
                  </span>
                ) : (
                  <span className="home-member-avatar home-member-avatar-placeholder">
                    ?
                  </span>
                )}
                <span
                  className="home-member-name"
                  style={boosterNameStyle(boosterRole, theme)}
                >
                  <button
                    className="member-link"
                    onClick={() => onOpenProfile(booster.userId)}
                    title="Ver perfil"
                    type="button"
                  >
                    {booster.nickname || booster.username}
                  </button>
                </span>
                <span className="home-member-meta">
                  Desde {formatDate24(booster.premiumSince)}
                </span>
              </article>
            ))}
          </div>
        )}
      </section>

      <div
        className={`home-secondary${
          showLeads ? "" : " home-secondary--three"
        }`}
      >
        <section className="panel content-panel home-panel">
          <div className="section-header">
            <div>
              <h2>Podio del servidor</h2>
              <p>Top 5 por nivel.</p>
            </div>
          </div>
          {loading ? (
            <LoadingState label="Cargando podio…" />
          ) : top5.length === 0 ? (
            <p className="admin-empty">
              Aún no hay XP registrado en este servidor.
            </p>
          ) : (
            <div className="home-member-list">
              {top5.map((entry) => (
                <HomeMemberRow
                  accent={`var(--podium-${entry.rank}-rgb)`}
                  key={entry.userId}
                  member={{
                    avatarUrl: entry.avatarUrl,
                    nickname: entry.nickname,
                    userId: entry.userId,
                    // `username` puede venir vacío en el leaderboard: la fila cae
                    // al @id cuando no hay nick ni usuario.
                    username: entry.username ?? "",
                  }}
                  meta={`Nivel ${entry.level}`}
                  nameStyle={colorFor(entry.level)}
                  onOpenProfile={onOpenProfile}
                  rank={PODIUM_LABELS[entry.rank - 1] ?? String(entry.rank)}
                />
              ))}
            </div>
          )}
        </section>

        {showLeads ? (
          <section className="panel content-panel home-panel">
            <div className="section-header">
              <div>
                <h2>Raid Leads</h2>
                <p>
                  Los que ayudan, planifican y llevan adelante el core de WoW.
                </p>
              </div>
            </div>
            <div className="home-member-list">
              {leads.map((lead) => (
                <HomeMemberRow
                  accent="var(--home-lead-rgb)"
                  key={lead.userId}
                  member={lead}
                  onOpenProfile={onOpenProfile}
                />
              ))}
            </div>
          </section>
        ) : null}

        <section className="panel content-panel home-panel">
          <div className="section-header">
            <div>
              <h2>Activos del mes</h2>
              <p>Top 5 personas más activas en el mes.</p>
            </div>
          </div>
          {monthlyLeadersLoading ? (
            <LoadingState label="Cargando activos del mes…" />
          ) : monthlyLeaders.length === 0 ? (
            <p className="admin-empty">
              Aún no hay actividad registrada este mes.
            </p>
          ) : (
            <div className="home-member-list">
              {monthlyLeaders.map((entry) => (
                <HomeMemberRow
                  accent={`var(--podium-${entry.rank}-rgb)`}
                  key={entry.userId}
                  member={{
                    avatarUrl: entry.avatarUrl,
                    nickname: entry.nickname,
                    userId: entry.userId,
                    username: entry.username ?? "",
                  }}
                  meta={`${entry.xp} XP`}
                  onOpenProfile={onOpenProfile}
                  rank={PODIUM_LABELS[entry.rank - 1] ?? String(entry.rank)}
                />
              ))}
            </div>
          )}
        </section>

        <section className="panel content-panel home-panel">
          <div className="section-header">
            <div>
              <h2>Nuevos miembros</h2>
              <p>Los miembros más recientes que se unieron a la comunidad.</p>
            </div>
          </div>
          {newMembersLoading ? (
            <LoadingState label="Cargando nuevos miembros…" />
          ) : newMembers.length === 0 ? (
            <p className="admin-empty">Aún no hay miembros nuevos.</p>
          ) : (
            <div className="home-member-list">
              {newMembers.map((member) => {
                // El acento es el del rol más alto del miembro, ajustado para
                // el tema en uso: el rol de un recién llegado suele ser claro o
                // casi negro, y sin ajustar el nombre desaparecía.
                const hex = roleColorHex(member.roleColor ?? undefined);
                const accent = hex
                  ? tagRgb(readableRoleColor(hex, theme)).join(", ")
                  : HOME_NEW_MEMBER_ACCENT;
                return (
                  <HomeMemberRow
                    accent={accent}
                    key={member.userId}
                    member={member}
                    meta={`Desde ${formatDate24(member.joinedAt)}`}
                    onOpenProfile={onOpenProfile}
                  />
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

// Barra de progreso al siguiente nivel del perfil. Los números vienen del API
// (`nextLevel`): la fórmula del XP vive en xp-config-store y no se repite acá,
// así el perfil y el /rank del bot no pueden mostrar cuentas distintas.
function LevelProgressBar({
  nextLevel,
  xp,
}: {
  nextLevel: {
    level: number;
    levelXp: number;
    nextLevelXp: number;
    remaining: number;
  };
  xp: number;
}) {
  const span = nextLevel.nextLevelXp - nextLevel.levelXp;
  const into = Math.max(0, xp - nextLevel.levelXp);
  const percent = span > 0 ? Math.min(100, Math.round((into / span) * 100)) : 0;

  return (
    <div className="level-progress">
      <div className="level-progress-head">
        <span>
          {into} / {span} XP
        </span>
        <span>
          Faltan {nextLevel.remaining} XP para el nivel {nextLevel.level}
        </span>
      </div>
      <div
        aria-label={`Progreso al nivel ${nextLevel.level}`}
        aria-valuemax={span}
        aria-valuemin={0}
        aria-valuenow={into}
        className="level-progress-track"
        role="progressbar"
      >
        <span className="level-progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

// Campo numérico del panel: el mismo par etiqueta + control que el resto de las
// secciones. Vaciar el input deja el valor sin definir, que es lo que hace que
// vuelva el valor por defecto de la config.
function AdminNumberField({
  label,
  max,
  min = 1,
  onChange,
  value,
}: {
  label: string;
  max?: number;
  min?: number;
  onChange: (value: number | undefined) => void;
  value: number;
}) {
  return (
    <label>
      <span>{label}</span>
      <NumberInput
        clampMax={max}
        clampMin={min}
        onChange={(next) => onChange(next)}
        onEmpty={() => onChange(undefined)}
        value={value}
      />
    </label>
  );
}

// Alta y edición de una etiqueta del catálogo (Admin → Etiquetas). El nombre y
// el color viven en la ventana: el color se elige con el mismo control que el
// resto del panel y se ve el chip resultante antes de guardar.
function GuildTagModal({
  onClose,
  onSave,
  saving,
  tag,
}: {
  onClose: () => void;
  onSave: (input: { color: string; label: string }) => void;
  saving: boolean;
  tag: GuildTag | null;
}) {
  const [label, setLabel] = useState(tag?.label ?? "");
  const [color, setColor] = useState(tag?.color ?? DEFAULT_TAG_HEX);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose}>
        <div
          aria-modal="true"
          className="modal"
          onClick={(event) => event.stopPropagation()}
          role="dialog"
        >
          <header className="modal-head">
            <h4>
              <Tag weight="fill" aria-hidden="true" />
              {tag ? "Editar etiqueta" : "Nueva etiqueta"}
            </h4>
            <button
              aria-label="Cerrar"
              className="icon-button"
              onClick={onClose}
              title="Cerrar"
              type="button"
            >
              <X aria-hidden="true" className="icon-button-icon" weight="bold" />
            </button>
          </header>
          <div className="form-grid">
            <label className="event-form-wide">
              <span>Nombre</span>
              <input
                autoFocus
                className="input"
                maxLength={24}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="PvP"
                value={label}
              />
            </label>
            <label>
              <span>Color</span>
              <ColorControl
                label="Color de la etiqueta"
                onChange={setColor}
                value={color}
              />
            </label>
            <div className="guild-tag-preview">
              <span>Vista previa</span>
              <ColorFilterChip
                active
                color={color}
                label={label.trim() || "Etiqueta"}
                onToggle={() => undefined}
              />
            </div>
          </div>
          <div className="admin-save">
            <button
              className="ghost-button small"
              onClick={onClose}
              type="button"
            >
              Cancelar
            </button>
            <button
              className="primary-button"
              disabled={saving || !label.trim()}
              onClick={() => onSave({ color, label: label.trim() })}
              type="button"
            >
              {saving ? "Guardando…" : "Guardar etiqueta"}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

// Alta y edición de una frase del loro. El texto vive en la ventana: antes había
// un textarea siempre abierto en el panel, y para corregir una frase había que
// borrarla y crearla de nuevo.
function DailyMessageModal({
  message,
  onClose,
  onSave,
  saving,
}: {
  message: DailyMessage | null;
  onClose: () => void;
  onSave: (content: string) => void;
  saving: boolean;
}) {
  const [content, setContent] = useState(message?.content ?? "");

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose}>
        <div
          aria-modal="true"
          className="modal"
          onClick={(event) => event.stopPropagation()}
          role="dialog"
        >
          <header className="modal-head">
            <h4>
              <Quotes weight="fill" aria-hidden="true" />
              {message ? "Editar frase" : "Nueva frase"}
            </h4>
            <button
              aria-label="Cerrar"
              className="icon-button"
              onClick={onClose}
              title="Cerrar"
              type="button"
            >
              <X aria-hidden="true" className="icon-button-icon" weight="bold" />
            </button>
          </header>
          <textarea
            autoFocus
            className="textarea"
            onChange={(event) => setContent(event.target.value)}
            placeholder="Lo que va a decir el loro…"
            rows={4}
            value={content}
          />
          <div className="admin-save">
            <button className="ghost-button small" onClick={onClose} type="button">
              Cancelar
            </button>
            <button
              className="primary-button"
              disabled={saving || !content.trim()}
              onClick={() => onSave(content)}
              type="button"
            >
              {saving ? "Guardando…" : "Guardar frase"}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

function App() {
  const [username, setUsername] = useState<string | null>(null);
  const [me, setMe] = useState<{
    avatar: string | null;
    global_name: string | null;
    id: string;
    username: string;
  } | null>(null);
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  // Perfil de OTRO miembro (null = el propio): se abre al clickear un nombre
  // en el dashboard, el podio, los boosters o el roster de un evento.
  const [profileUserId, setProfileUserId] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [guilds, setGuilds] = useState<ApiGuild[]>([]);
  const [selectedGuildId, setSelectedGuildId] = useState<string | null>(null);
  const [config, setConfig] = useState<GuildConfig>({});
  const [configLoaded, setConfigLoaded] = useState(false);
  const [configDirty, setConfigDirty] = useState(false);
  const [dirtyModules, setDirtyModules] = useState<Set<string>>(new Set());
  const [xpDirty, setXpDirty] = useState(false);
  const savedXpRef = useRef<string | null>(null);
  const [adminAccess, setAdminAccess] = useState<AdminAccess | null>(null);
  // Rol seleccionado en el panel de Permisos de staff (solo owner).
  const [savingPermission, setSavingPermission] = useState(false);
  const [widgetStatus, setWidgetStatus] = useState<GuildWidgetStatus | null>(
    null,
  );
  const [voiceChannels, setVoiceChannels] = useState<GuildChannel[]>([]);
  const [guildCategories, setGuildCategories] = useState<GuildChannel[]>([]);
  const [textChannels, setTextChannels] = useState<GuildChannel[]>([]);
  const [guildRoles, setGuildRoles] = useState<GuildRole[]>([]);
  // Miembros del servidor para el selector "Cumpleaños de" (sólo se cargan
  // cuando el formulario de evento los necesita).
  const [guildMembersForPicker, setGuildMembersForPicker] = useState<
    GuildMember[]
  >([]);
  const [xpConfig, setXpConfig] = useState<XpConfig | null>(null);
  const [dailyMessages, setDailyMessages] = useState<DailyMessage[]>([]);
  // Catálogo de etiquetas de la guild (Admin → Etiquetas). Vive en el App y no
  // dentro del panel porque lo usan los editores de eventos y comunicados.
  const [guildTags, setGuildTags] = useState<GuildTag[]>([]);
  // Etiqueta que se está editando: `"new"` = alta, un id = edición, `null` =
  // ninguna. Igual que el editor de frases del loro.
  const [tagEditorId, setTagEditorId] = useState<string | null>(null);
  const [tagSearch, setTagSearch] = useState("");
  const [savingTag, setSavingTag] = useState(false);
  // Frase del loro que se está editando en la ventana: `"new"` = alta, un id =
  // edición, `null` = ninguna.
  const [dailyEditorId, setDailyEditorId] = useState<string | null>(null);
  const [raidLogs, setRaidLogs] = useState<RaidLog[]>([]);
  const [scanningRaidLogs, setScanningRaidLogs] = useState(false);
  const [raidLogsLoading, setRaidLogsLoading] = useState(false);
  const [raidLogUrl, setRaidLogUrl] = useState("");
  const [hiddenRaidLogs, setHiddenRaidLogs] = useState<RaidLog[]>([]);
  const [karutaCards, setKarutaCards] = useState<KarutaCard[]>([]);
  const [karutaAlbums, setKarutaAlbums] = useState<KarutaAlbum[]>([]);
  const [karutaLoading, setKarutaLoading] = useState(false);
  const [comunicadoSlug, setComunicadoSlug] = useState<string | null>(
    () => parseLocationHash().comunicadoSlug,
  );
  // Evento abierto como página propia (#/eventos/<id>). null = la lista.
  const [eventKey, setEventKey] = useState<string | null>(
    () => parseLocationHash().eventKey,
  );
  const [events, setEvents] = useState<HubEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  // El módulo de Eventos está habilitado: la lista se necesita para el menú del
  // nav (que se abre desde cualquier tab).
  const eventsModuleOn = isModuleEnabled(config, "eventos");
  // Evento cuyo informe se está generando (estado del botón) y evento del que
  // se está eligiendo el formato de descarga.
  const [reportBusyEventId, setReportBusyEventId] = useState<string | null>(
    null,
  );
  const [reportDownloadEvent, setReportDownloadEvent] =
    useState<HubEvent | null>(null);
  // Menú de la tuerquita en la página del evento (acciones de staff).
  const [eventMenuOpen, setEventMenuOpen] = useState(false);
  const [eventTagFilter, setEventTagFilter] = useState<string[]>([]);
  // Filtros y buscadores de las listas (mismo mecanismo en todas).
  const [eventSearch, setEventSearch] = useState("");
  // Los eventos se leen de más próximo a más lejano: el orden por defecto es el
  // que responde "¿qué viene ahora?" (antes arrancaba por el más lejano).
  const [eventOrder, setEventOrder] = useState<ListOrder>("oldest");
  const [comunicadoSearch, setComunicadoSearch] = useState("");
  const [comunicadoOrder, setComunicadoOrder] = useState<ListOrder>("board");
  const [comunicadoTagFilter, setComunicadoTagFilter] = useState<string[]>([]);
  const [karutaSearch, setKarutaSearch] = useState("");
  const [karutaCommandSearch, setKarutaCommandSearch] = useState("");
  const [karutaRarity, setKarutaRarity] = useState<KarutaRarityFilter>("all");
  // Listas del panel: mismas dos piezas que las tabs (buscador + orden).
  const [dailySearch, setDailySearch] = useState("");
  const [dailyOrder, setDailyOrder] = useState<ListOrder>("newest");
  const [auditSearch, setAuditSearch] = useState("");
  const [auditOrder, setAuditOrder] = useState<ListOrder>("newest");
  const [eventHistorySearch, setEventHistorySearch] = useState("");
  // Evento del historial abierto en la ventana de detalle (null = cerrada).
  const [eventHistoryOpen, setEventHistoryOpen] = useState<HubEvent | null>(
    null,
  );
  const [karutaAlbumSearch, setKarutaAlbumSearch] = useState("");
  const [karutaAlbumOrder, setKarutaAlbumOrder] = useState<ListOrder>("newest");
  const [leaderboardSearch, setLeaderboardSearch] = useState("");
  const [leaderboardSort, setLeaderboardSort] = useState<LeaderboardSort>(
    LEADERBOARD_DEFAULT_SORT,
  );

  // Cuántas cartas hay de cada rareza (para los chips del filtro). Se calcula
  // con la misma función que dibuja cada tarjeta, así nunca se desincroniza.
  const karutaRarityCounts = useMemo(() => {
    const counts: Record<"normal" | "super" | "ultra", number> = {
      normal: 0,
      super: 0,
      ultra: 0,
    };
    for (const card of karutaCards) {
      counts[karutaCardTier(card, config) ?? "normal"] += 1;
    }
    return counts;
  }, [config, karutaCards]);

  // Cartas visibles: filtro por rareza + buscador por nombre y serie.
  const visibleKarutaCards = useMemo(() => {
    return karutaCards.filter((card) => {
      const tier = karutaCardTier(card, config) ?? "normal";
      if (karutaRarity !== "all" && tier !== karutaRarity) {
        return false;
      }
      return matchesSearch(
        `${card.cardName ?? ""} ${card.series ?? ""}`,
        karutaSearch,
      );
    });
  }, [config, karutaCards, karutaRarity, karutaSearch]);

  const visibleKarutaCommandGroups = useMemo(() => {
    if (!karutaCommandSearch.trim()) {
      return KARUTA_COMMAND_GROUPS;
    }
    return KARUTA_COMMAND_GROUPS.map((group) => ({
      ...group,
      commands: group.commands.filter((entry) =>
        matchesSearch(
          `${group.title} ${entry.command} ${entry.description}`,
          karutaCommandSearch,
        ),
      ),
    })).filter((group) => group.commands.length > 0);
  }, [karutaCommandSearch]);

  // Frases del loro: buscador por texto + orden (alfabético o por fecha).
  const visibleDailyMessages = useMemo(
    () =>
      sortByOrder(
        dailyMessages.filter((message) =>
          matchesSearch(message.content, dailySearch),
        ),
        dailyOrder,
        (message) => message.createdAt,
        (message) => message.content,
      ),
    [dailyMessages, dailyOrder, dailySearch],
  );

  // Historial de eventos: completados, en calendario (con buscador). El orden
  // manual ya no aplica: dentro del mes se ordenan por fecha los del mismo día.
  const completedEvents = useMemo(
    () => events.filter((entry) => entry.status === "completed"),
    [events],
  );
  const visibleEventHistory = useMemo(
    () =>
      completedEvents
        .filter((entry) =>
          matchesSearch(
            `${entry.title} ${entry.description ?? ""}`,
            eventHistorySearch,
          ),
        )
        .sort(
          (left, right) =>
            new Date(left.startsAt).getTime() -
            new Date(right.startsAt).getTime(),
        ),
    [completedEvents, eventHistorySearch],
  );

  // Colecciones de Karuta: buscador por colección o dueño.
  const visibleKarutaAlbums = useMemo(
    () =>
      sortByOrder(
        karutaAlbums.filter((album) =>
          matchesSearch(
            `${album.albumName ?? ""} ${album.ownerUsername ?? ""}`,
            karutaAlbumSearch,
          ),
        ),
        karutaAlbumOrder,
        (album) => album.updatedAt,
        (album) => album.albumName ?? "",
      ),
    [karutaAlbumOrder, karutaAlbumSearch, karutaAlbums],
  );

  // Etiquetas usadas en la guild: alimentan el filtro y las sugerencias.
  const eventTagOptions = useMemo(() => {
    const byLabel = new Map<string, EventTag>();
    for (const event of events) {
      for (const tag of event.tags ?? []) {
        const key = tag.label.toLowerCase();
        if (!byLabel.has(key)) {
          byLabel.set(key, tag);
        }
      }
    }
    return [...byLabel.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [events]);
  const untaggedEvents = useMemo(
    () =>
      events.filter(
        (event) =>
          event.status !== "completed" && (event.tags?.length ?? 0) === 0,
      ).length,
    [events],
  );
  const filteredEvents = useMemo(() => {
    // Los completados viven en Admin → Historial de eventos (con su roster):
    // la grilla es solo lo activo/próximo.
    const active = events.filter((event) => event.status !== "completed");
    const byTag =
      eventTagFilter.length === 0
        ? active
        : active.filter((event) => {
            const tags = event.tags ?? [];
            if (tags.length === 0) {
              return eventTagFilter.includes(EVENT_TAG_NONE);
            }
            return tags.some((tag) =>
              eventTagFilter.includes(tag.label.toLowerCase()),
            );
          });
    const searched = byTag.filter((event) =>
      matchesSearch(
        `${event.title} ${event.description ?? ""} ${(event.tags ?? [])
          .map((tag) => tag.label)
          .join(" ")}`,
        eventSearch,
      ),
    );
    return sortByOrder(
      searched,
      eventOrder,
      (event) => event.startsAt,
      (event) => event.title,
    );
  }, [eventOrder, eventSearch, eventTagFilter, events]);
  // Etiquetas del filtro: solo de los eventos activos (los del historial ya no
  // se pueden filtrar desde acá).
  const activeTagOptions = useMemo(() => {
    const byLabel = new Map<string, EventTag>();
    for (const event of events) {
      if (event.status === "completed") {
        continue;
      }
      for (const tag of event.tags ?? []) {
        const key = tag.label.toLowerCase();
        if (!byLabel.has(key)) {
          byLabel.set(key, tag);
        }
      }
    }
    return [...byLabel.values()];
  }, [events]);

  // Menú del nav: los eventos abiertos (los próximos), del más cercano al más
  // lejano; los cerrados viven en Admin → Eventos. La lista completa se abre
  // clickeando "Eventos" en el nav. El submenú se scrollea si hay muchos.
  // Un cumpleaños entra recién en su semana: la fecha existe desde que se carga
  // (a veces falta un año) y en una lista de "próximos" sería una línea suelta.
  // El staff lo sigue viendo en la grilla, con la etiqueta "Sin publicar".
  const navEventMenu = useMemo(
    () =>
      events
        .filter((entry) => entry.status !== "completed")
        .filter(
          (entry) => !(entry.type === "birthday" && entry.pendingPublication),
        )
        .sort(
          (left, right) =>
            new Date(left.startsAt).getTime() -
            new Date(right.startsAt).getTime(),
        ),
    [events],
  );

  // Evento de la página abierta (#/eventos/<slug>). Se busca en TODOS los
  // eventos, no solo en los activos: una ocurrencia archivada también tiene su
  // página (con el roster que quedó de esa noche). Acepta el id como clave
  // (enlaces viejos, o el id cuando la lista todavía no llegó).
  const pageEvent = useMemo(() => {
    if (!eventKey) {
      return null;
    }
    return (
      events.find((entry) => eventSlug(entry, events) === eventKey) ??
      events.find((entry) => entry.id === eventKey) ??
      null
    );
  }, [eventKey, events]);
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  // Indica que el form abrió en modo "duplicar" (para el título del form).
  const [duplicatingEvent, setDuplicatingEvent] = useState(false);
  const [eventForm, setEventForm] = useState<{
    characterEnabled: boolean;
    discord: {
      createScheduledEvent: boolean;
      entityType: "voice" | "external";
      location: string;
      publishChannelId: string;
      publishMessage: boolean;
      recurrence: "none" | "daily" | "weekly" | "biweekly";
      voiceChannelId: string;
    };
    discordCleanupOnComplete: boolean;
    // Duración del evento en HORAS (el API guarda minutos: ver minutesFromHours).
    // Admite decimales para los casos raros que necesitan minutos (0.25 = 15 min).
    durationHours: string;
    // Juego del evento (clave de la lista de juegos).
    game: string;
    imageUrl: string;
    paused: boolean;
    // Duración de la encuesta de Discord. Se guarda en horas: la unidad sólo
    // cambia cómo se escribe en el formulario.
    // Vacío = sin duración explícita: Discord la abre 24 h (su default).
    pollHours: string;
    pollHoursUnit: string;
    // Persona que cumple (plantilla cumple).
    birthdayUserId: string;
    recurrenceEnabled: boolean;
    recurrenceEvery: string;
    recurrenceUnit: string;
    recurrencePublishDaysBefore: string;
    reminderHours: number[];
    requiredRoleId: string;
    signupDeadline: string;
    // false = evento informativo (sin roster ni botones). Los cumpleaños
    // siempre son informativos: no hay a quién pedirle asistencia.
    signupEnabled: boolean;
    startsAt: string;
    status: string;
    tags: EventTag[];
    title: string;
    type: string;
  }>({
    characterEnabled: true,
    discord: defaultEventDiscord(),
    discordCleanupOnComplete: false,
    durationHours: "",
    game: "",
    imageUrl: "",
    paused: false,
    pollHours: "",
    pollHoursUnit: "hours",
    birthdayUserId: "",
    recurrenceEnabled: false,
    recurrenceEvery: "",
    recurrenceUnit: "days",
    recurrencePublishDaysBefore: "3",
    reminderHours: [],
    requiredRoleId: "",
    signupDeadline: "",
    signupEnabled: true,
    startsAt: "",
    status: "scheduled",
    tags: [],
    title: "",
    type: "raid",
  });
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [eventImages, setEventImages] = useState<EventImage[]>([]);
  const [eventImagesLoading, setEventImagesLoading] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  // Juegos del módulo de eventos (WoW, LoL, …): cada uno trae sus roles de
  // inscripción. El evento elige juego y de ahí salen sus roles + catálogo.
  const [eventGames, setEventGames] = useState<EventGameOption[]>([]);
  // Juego elegido en el formulario: dice si el evento publica una encuesta de
  // Discord (plantilla "encuesta") y por lo tanto si se pide su duración.
  const eventFormGame = eventGames.find((game) => game.key === eventForm.game);
  // Qué campos tienen sentido para la plantilla elegida. Sin esto el formulario
  // mostraba todo siempre: un cumpleaños pedía personaje, recordatorios, rol
  // mínimo y una duración en horas, cuando dura el día entero y no se anota
  // nadie. Cada plantilla declara lo suyo.
  const eventFormFields = useMemo(() => {
    const esCumple = eventFormGame?.birthday === true;
    const esEncuesta = eventFormGame?.poll === true;
    // Un cumpleaños nunca pide asistencia. El resto sí, salvo que el staff
    // apague "Pedir asistencia": ahí el evento pasa a ser un aviso informativo
    // y todo lo que cuelga de la inscripción (cierre, rol mínimo,
    // recordatorios, roster) deja de tener sentido.
    const asistencia = !esCumple && eventForm.signupEnabled !== false;
    return {
      // Personaje, cierre de inscripciones, rol mínimo, recordatorios y el roster
      // de clases/specs: nada de eso aplica a un cumpleaños.
      birthdayUser: esCumple,
      // Sin hora: el cumpleaños dura el día entero.
      dateOnly: esCumple,
      deadline: asistencia,
      duration: !esCumple,
      pollDuration: esEncuesta,
      // Rol mínimo y recordatorios: dependen de que haya gente que se anote.
      reminders: asistencia,
      requiredRole: asistencia,
      // El cumpleaños se anuncia cuando empieza: no hay "publicar X días antes".
      publishWindow: !esCumple,
      signup: !esCumple,
      signupEnabled: asistencia,
      wholeDay: esCumple,
    };
  }, [eventForm.signupEnabled, eventFormGame]);
  // Catálogo de specs de inscripción (estilo Raid Helper). Los roles de cada
  // tipo de evento salen del código (event-templates), no de la guild.
  const [eventSpecs, setEventSpecs] = useState<RaidSpec[]>([]);
  // Tipos de evento (solo lectura en el panel): qué roles y qué catálogo trae
  // cada uno. Los define el código.
  const [eventTemplates, setEventTemplates] = useState<EventTemplateSummary[]>(
    [],
  );
  const [classEmojis, setClassEmojis] = useState<Record<string, MappingEmoji>>(
    {},
  );
  // Tarjeta Configuraciones del panel Admin (ahí vive el informe de
  // asistencia, que necesita la lista de miembros de la guild).
  const [showMainConfig, setShowMainConfig] = useState(false);
  const [savingAction, setSavingAction] = useState<
    | "config"
    | "xp"
    | "panel"
    | "daily"
    | "dailyMessage"
    | "eventRoles"
    | "modules"
    | "permissions"
    | "karuta"
    | null
  >(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [boosters, setBoosters] = useState<GuildBooster[]>([]);
  // Colores del rol de Server Booster: el nombre va con ese degradado en Inicio
  // y el anillo que gira del ranking sale de acá.
  const [boosterRole, setBoosterRole] = useState<BoosterRoleColors | null>(
    null,
  );
  const [boostersLoading, setBoostersLoading] = useState(true);
  const [raidLeads, setRaidLeads] = useState<GuildMemberCard[]>([]);
  const [monthlyLeaders, setMonthlyLeaders] = useState<LeaderboardEntry[]>([]);
  const [monthlyLeadersLoading, setMonthlyLeadersLoading] = useState(true);
  const [newMembers, setNewMembers] = useState<NewMemberCard[]>([]);
  const [newMembersLoading, setNewMembersLoading] = useState(true);
  // Guild de los datos que están en pantalla: al cambiar de guild hay que
  // limpiar, al cambiar de pestaña no.
  const boostersGuildRef = useRef<string | null>(null);
  const raidLeadsGuildRef = useRef<string | null>(null);
  const monthlyLeadersGuildRef = useRef<string | null>(null);
  const newMembersGuildRef = useRef<string | null>(null);
  const [gamesLoading, setGamesLoading] = useState(true);
  const dashboardGuildRef = useRef<string | null>(null);
  const gameTrackRef = useRef<HTMLDivElement | null>(null);
  // Posición del carrusel de juegos: se guarda al desmontarlo para retomar donde
  // iba. Volver a cero se ve como un corte (la lista salta al principio).
  const gameMarqueeOffsetRef = useRef(0);
  const [gameActivity, setGameActivity] =
    useState<GuildGameActivityResponse | null>(null);
  // El marquee necesita el track repetido: ver GAME_MARQUEE_TARGET_TILES.
  const marqueeGames = useMemo(() => {
    const games = gameActivity?.games ?? [];
    if (games.length === 0) {
      return [];
    }
    // Pares: la mitad del track tiene que ser una copia exacta de la otra mitad.
    const pairs = Math.max(
      1,
      Math.ceil(GAME_MARQUEE_TARGET_TILES / (2 * games.length)),
    );
    return Array.from({ length: pairs * 2 }, () => games).flat();
  }, [gameActivity]);
  // Juegos "más jugados" (la llama del carrusel): el ranking lo hace el API por
  // jugadores distintos, así que acá solo se cortan los primeros. Se marca por
  // juego y no por posición porque el track es la misma lista repetida.
  const hotGameKeys = useMemo(() => {
    const games = gameActivity?.games ?? [];
    return new Set(
      games
        .filter((game) => game.players >= GAME_HOT_MIN_PLAYERS)
        .slice(0, GAME_HOT_COUNT)
        .map((game) => game.applicationId ?? game.name),
    );
  }, [gameActivity]);
  const [communications, setCommunications] = useState<Communication[]>([]);
  const [published, setPublished] = useState<Communication[]>([]);
  const [publishedLoading, setPublishedLoading] = useState(true);

  // ── Listas del panel Admin, ranking y colecciones ─────────────────
  // Mismo mecanismo que las tabs, pero acá abajo porque dependen de estados
  // que se declaran en este bloque (leaderboard, auditoría, comunicados).

  // Borradores: solo los ve quien puede gestionar comunicados, porque
  // `communications` se pide únicamente con ese permiso (si no, queda vacía).
  // Se muestran arriba del tablero (son lo que falta publicar) y quedan fuera
  // del orden del tablero y del arrastre.
  const draftComunicados = useMemo(
    () => communications.filter((comm) => !comm.publishedAt),
    [communications],
  );

  // Busca por slug en todo lo que la persona puede ver: si no incluyera los
  // borradores, abrir uno desde el tablero no encontraría nada y el slug se
  // limpiaría solo.
  const slugComunicados = useMemo(
    () => [...draftComunicados, ...published],
    [draftComunicados, published],
  );

  // Registro de auditoría: buscador por autor/acción/detalle (la acción se
  // busca también por su etiqueta legible, que es lo que se ve).
  const visibleAuditLogs = useMemo(
    () =>
      sortByOrder(
        auditLogs.filter((entry) =>
          matchesSearch(
            `${entry.actorName ?? ""} ${entry.action} ${auditActionLabel(entry.action)} ${entry.details ?? ""}`,
            auditSearch,
          ),
        ),
        auditOrder,
        (entry) => entry.createdAt,
        (entry) => entry.actorName ?? "",
      ),
    [auditLogs, auditOrder, auditSearch],
  );

  // Ranking de XP: buscador por nombre y orden por columna (arranca en nivel).
  const visibleLeaderboard = useMemo(
    () =>
      sortLeaderboard(
        leaderboard.filter((entry) =>
          matchesSearch(
            `${entry.nickname ?? ""} ${entry.username ?? ""}`,
            leaderboardSearch,
          ),
        ),
        leaderboardSort,
      ),
    [leaderboard, leaderboardSearch, leaderboardSort],
  );

  const toggleLeaderboardSort = useCallback((key: LeaderboardSortKey) => {
    setLeaderboardSort((current) =>
      current.key === key
        ? {
            direction: current.direction === "asc" ? "desc" : "asc",
            key,
          }
        : { direction: LEADERBOARD_SORT_START[key], key },
    );
  }, []);

  // Etiquetas usadas en los comunicados del tablero (alimentan el filtro).
  const boardTagOptions = useMemo(
    () => tagOptionsFrom([...published, ...draftComunicados]),
    [draftComunicados, published],
  );

  // Comunicados del tablero que pasan el filtro de etiqueta y el buscador.
  const matchesComunicadoFilters = useMemo(() => {
    return (comm: Communication): boolean =>
      matchesTagFilter(comm.tags ?? [], comunicadoTagFilter) &&
      matchesSearch(`${comm.title} ${comm.content}`, comunicadoSearch);
  }, [comunicadoSearch, comunicadoTagFilter]);

  // Orden del tablero: el que el staff armó arrastrando (ya viene del API).
  const visiblePublished = useMemo(() => {
    const filtered = published.filter(matchesComunicadoFilters);
    return sortByOrder(
      filtered,
      comunicadoOrder,
      (comm) => comm.publishedAt,
      (comm) => comm.title,
    );
  }, [comunicadoOrder, matchesComunicadoFilters, published]);

  // Borradores con el mismo filtro. El orden propio del tablero (`position`) no
  // los toca: se listan por fecha, del más nuevo al más viejo.
  const visibleDrafts = useMemo(
    () =>
      sortByOrder(
        draftComunicados.filter(matchesComunicadoFilters),
        "newest",
        (comm) => comm.updatedAt,
        (comm) => comm.title,
      ),
    [draftComunicados, matchesComunicadoFilters],
  );
  const [landingPreview, setLandingPreview] = useState<
    PublicLeaderboardEntry[]
  >([]);
  const [commEditor, setCommEditor] = useState<
    (CommunicationInput & { id: string | null }) | null
  >(null);
  const [activeTab, setActiveTab] = useState<HubTab>(() => tabFromHash());
  // Sub-secciones de la pestaña abierta (la primera es la que se ve si no
  // elegiste ninguna). Arranca con la sección del hash para que un enlace
  // directo (#/raids/logs) abra esa página.
  const [tabSections, setTabSections] = useState<Record<string, string>>(() => {
    const { tab, section } = parseLocationHash();
    return section ? { [tab]: section } : {};
  });

  // Sección activa de una pestaña: la última elegida o la primera.
  function sectionFor(tab: HubTab): string {
    const sections = TAB_SECTIONS[tab];
    if (!sections || sections.length === 0) {
      return "";
    }
    const saved = tabSections[tab];
    return sections.some((section) => section.key === saved)
      ? (saved as string)
      : sections[0].key;
  }

  function goToSection(tab: HubTab, section: string): void {
    setTabSections((current) => ({ ...current, [tab]: section }));
    setActiveTab(tab);
  }

  // Página propia de un evento: la lista vive en #/eventos y cada evento en
  // #/eventos/<slug del título>, así el enlace se puede leer y compartir (y el
  // botón atrás del navegador vuelve a la lista).
  function openEvent(event: HubEvent): void {
    setActiveTab("eventos");
    setEventKey(eventSlug(event, events));
  }

  function goToEventsList(): void {
    setEventKey(null);
    if (activeTab !== "eventos") {
      setActiveTab("eventos");
    }
  }
  // Tema visual: oscuro por defecto, con persistencia en localStorage. El
  // atributo ya viene puesto desde index.html (script previo al primer pintado):
  // leerlo evita que React y el documento queden en desacuerdo, y cubre el caso
  // en que localStorage no esté disponible.
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const applied = document.documentElement.dataset.theme;
    if (applied === "light" || applied === "dark") {
      return applied;
    }
    try {
      const stored = window.localStorage.getItem("bonafide-theme");
      return stored === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [karpindomoMsg, setKarpindomoMsg] = useState(KARPINDOMO_LINES[0] ?? "");
  const [karpindomoOpen, setKarpindomoOpen] = useState(false);
  // La sugerencia sale de la burbuja del mayordomo (el módulo del nav se fue).
  const [suggestionOpen, setSuggestionOpen] = useState(false);
  // Menú del topbar en pantallas angostas. Ahí el nav completo no entra: ocho
  // módulos en una barra de 390 px se parten en tres filas y se comen un cuarto
  // de la pantalla. Abajo de 1024 px el nav pasa a un panel que se abre con el
  // botón de la izquierda, y cada módulo con subsecciones se despliega al
  // tocarlo (en táctil no hay hover, así que el submenú no puede depender de él).
  const [navOpen, setNavOpen] = useState(false);
  const [navExpanded, setNavExpanded] = useState<HubTab | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialog | null>(
    null,
  );
  const [loadingSession, setLoadingSession] = useState(false);
  const [loadingGuildData, setLoadingGuildData] = useState(false);
  // Indica que ya terminó la PRIMERA validación de sesión. Antes de eso
  // mostramos un spinner (no la landing) para evitar el parpadeo de login.
  const [sessionReady, setSessionReady] = useState(false);
  const loading = loadingSession || loadingGuildData;
  const importFileRef = useRef<HTMLInputElement | null>(null);

  // Cerrar el panel del topbar al tocar afuera o con Escape. Se registra sólo
  // mientras está abierto para no dejar un listener global siempre activo.
  useEffect(() => {
    if (!navOpen) {
      return undefined;
    }
    const close = (event: Event): void => {
      const target = event.target as Element | null;
      if (target?.closest(".topbar")) {
        return;
      }
      setNavOpen(false);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setNavOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [navOpen]);

  const pushToast = useCallback(
    (message: string, kind: ToastKind = "success"): void => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((current) => [...current, { id, kind, message }]);
      setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
      }, 4000);
    },
    [],
  );

  // Karpindomo random: solo con sesión. La primera vez aparece sí o sí al
  // poco de entrar; después sigue apareciendo solo con tiempos aleatorios.
  useEffect(() => {
    if (!username) {
      setKarpindomoOpen(false);
      return;
    }

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let dismissId: ReturnType<typeof setTimeout> | undefined;

    const appear = (): void => {
      if (cancelled) {
        return;
      }
      const line =
        KARPINDOMO_LINES[Math.floor(Math.random() * KARPINDOMO_LINES.length)] ??
        KARPINDOMO_LINES[0];
      setKarpindomoMsg(line);
      setKarpindomoOpen(true);
      dismissId = setTimeout(() => {
        if (!cancelled) {
          setKarpindomoOpen(false);
        }
      }, 10_000);
    };

    const schedule = (first: boolean): void => {
      if (cancelled) {
        return;
      }
      const delay = first
        ? 15_000 + Math.floor(Math.random() * 30_000) // 15s a 45s
        : 45_000 + Math.floor(Math.random() * 180_000); // 45s a 3m45s
      timeoutId = setTimeout(() => {
        if (cancelled) {
          return;
        }
        // La primera vez aparece siempre; después ~70% por ciclo.
        if (first || Math.random() < 0.7) {
          appear();
        }
        schedule(false);
      }, delay);
    };

    schedule(true);

    return () => {
      cancelled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      if (dismissId) {
        clearTimeout(dismissId);
      }
    };
  }, [username]);

  const selectedGuild = useMemo(
    () => guilds.find((guild) => guild.id === selectedGuildId) ?? null,
    [guilds, selectedGuildId],
  );
  const selectedGuildIcon = guildIconUrl(selectedGuild);
  const isAdminOwner = canAccessAdmin(selectedGuild);
  const adminAccessModules = adminAccess?.modules ?? [];
  // ¿Puede entrar al panel Admin? El owner siempre; el staff solo si tiene
  // algún módulo otorgado por rol (adminRoleModules).
  const adminEnabled = isAdminOwner || adminAccessModules.length > 0;
  // ¿Puede usar un módulo puntual del Admin?
  const canAccess = (module: string): boolean =>
    isAdminOwner || adminAccessModules.includes(module);
  const canManageRaidLogs = canAccess("raids");

  // Rango efectivo del usuario logueado, para el chip (owner/admin/officer).
  const myTier: "owner" | StaffTier | null = isAdminOwner
    ? "owner"
    : tierForModules(adminAccessModules);

  // Roles asignados a cada rango, para la vista por jerarquía. Los que tienen
  // permisos sueltos (no el rango completo) van a "custom": así el resumen no
  // esconde a nadie que sí tenga acceso al panel. El orden de guildRoles (por
  // posición) deja primero el rol más alto de cada rango.
  const staffByTier = useMemo<Record<StaffTier | "custom", GuildRole[]>>(() => {
    const byTier: Record<StaffTier | "custom", GuildRole[]> = {
      admin: [],
      officer: [],
      subofficer: [],
      custom: [],
    };
    for (const role of guildRoles) {
      const rule = (config.adminRoleModules ?? []).find(
        (entry) => entry.roleId === role.id,
      );
      const modules = rule?.modules ?? [];
      if (modules.length === 0) {
        continue;
      }
      byTier[tierForModules(modules) ?? "custom"].push(role);
    }
    return byTier;
  }, [config.adminRoleModules, guildRoles]);

  // Los rangos del panel toman SU color de los roles de Discord que tienen
  // asignados (el primero de cada rango, o sea el de mayor posición): así las
  // plaquitas de la jerarquía, los chips de rango, las tarjetas del panel y el
  // chip de usuario quedan como un reflejo de Discord, con el DEGRADADO del rol
  // si tiene dos colores (los --tier-*-2-* son ese segundo color). Se escriben
  // como variables CSS en el <html>, encima de la paleta fija de styles.css:
  // esa paleta queda de valor por defecto para un rango sin roles, y el CSS
  // sigue eligiendo la variante de texto de cada tema (por eso el efecto
  // depende también de `theme`).
  useEffect(() => {
    const root = document.documentElement;
    const tierKeys = [
      "owner",
      "admin",
      "officer",
      "subofficer",
      "custom",
    ] as const;
    const properties = tierKeys.flatMap((tier) => [
      `--tier-${tier}`,
      `--tier-${tier}-2`,
      `--tier-${tier}-rgb`,
      `--tier-${tier}-2-rgb`,
      `--tier-${tier}-text`,
      `--tier-${tier}-2-text`,
    ]);
    for (const property of properties) {
      root.style.removeProperty(property);
    }

    const apply = (
      tier: (typeof tierKeys)[number],
      hex: string | null,
      secondary: string | null,
    ): void => {
      if (!hex) {
        return;
      }
      const [r, g, b] = tagRgb(hex);
      const [r2, g2, b2] = tagRgb(secondary ?? hex);
      root.style.setProperty(`--tier-${tier}`, hex);
      root.style.setProperty(`--tier-${tier}-rgb`, `${r}, ${g}, ${b}`);
      root.style.setProperty(`--tier-${tier}-text`, tierTextColor(hex, theme));
      root.style.setProperty(`--tier-${tier}-2`, secondary ?? hex);
      root.style.setProperty(`--tier-${tier}-2-rgb`, `${r2}, ${g2}, ${b2}`);
      root.style.setProperty(
        `--tier-${tier}-2-text`,
        tierTextColor(secondary ?? hex, theme),
      );
    };

    // Admin y "Super Admin" (la plaquita del owner) comparten color: en
    // Discord el rango máximo de staff es el mismo rol que da el panel.
    const adminRole = staffByTier.admin[0];
    const adminColor = roleColorHex(adminRole?.color);
    const adminSecondary = roleColorHex(adminRole?.secondaryColor);
    apply("admin", adminColor, adminSecondary);
    apply("owner", adminColor, adminSecondary);

    for (const tier of ["officer", "subofficer", "custom"] as const) {
      const role = staffByTier[tier][0];
      apply(
        tier,
        roleColorHex(role?.color),
        roleColorHex(role?.secondaryColor),
      );
    }
  }, [staffByTier, theme]);

  async function refreshSession(): Promise<void> {
    setLoadingSession(true);
    try {
      const me = await getMe();
      if (!me) {
        setUsername(null);
        setGuilds([]);
        setSelectedGuildId(null);
        setConfig({});
        setWidgetStatus(null);
        return;
      }

      const nextGuilds = await getGuilds();
      setMe(me);
      setUsername(me.global_name ?? me.username);
      setGuilds(nextGuilds);
      setSelectedGuildId((current) => current ?? nextGuilds[0]?.id ?? null);
    } catch (error) {
      void error;
      pushToast("No se pudo validar la sesión.", "error");
    } finally {
      setLoadingSession(false);
      setSessionReady(true);
    }
  }

  useEffect(() => {
    void refreshSession();
  }, []);

  // Aplica el tema elegido al documento y lo persiste. El color de la barra del
  // navegador sale de la propia variable del tema (--bg-1): una sola fuente de
  // verdad en vez de repetir los hex acá.
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    const background = getComputedStyle(document.documentElement)
      .getPropertyValue("--bg-1")
      .trim();
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && background) {
      meta.setAttribute("content", background);
    }
    try {
      window.localStorage.setItem("bonafide-theme", theme);
    } catch {
      // Almacenamiento no disponible: el tema solo vale para esta sesión.
    }
  }, [theme]);

  // Otra pestaña puede cambiar el tema: sin esto una queda en claro y la otra en
  // oscuro hasta que se recargue.
  useEffect(() => {
    const onStorage = (event: StorageEvent): void => {
      if (
        event.key === "bonafide-theme" &&
        (event.newValue === "light" || event.newValue === "dark")
      ) {
        setTheme(event.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // La config de XP tiene muchos campos: en lugar de marcar cada editor,
  // comparamos el estado actual contra el último guardado.
  useEffect(() => {
    if (!xpConfig) {
      return;
    }
    setXpDirty(JSON.stringify(xpConfig) !== savedXpRef.current);
  }, [xpConfig]);

  useEffect(() => {
    if (!selectedGuildId) {
      return;
    }

    let cancelled = false;
    setConfigLoaded(false);
    setConfig({});
    setLoadingGuildData(true);
    Promise.all([
      getGuildConfig(selectedGuildId),
      getGuildWidgetStatus(selectedGuildId),
      getLeaderboard(selectedGuildId),
      // La config de XP se carga junto con el leaderboard para que los
      // colores por nivel estén listos al primer render (evita el flash de
      // nombres blancos al entrar al Dashboard). Un fallo acá no rompe el
      // resto de la carga.
      getXpConfig(selectedGuildId).catch(() => null),
      // Etiquetas: también aparte, y no sólo en el panel, porque los editores
      // de eventos y comunicados las necesitan. La primera vez el API las
      // importa del uso previo y devuelve la lista ya poblada.
      listGuildTags(selectedGuildId).catch(() => []),
    ])
      .then(
        ([
          nextConfig,
          nextWidgetStatus,
          nextLeaderboard,
          nextXpConfig,
          nextGuildTags,
        ]) => {
          if (cancelled) {
            return;
          }

          setConfig(nextConfig);
          setConfigDirty(false);
          setDirtyModules(new Set());
          setWidgetStatus(nextWidgetStatus);
          setLeaderboard(nextLeaderboard);
          setXpConfig(nextXpConfig);
          setGuildTags(nextGuildTags);
          savedXpRef.current = nextXpConfig
            ? JSON.stringify(nextXpConfig)
            : null;
          setXpDirty(false);
        },
      )
      .catch((error: unknown) => {
        if (!cancelled) {
          void error;
          pushToast("No se pudo cargar la configuración.", "error");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setConfigLoaded(true);
          setLoadingGuildData(false);
        }
      });

    // Permisos de admin: se cargan por separado para que un fallo acá no
    // rompa el resto de los datos de la guild.
    getAdminAccess(selectedGuildId)
      .then((next) => {
        if (!cancelled) {
          setAdminAccess(next);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAdminAccess({ modules: [], owner: false });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedGuildId]);
  const canManageComunicados = canAccess("comunicados");

  useEffect(() => {
    // La lista completa (con borradores) la pide quien puede gestionarlos: es
    // la que alimenta los borradores del tablero del hub.
    if (!selectedGuildId || !canManageComunicados) {
      setCommunications([]);
      return;
    }
    let cancelled = false;
    listCommunications(selectedGuildId)
      .then((list) => {
        if (!cancelled) {
          setCommunications(list);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // `canAccess` se recrea en cada render: la dependencia es el booleano.
  }, [selectedGuildId, canManageComunicados]);

  useEffect(() => {
    if (!selectedGuildId) {
      setPublished([]);
      setPublishedLoading(true);
      return;
    }
    let cancelled = false;
    setPublishedLoading(true);
    listPublishedCommunications(selectedGuildId)
      .then((list) => {
        if (!cancelled) {
          setPublished(list);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setPublishedLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedGuildId]);

  useEffect(() => {
    if (!selectedGuildId || activeTab !== "raids") {
      setRaidLogs([]);
      setRaidLogsLoading(false);
      return;
    }
    let cancelled = false;
    let firstLoad = true;

    const refreshRaidLogs = (): void => {
      if (firstLoad) {
        setRaidLogsLoading(true);
      }
      void listRaidLogs(selectedGuildId)
        .then((logs) => {
          if (!cancelled) {
            setRaidLogs(logs);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) {
            setRaidLogsLoading(false);
            firstLoad = false;
          }
        });
    };

    refreshRaidLogs();

    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedGuildId]);

  useEffect(() => {
    if (!selectedGuildId || activeTab !== "karuta") {
      setKarutaCards([]);
      setKarutaAlbums([]);
      setKarutaLoading(false);
      return;
    }
    let cancelled = false;

    const refreshKaruta = (): Promise<void> => {
      return Promise.allSettled([
        getKarutaCards(selectedGuildId),
        getKarutaAlbums(selectedGuildId),
      ]).then(([cards, albums]) => {
        if (cancelled) {
          return;
        }
        if (cards.status === "fulfilled") {
          setKarutaCards(cards.value);
        }
        if (albums.status === "fulfilled") {
          setKarutaAlbums(albums.value);
        }
      });
    };

    let firstLoad = true;
    const runRefresh = (): void => {
      if (firstLoad) {
        setKarutaLoading(true);
      }
      void refreshKaruta().finally(() => {
        if (!cancelled) {
          setKarutaLoading(false);
          firstLoad = false;
        }
      });
    };

    runRefresh();

    // Con la pestaña en segundo plano no se pide nada: el poll de 20 s seguía
    // corriendo y cada vuelta es egress del API. Al volver el foco se refresca.
    const runIfVisible = (): void => {
      if (document.visibilityState === "visible") {
        runRefresh();
      }
    };
    const refreshTimer = window.setInterval(runIfVisible, 20_000);
    document.addEventListener("visibilitychange", runIfVisible);
    window.addEventListener("focus", runIfVisible);

    return () => {
      cancelled = true;
      window.clearInterval(refreshTimer);
      document.removeEventListener("visibilitychange", runIfVisible);
      window.removeEventListener("focus", runIfVisible);
    };
  }, [activeTab, selectedGuildId]);

  // La lista de eventos la usan la tab del módulo, el historial de Admin y el
  // menú del nav. Se carga con el MÓDULO habilitado (no solo al entrar a la
  // tab): el menú se abre desde cualquier lado, y al entrar por primera vez
  // desde Inicio el desplegable decía "No hay eventos próximos" aunque hubiera.
  useEffect(() => {
    const adminEvents = activeTab === "admin" && canAccess("eventos");
    if (
      !selectedGuildId ||
      (activeTab !== "eventos" && !adminEvents && !eventsModuleOn)
    ) {
      setEvents([]);
      setEventsLoading(false);
      return;
    }
    let cancelled = false;
    setEventsLoading(true);
    getEvents(selectedGuildId)
      .then((list) => {
        if (!cancelled) {
          setEvents(list);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setEventsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, eventsModuleOn, selectedGuildId]);

  // El catálogo de specs de inscripción se carga en la tab Eventos, que es
  // donde se usa (selector de inscripción y roster).
  useEffect(() => {
    if (!selectedGuildId || activeTab !== "eventos") {
      setEventSpecs([]);
      return;
    }
    let cancelled = false;
    getEventSpecs(selectedGuildId)
      .then((list) => {
        if (!cancelled) {
          setEventSpecs(list);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedGuildId]);

  // Tipos de evento: los roles de cada uno salen del código. Los usa el
  // selector del formulario de evento, el roster y los avisos.
  useEffect(() => {
    if (!selectedGuildId || activeTab !== "eventos") {
      return;
    }
    let cancelled = false;
    getEventGames(selectedGuildId)
      .then((list) => {
        if (cancelled) {
          return;
        }
        setEventGames(list);
        // Un evento nuevo arranca con el primer juego (normalmente WoW).
        setEventForm((current) =>
          current.game ? current : { ...current, game: list[0]?.key ?? "" },
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedGuildId]);

  // Tipos de evento disponibles en el módulo. Los ve el staff de eventos
  // (Sub Officer en adelante); los emojis de cada rol salen del registro de
  // mapeos, que es solo para quien configura (si no puede, van sin emoji).
  useEffect(() => {
    if (!selectedGuildId || activeTab !== "admin" || !canAccess("eventos")) {
      return;
    }
    let cancelled = false;
    const mappings = canAccess("config")
      ? getGuildMappings(selectedGuildId).catch(() => [] as MappingGroup[])
      : Promise.resolve([] as MappingGroup[]);
    Promise.all([getEventTemplates(selectedGuildId), mappings])
      .then(([templates, groups]) => {
        if (cancelled) {
          return;
        }
        setEventTemplates(
          templates.map((template) => {
            const roleGroup = groups.find(
              (group) => group.key === `role.${template.key}`,
            );
            return {
              ...template,
              roles: template.roles.map((role) => {
                const emoji = roleGroup?.rows.find(
                  (row) => row.key === `role.${template.key}.${role.key}`,
                )?.emoji;
                if (!emoji || (!emoji.emojiId && !emoji.unicode)) {
                  return role;
                }
                const hasCustomEmoji = Boolean(emoji.emojiId);
                return {
                  ...role,
                  animated: hasCustomEmoji && Boolean(emoji.animated),
                  emoji: hasCustomEmoji ? undefined : emoji.unicode,
                  emojiId: emoji.emojiId,
                  emojiName: emoji.emojiName,
                };
              }),
            };
          }),
        );
        const classRows =
          groups.find((group) => group.key === "class")?.rows ?? [];
        setClassEmojis(
          Object.fromEntries(
            classRows
              .filter((row) => row.emoji)
              .map((row) => [row.label, row.emoji as MappingEmoji]),
          ),
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, selectedGuildId, adminAccess]);

  // Emoji de clase para la página del evento. El registro de mapeos es
  // admin-only, así que quien abre un evento sin ser staff lo saca del roster
  // (mismo emoji que ve en Raids → Roster).
  useEffect(() => {
    if (!selectedGuildId || activeTab !== "eventos") {
      return;
    }
    let cancelled = false;
    getGuildRoster(selectedGuildId)
      .then((data) => {
        const emojis = data?.classEmojis;
        if (!cancelled && emojis && Object.keys(emojis).length > 0) {
          setClassEmojis((current) => ({ ...current, ...emojis }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedGuildId]);

  // Canales de texto/voz para el editor de publicación en Discord de un
  // evento (solo staff). Se cargan la primera vez que se abre el form; el
  // panel Admin usa su propia carga de canales.
  useEffect(() => {
    if (
      !selectedGuildId ||
      activeTab !== "eventos" ||
      !showEventForm ||
      !canAccess("eventos")
    ) {
      return;
    }
    const missingVoice = voiceChannels.length === 0;
    const missingText = textChannels.length === 0;
    const missingRoles = guildRoles.length === 0;
    if (!missingVoice && !missingText && !missingRoles) {
      return;
    }
    let cancelled = false;
    // Roles de la guild para el campo "Rol mínimo" del evento.
    if (missingRoles) {
      getGuildRoles(selectedGuildId)
        .then((roles) => {
          if (!cancelled) {
            setGuildRoles(roles);
          }
        })
        .catch(() => {});
    }
    // Miembros para el selector de "Cumpleaños de". Se pide una sola vez y sólo
    // cuando hace falta: es la lista completa del servidor.
    getGuildMembers(selectedGuildId)
      .then((members) => {
        if (!cancelled) {
          setGuildMembersForPicker(members);
        }
      })
      .catch(() => {});
    // Una promesa por lista, con su lugar fijo: cuando sólo faltaba una, el
    // índice fijo (`lists[0]` / `lists[1]`) leía la posición equivocada y no
    // guardaba nada.
    if (missingVoice || missingText) {
      Promise.all([
        missingVoice
          ? getGuildVoiceChannels(selectedGuildId)
          : Promise.resolve(null),
        missingText
          ? getGuildTextChannels(selectedGuildId)
          : Promise.resolve(null),
      ])
        .then(([voiceList, textList]) => {
          if (cancelled) {
            return;
          }
          if (voiceList) {
            setVoiceChannels(voiceList);
          }
          if (textList) {
            setTextChannels(textList);
          }
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGuildId, activeTab, showEventForm]);

  // Canales de texto para el editor de comunicados. El modal se abre desde la
  // tab Comunicados, donde los canales no se cargan (eso pasa en Admin y en el
  // form de eventos), así que el selector de "Canal de publicación" llegaba
  // vacío y la única opción era "Sin canal (solo web)".
  useEffect(() => {
    if (!commEditor || !selectedGuildId || textChannels.length > 0) {
      return;
    }
    let cancelled = false;
    getGuildTextChannels(selectedGuildId)
      .then((channels) => {
        if (!cancelled) {
          setTextChannels(channels);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commEditor, selectedGuildId, textChannels.length]);

  // Roles de la guild: si hay eventos con rol requerido, cargamos los roles
  // para poder mostrar el nombre del rol en la tarjeta (y no "un rol").
  useEffect(() => {
    if (
      activeTab !== "eventos" ||
      !selectedGuildId ||
      guildRoles.length > 0 ||
      !events.some((entry) => entry.requiredRoleId)
    ) {
      return;
    }
    let cancelled = false;
    getGuildRoles(selectedGuildId)
      .then((roles) => {
        if (!cancelled) {
          setGuildRoles(roles);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, selectedGuildId, events, guildRoles.length]);

  // Roles de la guild para CUALQUIER miembro: el ranking pinta el nombre con
  // el color del rol de nivel (con su degradado), así que los colores tienen
  // que estar cargados también para quien no es staff.
  useEffect(() => {
    if (!selectedGuildId) {
      setGuildRoles([]);
      return;
    }
    let cancelled = false;
    getGuildRoles(selectedGuildId)
      .then((roles) => {
        if (!cancelled) {
          setGuildRoles(roles);
        }
      })
      .catch(() => {
        // Sin roles el nombre queda sin color: no rompe la vista.
      });
    return () => {
      cancelled = true;
    };
  }, [selectedGuildId]);

  // Quita manualmente una carta del registro de posesión (admin/owner).
  function handleDeleteKarutaCard(card: KarutaCard): void {
    if (!selectedGuildId) {
      return;
    }
    setConfirmDialog({
      kind: "danger",
      title: "Quitar carta",
      message: `¿Quitar "${card.cardName ?? "esta carta"}" del listado?`,
      onConfirm: () => {
        void (async () => {
          try {
            await deleteKarutaCard(selectedGuildId, card.id);
            setKarutaCards((current) =>
              current.filter((entry) => entry.id !== card.id),
            );
            pushToast("Carta quitada del registro.", "success");
          } catch (error) {
            pushToast(
              error instanceof Error
                ? error.message
                : "No se pudo quitar la carta.",
              "error",
            );
          }
        })();
      },
    });
  }

  function handleDeleteKarutaAlbum(album: KarutaAlbum): void {
    if (!selectedGuildId) {
      return;
    }
    setConfirmDialog({
      kind: "danger",
      title: "Quitar colección",
      message: `¿Quitar "${album.albumName ?? "esta colección"}" de la sección?`,
      onConfirm: () => {
        void (async () => {
          try {
            await deleteKarutaAlbum(selectedGuildId, album.id);
            setKarutaAlbums((current) =>
              current.filter((entry) => entry.id !== album.id),
            );
            pushToast("Colección quitada.", "success");
          } catch (error) {
            pushToast(
              error instanceof Error
                ? error.message
                : "No se pudo quitar la colección.",
              "error",
            );
          }
        })();
      },
    });
  }

  async function handleEventSignup(
    eventId: string,
    input: {
      character?: string;
      role?: string;
      spec?: string;
      status: string;
      wowClass?: string;
    },
  ): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      const signup = await upsertEventSignup(selectedGuildId, eventId, input);
      const list = await getEvents(selectedGuildId);
      setEvents(list);
      if (input.status === "yes" && signup.status === "bench") {
        pushToast(
          "Sin el rol requerido, la inscripción queda como Bench (fuera del roster principal).",
          "success",
        );
      } else {
        pushToast("Inscripción guardada.", "success");
      }
    } catch (error) {
      pushToast(
        error instanceof Error
          ? error.message
          : "No se pudo guardar la inscripción.",
        "error",
      );
    }
  }

  // El staff corrige la inscripción de OTRO miembro (estado, rol, clase/spec,
  // personaje): misma información que la inscripción propia, pero para
  // cualquiera y sin pasar por el "rol mínimo" automático.
  async function handleStaffEventSignup(
    eventId: string,
    userId: string,
    input: {
      character?: string;
      notify?: boolean;
      role?: string;
      spec?: string;
      status: string;
      wowClass?: string;
    },
  ): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      const result = await upsertMemberEventSignup(
        selectedGuildId,
        eventId,
        userId,
        input,
      );
      setEvents(await getEvents(selectedGuildId));
      pushToast(
        result.notified
          ? "Inscripción actualizada y avisada por MD."
          : "Inscripción actualizada.",
        "success",
      );
      if (input.notify && result.notifyError) {
        pushToast(`No se pudo avisar: ${result.notifyError}`, "error");
      }
    } catch (error) {
      pushToast(
        error instanceof Error
          ? error.message
          : "No se pudo actualizar la inscripción.",
        "error",
      );
    }
  }

  async function handleStaffRemoveEventSignup(
    eventId: string,
    userId: string,
    username: string,
    notify: boolean,
  ): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      const result = await deleteMemberEventSignup(
        selectedGuildId,
        eventId,
        userId,
        notify,
      );
      setEvents(await getEvents(selectedGuildId));
      pushToast(
        result.notified
          ? `Inscripción de ${username} quitada y avisada por MD.`
          : `Inscripción de ${username} quitada.`,
        "success",
      );
      if (notify && result.notifyError) {
        pushToast(`No se pudo avisar: ${result.notifyError}`, "error");
      }
    } catch (error) {
      pushToast(
        error instanceof Error
          ? error.message
          : "No se pudo quitar la inscripción.",
        "error",
      );
    }
  }

  async function handleRemoveEventSignup(eventId: string): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      await deleteMyEventSignup(selectedGuildId, eventId);
      if (me) {
        setEvents((current) =>
          current.map((event) =>
            event.id === eventId
              ? {
                  ...event,
                  signups: event.signups.filter(
                    (signup) => signup.userId !== me.id,
                  ),
                }
              : event,
          ),
        );
      }
      pushToast("Inscripción quitada.", "success");
    } catch (error) {
      pushToast(
        error instanceof Error
          ? error.message
          : "No se pudo quitar la inscripción.",
        "error",
      );
    }
  }

  // Resetear la inscripción: borra la inscripción y el personaje recordado,
  // así la próxima vez se anota desde cero.
  async function handleResetEventSignup(eventId: string): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      await resetMyEventSignup(selectedGuildId, eventId);
      if (me) {
        setEvents((current) =>
          current.map((event) =>
            event.id === eventId
              ? {
                  ...event,
                  signups: event.signups.filter(
                    (signup) => signup.userId !== me.id,
                  ),
                }
              : event,
          ),
        );
      }
      pushToast("Registro reseteado: se borró tu inscripción.", "success");
    } catch (error) {
      pushToast(
        error instanceof Error
          ? error.message
          : "No se pudo resetear el registro.",
        "error",
      );
    }
  }

  function handleDeleteEvent(event: HubEvent): void {
    if (!selectedGuildId) {
      return;
    }
    setConfirmDialog({
      kind: "danger",
      title: "Eliminar evento",
      message: event.recurrenceEnabled
        ? `¿Eliminar "${event.title}" y todas sus inscripciones? Es el molde de una serie: si lo eliminás, no se crean más ocurrencias (las que ya existen quedan).`
        : `¿Eliminar "${event.title}" y todas sus inscripciones?`,
      onConfirm: () => {
        void (async () => {
          try {
            const result = await deleteEvent(selectedGuildId, event.id);
            // El API puede responder ok sin haber borrado nada (id que no es de
            // esta guild). Antes la lista lo sacaba igual y el evento
            // "volvía" al recargar, sin ningún aviso.
            if (!result.deleted) {
              pushToast("El servidor no borró el evento.", "error");
              setEvents(await getEvents(selectedGuildId));
              return;
            }
            setEvents((current) =>
              current.filter((entry) => entry.id !== event.id),
            );
            if (result.discordFailed?.length) {
              pushToast(
                `Evento eliminado, pero Discord no dejó borrar: ${result.discordFailed.join(" | ")}`,
                "error",
              );
            } else {
              pushToast("Evento eliminado.", "success");
            }
          } catch (error) {
            pushToast(
              error instanceof Error
                ? error.message
                : "No se pudo eliminar el evento.",
              "error",
            );
          }
        })();
      },
    });
  }

  // Baja el informe de asistencia del evento (los anotados con su estado +
  // quiénes tienen el rol mínimo y no se anotaron). El CSV lo arma el API; el
  // PDF se arma en el navegador con los datos que ya tiene la tarjeta.
  // Descarga el informe del evento (CSV o PDF). Las dos salidas se arman del
  // mismo modelo que la ventana del informe, así el archivo tiene todo lo que se
  // ve en pantalla: el cruce con la ficha, quién vino de verdad y los avisos.
  async function handleDownloadEventReport(
    event: HubEvent,
    format: ReportFormat = "csv",
  ): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    setReportBusyEventId(event.id);
    try {
      // Las tres fuentes del cruce. Los dos extras son staff-only: si alguno
      // falla, el archivo sale igual con lo que se pudo leer.
      const [roster, rosterExpected, attendance] = await Promise.all([
        getGuildRoster(selectedGuildId).catch(() => null),
        getEventRoster(selectedGuildId, event.id).catch(() => null),
        getEventAttendance(selectedGuildId, event.id).catch(() => null),
      ]);
      const report = buildEventReport({
        attendance,
        event,
        game: event.game ?? "wow",
        gameLabel: eventGameLabel(eventGames, event.game),
        roster,
        rosterExpected,
        roles: rolesForGame(event.game),
        specs: specsForGame(event.game),
      });

      if (format === "csv") {
        downloadCsvFile(
          eventReportFileName(event.title, "csv"),
          eventReportCsv(report, event.title),
        );
      } else {
        downloadBlob(
          eventReportFileName(event.title, "pdf"),
          await eventReportPdf(report, event.title),
        );
      }
      pushToast(
        format === "csv" ? "Informe descargado." : "PDF descargado.",
        "success",
      );
    } catch (error) {
      pushToast(
        error instanceof Error
          ? `No se pudo generar el informe: ${error.message}`
          : "No se pudo generar el informe.",
        "error",
      );
    } finally {
      setReportBusyEventId(null);
    }
  }

  // Limpia la ocurrencia de una serie: se va el rastro de esa fecha en Discord
  // (aviso, recordatorios y evento agendado) y sus inscripciones; el molde
  // queda con su config y la serie avanza a la próxima fecha.
  function handleResetOccurrence(event: HubEvent): void {
    if (!selectedGuildId) {
      return;
    }
    setConfirmDialog({
      kind: "danger",
      title: "Limpiar ocurrencia",
      message: `Se borra en Discord el aviso y los recordatorios de "${event.title}", su roster queda archivado en el historial y la serie avanza a su próxima fecha (el molde se conserva).`,
      onConfirm: () => {
        void (async () => {
          try {
            const result = await resetEventOccurrence(
              selectedGuildId,
              event.id,
            );
            setEvents(await getEvents(selectedGuildId));
            const fecha = formatDateTime24(result.event.startsAt);
            if (result.discordFailed?.length) {
              pushToast(
                `Ocurrencia limpiada y serie movida al ${fecha}, pero Discord no dejó borrar: ${result.discordFailed.join(" | ")}`,
                "error",
              );
            } else {
              pushToast(`Ocurrencia limpiada. Próxima: ${fecha}.`, "success");
            }
            if (result.discordError) {
              pushToast(
                `No se pudo publicar la próxima ocurrencia: ${result.discordError}`,
                "error",
              );
            }
          } catch (error) {
            pushToast(
              error instanceof Error
                ? error.message
                : "No se pudo limpiar la ocurrencia.",
              "error",
            );
          }
        })();
      },
    });
  }

  function handleCloseEventForm(): void {    setShowEventForm(false);
    setEditingEventId(null);
    setDuplicatingEvent(false);
    setEventForm({
      characterEnabled: true,
      discord: defaultEventDiscord(),
      discordCleanupOnComplete: false,
      durationHours: "",
      // Arranca con el primer juego disponible (normalmente WoW).
      game: eventGames[0]?.key ?? "",
      imageUrl: "",
      paused: false,
      pollHours: "",
      pollHoursUnit: "hours",
      birthdayUserId: "",
      recurrenceEnabled: false,
      recurrenceEvery: "",
      recurrenceUnit: "days",
      recurrencePublishDaysBefore: "3",
      reminderHours: [],
      requiredRoleId: "",
      signupDeadline: "",
      signupEnabled: true,
      startsAt: "",
      status: "scheduled",
      tags: [],
      title: "",
      type: "raid",
    });
  }

  // Abre el alta de un evento con el form en blanco. Reusa el reset de cerrar
  // (así los valores por defecto viven en un solo lugar) y se asegura de estar
  // en la tab de Eventos: se llama también desde el menú del nav, que se puede
  // abrir desde cualquier módulo.
  function startNewEvent(): void {
    handleCloseEventForm();
    setActiveTab("eventos");
    setEventKey(null);
    setShowEventForm(true);
  }

  function handleEditEvent(event: HubEvent): void {
    setEditingEventId(event.id);
    setDuplicatingEvent(false);
    setEventForm({
      characterEnabled: event.characterEnabled !== false,
      discord: {
        createScheduledEvent:
          event.discordEventConfig?.createScheduledEvent ??
          Boolean(event.discordEventId),
        // El Scheduled Event va siempre a una sala de voz: la ubicación
        // externa se sacó del form y los eventos viejos se normalizan acá.
        entityType: "voice",
        location: "",
        publishChannelId: event.publishChannelId ?? "",
        publishMessage:
          event.discordEventConfig?.publishMessage ??
          (event.discordMessageIds?.length ?? 0) > 0,
        recurrence: event.discordEventConfig?.recurrence ?? "none",
        voiceChannelId: event.voiceChannelId ?? "",
      },
      discordCleanupOnComplete: event.discordCleanupOnComplete ?? false,
      durationHours:
        event.durationMinutes != null
          ? hoursFromMinutes(event.durationMinutes)
          : "",
      game: event.game ?? "",
      imageUrl: event.imageUrl ?? "",
      paused: event.paused ?? false,
      pollHours: event.pollHours != null ? String(event.pollHours) : "",
      pollHoursUnit: "hours",
      birthdayUserId: event.birthdayUserId ?? "",
      recurrenceEnabled: event.recurrenceEnabled ?? false,
      recurrenceEvery:
        event.recurrenceEvery != null
          ? String(event.recurrenceEvery)
          : event.recurrenceEveryDays != null
            ? String(event.recurrenceEveryDays)
            : "",
      recurrenceUnit: event.recurrenceUnit ?? "days",
      recurrencePublishDaysBefore:
        event.recurrencePublishDaysBefore != null
          ? String(event.recurrencePublishDaysBefore)
          : "3",
      reminderHours: event.reminderHours ?? [],
      requiredRoleId: event.requiredRoleId ?? "",
      signupDeadline: event.signupDeadline
        ? toDateTimeLocal(event.signupDeadline)
        : "",
      signupEnabled: event.signupEnabled !== false,
      startsAt: toDateTimeLocal(event.startsAt),
      status: event.status,
      tags: event.tags ?? [],
      title: event.title,
      type: event.type,
    });
    setShowEventForm(true);
  }

  // Duplica la configuración de un evento como uno NUEVO (sin inscripciones)
  // para "re-publicarlo": se abre el form en modo creación con los datos
  // copiados (fecha editable, inscripciones abiertas, mismo canal/imagen).
  function handleDuplicateEvent(event: HubEvent): void {
    setEditingEventId(null);
    setDuplicatingEvent(true);
    setEventForm({
      characterEnabled: event.characterEnabled !== false,
      discord: {
        createScheduledEvent:
          event.discordEventConfig?.createScheduledEvent ??
          Boolean(event.discordEventId),
        // El Scheduled Event va siempre a una sala de voz: la ubicación
        // externa se sacó del form y los eventos viejos se normalizan acá.
        entityType: "voice",
        location: "",
        publishChannelId: event.publishChannelId ?? "",
        publishMessage:
          event.discordEventConfig?.publishMessage ??
          (event.discordMessageIds?.length ?? 0) > 0,
        // La recurrencia de Discord no se copia: cada corrida se arma aparte.
        recurrence: "none",
        voiceChannelId: event.voiceChannelId ?? "",
      },
      discordCleanupOnComplete: event.discordCleanupOnComplete ?? false,
      durationHours:
        event.durationMinutes != null
          ? hoursFromMinutes(event.durationMinutes)
          : "",
      game: event.game ?? "",
      imageUrl: event.imageUrl ?? "",
      // La copia no hereda pausa ni recurrencia (evita dos series andando).
      paused: false,
      pollHours: event.pollHours != null ? String(event.pollHours) : "",
      pollHoursUnit: "hours",
      birthdayUserId: event.birthdayUserId ?? "",
      recurrenceEnabled: false,
      recurrenceEvery: "",
      recurrenceUnit: "days",
      recurrencePublishDaysBefore: "3",
      reminderHours: event.reminderHours ?? [],
      requiredRoleId: event.requiredRoleId ?? "",
      signupDeadline: "",
      signupEnabled: event.signupEnabled !== false,
      startsAt: toDateTimeLocal(event.startsAt),
      status: "scheduled",
      tags: event.tags ?? [],
      title: event.title,
      type: event.type,
    });
    setShowEventForm(true);
  }

  // Sube una imagen a la biblioteca y la selecciona como imagen del evento. El
  // archivo puede ser grande (una raid en alta se pasa de 3MB fácil): se acepta
  // hasta EVENT_IMAGE_MAX_BYTES y antes de subirla se reduce a un tamaño de
  // pantalla, así lo que se guarda y lo que baja Discord es liviano.
  async function handleImageFileChange(
    changeEvent: ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const file = changeEvent.target.files?.[0];
    if (!file || !selectedGuildId) {
      return;
    }
    if (!file.type.startsWith("image/")) {
      pushToast("El archivo debe ser una imagen.", "error");
      changeEvent.target.value = "";
      return;
    }
    if (file.size > EVENT_IMAGE_MAX_BYTES) {
      pushToast(
        `La imagen es demasiado grande (máx. ${EVENT_IMAGE_MAX_LABEL}).`,
        "error",
      );
      changeEvent.target.value = "";
      return;
    }
    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const image = await uploadEventImage(selectedGuildId, {
        dataUrl: await padImageForEmbed(await shrinkImageForUpload(dataUrl)),
        name: file.name,
      });
      setEventImages((current) => [image, ...current]);
      // La subida devuelve los bytes (los tenemos acá); el listado no.
      setEventForm((current) => ({
        ...current,
        imageUrl: image.dataUrl ?? dataUrl,
      }));
      pushToast("Imagen subida a la biblioteca.", "success");
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "No se pudo subir la imagen.",
        "error",
      );
    } finally {
      setUploadingImage(false);
      changeEvent.target.value = "";
    }
  }

  // Elegir una imagen de la biblioteca como portada. La biblioteca llega con
  // rutas (no data URLs), así que los bytes se piden recién al elegirla: es la
  // única que hace falta y el navegador ya la tiene cacheada de la miniatura.
  async function pickLibraryImage(image: EventImage): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    if (image.dataUrl) {
      const dataUrl = image.dataUrl;
      setEventForm((current) => ({ ...current, imageUrl: dataUrl }));
      return;
    }
    try {
      const dataUrl = await getEventImageDataUrl(selectedGuildId, image.id);
      setEventForm((current) => ({ ...current, imageUrl: dataUrl }));
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "No se pudo leer la imagen.",
        "error",
      );
    }
  }

  async function handleDeleteEventImage(image: EventImage): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      await deleteEventImage(selectedGuildId, image.id);
      setEventImages((current) =>
        current.filter((entry) => entry.id !== image.id),
      );
      pushToast("Imagen eliminada de la biblioteca.", "success");
    } catch (error) {
      pushToast(
        error instanceof Error
          ? error.message
          : "No se pudo eliminar la imagen.",
        "error",
      );
    }
  }

  // Crea o actualiza un evento, sincronizándolo con Discord si se pidió
  // (scheduled event y/o aviso en canal). Si Discord falla se avisa, pero
  // el evento local queda guardado igual.
  async function handleSaveEvent(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    if (!eventForm.title.trim() || !eventForm.startsAt) {
      pushToast("Faltan título o fecha/hora.", "error");
      return;
    }
    // Fecha/hora y cierre viajan como instante absoluto (UTC): el form trabaja
    // en hora local y el API en UTC, así que mandamos el ISO de la conversión
    // para que la hora elegida sea la misma en los dos lados.
    const startsAtIso = toIsoInstant(eventForm.startsAt);
    if (!startsAtIso) {
      pushToast("La fecha/hora no es válida.", "error");
      return;
    }
    // `undefined` (no null) cuando la plantilla no pide cierre: el tipo de
    // createEvent no acepta null y una fecha vacía ya significa "sin cierre".
    const signupDeadlineIso = eventFormFields.deadline
      ? toIsoInstant(eventForm.signupDeadline)
      : undefined;
    // Todo el día: un cumpleaños arranca a las 00:00 y termina a las 24:00.
    const durationMinutes = eventFormFields.wholeDay
      ? WHOLE_DAY_MINUTES
      : minutesFromHours(eventForm.durationHours);

    const discordPayload: EventDiscordOptions = {
      createScheduledEvent: eventForm.discord.createScheduledEvent,
      entityType: eventForm.discord.entityType,
      location: eventForm.discord.location.trim() || undefined,
      publishChannelId: eventForm.discord.publishChannelId || undefined,
      publishMessage: eventForm.discord.publishMessage,
      recurrence: eventForm.discord.recurrence,
      voiceChannelId: eventForm.discord.voiceChannelId || undefined,
    };

    const notifyDiscordError = (discordError?: string): void => {
      if (discordError) {
        pushToast(`⚠️ Evento guardado, pero Discord: ${discordError}`, "error");
      }
    };

    // La imagen se guarda re-encuadrada para que el aviso de Discord no quede
    // más angosto que el resto (ver embed-image.ts).
    // Si la portada no se tocó (viene como ruta del API) no se reenvía: mandarla
    // de vuelta era devolverle al servidor lo mismo que acaba de mandar.
    const imageUrl = isNewEventImage(eventForm.imageUrl)
      ? await padImageForEmbed(eventForm.imageUrl)
      : undefined;

    setCreatingEvent(true);
    try {
      if (editingEventId) {
        const result = await updateEvent(selectedGuildId, editingEventId, {
          characterEnabled: eventForm.characterEnabled,
          discord: discordPayload,
          durationMinutes: durationMinutes ?? null,
          discordCleanupOnComplete: eventForm.discordCleanupOnComplete,
          game: eventForm.game || undefined,
          imageUrl: imageUrl || undefined,
          paused: eventForm.paused,
          // Horas de la encuesta: solo viajan si el juego publica encuesta.
          // null = sin duración explícita → Discord la abre 24 h.
          pollHours: eventFormGame?.poll
            ? eventForm.pollHours
              ? eventForm.pollHoursUnit === 'days'
                ? Number(eventForm.pollHours) * 24
                : Number(eventForm.pollHours)
              : null
            : undefined,
          recurrenceEnabled: eventForm.recurrenceEnabled,
          recurrenceEvery: eventForm.recurrenceEnabled
            ? Number(eventForm.recurrenceEvery) || undefined
            : undefined,
          recurrenceUnit: eventForm.recurrenceEnabled
            ? eventForm.recurrenceUnit
            : undefined,
          recurrencePublishDaysBefore: eventForm.recurrenceEnabled
            ? Number(eventForm.recurrencePublishDaysBefore) || undefined
            : undefined,
          birthdayUserId: eventFormFields.birthdayUser
            ? eventForm.birthdayUserId.trim() || undefined
            : undefined,
          reminderHours: eventFormFields.reminders
            ? [...eventForm.reminderHours]
            : [],
          requiredRoleId: eventFormFields.requiredRole
            ? eventForm.requiredRoleId.trim() || undefined
            : undefined,
          signupDeadline: signupDeadlineIso ?? null,
          signupEnabled: eventFormFields.signupEnabled,
          startsAt: startsAtIso,
          status: eventForm.status,
          tags: eventForm.tags,
          title: eventForm.title.trim(),
          // El tipo sale de la plantilla: un cumpleaños no es un raid aunque el
          // formulario venga con el tipo por defecto.
          type: eventFormFields.birthdayUser ? "birthday" : eventForm.type,
        });
        setEvents((current) =>
          current
            .map((entry) =>
              entry.id === result.event.id ? result.event : entry,
            )
            .sort(
              (a, b) =>
                new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
            ),
        );
        pushToast("Evento actualizado.", "success");
        notifyDiscordError(result.discordError);
      } else {
        const result = await createEvent(selectedGuildId, {
          characterEnabled: eventForm.characterEnabled,
          discord: discordPayload,
          durationMinutes,
          discordCleanupOnComplete: eventForm.discordCleanupOnComplete,
          game: eventForm.game || undefined,
          imageUrl: imageUrl || undefined,
          pollHours:
            eventFormGame?.poll && eventForm.pollHours
              ? eventForm.pollHoursUnit === 'days'
                ? Number(eventForm.pollHours) * 24
                : Number(eventForm.pollHours)
              : undefined,
          recurrenceEnabled: eventForm.recurrenceEnabled,
          recurrenceEvery: eventForm.recurrenceEnabled
            ? Number(eventForm.recurrenceEvery) || undefined
            : undefined,
          recurrenceUnit: eventForm.recurrenceEnabled
            ? eventForm.recurrenceUnit
            : undefined,
          recurrencePublishDaysBefore: eventForm.recurrenceEnabled
            ? Number(eventForm.recurrencePublishDaysBefore) || undefined
            : undefined,
          birthdayUserId: eventFormFields.birthdayUser
            ? eventForm.birthdayUserId.trim() || undefined
            : undefined,
          reminderHours: eventFormFields.reminders
            ? [...eventForm.reminderHours]
            : [],
          requiredRoleId: eventFormFields.requiredRole
            ? eventForm.requiredRoleId.trim() || undefined
            : undefined,
          signupDeadline: signupDeadlineIso,
          signupEnabled: eventFormFields.signupEnabled,
          startsAt: startsAtIso,
          tags: eventForm.tags,
          title: eventForm.title.trim(),
          // El tipo sale de la plantilla: un cumpleaños no es un raid aunque el
          // formulario venga con el tipo por defecto.
          type: eventFormFields.birthdayUser ? "birthday" : eventForm.type,
        });
        setEvents((current) =>
          [...current, result.event].sort(
            (a, b) =>
              new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
          ),
        );
        pushToast("Evento creado.", "success");
        notifyDiscordError(result.discordError);
      }
      handleCloseEventForm();
    } catch (error) {
      pushToast(
        error instanceof Error
          ? error.message
          : "No se pudo guardar el evento.",
        "error",
      );
    } finally {
      setCreatingEvent(false);
    }
  }

  useEffect(() => {
    if (!selectedGuildId || !showEventForm) {
      return;
    }
    let cancelled = false;
    setEventImagesLoading(true);
    getEventImages(selectedGuildId)
      .then((list) => {
        if (!cancelled) {
          setEventImages(list);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setEventImagesLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedGuildId, showEventForm]);

  useEffect(() => {
    if (activeTab !== "perfil" || !selectedGuildId || !me) {
      return;
    }
    let cancelled = false;
    setProfileLoading(true);
    getMemberProfile(selectedGuildId, profileUserId ?? me.id)
      .then((nextProfile) => {
        if (!cancelled) {
          setProfile(nextProfile);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setProfileLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, profileUserId, selectedGuildId, me]);

  // Al cambiar de guild el perfil vuelve al propio: el miembro que estabamos
  // mirando puede no estar en la guild nueva.
  useEffect(() => {
    setProfileUserId(null);
  }, [selectedGuildId]);

  // Tab desde la que se abrió el perfil de otro miembro: el botón "Volver"
  // regresa ahí (antes decía "Mi perfil" y te dejaba en el perfil propio, que no
  // es de donde venías).
  const [profileReturnTab, setProfileReturnTab] = useState<HubTab>("dashboard");

  // Abre el perfil de un miembro en la tab Perfil (el propio si es uno mismo).
  function openMemberProfile(userId: string): void {
    if (activeTab !== "perfil") {
      setProfileReturnTab(activeTab);
    }
    setProfileUserId(userId === me?.id ? null : userId);
    setActiveTab("perfil");
    window.scrollTo({ top: 0 });
  }

  // Vuelve a la pantalla anterior (de donde se abrió el perfil).
  function closeMemberProfile(): void {
    setProfileUserId(null);
    setActiveTab(profileReturnTab);
    window.scrollTo({ top: 0 });
  }

  async function refreshCommunications(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    const [list, publishedList] = await Promise.all([
      listCommunications(selectedGuildId),
      listPublishedCommunications(selectedGuildId),
    ]);
    setCommunications(list);
    setPublished(publishedList);
  }

  // Comunicado seleccionado por URL (#/comunicados/<slug>).
  const currentComunicado = comunicadoSlug
    ? (slugComunicados.find(
        (comm) => slugifyTitle(comm.title) === comunicadoSlug,
      ) ?? null)
    : null;

  // Si el editor está abierto sobre un comunicado ya publicado, el modal avisa
  // que al guardar también se actualiza el mensaje de Discord.
  const commEditorPublished = commEditor?.id
    ? (communications.find((comm) => comm.id === commEditor.id)?.publishedAt ??
        null) != null
    : false;

  async function copyComunicadoLink(comm: { title: string }): Promise<void> {
    const url = `${window.location.origin}${window.location.pathname}#/comunicados/${slugifyTitle(comm.title)}`;
    const ok = await copyToClipboard(url);
    pushToast(
      ok ? "Enlace del comunicado copiado." : "No se pudo copiar el enlace.",
      ok ? "success" : "error",
    );
  }

  // Copia el TEXTO del comunicado, que es lo que se publica en Discord (el
  // título es solo la etiqueta del hub): sirve para pegarlo rápido en otro lado.
  async function copyComunicadoContent(comm: { content: string }): Promise<void> {
    const ok = await copyToClipboard(comm.content);
    pushToast(
      ok ? "Mensaje copiado." : "No se pudo copiar el mensaje.",
      ok ? "success" : "error",
    );
  }

  // Abre el comunicado en el modal. El slug va a la URL, así el enlace se
  // puede compartir y al abrirlo vuelve a salir el mismo.
  function openComunicado(comm: Communication): void {
    setComunicadoSlug(slugifyTitle(comm.title));
  }

  function closeComunicado(): void {
    setComunicadoSlug(null);
  }

  // Un slug de la URL que no corresponde a ningún comunicado (enlace viejo, o
  // el comunicado que se acaba de borrar) vuelve a la lista en vez de dejar la
  // pestaña vacía. Se espera a que termine la carga: mientras la lista está
  // vacía ningún slug resuelve.
  useEffect(() => {
    if (!comunicadoSlug || publishedLoading) {
      return;
    }
    const exists = slugComunicados.some(
      (comm) => slugifyTitle(comm.title) === comunicadoSlug,
    );
    if (!exists) {
      setComunicadoSlug(null);
    }
  }, [comunicadoSlug, publishedLoading, slugComunicados]);

  // Arrastre de las tarjetas del tablero. Solo el staff reordena: el orden es
  // uno solo para toda la guild, no el de cada uno. Y solo con el orden del
  // tablero activo: con otro orden la tarjeta no queda donde se suelta.
  const canReorderCommunications =
    canManageComunicados && comunicadoOrder === "board";
  const [draggedComunicadoId, setDraggedComunicadoId] = useState<string | null>(
    null,
  );
  const [dragOverComunicadoId, setDragOverComunicadoId] = useState<
    string | null
  >(null);

  async function dropComunicado(targetId: string): Promise<void> {
    const draggedId = draggedComunicadoId;
    setDraggedComunicadoId(null);
    setDragOverComunicadoId(null);
    if (!draggedId || !selectedGuildId || draggedId === targetId) {
      return;
    }
    const from = published.findIndex((comm) => comm.id === draggedId);
    const to = published.findIndex((comm) => comm.id === targetId);
    if (from < 0 || to < 0) {
      return;
    }
    const next = [...published];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    // Se pinta el orden nuevo ya mismo y se guarda detrás: el arrastre no
    // debería esperar a la red.
    setPublished(next);
    try {
      await reorderCommunications(
        selectedGuildId,
        next.map((comm) => comm.id),
      );
    } catch {
      pushToast("No se pudo guardar el orden del tablero.", "error");
      await refreshCommunications();
    }
  }

  // Escape cierra el comunicado abierto.
  useEffect(() => {
    if (!comunicadoSlug) {
      return;
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setComunicadoSlug(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [comunicadoSlug]);

  // Tarjeta del tablero. Los borradores van sin arrastre: el orden del tablero
  // es el de lo publicado, y mover uno lo dejaría en un lugar que el resto no
  // ve.
  function renderComunicadoNote(comm: Communication, isDraft: boolean) {
    const draggable = canReorderCommunications && !isDraft;
    return (
      <button
        className={[
          "comunicado-note",
          draggable ? "comunicado-note--draggable" : "",
          isDraft ? "comunicado-note--draft" : "",
          draggedComunicadoId === comm.id ? "comunicado-note--dragging" : "",
          dragOverComunicadoId === comm.id && draggedComunicadoId !== comm.id
            ? "comunicado-note--over"
            : "",
        ]
          .filter(Boolean)
          .join(" ")}
        draggable={draggable}
        key={comm.id}
        onClick={() => openComunicado(comm)}
        onDragEnd={() => {
          setDraggedComunicadoId(null);
          setDragOverComunicadoId(null);
        }}
        onDragOver={(event) => {
          if (!draggable) {
            return;
          }
          // Sin esto el navegador no permite soltar acá.
          event.preventDefault();
          setDragOverComunicadoId(comm.id);
        }}
        onDragStart={() => setDraggedComunicadoId(comm.id)}
        onDrop={(event) => {
          event.preventDefault();
          void dropComunicado(comm.id);
        }}
        type="button"
      >
        <span className="comunicado-note-title">{comm.title}</span>
        <ComunicadoTags tags={comm.tags ?? []} />
        <span className="comunicado-note-excerpt">
          {comunicadoExcerpt(comm.content)}
        </span>
        <span className="comunicado-note-foot">
          {isDraft ? (
            <>
              <span className="comunicado-note-draft">Borrador</span> ·{" "}
            </>
          ) : null}
          {[
            comm.publishedAt ? formatDate24(comm.publishedAt) : null,
            comm.authorName,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </button>
    );
  }

  const newComunicadoButton = canManageComunicados ? (
    <button
      className="primary-button module-toolbar-button"
      onClick={() =>
        setCommEditor({
          id: null,
          title: "",
          content: "",
          channelId: "",
          tags: [],
        })
      }
      type="button"
    >
      <Plus aria-hidden="true" size={16} weight="bold" />
      Nuevo comunicado
    </button>
  ) : null;

  // Abre el editor del comunicado desde el hub: es el mismo modal que usa el
  // panel Admin, así no hay que ir hasta Admin para corregir un comunicado.
  function openComunicadoEditor(comm: Communication): void {
    setCommEditor({
      id: comm.id,
      title: comm.title,
      content: comm.content,
      channelId: comm.channelId ?? "",
      tags: comm.tags ?? [],
    });
  }

  async function handleSaveCommunication(): Promise<void> {
    if (!selectedGuildId || !commEditor) {
      return;
    }
    if (!commEditor.title?.trim() || !commEditor.content?.trim()) {
      pushToast("Faltan título y/o contenido.", "error");
      return;
    }
    try {
      if (commEditor.id) {
        const { discordError } = await updateCommunication(
          selectedGuildId,
          commEditor.id,
          {
            tags: commEditor.tags ?? [],
            title: commEditor.title,
            content: commEditor.content,
            channelId: commEditor.channelId,
          },
        );
        // El comunicado y lo publicado son lo mismo: el API edita el mensaje de
        // Discord en el mismo paso. Si Discord falla, el cambio queda guardado
        // en la web igual y se avisa.
        pushToast(
          discordError
            ? `Guardado en la web. Discord: ${discordError}`
            : "Comunicado actualizado.",
          discordError ? "error" : "success",
        );
      } else {
        await createCommunication(selectedGuildId, {
          ...commEditor,
          tags: commEditor.tags ?? [],
        });
        pushToast("Comunicado creado.", "success");
      }
      setCommEditor(null);
      await refreshCommunications();
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "Error al guardar.",
        "error",
      );
    }
  }

  async function handlePublishCommunication(id: string): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      const { updated } = await publishCommunication(selectedGuildId, id);
      const target = communications.find((comm) => comm.id === id);
      pushToast(
        updated
          ? "Mensaje actualizado en Discord."
          : target?.channelId
            ? "Publicado en Discord."
            : "Publicado solo en la web.",
        "success",
      );
      await refreshCommunications();
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "Error al publicar.",
        "error",
      );
    }
  }

  function requestDeleteCommunication(comm: Communication): void {
    if (!selectedGuildId) {
      return;
    }
    setConfirmDialog({
      kind: "danger",
      title: "Eliminar comunicado",
      message:
        comm.discordMessageIds.length > 0
          ? `¿Eliminar "${comm.title}" y su mensaje en Discord? Esta acción no se puede deshacer.`
          : `¿Eliminar "${comm.title}"? Esta acción no se puede deshacer.`,
      onConfirm: () => {
        void handleDeleteCommunication(comm.id);
      },
    });
  }

  async function handleDeleteCommunication(id: string): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    const target = slugComunicados.find((comm) => comm.id === id);
    try {
      await deleteCommunication(selectedGuildId, id);
      pushToast("Comunicado eliminado.", "success");
      // Si el que estaba abierto era ese, se cierra: si no, el hash seguía
      // apuntando a un comunicado que ya no existe.
      if (target && comunicadoSlug === slugifyTitle(target.title)) {
        setComunicadoSlug(null);
      }
      await refreshCommunications();
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "Error al eliminar.",
        "error",
      );
    }
  }

  // Marca un módulo como "con cambios sin guardar". El botón Guardar de cada
  // tarjeta solo se muestra cuando su módulo está sucio.
  function markDirty(module: string): void {
    setDirtyModules((current) => new Set(current).add(module));
  }

  function clearDirty(module: string): void {
    setDirtyModules((current) => {
      const next = new Set(current);
      next.delete(module);
      return next;
    });
  }

  function isDirty(module: string): boolean {
    return dirtyModules.has(module);
  }

  // Actualiza la config y marca el módulo correspondiente como modificado.
  // Sin `module`, aplica a la tarjeta "Configuración varias" (configDirty).
  function editConfig(
    updater: (current: GuildConfig) => GuildConfig,
    module?: string,
  ): void {
    if (module) {
      markDirty(module);
    } else {
      setConfigDirty(true);
    }
    setConfig(updater);
  }

  async function handleSave(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }

    setSavingAction("config");
    try {
      const nextConfig = await saveGuildConfig(selectedGuildId, config);
      setConfig(nextConfig);
      setConfigDirty(false);
      pushToast("Configuración guardada.", "success");
    } catch (error) {
      void error;
      pushToast("No se pudo guardar la configuración.", "error");
    } finally {
      setSavingAction(null);
    }
  }

  // ── Karuta (watcher + criterios de rareza) ───────────────────────
  async function handleSaveKarutaConfig(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }

    setSavingAction("karuta");
    try {
      // OJO: guardado parcial (el API fusiona con la config actual). Si un
      // campo del formulario no se manda acá, su valor editado se pierde y el
      // input vuelve al valor guardado.
      const nextConfig = await saveGuildConfig(selectedGuildId, {
        karutaWatchEnabled: config.karutaWatchEnabled,
        karutaChannelId: config.karutaChannelId,
        karutaRarePrintMax: config.karutaRarePrintMax,
        karutaRareWishlistMin: config.karutaRareWishlistMin,
        karutaSuperRarePrintMax: config.karutaSuperRarePrintMax,
        karutaSuperRareWishlistMin: config.karutaSuperRareWishlistMin,
        karutaUltraRarePrintMax: config.karutaUltraRarePrintMax,
        karutaUltraRareWishlistMin: config.karutaUltraRareWishlistMin,
      });
      clearDirty("karuta");
      setConfig(nextConfig);
      pushToast("Configuración de Karuta guardada.", "success");
    } catch (error) {
      void error;
      pushToast("No se pudo guardar la configuración de Karuta.", "error");
    } finally {
      setSavingAction(null);
    }
  }

  // ── Módulos activos (toggles del panel Admin) ────────────────────
  function toggleModule(key: string): void {
    markDirty("modules");
    setConfig((current) => {
      // Arrancamos de la lista guardada, pero normalizada: el alias viejo
      // "muro" pasa a ser "karuta" y se descartan claves que ya no existen
      // como módulo (ej. "memes"), así la config no acumula basura.
      const known = new Set<string>(HUB_MODULES.map((mod) => mod.key));
      const base =
        current.enabledModules && current.enabledModules.length > 0
          ? current.enabledModules.map((saved) =>
              saved === "muro" ? "karuta" : saved,
            )
          : HUB_MODULES.map((mod) => mod.key);
      const enabled = new Set(base.filter((saved) => known.has(saved)));
      if (enabled.has(key)) {
        enabled.delete(key);
      } else {
        enabled.add(key);
      }
      return { ...current, enabledModules: [...enabled] };
    });
  }

  async function handleSaveModules(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    setSavingAction("modules");
    try {
      const nextConfig = await saveGuildConfig(selectedGuildId, {
        enabledModules: config.enabledModules ?? [],
      });
      setConfig(nextConfig);
      clearDirty("modules");
      pushToast("Módulos actualizados.", "success");
    } catch (error) {
      void error;
      pushToast("No se pudo guardar los módulos.", "error");
    } finally {
      setSavingAction(null);
    }
  }

  // ── Permisos de staff ───────────────────────────────────────────
  // Se guardan AL INSTANTE: dar o quitar un permiso es una acción puntual y
  // pedir un "Guardar" después de cada una hacía la pantalla confusa.
  async function applyAdminRoleModules(
    next: NonNullable<GuildConfig["adminRoleModules"]>,
    message: string,
  ): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    setSavingPermission(true);
    try {
      const nextConfig = await saveGuildConfig(selectedGuildId, {
        adminRoleModules: next,
      });
      setConfig(nextConfig);
      pushToast(message, "success");
    } catch (error) {
      void error;
      pushToast("No se pudo guardar el permiso.", "error");
    } finally {
      setSavingPermission(false);
    }
  }

  // Da o quita el rango completo de UN rol (los permisos de cada rango están
  // en STAFF_TIERS).
  async function applyStaffTier(
    roleId: string,
    tier: StaffTier | null,
  ): Promise<void> {
    const rules = (config.adminRoleModules ?? [])
      .filter((rule) => rule.roleId !== roleId)
      .map((rule) => ({ ...rule, modules: [...rule.modules] }));
    if (tier) {
      rules.push({ modules: [...STAFF_TIERS[tier].modules], roleId });
    }
    const roleName =
      guildRoles.find((role) => role.id === roleId)?.name ?? "El rol";
    await applyAdminRoleModules(
      rules,
      tier
        ? `${roleName}: acceso ${STAFF_TIERS[tier].label}.`
        : `${roleName}: sin acceso al panel.`,
    );
  }

  // Devuelve si se envió: la ventana se cierra sola cuando salió bien y se
  // queda abierta (con el texto) cuando falló.
  async function handleSendSuggestion(
    title: string,
    text: string,
  ): Promise<boolean> {
    if (!selectedGuildId) {
      return false;
    }
    try {
      await submitSuggestion(selectedGuildId, title, text);
      pushToast("Sugerencia enviada al staff.", "success");
      return true;
    } catch (error) {
      void error;
      pushToast("No se pudo enviar la sugerencia.", "error");
      return false;
    }
  }

  // ── Mensajes diarios (loro de Karpindomo) ────────────────────────
  async function handleSaveDailyConfig(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }

    setSavingAction("daily");
    try {
      const nextConfig = await saveGuildConfig(selectedGuildId, {
        dailyMessagesChannelId: config.dailyMessagesChannelId,
        dailyMessagesEnabled: config.dailyMessagesEnabled,
        dailyMessagesMaxMinutes: config.dailyMessagesMaxMinutes,
        dailyMessagesMinMinutes: config.dailyMessagesMinMinutes,
      });
      clearDirty("daily");
      setConfig(nextConfig);
      pushToast("Configuración del loro guardada.", "success");
    } catch (error) {
      void error;
      pushToast("No se pudo guardar la configuración del loro.", "error");
    } finally {
      setSavingAction(null);
    }
  }

  // Alta o edición de una frase: misma ventana para las dos, así el panel no
  // arrastra un formulario abierto.
  async function handleSaveDailyMessage(
    content: string,
    id: string | null,
  ): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    const text = content.trim();
    if (!text) {
      pushToast("Falta la frase.", "error");
      return;
    }

    setSavingAction("dailyMessage");
    try {
      if (id && id !== "new") {
        const updated = await updateDailyMessage(selectedGuildId, id, {
          content: text,
        });
        setDailyMessages((current) =>
          current.map((entry) => (entry.id === updated.id ? updated : entry)),
        );
        pushToast("Frase actualizada.", "success");
      } else {
        const created = await createDailyMessage(selectedGuildId, text);
        setDailyMessages((current) => [...current, created]);
        pushToast("Frase del loro guardada.", "success");
      }
      setDailyEditorId(null);
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "Error al guardar la frase.",
        "error",
      );
    } finally {
      setSavingAction(null);
    }
  }

  async function handleToggleDailyMessage(
    message: DailyMessage,
  ): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      const updated = await updateDailyMessage(selectedGuildId, message.id, {
        enabled: !message.enabled,
      });
      setDailyMessages((current) =>
        current.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
      pushToast(
        updated.enabled ? "Frase activada." : "Frase pausada.",
        "success",
      );
    } catch (error) {
      pushToast(
        error instanceof Error
          ? error.message
          : "Error al actualizar la frase.",
        "error",
      );
    }
  }

  async function handleDeleteDailyMessage(
    message: DailyMessage,
  ): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      await deleteDailyMessage(selectedGuildId, message.id);
      setDailyMessages((current) =>
        current.filter((entry) => entry.id !== message.id),
      );
      pushToast("Frase eliminada.", "success");
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "Error al eliminar la frase.",
        "error",
      );
    }
  }

  // ── Catálogo de etiquetas (Admin → Etiquetas) ────────────────────
  const visibleGuildTags = useMemo(() => {
    const query = tagSearch.trim().toLowerCase();
    if (!query) {
      return guildTags;
    }
    return guildTags.filter((tag) => tag.label.toLowerCase().includes(query));
  }, [guildTags, tagSearch]);

  async function handleSaveGuildTag(input: {
    color: string;
    label: string;
  }): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    setSavingTag(true);
    try {
      if (tagEditorId && tagEditorId !== "new") {
        const updated = await updateGuildTag(selectedGuildId, tagEditorId, input);
        setGuildTags((current) =>
          current
            .map((tag) => (tag.id === updated.id ? updated : tag))
            .sort((left, right) => left.label.localeCompare(right.label)),
        );
        pushToast("Etiqueta actualizada.", "success");
      } else {
        const created = await createGuildTag(selectedGuildId, input);
        setGuildTags((current) =>
          [...current, created].sort((left, right) =>
            left.label.localeCompare(right.label),
          ),
        );
        pushToast("Etiqueta creada.", "success");
      }
      setTagEditorId(null);
    } catch (error) {
      pushToast(
        error instanceof Error
          ? error.message
          : "No se pudo guardar la etiqueta.",
        "error",
      );
    } finally {
      setSavingTag(false);
    }
  }

  async function handleDeleteGuildTag(tag: GuildTag): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      await deleteGuildTag(selectedGuildId, tag.id);
      setGuildTags((current) => current.filter((entry) => entry.id !== tag.id));
      pushToast("Etiqueta eliminada.", "success");
    } catch (error) {
      pushToast(
        error instanceof Error
          ? error.message
          : "No se pudo eliminar la etiqueta.",
        "error",
      );
    }
  }

  // ── Logs de Raid (Warcraft Logs) ─────────────────────────────────
  async function refreshRaidLogs(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      const logs = await listRaidLogs(selectedGuildId);
      setRaidLogs(logs);
    } catch {
      // silencioso: se muestra vacío si falla
    }
  }

  async function handleCreateRaidLog(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    const url = raidLogUrl.trim();
    if (!url) {
      pushToast("Falta el link de Warcraft Logs.", "error");
      return;
    }

    try {
      const result = await createRaidLog(selectedGuildId, url);
      setRaidLogUrl("");
      pushToast(
        !result.created
          ? "Ese report ya estaba cargado: se reutilizó la entrada que ya existía."
          : result.error
            ? `Log agregado, pero Warcraft Logs respondió: ${result.error}`
            : "Log agregado como borrador. Revisalo y publicalo.",
        result.created && result.error ? "error" : "success",
      );
      await refreshRaidLogs();
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "Error al agregar el log.",
        "error",
      );
    }
  }

  // El staff confirma que un nombre de los logs es el PJ de un miembro: queda
  // guardado y los próximos cruces lo toman como exacto.
  async function handleConfirmRaidLogAlias(
    userId: string,
    name: string,
    eventId?: string,
  ): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      const alias = await saveRaidLogAlias(
        selectedGuildId,
        userId,
        name,
        eventId,
      );
      pushToast(
        alias.character
          ? `Listo: el PJ de ese miembro pasa a ser ${name}.`
          : `Listo: ${name} queda asociado a ese miembro.`,
        "success",
      );
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "No se pudo confirmar el PJ.",
        "error",
      );
      throw error;
    }
  }

  // Oculta todos los reports de una noche hasta que se restauren.
  async function handleHideRaidLog(group: RaidLog[]): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      for (const log of group) {
        await hideRaidLog(selectedGuildId, log.id);
      }
      const hidden = new Set(group.map((log) => log.id));
      setRaidLogs((current) =>
        current.filter((entry) => !hidden.has(entry.id)),
      );
      pushToast("Log ocultado.", "success");
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "Error al eliminar el log.",
        "error",
      );
    }
  }

  function requestHideRaidLog(group: RaidLog[]): void {
    setConfirmDialog({
      kind: "danger",
      title: "Eliminar log de raid",
      message: `¿Ocultar "${group[0]?.title || group[0]?.reportCode}"? Puedes restaurarlo desde Warcraft Logs.`,
      onConfirm: () => {
        void handleHideRaidLog(group);
      },
    });
  }

  // Publica el log (todas las partes de esa noche en un solo mensaje).
  async function handlePublishRaidLog(log: RaidLog): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      const result = await publishRaidLog(selectedGuildId, log.id);
      setRaidLogs(result.logs);
      pushToast("Log publicado en Discord.", "success");
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "No se pudo publicar el log.",
        "error",
      );
    }
  }

  // Re-escanea y edita el mensaje ya publicado si el log creció.
  async function handleUpdateRaidLog(log: RaidLog): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      const result = await updateRaidLogMessage(selectedGuildId, log.id);
      setRaidLogs(result.logs);
      pushToast(
        result.updated
          ? "Log actualizado en Discord."
          : "Sin cambios: no hay datos nuevos en Warcraft Logs.",
        "success",
      );
    } catch (error) {
      pushToast(
        error instanceof Error
          ? error.message
          : "No se pudo actualizar el log.",
        "error",
      );
    }
  }

  // Escaneo manual bajo demanda.
  async function handleScanRaidLogs(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    setScanningRaidLogs(true);
    try {
      const result = await scanRaidLogs(selectedGuildId);
      setRaidLogs(result.logs);
      pushToast(
        (result.detected > 0
          ? `Escaneo listo: ${result.detected} report/s nuevo/s.`
          : "Escaneo listo: no hay reports nuevos.") +
          (result.repeated > 0
            ? ` Se ocultaron ${result.repeated} report/s repetido/s.`
            : ""),
        "success",
      );
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : "No se pudo escanear.",
        "error",
      );
    } finally {
      setScanningRaidLogs(false);
    }
  }

  function requestShowRaidLog(log: RaidLog): void {
    if (!selectedGuildId) {
      return;
    }
    setConfirmDialog({
      kind: "default",
      title: "Restaurar log",
      message: `¿Volver a mostrar "${log.title || log.reportCode}" en la lista de logs?`,
      onConfirm: () => {
        void (async () => {
          try {
            await restoreRaidLog(selectedGuildId, log.id);
            setHiddenRaidLogs((current) =>
              current.filter((entry) => entry.id !== log.id),
            );
            pushToast("Log restaurado.", "success");
            void refreshRaidLogs();
          } catch (error) {
            pushToast(
              error instanceof Error ? error.message : "Error al restaurar.",
              "error",
            );
          }
        })();
      },
    });
  }

  function requestPermanentDeleteRaidLog(log: RaidLog): void {
    if (!selectedGuildId) {
      return;
    }
    setConfirmDialog({
      kind: "danger",
      title: "Borrar definitivamente",
      message: `¿Borrar "${log.title || log.reportCode}" para siempre? Ya no podrás recuperarlo. Si el report sigue en Warcraft Logs, un próximo escaneo manual puede volver a detectarlo.`,
      onConfirm: () => {
        void (async () => {
          try {
            await deleteRaidLogPermanent(selectedGuildId, log.id);
            setHiddenRaidLogs((current) =>
              current.filter((entry) => entry.id !== log.id),
            );
            pushToast("Log borrado definitivamente.", "success");
          } catch (error) {
            pushToast(
              error instanceof Error
                ? error.message
                : "Error al borrar el log.",
              "error",
            );
          }
        })();
      },
    });
  }

  async function handleSaveLogsConfig(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }

    setSavingAction("config");
    try {
      const nextConfig = await saveGuildConfig(selectedGuildId, {
        logsChannelId: config.logsChannelId ?? "",
      });
      clearDirty("logsChannel");
      setConfig(nextConfig);
      pushToast("Canal de logs guardado.", "success");
    } catch (error) {
      void error;
      pushToast("No se pudo guardar el canal de logs.", "error");
    } finally {
      setSavingAction(null);
    }
  }

  async function handleSaveLogsWatch(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }

    setSavingAction("config");
    try {
      const nextConfig = await saveGuildConfig(selectedGuildId, {
        logsWatchGuild: config.logsWatchGuild ?? "",
        logsWatchRegion: config.logsWatchRegion ?? "EU",
        logsWatchServer: config.logsWatchServer ?? "",
      });
      setConfig(nextConfig);
      clearDirty("logsWatch");
      pushToast("Fuente de Warcraft Logs guardada.", "success");
    } catch (error) {
      void error;
      pushToast("No se pudo guardar el vigilado de gremio.", "error");
    } finally {
      setSavingAction(null);
    }
  }

  // Informe de asistencia: guardado parcial del canal al que se publica.
  // El select manda "" para limpiar (JSON no lleva undefined) y el API traduce
  // ese "" a "borrar el valor".
  async function handleSaveEventReport(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }

    setSavingAction("config");
    try {
      const nextConfig = await saveGuildConfig(selectedGuildId, {
        eventReportChannelId: config.eventReportChannelId ?? "",
      });
      setConfig(nextConfig);
      clearDirty("eventReport");
      pushToast("Informe de asistencia guardado.", "success");
    } catch (error) {
      void error;
      pushToast("No se pudo guardar el informe de asistencia.", "error");
    } finally {
      setSavingAction(null);
    }
  }

  async function handleSaveXp(): Promise<void> {
    if (!selectedGuildId || !xpConfig) {
      return;
    }

    setSavingAction("xp");
    try {
      const nextXp = await saveXpConfig(selectedGuildId, xpConfig);
      setXpConfig(nextXp);
      savedXpRef.current = JSON.stringify(nextXp);
      setXpDirty(false);
      pushToast("Configuración de XP guardada.", "success");
    } catch (error) {
      void error;
      pushToast("No se pudo guardar la configuración de XP.", "error");
    } finally {
      setSavingAction(null);
    }
  }

  async function handleExportXp(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }

    setLoadingGuildData(true);
    try {
      const payload = await exportXpData(selectedGuildId);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `bonafide-xp-${selectedGuildId}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      pushToast(
        `XP exportada (${payload.entries.length} usuarios).`,
        "success",
      );
    } catch (error) {
      void error;
      pushToast("No se pudo exportar el XP.", "error");
    } finally {
      setLoadingGuildData(false);
    }
  }

  async function handleImportXpFile(
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !selectedGuildId) {
      return;
    }

    const text = await file.text().catch(() => null);
    if (!text) {
      pushToast("No se pudo leer el archivo.", "error");
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      pushToast("El archivo no es un JSON válido.", "error");
      return;
    }

    let entries: XpImportEntry[] = [];
    const payload = parsed as { entries?: XpImportEntry[] };
    if (Array.isArray(payload.entries)) {
      entries = payload.entries;
    } else if (Array.isArray(parsed)) {
      entries = parsed as XpImportEntry[];
    }

    if (entries.length === 0) {
      pushToast("El archivo no tiene entradas de XP válidas.", "error");
      return;
    }

    setConfirmDialog({
      kind: "default",
      title: "Importar XP",
      message: `¿Importar ${entries.length} perfil/es de XP? Se reemplazarán los niveles/XP actuales de esos usuarios.`,
      onConfirm: () => {
        void (async () => {
          if (!selectedGuildId) {
            return;
          }
          setLoadingGuildData(true);
          try {
            const result = await importXpData(selectedGuildId, entries);
            const nextLeaderboard = await getLeaderboard(selectedGuildId);
            setLeaderboard(nextLeaderboard);
            pushToast(
              `${result.imported} perfiles de XP importados.`,
              "success",
            );
          } catch (error) {
            void error;
            pushToast("No se pudo importar el XP.", "error");
          } finally {
            setLoadingGuildData(false);
          }
        })();
      },
    });
  }

  function requestResetAllXp(): void {
    if (!selectedGuildId) {
      return;
    }

    setConfirmDialog({
      kind: "danger",
      title: "Resetear niveles de todos",
      message:
        "⚠️ ¡CUIDADO! Vas a eliminar los niveles y XP de TODOS los miembros del servidor. Esta acción no se puede deshacer.",
      onConfirm: () => {
        void performResetAllXp();
      },
    });
  }

  async function performResetAllXp(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }

    setLoadingGuildData(true);
    try {
      const result = await resetAllXp(selectedGuildId);
      setLeaderboard([]);
      pushToast(
        `Se reiniciaron los niveles de ${result.reset} usuarios.`,
        "success",
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Error desconocido";
      pushToast(`No se pudo resetear el XP: ${message}`, "error");
    } finally {
      setLoadingGuildData(false);
    }
  }

  function requestSyncRoles(): void {
    if (!selectedGuildId) {
      return;
    }

    setConfirmDialog({
      kind: "default",
      title: "Sincronizar todo",
      message:
        "Se van a re-sincronizar los roles y prefijos de nombre de todos los miembros según su nivel actual, y se van a quitar del ranking los perfiles de quienes ya no están en el servidor. ¿Continuar?",
      onConfirm: () => {
        void performSyncRoles();
      },
    });
  }

  async function performSyncRoles(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }

    setLoadingGuildData(true);
    try {
      const { removed } = await requestXpSync(selectedGuildId);
      pushToast(
        removed > 0
          ? `Sincronización encolada. Se quitaron ${removed} perfil${removed === 1 ? "" : "es"} de gente que ya no está. El bot aplicará roles y prefijos en unos segundos.`
          : "Sincronización encolada. No había perfiles de gente que ya no está. El bot aplicará roles y prefijos en unos segundos.",
        "success",
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Error desconocido";
      pushToast(`No se pudo encolar la sincronización: ${message}`, "error");
    } finally {
      setLoadingGuildData(false);
    }
  }

  // Colores del rango: los del ROL de Discord (con su degradado, igual que el
  // chip del perfil). Si el rol no tiene color, el nombre queda sin pintar.
  function ruleColorsFor(rule: XpRoleRule): {
    color?: string;
    secondary?: string;
  } {
    const role = guildRoles.find((entry) => entry.id === rule.roleId);
    const color = roleColorHex(role?.color);
    const secondary = roleColorHex(role?.secondaryColor);
    // El color que de verdad se pinta es el corregido para el tema: los rangos
    // altos son blancos o pastel en Discord y sobre el panel claro el nombre y
    // la placa del nivel desaparecían.
    return {
      color: color ? readableRoleColor(color, theme) : undefined,
      secondary: secondary ? readableRoleColor(secondary, theme) : undefined,
    };
  }

  function levelColorFor(
    level: number,
  ): { color: string; secondary?: string } | undefined {    if (!xpConfig) {
      return undefined;
    }

    let match: XpRoleRule | undefined;
    for (const rule of xpConfig.levelRoles) {
      if (rule.level <= level && rule.roleId) {
        match = rule;
      }
    }

    if (!match) {
      return undefined;
    }

    const colors = ruleColorsFor(match);
    return colors.color
      ? { color: colors.color, secondary: colors.secondary }
      : undefined;
  }

  function levelStyleFor(
    level: number,
    glow = true,
  ): CSSProperties | undefined {
    const match = levelColorFor(level);
    return match
      ? levelColorsStyle(match.color, match.secondary, glow)
      : undefined;
  }

  // Placa del nivel en el ranking: SOLO se destaca cuando el rango tiene rol con
  // color (los que brillan o tienen degradado). Antes todos llevaban un
  // circulito con `currentColor` y pasaba lo contrario: se veía en los rangos
  // bajos y desaparecía en los altos (el degradado pinta el texto con relleno
  // transparente). Los colores van como CSS vars y la placa se pinta en CSS.
  function levelPlaqueVars(level: number): CSSProperties {
    const colors = levelColorFor(level);
    if (!colors) {
      return {};
    }
    return {
      "--level-border": tagTint(colors.color, 0.45),
      "--level-glow": tagTint(colors.color, 0.35),
      "--level-tint": tagTint(colors.color, 0.16),
    } as CSSProperties;
  }

  function levelPlaqueClass(level: number): string {
    return levelColorFor(level)
      ? "leaderboard-level leaderboard-level--rich"
      : "leaderboard-level";
  }

  async function refreshAuditLogs(): Promise<void> {
    if (!selectedGuildId) {
      return;
    }
    try {
      const logs = await getAuditLogs(selectedGuildId);
      setAuditLogs(logs);
    } catch {
      // silencioso: puede fallar si el usuario no es owner
    }
  }

  async function handleLogout(): Promise<void> {
    setLoadingSession(true);
    try {
      await logout();
      setUsername(null);
      setGuilds([]);
      setSelectedGuildId(null);
      setConfig({});
      setWidgetStatus(null);
      // Lo de la sección anterior no puede quedar para la próxima sesión.
      setBoosters([]);
      setGameActivity(null);
      boostersGuildRef.current = null;
      dashboardGuildRef.current = null;
      pushToast("Sesión cerrada.", "success");
    } catch (error) {
      void error;
      pushToast("No se pudo cerrar la sesión.", "error");
    } finally {
      setLoadingSession(false);
    }
  }

  // Roles de inscripción de cada juego, ya resueltos (el endpoint /games trae
  // las plantillas del código cuando la guild no personalizó ese juego).
  const gameRolesMap = useMemo(() => {
    const map = new Map<string, EventRoleOption[]>();
    for (const game of eventGames) {
      map.set(
        game.key,
        game.roles.length > 0 ? game.roles : DEFAULT_EVENT_ROLES,
      );
    }
    return map;
  }, [eventGames]);

  // Roles del juego de un evento (o del primero disponible si todavía no
  // cargaron los juegos). Devuelve siempre la misma referencia por juego.
  function rolesForGame(game?: string): EventRoleOption[] {
    return (
      gameRolesMap.get(game ?? "") ??
      gameRolesMap.values().next().value ??
      DEFAULT_EVENT_ROLES
    );
  }

  // El catálogo del evento es el de su juego.
  function specsForGame(game?: string): RaidSpec[] {
    return eventSpecs.filter((spec) => spec.game === (game ?? ""));
  }

  // La navegación = Inicio (siempre) + módulos activos. Admin ya no es una tab
  // del nav: vive en el desplegable del perfil.
  //
  // La barra se dibuja entera o no se dibuja. Antes el menú armaba "Home" en el
  // primer render y el resto de los módulos entraba cuando llegaba la config:
  // al recargar se veía la barra completarse sola. Se espera también a los
  // permisos de admin, que son las secciones que el panel angosto cuelga del
  // nav (.nav-admin-mobile).
  const navReady = configLoaded && adminAccess !== null;
  const visibleTabs: HubTab[] = navReady
    ? [
        "home",
        ...HUB_MODULES.filter((mod) => isModuleEnabled(config, mod.key)).map(
          (mod) => mod.key,
        ),
      ]
    : [];

  useEffect(() => {
    // Mientras los permisos de admin están en camino no se decide nada: antes
    // la guarda corría con `adminAccess` en null, así que entrar directo a
    // `#/admin/...` (o refrescar ahí) te devolvía al Dashboard.
    if (
      activeTab === "admin" &&
      adminAccess !== null &&
      !adminEnabled
    ) {
      setActiveTab("dashboard");
      return;
    }
    // Solo los módulos activables pueden redirigir. Los tabs personales
    // (perfil) o de estructura (home) nunca se ocultan por la config.
    if (
      configLoaded &&
      HUB_MODULES.some((mod) => mod.key === activeTab) &&
      !isModuleEnabled(config, activeTab)
    ) {
      setActiveTab("dashboard");
    }
  }, [
    activeTab,
    adminAccess,
    adminEnabled,
    config.enabledModules,
    configLoaded,
  ]);

  useEffect(() => {
    const onHashChange = (): void => {
      const { tab, section, comunicadoSlug, eventKey } = parseLocationHash();
      setActiveTab(tab);
      if (section) {
        setTabSections((current) =>
          current[tab] === section ? current : { ...current, [tab]: section },
        );
      }
      setComunicadoSlug(comunicadoSlug);
      setEventKey(eventKey);
    };

    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  useEffect(() => {
    const section = TAB_SECTIONS[activeTab] ? sectionFor(activeTab) : "";
    const target = section
      ? `#/${activeTab}/${sectionSlug(activeTab, section)}`
      : activeTab === "comunicados" && comunicadoSlug
        ? `#/comunicados/${comunicadoSlug}`
        : activeTab === "eventos" && eventKey
          ? // Con el evento ya resuelto se escribe su slug; si la lista todavía
            // no llegó, se deja la clave tal cual (si no, el enlace directo
            // perdía el evento y volvía a la lista).
            `#/eventos/${pageEvent ? eventSlug(pageEvent, events) : eventKey}`
          : activeTab === "home"
            ? // Inicio es la raíz del sitio: la barra queda limpia en vez de
              // /#/home. El hash ausente ya se lee como `home` al parsear.
              ""
            : `#/${activeTab}`;
    if (window.location.hash === target) {
      return;
    }
    if (!target) {
      // `location.hash = ""` deja el "#" colgando en la barra; con el estado
      // del historial la URL queda sin hash, y el "atrás" sigue funcionando.
      window.history.pushState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
      return;
    }
    // Normalizar la clave de un evento (un enlace viejo con el id) REEMPLAZA la
    // entrada: si no, el "atrás" pasaba por una URL intermedia que muestra lo
    // mismo.
    if (activeTab === "eventos" && pageEvent) {
      window.history.replaceState(null, "", target);
    } else {
      window.location.hash = target;
    }
  }, [activeTab, comunicadoSlug, eventKey, events, pageEvent, tabSections]);

  // El título de la pestaña del navegador sigue al evento abierto.
  useEffect(() => {
    document.title = pageEvent
      ? `${pageEvent.title} · Bonafide Hub`
      : "Bonafide Hub";
  }, [pageEvent]);

  // Al salir de Comunicados se limpia el slug: volver a la tab siempre
  // muestra la lista (no un comunicado puntual anterior).
  useEffect(() => {
    if (activeTab !== "comunicados" && comunicadoSlug) {
      setComunicadoSlug(null);
    }
  }, [activeTab, comunicadoSlug]);

  // Igual con la página de un evento: el hash se limpia al cambiar de módulo.
  useEffect(() => {
    if (activeTab !== "eventos" && eventKey) {
      setEventKey(null);
    }
  }, [activeTab, eventKey]);

  useEffect(() => {
    if (activeTab !== "admin" || !selectedGuildId) {
      setVoiceChannels([]);
      setGuildCategories([]);
      setTextChannels([]);
      // guildRoles NO se limpia: los colores de los roles se usan fuera del
      // panel (el ranking pinta los nombres con ellos).
      setDailyMessages([]);
      setAuditLogs([]);
      return;
    }

    let cancelled = false;
    Promise.all([
      getGuildVoiceChannels(selectedGuildId),
      getGuildTextChannels(selectedGuildId),
      getGuildCategories(selectedGuildId),
      getGuildRoles(selectedGuildId),
      listDailyMessages(selectedGuildId),
    ])
      .then(([channels, textCh, categories, roles, daily]) => {
        if (cancelled) {
          return;
        }

        setVoiceChannels(channels);
        setGuildCategories(categories);
        setTextChannels(textCh);
        setGuildRoles(roles);
        setDailyMessages(daily);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          void error;
          setVoiceChannels([]);
          setGuildCategories([]);
          setTextChannels([]);
          setGuildRoles([]);
          setDailyMessages([]);
          pushToast(
            "No se pudieron cargar los datos del panel Admin.",
            "error",
          );
        }
      });

    const isOwner = guilds.some(
      (guild) => guild.id === selectedGuildId && guild.owner,
    );
    if (isOwner) {
      void getAuditLogs(selectedGuildId)
        .then((logs) => {
          if (!cancelled) {
            setAuditLogs(logs);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setAuditLogs([]);
          }
        });
    }

    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedGuildId]);

  // Declarado después del efecto de Admin: ese limpia los canales al salir de
  // su pestaña y este tiene que pisarlos al entrar a Raids → Logs.
  const inRaidLogs = activeTab === "raids" && sectionFor("raids") === "logs";
  useEffect(() => {
    if (!inRaidLogs || !selectedGuildId || !canManageRaidLogs) {
      setHiddenRaidLogs([]);
      return;
    }
    let cancelled = false;
    void getGuildTextChannels(selectedGuildId)
      .then((channels) => {
        if (!cancelled) {
          setTextChannels(channels);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTextChannels([]);
        }
      });
    void listHiddenRaidLogs(selectedGuildId)
      .then((logs) => {
        if (!cancelled) {
          setHiddenRaidLogs(logs);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHiddenRaidLogs([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [canManageRaidLogs, inRaidLogs, selectedGuildId]);

  // Boosters de Nitro. Al salir de Inicio NO se borran: borrarlos obligaba a
  // esperar la respuesta y el bloque aparecía de golpe (mostrando mientras
  // tanto el estado vacío, que además miente). Solo se limpian al cambiar de
  // guild, para no mostrar los de la guild anterior.
  // El ranking también lo pide: de acá salen los colores del anillo de quienes
  // boostean, que tienen que estar al entrar directo al dashboard.
  useEffect(() => {
    if (
      (activeTab !== "home" && activeTab !== "dashboard") ||
      !selectedGuildId
    ) {
      return;
    }

    const sameGuild = boostersGuildRef.current === selectedGuildId;
    boostersGuildRef.current = selectedGuildId;
    if (!sameGuild) {
      setBoosters([]);
      setBoostersLoading(true);
    }

    let cancelled = false;
    getGuildBoosters(selectedGuildId)
      .then(({ boosters: boostersList, role }) => {
        if (!cancelled) {
          setBoosters(boostersList);
          setBoosterRole(role);
        }
      })
      .catch(() => {
        if (!cancelled && !sameGuild) {
          setBoosters([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setBoostersLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedGuildId]);

  // Raid leads: misma idea que los boosters (no se borran al salir de Inicio,
  // solo al cambiar de guild).
  useEffect(() => {
    if (activeTab !== "home" || !selectedGuildId) {
      return;
    }

    const sameGuild = raidLeadsGuildRef.current === selectedGuildId;
    raidLeadsGuildRef.current = selectedGuildId;
    if (!sameGuild) {
      setRaidLeads([]);
    }

    let cancelled = false;
    getRaidLeads(selectedGuildId)
      .then((leads) => {
        if (!cancelled) {
          setRaidLeads(leads);
        }
      })
      .catch(() => {
        if (!cancelled && !sameGuild) {
          setRaidLeads([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedGuildId]);

  // Más activos del mes: mismo criterio que los raid leads. Es un corte mensual,
  // así que no depende de la fecha de carga: cambia solo cuando cambia el mes.
  useEffect(() => {
    if (activeTab !== "home" || !selectedGuildId) {
      return;
    }

    const sameGuild = monthlyLeadersGuildRef.current === selectedGuildId;
    monthlyLeadersGuildRef.current = selectedGuildId;
    if (!sameGuild) {
      setMonthlyLeaders([]);
      setMonthlyLeadersLoading(true);
    }

    let cancelled = false;
    getMonthlyLeaderboard(selectedGuildId)
      .then((monthly) => {
        if (!cancelled) {
          setMonthlyLeaders(monthly.entries);
        }
      })
      .catch(() => {
        if (!cancelled && !sameGuild) {
          setMonthlyLeaders([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setMonthlyLeadersLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedGuildId]);

  // Nuevos miembros: mismo criterio que los raid leads. Cambia solo cuando
  // alguien entra al server.
  useEffect(() => {
    if (activeTab !== "home" || !selectedGuildId) {
      return;
    }

    const sameGuild = newMembersGuildRef.current === selectedGuildId;
    newMembersGuildRef.current = selectedGuildId;
    if (!sameGuild) {
      setNewMembers([]);
      setNewMembersLoading(true);
    }

    let cancelled = false;
    getNewMembers(selectedGuildId)
      .then((members) => {
        if (!cancelled) {
          setNewMembers(members);
        }
      })
      .catch(() => {
        if (!cancelled && !sameGuild) {
          setNewMembers([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setNewMembersLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, selectedGuildId]);

  // Juegos del server: los mide el bot con las presencias. Un fallo acá deja
  // el dashboard sin las portadas, nada más.
  //
  // El dashboard es la primera sección que se refresca sola: conectados y
  // juegos cambian sin que el usuario haga nada. Se pausa con la pestaña del
  // navegador en segundo plano y se adelanta al volver a ella. El intervalo es
  // largo a propósito: /widget pega contra Discord (preview + guild + widget).
  useEffect(() => {
    if (activeTab !== "dashboard" || !selectedGuildId) {
      return;
    }

    // Igual que los boosters: al volver a la sección se muestra lo último que
    // hay y el refresco va detrás, sin que el carrusel aparezca de golpe. Si no
    // hay nada en memoria, se usa lo guardado en la sesión (una recarga no deja
    // el dashboard en blanco).
    const sameGuild = dashboardGuildRef.current === selectedGuildId;
    dashboardGuildRef.current = selectedGuildId;
    if (!sameGuild) {
      const cached = readGamesCache(selectedGuildId);
      setGameActivity(cached);
      setGamesLoading(cached === null);
    }

    let cancelled = false;
    // Los juegos se refrescan solos (son una consulta a la base); el estado del
    // widget va con el refresco completo, que sí pega contra Discord.
    const refreshGames = async (): Promise<void> => {
      try {
        const activity = await getGuildGameActivity(selectedGuildId);
        if (cancelled) {
          return;
        }
        setGameActivity((current) =>
          samePayload(current, activity) ? current : activity,
        );
        writeGamesCache(selectedGuildId, activity);
      } catch {
        // Un fallo acá deja el carrusel como estaba: no se vacía por un error.
        if (!cancelled && !sameGuild) {
          setGameActivity(null);
        }
      }
    };

    const refresh = async (): Promise<void> => {
      const [status] = await Promise.allSettled([
        getGuildWidgetStatus(selectedGuildId),
      ]);
      if (cancelled) {
        return;
      }
      // Si el refresco trae exactamente lo mismo, se deja el estado como está:
      // un objeto nuevo igual hace que React vuelva a renderizar toda la página
      // (y el carrusel) al pedo, y eso se ve como una traba cada minuto.
      if (status.status === "fulfilled") {
        setWidgetStatus((current) =>
          samePayload(current, status.value) ? current : status.value,
        );
      }
      await refreshGames();
    };

    void refresh().finally(() => {
      if (!cancelled) {
        setGamesLoading(false);
      }
    });

    const runIfVisible = (): void => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    };
    const runGamesIfVisible = (): void => {
      if (document.visibilityState === "visible") {
        void refreshGames();
      }
    };
    const timer = window.setInterval(runIfVisible, DASHBOARD_REFRESH_MS);
    const gamesTimer = window.setInterval(runGamesIfVisible, GAMES_REFRESH_MS);
    document.addEventListener("visibilitychange", runIfVisible);
    window.addEventListener("focus", runIfVisible);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.clearInterval(gamesTimer);
      document.removeEventListener("visibilitychange", runIfVisible);
      window.removeEventListener("focus", runIfVisible);
    };
  }, [activeTab, selectedGuildId]);

  // El carrusel se mueve con JS (no con una animación CSS) para poder agarrarlo y
  // arrastrarlo: ver src/marquee.ts. El motor decide solo si corresponde moverse
  // (si el sistema pide no animar, deja la fila quieta).
  //
  // Depende de si hay tarjetas y no de la lista: el refresco del dashboard trae
  // objetos nuevos con los mismos juegos, y recrear el motor en cada refresco
  // devolvía el carrusel al principio (se veía como un corte al moverlo).
  const hayCarrusel = marqueeGames.length > 0;
  useEffect(() => {
    const track = gameTrackRef.current;
    if (!track || activeTab !== "dashboard" || !hayCarrusel) {
      return;
    }
    const marquee = createMarquee({
      initialOffset: gameMarqueeOffsetRef.current,
      speed: GAME_MARQUEE_SPEED,
      track,
    });
    return () => {
      gameMarqueeOffsetRef.current = marquee.offset();
      marquee.destroy();
    };
  }, [activeTab, hayCarrusel]);

  // Carrusel de la landing: nombres reales del leaderboard público.
  useEffect(() => {
    if (username) {
      return;
    }
    let cancelled = false;
    getPublicLeaderboard()
      .then((list) => {
        if (!cancelled) {
          // Barajado acá y no al dibujar: así el orden queda estable mientras se
          // está en la portada y cambia en cada visita.
          setLandingPreview(shuffleNames(list));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (!sessionReady) {
    return (
      <div className="shell app-loading">
        <main className="app-loading-main">
          <LoadingState label="Cargando…" />
        </main>
      </div>
    );
  }

  if (!username) {
    const previewPills =
      landingPreview.length > 0
        ? landingPreview.map((entry) => ({
            isBooster: entry.isBooster,
            name: entry.nickname ?? entry.username ?? "—",
          }))
        : LANDING_FALLBACK_PILLS.map((name) => ({
            isBooster: false,
            name,
          }));

    // La pista se duplica para que el bucle cierre. El tiempo de la animación se
    // calcula por chip: con una duración fija, cuantos más nombres entran más
    // rápido pasan (30 nombres cruzaban la pantalla a las carreras).
    const carouselSeconds = Math.round(previewPills.length * 2.6);

    return (
      <div className="shell landing-shell">
        <main className="landing-main">
          <section className="panel landing-hero landing-hero-center">
            {/* El tema se puede elegir antes de entrar: la portada se ve distinta
                en claro y en oscuro, y quien no tiene sesión no tenía cómo
                cambiarlo. Va adentro del panel, en la esquina libre arriba a la
                derecha (el título está centrado). */}
            <button
              aria-label="Cambiar tema"
              className="theme-toggle theme-toggle--landing"
              onClick={() =>
                setTheme((current) => (current === "dark" ? "light" : "dark"))
              }
              title={
                theme === "dark"
                  ? "Cambiar a tema claro"
                  : "Cambiar a tema oscuro"
              }
              type="button"
            >
              {theme === "dark" ? (
                <Sun aria-hidden="true" weight="fill" />
              ) : (
                <Moon aria-hidden="true" weight="fill" />
              )}
            </button>
            <h1 className="brand-gradient">BONAFIDE</h1>

            <p className="landing-tagline">Bienvenido a Bonafide</p>

            <a className="primary-button landing-login" href={loginUrl()}>
              <svg
                className="landing-discord-icon"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.099.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
              </svg>
              Entrar con Discord
            </a>

            <div
              className="landing-media"
              role="img"
              aria-label="Miembros de Bonafide"
            >
              <div className="cover-art" />
              <div className="carousel-mask">
                <div
                  className="carousel-track"
                  style={{ animationDuration: `${carouselSeconds}s` }}
                >
                  {previewPills.map((pill, index) => (
                    <span
                      className={`user-pill${pill.isBooster ? " booster-pill" : ""}`}
                      key={`a-${index}`}
                    >
                      {pill.isBooster ? (
                        <span className="booster-gem" aria-hidden="true">
                          <Diamond weight="fill" />
                        </span>
                      ) : null}
                      {pill.name}
                    </span>
                  ))}
                  {previewPills.map((pill, index) => (
                    <span
                      className={`user-pill${pill.isBooster ? " booster-pill" : ""}`}
                      key={`b-${index}`}
                    >
                      {pill.isBooster ? (
                        <span className="booster-gem" aria-hidden="true">
                          <Diamond weight="fill" />
                        </span>
                      ) : null}
                      {pill.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const activeAdminSection = TAB_SECTIONS.admin?.find(
    (section) => section.key === sectionFor("admin"),
  );

  // Secciones del panel que este usuario puede abrir. Las usa el desplegable
  // del perfil: Admin ya no es un ítem aparte del nav.
  const adminSections = (
    TAB_SECTIONS.admin?.filter(
      (section) => !section.module || canAccess(section.module),
    ) ?? []
  ).sort(
    (left, right) =>
      ACCESS_TIER_ORDER[left.tier ?? "subofficer"] -
      ACCESS_TIER_ORDER[right.tier ?? "subofficer"],
  );

  // Las secciones de Admin. Viven en el desplegable del perfil (hover, sólo
  // admin) y también en el panel angosto, donde no hay hover: ahí se tocan.
  const renderAdminSections = (afterPick: () => void): ReactNode =>
    adminSections.map((section) => (
      <button
        className={`nav-sublink${activeTab === "admin" && sectionFor("admin") === section.key ? " active" : ""}`}
        key={section.key}
        onClick={() => {
          goToSection("admin", section.key);
          afterPick();
        }}
        type="button"
      >
        {section.label}
        {section.tier ? (
          <span className={`admin-nav-tier tier-${section.tier}`}>
            {accessTierLabel(section.tier)}
          </span>
        ) : null}
      </button>
    ));

  // Un tab de la barra. Se usa dos veces: los módulos van en el nav y Admin va
  // al lado del perfil, separado de ellos.
  const renderNavTab = (tab: HubTab): ReactNode => {
    const isEvents = tab === "eventos";
    const sections = TAB_SECTIONS[tab];
    const visibleSections = sections;
    // Eventos arma su propio menú (dinámico, con los eventos): es la forma de
    // saltar de un evento a otro sin pasar por la lista. Sin eventos abiertos no
    // hay menú ni caret: el hover quedaba en un recuadro vacío mientras cargaba
    // o con "No hay eventos próximos.".
    const hasMenu = isEvents
      ? navEventMenu.length > 0
      : Boolean(visibleSections);
    // En el panel mobile el módulo con subsecciones se despliega en el lugar:
    // `navExpanded` manda sobre el hover, que en táctil no existe.
    const expanded = navExpanded === tab;
    return (
      <div
        className={`nav-item${expanded ? " nav-item--expanded" : ""}`}
        key={tab}
      >
        <button
          className={`nav-link ${activeTab === tab ? "active" : ""}`}
          onClick={
            isEvents
              ? () => {
                  goToEventsList();
                  setNavOpen(false);
                }
              : hasMenu
                ? () => setNavExpanded(expanded ? null : tab)
                : () => {
                    setActiveTab(tab);
                    setNavOpen(false);
                  }
          }
          type="button"
        >
          {tabLabel(tab)}
          {hasMenu ? (
            <span aria-hidden="true" className="nav-caret">
              ▾
            </span>
          ) : null}
        </button>
        {/* Módulo con sub-secciones: al pasar el mouse (o al enfocar
            con teclado) el nav ofrece cada página. */}
        {hasMenu ? (
          <div
            className={`nav-submenu${isEvents ? " nav-submenu-events" : ""}`}
          >
            {isEvents ? (
              navEventMenu.map((entry) => (
                <button
                  className={`nav-sublink nav-sublink-event${activeTab === "eventos" && eventKey === entry.id ? " active" : ""}`}
                  key={entry.id}
                  onClick={() => {
                    openEvent(entry);
                    setNavOpen(false);
                  }}
                  type="button"
                >
                  <span className="nav-sublink-label">{entry.title}</span>
                  <span className="nav-sublink-meta">
                    {formatDayMonthShort(entry.startsAt)}
                  </span>
                </button>
              ))
            ) : (
              visibleSections?.map((section) => (
                <button
                  className={`nav-sublink${activeTab === tab && sectionFor(tab) === section.key ? " active" : ""}`}
                  key={section.key}
                  onClick={() => {
                    goToSection(tab, section.key);
                    setNavOpen(false);
                  }}
                  type="button"
                >
                  {section.label}
                  {tab === "admin" && section.tier ? (
                    <span
                      className={`admin-nav-tier tier-${section.tier}`}
                    >
                      {accessTierLabel(section.tier)}
                    </span>
                  ) : null}
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div className="app-shell">
      <ToastViewport toasts={toasts} />
      {username ? (
        <KarpindomoWidget
          msg={karpindomoMsg}
          open={karpindomoOpen}
          onToggle={() => setKarpindomoOpen((value) => !value)}
          onClose={() => setKarpindomoOpen(false)}
          onSuggest={() => {
            setKarpindomoOpen(false);
            setSuggestionOpen(true);
          }}
        />
      ) : null}
      {suggestionOpen ? (
        <SuggestionModal
          onClose={() => setSuggestionOpen(false)}
          onSubmit={handleSendSuggestion}
        />
      ) : null}
      <header className={`topbar${navOpen ? " topbar--menu" : ""}`}>
        <div className="topbar-inner">
          <button
            aria-controls="hub-nav"
            aria-expanded={navOpen}
            aria-label={navOpen ? "Cerrar menú" : "Abrir menú"}
            className="nav-toggle"
            onClick={() => setNavOpen((open) => !open)}
            type="button"
          >
            {navOpen ? (
              <X aria-hidden="true" weight="bold" />
            ) : (
              <List aria-hidden="true" weight="bold" />
            )}
          </button>
          <button
            className="brand"
            onClick={() => setActiveTab("home")}
            title="Ir al inicio"
            type="button"
          >
            {selectedGuildIcon ? (
              <img
                className="brand-icon"
                src={selectedGuildIcon}
                alt={selectedGuild?.name ?? "Bonafide"}
              />
            ) : null}
            <strong>Bonafide</strong>
          </button>

          <nav className="top-nav" id="hub-nav">
            {visibleTabs.map(renderNavTab)}
            {/* Admin en el panel angosto: el desplegable del perfil se abre con
                hover y en táctil no existe, así que las secciones se ofrecen acá.
                En pantalla ancha no se muestra (ver .nav-admin-mobile). */}
            {navReady && adminSections.length > 0 ? (
              <div className="nav-admin-mobile">
                <span className="nav-submenu-label">Admin</span>
                {renderAdminSections(() => setNavOpen(false))}
              </div>
            ) : null}
          </nav>

          <div className="topbar-user">
            {guilds.length > 1 ? (
              <select
                className="select guild-select"
                value={selectedGuildId ?? ""}
                onChange={(event) => setSelectedGuildId(event.target.value)}
              >
                <option value="" disabled>
                  Selecciona guild
                </option>
                {guilds.map((guild) => (
                  <option key={guild.id} value={guild.id}>
                    {formatGuildLabel(guild)}
                  </option>
                ))}
              </select>
            ) : null}
            {/* El chip ES el perfil: dice "Mi perfil" y al clickearlo te lleva
                ahí. El desplegable de Admin, para quien lo tiene, sigue saliendo
                al pasar el mouse (en el panel angosto está en el nav). */}
            <div className="nav-item nav-item--profile">
              <button
                className={`user-chip user-chip-link${myTier ? ` user-chip--${myTier}` : ""}`}
                onClick={() => {
                  setProfileUserId(null);
                  setActiveTab("perfil");
                  setNavOpen(false);
                  setNavExpanded(null);
                  window.scrollTo({ top: 0 });
                }}
                type="button"
                title={`Mi perfil de ${username}`}
              >
                {me?.avatar ? (
                  <img
                    className="user-chip-avatar"
                    src={userAvatarUrl(me)}
                    alt=""
                  />
                ) : (
                  <span
                    className="user-chip-avatar user-chip-avatar--initial"
                    aria-hidden="true"
                  >
                    {username.slice(0, 1).toUpperCase()}
                  </span>
                )}
                Mi perfil
                {adminSections.length > 0 ? (
                  <span aria-hidden="true" className="nav-caret">
                    ▾
                  </span>
                ) : null}
              </button>
              {adminSections.length > 0 ? (
                <div className="nav-submenu nav-submenu-profile">
                  <span className="nav-submenu-label">Admin</span>
                  {renderAdminSections(() => undefined)}
                </div>
              ) : null}
            </div>
            <button
              className="theme-toggle"
              onClick={() =>
                setTheme((current) => (current === "dark" ? "light" : "dark"))
              }
              type="button"
              title={
                theme === "dark"
                  ? "Cambiar a tema claro"
                  : "Cambiar a tema oscuro"
              }
              aria-label="Cambiar tema"
            >
              {theme === "dark" ? <Sun weight="fill" aria-hidden="true" /> : <Moon weight="fill" aria-hidden="true" />}
            </button>
            <button
              className="logout-button"
              onClick={handleLogout}
              disabled={loading}
              type="button"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="page">
        {activeTab === "home" ? (
          <HomeView
            boostCount={widgetStatus?.boostCount ?? null}
            boosters={boosters}
            boosterRole={boosterRole}
            colorFor={levelStyleFor}
            leaderboard={leaderboard}
            leads={raidLeads}
            loading={loadingGuildData || boostersLoading}
            monthlyLeaders={monthlyLeaders}
            monthlyLeadersLoading={monthlyLeadersLoading}
            newMembers={newMembers}
            newMembersLoading={newMembersLoading}
            onOpenProfile={openMemberProfile}
            theme={theme}
            username={username}
          />
        ) : (
          <>
            <section className="page-hero">
              <h1 className="brand-gradient">Bienvenido a Bonafide</h1>
              <p>
                Bienvenido <strong className="user-name">{username}</strong>
              </p>
            </section>

            <section
              className={`panel content-panel${activeTab === "admin" && activeAdminSection?.tier ? ` content-panel-admin admin-tier-panel-${activeAdminSection.tier}` : ""}`}
            >
              {/* Cabecera del módulo: el título de la subsección actual. En la
                  página de un evento el título es el del evento, centrado, con
                  la vuelta a la lista a la izquierda y las acciones de staff en
                  la tuerquita de la derecha. */}
              {activeTab === "eventos" && eventKey ? (
                <div className="section-header section-header--event">
                  <button
                    aria-label="Todos los eventos"
                    className="icon-button"
                    onClick={goToEventsList}
                    title="Todos los eventos"
                    type="button"
                  >
                    <ArrowLeft
                      aria-hidden="true"
                      className="icon-button-icon"
                      weight="bold"
                    />
                  </button>
                  <div className="section-header-event-main">
                    <h2>
                      {pageEvent ? pageEvent.title : panelTitle("eventos")}
                    </h2>
                    {pageEvent?.tags?.length ? (
                      <div className="event-card-badges">
                        {pageEvent.tags.map((tag) => (
                          <ComunicadoTag
                            color={tag.color}
                            key={tag.label}
                            label={tag.label}
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                  {pageEvent && canAccess("eventos") ? (
                    <EventActionsMenu
                      busy={reportBusyEventId === pageEvent.id}
                      event={pageEvent}
                      onDelete={() => handleDeleteEvent(pageEvent)}
                      onDownload={() => setReportDownloadEvent(pageEvent)}
                      onDuplicate={() => handleDuplicateEvent(pageEvent)}
                      onEdit={() => handleEditEvent(pageEvent)}
                      onResetOccurrence={() => handleResetOccurrence(pageEvent)}
                    />
                  ) : (
                    <span className="section-header-spacer" />
                  )}
                </div>
              ) : (
                <div className="section-header section-header--center">
                  <span className="section-header-spacer" />
                  <h2
                    className={
                      activeTab === "admin" && activeAdminSection?.tier
                        ? `admin-section-title tier-${activeAdminSection.tier}`
                        : undefined
                    }
                  >
                    {activeTab === "admin"
                      ? (activeAdminSection?.label ?? panelTitle(activeTab))
                      : currentSectionTitle(
                          activeTab,
                          sectionFor(activeTab),
                          panelTitle(activeTab),
                        )}
                  </h2>
                  {activeTab === "admin" && activeAdminSection?.tier ? (
                    <span
                      className={`admin-nav-tier tier-${activeAdminSection.tier}`}
                    >
                      {accessTierLabel(activeAdminSection.tier)}
                    </span>
                  ) : (
                    <span className="section-header-spacer" />
                  )}
                </div>
              )}

              {activeTab === "dashboard" ? (                <div className="dashboard-stack">
                  <ServerStats
                    status={widgetStatus}
                    loading={loadingGuildData}
                  />

                  {gameActivity && gameActivity.games.length > 0 ? (
                    <div className="game-marquee">
                      <div className="game-covers" ref={gameTrackRef}>
                        {marqueeGames.map((game, index) => {
                          const hot = hotGameKeys.has(
                            game.applicationId ?? game.name,
                          );
                          return (
                            <article
                              className={`game-cover${hot ? " game-cover--hot" : ""}`}
                              key={`${game.applicationId ?? game.name}-${index}`}
                              title={
                                hot
                                  ? `${game.name} · ${game.players} jugadores en los últimos ${gameActivity.days} días`
                                  : game.name
                              }
                            >
                              <span className="game-cover-art">
                                {game.coverUrl ? (
                                  <img
                                    alt=""
                                    decoding="async"
                                    src={game.coverUrl}
                                  />
                                ) : (
                                  /* Discord no siempre manda portada (juegos
                                     nuevos o sin assets en su CDN): sin esto la
                                     tarjeta quedaba como una caja vacía. */
                                  <GameController
                                    aria-hidden="true"
                                    className="game-cover-fallback"
                                    weight="fill"
                                  />
                                )}
                                {hot ? (
                                  <span
                                    className="game-cover-hot"
                                    aria-hidden="true"
                                  >
                                    <Fire weight="fill" />
                                    {game.players}
                                  </span>
                                ) : null}
                              </span>
                              <span className="game-cover-name">
                                {game.name}
                              </span>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  ) : gamesLoading ? (
                    /* Primera carga (sin caché): la misma caja que el carrusel,
                       con un spinner, así el dashboard no se reacomoda cuando
                       llegan las portadas. */
                    <div className="game-marquee game-marquee--loading">
                      <LoadingState label="Cargando juegos…" />
                    </div>
                  ) : null}

                  <div className="leaderboard-panel">
                    <h3>Leaderboard de XP</h3>
                    <ListFilterBar
                      onSearchChange={setLeaderboardSearch}
                      placeholder="Buscar miembro…"
                      search={leaderboardSearch}
                    />
                    {loadingGuildData ? (
                      <div className="empty-state">Cargando ranking...</div>
                    ) : leaderboard.length === 0 ? (
                      <div className="empty-state">
                        Todavía no hay XP registrado en este servidor.
                      </div>
                    ) : visibleLeaderboard.length === 0 ? (
                      <div className="empty-state">
                        Ningún miembro coincide con la búsqueda.
                      </div>
                    ) : (
                      <table className="leaderboard-table">
                        <thead>
                          <tr>
                            <LeaderboardHeader
                              active={leaderboardSort.key === "rank"}
                              direction={leaderboardSort.direction}
                              label="#"
                              onSort={() => toggleLeaderboardSort("rank")}
                            />
                            <LeaderboardHeader
                              active={leaderboardSort.key === "user"}
                              direction={leaderboardSort.direction}
                              label="Usuario"
                              onSort={() => toggleLeaderboardSort("user")}
                            />
                            <LeaderboardHeader
                              active={leaderboardSort.key === "level"}
                              direction={leaderboardSort.direction}
                              label="Nivel"
                              onSort={() => toggleLeaderboardSort("level")}
                            />
                            <LeaderboardHeader
                              active={leaderboardSort.key === "xp"}
                              direction={leaderboardSort.direction}
                              label="XP"
                              onSort={() => toggleLeaderboardSort("xp")}
                            />
                            <LeaderboardHeader
                              active={leaderboardSort.key === "messages"}
                              direction={leaderboardSort.direction}
                              label="Mensajes"
                              onSort={() => toggleLeaderboardSort("messages")}
                            />
                            <LeaderboardHeader
                              active={leaderboardSort.key === "voice"}
                              direction={leaderboardSort.direction}
                              label="Min. voz"
                              onSort={() => toggleLeaderboardSort("voice")}
                            />
                          </tr>
                        </thead>
                        <tbody>
                          {visibleLeaderboard.map((entry) => (
                            <tr
                              className={`leaderboard-row${entry.rank <= 5 ? ` mvp-row mvp-row-${entry.rank}` : ""}${entry.isBooster ? " booster-ring booster-ring--inside" : ""}${entry.decay?.decaying ? " leaderboard-row--inactive" : ""}`}
                              key={entry.userId}
                              onClick={() => openMemberProfile(entry.userId)}
                              style={
                                entry.isBooster
                                  ? boosterColorVars(boosterRole)
                                  : undefined
                              }
                              title="Ver perfil"
                            >
                              <td>
                                <span
                                  className={
                                    entry.rank <= 5 ? "mvp-rank" : undefined
                                  }
                                >
                                  {entry.rank}
                                </span>
                              </td>
                              <td>
                                <span className="leaderboard-user">
                                  {entry.avatarUrl ? (
                                    <img
                                      className="leaderboard-avatar"
                                      src={entry.avatarUrl}
                                      alt=""
                                    />
                                  ) : (
                                    <span className="leaderboard-avatar leaderboard-avatar-placeholder">
                                      ?
                                    </span>
                                  )}
                                  <span
                                    className="user-mention"
                                    style={levelStyleFor(
                                      entry.level,
                                      entry.isBooster,
                                    )}
                                  >
                                    <button
                                      className="member-link"
                                      onClick={(event) => {
                                        // La fila entera abre el perfil: frenamos
                                        // la burbuja para no abrirlo dos veces.
                                        event.stopPropagation();
                                        openMemberProfile(entry.userId);
                                      }}
                                      title="Ver perfil"
                                      type="button"
                                    >
                                      {entry.nickname ||
                                        entry.username ||
                                        `@${entry.userId}`}
                                    </button>
                                  </span>
                                  {entry.isBooster ? (
                                    <span
                                      className="booster-badge"
                                      title="Server Booster"
                                      aria-label="Server Booster"
                                    >
                                      <Diamond weight="fill" />
                                    </span>
                                  ) : null}
                                  {entry.decay?.decaying ? (
                                    <span
                                      aria-label={`Inactivo hace ${entry.decay.inactiveDays} días`}
                                      className="leaderboard-danger"
                                      title={`Inactivo hace ${entry.decay.inactiveDays} días · pierde XP por inactividad`}
                                    >
                                      <WarningOctagon
                                        aria-hidden="true"
                                        weight="fill"
                                      />
                                    </span>
                                  ) : null}
                                </span>
                              </td>
                              <td>
                                <span
                                  className={levelPlaqueClass(entry.level)}
                                  style={{
                                    ...levelStyleFor(
                                      entry.level,
                                      entry.isBooster,
                                    ),
                                    ...levelPlaqueVars(entry.level),
                                  }}
                                >
                                  {entry.level}
                                </span>
                              </td>
                              <td>{entry.xp}</td>
                              <td>{entry.messageCount}</td>
                              <td>{entry.voiceMinutes}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  <div className="dashboard-actions">
                    {widgetStatus?.inviteUrl ? (
                      <a
                        className="primary-button"
                        href={widgetStatus.inviteUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Invitación del servidor
                      </a>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {activeTab === "admin" && selectedGuild && adminEnabled ? (
                <div
                  className={`admin-page-stack${activeAdminSection?.tier ? ` admin-tier-page-${activeAdminSection.tier}` : ""}`}
                >
                  {sectionFor("admin") === "config" && canAccess("config") ? (
                    <details
                      open
                      className="admin-card admin-card-acc admin-card--admin"
                      onToggle={(event) =>
                        setShowMainConfig(event.currentTarget.open)
                      }
                    >
                      <summary className="admin-card-header admin-acc-header">
                        <div>
                          <h3>
                            Configuraciones{" "}
                            <span className="admin-tier-badge tier-admin">
                              Admin
                            </span>
                          </h3>
                        </div>
                        <span className="admin-acc-chevron" aria-hidden="true">
                          ▸
                        </span>
                      </summary>
                      <div className="admin-card-body">
                        <section className="admin-group">
                          <span className="admin-group-head">
                            <Users weight="fill" aria-hidden="true" />
                            Miembros y accesos
                          </span>
                          <div className="form-grid">
                          <label>
                            <span>Canal de Karpindomo</span>
                            <select
                              className="select"
                              value={config.memberLogChannelId ?? ""}
                              onChange={(event) =>
                                editConfig((current) => ({
                                  ...current,
                                  memberLogChannelId:
                                    event.target.value || undefined,
                                }))
                              }
                            >
                              <option value="">Sin canal configurado</option>
                              {textChannels.map((channel) => (
                                <option key={channel.id} value={channel.id}>
                                  {channel.name}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label>
                            <span>Rol de entrada</span>
                            <select
                              className="select"
                              value={config.defaultRoleId ?? ""}
                              onChange={(event) =>
                                editConfig((current) => ({
                                  ...current,
                                  defaultRoleId:
                                    event.target.value || undefined,
                                }))
                              }
                            >
                              <option value="">Sin rol de entrada</option>
                              {guildRoles.map((role) => (
                                <option key={role.id} value={role.id}>
                                  {role.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          </div>
                        </section>

                        <section className="admin-group">
                          <span className="admin-group-head">
                            <MusicNotes weight="fill" aria-hidden="true" />
                            Voz y música
                          </span>
                          <div className="form-grid">
                          <label>
                            <span>Rol DJ</span>
                            <select
                              className="select select-inline"
                              value={(config.musicRoleIds ?? [])[0] ?? ""}
                              onChange={(event) =>
                                editConfig((current) => ({
                                  ...current,
                                  musicRoleIds: event.target.value
                                    ? [event.target.value]
                                    : [],
                                }))
                              }
                            >
                              <option value="">Sin restricción</option>
                              {guildRoles.map((role) => (
                                <option key={role.id} value={role.id}>
                                  {role.name}
                                </option>
                              ))}
                            </select>
                          </label>

                          <RoleMultiSelect
                            label="Roles sin acceso a salas dinámicas"
                            roles={guildRoles}
                            value={config.bannedVoiceRoleIds ?? []}
                            onChange={(next) =>
                              editConfig((current) => ({
                                ...current,
                                bannedVoiceRoleIds: next,
                              }))
                            }
                            emptyText="Ningún rol desperuanizado"
                          />

                          <RoleMultiSelect
                            label="Rol cárcel"
                            roles={guildRoles}
                            value={config.jailedVoiceRoleIds ?? []}
                            onChange={(next) =>
                              editConfig((current) => ({
                                ...current,
                                jailedVoiceRoleIds: next,
                              }))
                            }
                            emptyText="Ningún rol cárcel"
                          />

                          <label>
                            <span>Canal creador de salas</span>
                            <select
                              className="select select-inline"
                              value={config.dynamicVoiceCreateChannelId ?? ""}
                              onChange={(event) =>
                                editConfig((current) => ({
                                  ...current,
                                  dynamicVoiceCreateChannelId:
                                    event.target.value || undefined,
                                }))
                              }
                            >
                              <option value="">Sin canal configurado</option>
                              {voiceChannels.map((channel) => (
                                <option key={channel.id} value={channel.id}>
                                  {channel.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            <span>Categoría de las salas</span>
                            <select
                              className="select select-inline"
                              value={config.dynamicVoiceCategoryId ?? ""}
                              onChange={(event) =>
                                editConfig((current) => ({
                                  ...current,
                                  dynamicVoiceCategoryId:
                                    event.target.value || undefined,
                                }))
                              }
                            >
                              <option value="">
                                La misma del canal creador
                              </option>
                              {guildCategories.map((category) => {
                                // Dos categorías pueden llamarse igual: la
                                // posición (el orden en la lista del servidor) es
                                // lo único que las distingue sin copiar IDs.
                                const repeated =
                                  guildCategories.filter(
                                    (entry) => entry.name === category.name,
                                  ).length > 1;
                                return (
                                  <option key={category.id} value={category.id}>
                                    {repeated
                                      ? `${category.name} (posición ${(category.position ?? 0) + 1})`
                                      : category.name}
                                  </option>
                                );
                              })}
                            </select>
                          </label>
                          </div>
                        </section>

                        <section className="admin-group">
                          <span className="admin-group-head">
                            <Lightning weight="fill" aria-hidden="true" />
                            Sugerencias e informes
                          </span>
                          <div className="form-grid">
                          <label>
                            <span>Rangos que reciben sugerencias</span>
                            <div className="suggestion-tier-chips">
                              {(
                                [
                                  ["owner", "Owner"],
                                  ["admin", "Admin"],
                                  ["officer", "Officer"],
                                  ["subofficer", "Sub Officer"],
                                ] as const
                              ).map(([tier, label]) => {
                                const checked = (
                                  config.suggestionsDmTiers ?? []
                                ).includes(tier);
                                return (
                                  <label
                                    className={`suggestion-tier-chip${checked ? " checked" : ""}`}
                                    key={tier}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        editConfig((current) => {
                                          const tiers = new Set(
                                            current.suggestionsDmTiers ?? [],
                                          );
                                          if (checked) {
                                            tiers.delete(tier);
                                          } else {
                                            tiers.add(tier);
                                          }
                                          return {
                                            ...current,
                                            suggestionsDmTiers: [...tiers],
                                          };
                                        })
                                      }
                                    />
                                    <span>{label}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </label>

                          {/* Informe de asistencia: lo manda el bot al cerrar
                              las inscripciones del evento (o al completarse si
                              no hay cierre cargado). Es una opción más de la
                              tarjeta: el canal y, si el toggle está prendido,
                              las personas que lo reciben por MD. */}
                          <label>
                            <span>Informe de asistencia</span>
                            <select
                              className="select"
                              value={config.eventReportChannelId ?? ""}
                              onChange={(event) =>
                                editConfig(
                                  (current) => ({
                                    ...current,
                                    eventReportChannelId: event.target.value,
                                  }),
                                  "eventReport",
                                )
                              }
                            >
                              <option value="">Sin canal</option>
                              {textChannels.map((channel) => (
                                <option key={channel.id} value={channel.id}>
                                  {channel.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          </div>
                        </section>

                        {isDirty("eventReport") || configDirty ? (
                          <div className="admin-save">
                            {isDirty("eventReport") ? (
                              <button
                                className="primary-button"
                                disabled={savingAction !== null}
                                onClick={() => void handleSaveEventReport()}
                                type="button"
                              >
                                {savingAction === "config"
                                  ? "Guardando…"
                                  : "Guardar informe"}
                              </button>
                            ) : null}
                            {configDirty ? (
                              <button
                                className="primary-button"
                                onClick={() => void handleSave()}
                                disabled={savingAction !== null}
                              >
                                {savingAction === "config"
                                  ? "Guardando…"
                                  : "Guardar"}
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </details>
                  ) : null}

                  {sectionFor("admin") === "mapeo" &&
                  canAccess("config") &&
                  selectedGuildId ? (
                    <AdminMappingsSection
                      guildId={selectedGuildId}
                      notify={pushToast}
                    />
                  ) : null}
                  {sectionFor("admin") === "karuta" && canAccess("karuta") ? (
                    <details
                      open
                      className="admin-card admin-card-acc admin-card--officer"
                    >
                      <summary className="admin-card-header admin-acc-header">
                        <div>
                          <h3>
                            Karuta{" "}
                            <span className="admin-tier-badge tier-officer">
                              Officer
                            </span>
                          </h3>
                        </div>
                        <span className="admin-acc-chevron" aria-hidden="true">
                          ▸
                        </span>
                      </summary>
                      <div className="admin-card-body">
                        <section className="admin-group">
                          <span className="admin-group-head">
                            <CardsThree weight="fill" aria-hidden="true" />
                            Watcher
                          </span>
                          <div className="form-grid">
                            <label>
                              <span>Canal de Karuta</span>
                              <select
                                className="select"
                                value={config.karutaChannelId ?? ""}
                                onChange={(event) =>
                                  editConfig(
                                    (current) => ({
                                      ...current,
                                      karutaChannelId:
                                        event.target.value || undefined,
                                    }),
                                    "karuta",
                                  )
                                }
                              >
                                <option value="">Sin canal configurado</option>
                                {textChannels.map((channel) => (
                                  <option key={channel.id} value={channel.id}>
                                    {channel.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              <span>Detección automática</span>
                              <span className="admin-switch-field">
                                <span className="admin-row-tag">
                                  {config.karutaWatchEnabled
                                    ? "Activo"
                                    : "Apagado"}
                                </span>
                                <span className="raid-watcher-toggle">
                                  <input
                                    type="checkbox"
                                    checked={
                                      config.karutaWatchEnabled ?? false
                                    }
                                    onChange={(event) =>
                                      editConfig(
                                        (current) => ({
                                          ...current,
                                          karutaWatchEnabled:
                                            event.target.checked,
                                        }),
                                        "karuta",
                                      )
                                    }
                                  />
                                  <span
                                    className="raid-watcher-switch"
                                    aria-hidden="true"
                                  />
                                  <span className="sr-only">
                                    Activar watcher
                                  </span>
                                </span>
                              </span>
                            </label>
                          </div>
                        </section>

                        <section className="admin-group">
                          <span className="admin-group-head">
                            <Fire weight="fill" aria-hidden="true" />
                            Umbral por print
                          </span>
                          <div className="form-grid form-grid--three">
                            <AdminNumberField
                              label={'Print máximo "rara"'}
                              max={10000}
                              onChange={(karutaRarePrintMax) =>
                                editConfig(
                                  (current) => ({
                                    ...current,
                                    karutaRarePrintMax,
                                  }),
                                  "karuta",
                                )
                              }
                              value={config.karutaRarePrintMax ?? 10}
                            />
                            <AdminNumberField
                              label={'Print máximo "súper rara"'}
                              max={10000}
                              onChange={(karutaSuperRarePrintMax) =>
                                editConfig(
                                  (current) => ({
                                    ...current,
                                    karutaSuperRarePrintMax,
                                  }),
                                  "karuta",
                                )
                              }
                              value={config.karutaSuperRarePrintMax ?? 3}
                            />
                            <AdminNumberField
                              label={'Print máximo "ultra rara"'}
                              max={10000}
                              onChange={(karutaUltraRarePrintMax) =>
                                editConfig(
                                  (current) => ({
                                    ...current,
                                    karutaUltraRarePrintMax,
                                  }),
                                  "karuta",
                                )
                              }
                              value={config.karutaUltraRarePrintMax ?? 1}
                            />
                          </div>
                        </section>

                        <section className="admin-group">
                          <span className="admin-group-head">
                            <Heart weight="fill" aria-hidden="true" />
                            Umbral por wishlist
                          </span>
                          <div className="form-grid form-grid--three">
                            <AdminNumberField
                              label={'Wishlists mínimas "rara"'}
                              max={100000}
                              onChange={(karutaRareWishlistMin) =>
                                editConfig(
                                  (current) => ({
                                    ...current,
                                    karutaRareWishlistMin,
                                  }),
                                  "karuta",
                                )
                              }
                              value={config.karutaRareWishlistMin ?? 3}
                            />
                            <AdminNumberField
                              label={'Wishlists mínimas "súper rara"'}
                              max={100000}
                              onChange={(karutaSuperRareWishlistMin) =>
                                editConfig(
                                  (current) => ({
                                    ...current,
                                    karutaSuperRareWishlistMin,
                                  }),
                                  "karuta",
                                )
                              }
                              value={config.karutaSuperRareWishlistMin ?? 10}
                            />
                            <AdminNumberField
                              label={'Wishlists mínimas "ultra rara"'}
                              max={100000}
                              onChange={(karutaUltraRareWishlistMin) =>
                                editConfig(
                                  (current) => ({
                                    ...current,
                                    karutaUltraRareWishlistMin,
                                  }),
                                  "karuta",
                                )
                              }
                              value={config.karutaUltraRareWishlistMin ?? 25}
                            />
                          </div>
                        </section>

                        {isDirty("karuta") ? (
                          <div className="admin-save">
                            <button
                              className="primary-button"
                              onClick={() => void handleSaveKarutaConfig()}
                              disabled={savingAction !== null}
                            >
                              {savingAction === "karuta"
                                ? "Guardando…"
                                : "Guardar configuración"}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </details>
                  ) : null}

                  {sectionFor("admin") === "modulos" && isAdminOwner ? (
                    <details
                      open
                      className="admin-card admin-card-acc admin-card--owner"
                    >
                      <summary className="admin-card-header admin-acc-header">
                        <div>
                          <h3>
                            Módulos{" "}
                            <span className="admin-tier-badge tier-owner">
                              Owner
                            </span>
                          </h3>
                        </div>
                        <span className="admin-acc-chevron" aria-hidden="true">
                          ▸
                        </span>
                      </summary>
                      <div className="admin-card-body">
                        <section className="admin-group">
                          <span className="admin-group-head">
                            <ListChecks weight="fill" aria-hidden="true" />
                            Módulos del hub
                          </span>
                          <div className="module-list">
                            {HUB_MODULES.map((mod) => {
                              const checked = isModuleEnabled(config, mod.key);
                              return (
                                <label
                                  className={`module-toggle${checked ? " checked" : ""}`}
                                  key={mod.key}
                                >
                                  <span className="module-toggle-text">
                                    <strong>{mod.label}</strong>
                                  </span>
                                  <span className="admin-row-spacer" />
                                  <span className="admin-row-tag">
                                    {checked ? "Activo" : "Apagado"}
                                  </span>
                                  <span className="module-switch">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleModule(mod.key)}
                                    />
                                    <span
                                      className="module-switch-track"
                                      aria-hidden="true"
                                    >
                                      <span className="module-switch-thumb" />
                                    </span>
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </section>
                        {isDirty("modules") ? (
                          <div className="admin-save">
                            <button
                              className="primary-button"
                              onClick={() => void handleSaveModules()}
                              disabled={savingAction !== null}
                            >
                              {savingAction === "modules"
                                ? "Guardando…"
                                : "Guardar módulos"}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </details>
                  ) : null}

                  {sectionFor("admin") === "roles" &&
                  canAccess("config") &&
                  selectedGuildId ? (
                    <RolesCard
                      guildId={selectedGuildId}
                      onConfirm={setConfirmDialog}
                      pushToast={pushToast}
                    />
                  ) : null}

                  {sectionFor("admin") === "permisos" && isAdminOwner ? (
                    <details
                      open
                      className="admin-card admin-card-acc admin-card--owner"
                    >
                      <summary className="admin-card-header admin-acc-header">
                        <div>
                          <h3>
                            Permisos{" "}
                            <span className="admin-tier-badge tier-owner">
                              Owner
                            </span>
                          </h3>
                        </div>
                        <span className="admin-acc-chevron" aria-hidden="true">
                          ▸
                        </span>
                      </summary>
                      <div className="admin-card-body">
                        <section className="admin-group">
                          <span className="admin-group-head">
                            <ShieldCheck weight="fill" aria-hidden="true" />
                            Rangos del staff
                          </span>
                          <div className="staff-hierarchy">
                          <div className="staff-hierarchy-tier owner">
                            <span
                              className="staff-hierarchy-icon"
                              aria-hidden="true"
                            >
                              ●
                            </span>
                            <div className="staff-hierarchy-info">
                              <strong>Owner / Super Admin</strong>
                              <small>
                                Todas las secciones, incluida auditoría y
                                permisos.
                              </small>
                            </div>
                          </div>
                          <div className="staff-hierarchy-tier admin">
                            <span
                              className="staff-hierarchy-icon"
                              aria-hidden="true"
                            >
                              ●
                            </span>
                            <div className="staff-hierarchy-info">
                              <strong>Admin</strong>
                              <small>{STAFF_TIERS.admin.description}</small>
                              <StaffRoleControls
                                assigned={staffByTier.admin}
                                disabled={savingPermission}
                                guildRoles={guildRoles}
                                label="Admin"
                                onAdd={(roleId) =>
                                  void applyStaffTier(roleId, "admin")
                                }
                                onRemove={(roleId) =>
                                  void applyStaffTier(roleId, null)
                                }
                              />
                            </div>
                          </div>
                          <div className="staff-hierarchy-tier officer">
                            <span
                              className="staff-hierarchy-icon"
                              aria-hidden="true"
                            >
                              ●
                            </span>
                            <div className="staff-hierarchy-info">
                              <strong>Officer</strong>
                              <small>{STAFF_TIERS.officer.description}</small>
                              <StaffRoleControls
                                assigned={staffByTier.officer}
                                disabled={savingPermission}
                                guildRoles={guildRoles}
                                label="Officer"
                                onAdd={(roleId) =>
                                  void applyStaffTier(roleId, "officer")
                                }
                                onRemove={(roleId) =>
                                  void applyStaffTier(roleId, null)
                                }
                              />
                            </div>
                          </div>
                          <div className="staff-hierarchy-tier subofficer">
                            <span
                              className="staff-hierarchy-icon"
                              aria-hidden="true"
                            >
                              ●
                            </span>
                            <div className="staff-hierarchy-info">
                              <strong>Sub Officer</strong>
                              <small>
                                {STAFF_TIERS.subofficer.description}
                              </small>
                              <StaffRoleControls
                                assigned={staffByTier.subofficer}
                                disabled={savingPermission}
                                guildRoles={guildRoles}
                                label="Sub Officer"
                                onAdd={(roleId) =>
                                  void applyStaffTier(roleId, "subofficer")
                                }
                                onRemove={(roleId) =>
                                  void applyStaffTier(roleId, null)
                                }
                              />
                            </div>
                          </div>
                          {staffByTier.custom.length > 0 ? (
                            <div className="staff-hierarchy-tier custom">
                              <span
                                className="staff-hierarchy-icon"
                                aria-hidden="true"
                              >
                                ●
                              </span>
                              <div className="staff-hierarchy-info">
                                <strong>Personalizado</strong>
                                <small>
                                  Permisos asignados uno por uno, sin el rango
                                  completo.
                                </small>
                                <StaffRoleControls
                                  assigned={staffByTier.custom}
                                  disabled={savingPermission}
                                  guildRoles={guildRoles}
                                  label="Personalizado"
                                  onRemove={(roleId) =>
                                    void applyStaffTier(roleId, null)
                                  }
                                />
                              </div>
                            </div>
                          ) : null}
                          <div className="staff-hierarchy-tier none">
                            <span
                              className="staff-hierarchy-icon"
                              aria-hidden="true"
                            >
                              ●
                            </span>
                            <div className="staff-hierarchy-info">
                              <strong>Sin acceso</strong>
                              <small>El hub normal, sin panel Admin.</small>
                            </div>
                          </div>
                          </div>
                        </section>
                      </div>
                    </details>
                  ) : null}

                  {sectionFor("admin") === "karpindomo" &&
                  canAccess("daily") ? (
                    <details
                      open
                      className="admin-card admin-card-acc admin-card--officer"
                    >
                      <summary className="admin-card-header admin-acc-header">
                        <div>
                          <h3>
                            Karpindomo{" "}
                            <span className="admin-tier-badge tier-officer">
                              Officer
                            </span>
                          </h3>
                        </div>
                        <span className="admin-acc-chevron" aria-hidden="true">
                          ▸
                        </span>
                      </summary>
                      <div className="admin-card-body">
                        <section className="admin-group">
                          <span className="admin-group-head">
                            <ChatCircleDots weight="fill" aria-hidden="true" />
                            Publicación
                          </span>
                          <div className="form-grid">
                            <label>
                              <span>Canal de publicación</span>
                              <select
                                className="select"
                                value={config.dailyMessagesChannelId ?? ""}
                                onChange={(event) =>
                                  editConfig(
                                    (current) => ({
                                      ...current,
                                      dailyMessagesChannelId:
                                        event.target.value || undefined,
                                    }),
                                    "daily",
                                  )
                                }
                              >
                                <option value="">Sin canal configurado</option>
                                {textChannels.map((channel) => (
                                  <option key={channel.id} value={channel.id}>
                                    {channel.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              <span>Loro activo</span>
                              <span className="admin-switch-field">
                                <span className="admin-row-tag">
                                  {config.dailyMessagesEnabled
                                    ? "Activo"
                                    : "Apagado"}
                                </span>
                                <span className="raid-watcher-toggle">
                                  <input
                                    type="checkbox"
                                    checked={
                                      config.dailyMessagesEnabled ?? false
                                    }
                                    onChange={(event) =>
                                      editConfig(
                                        (current) => ({
                                          ...current,
                                          dailyMessagesEnabled:
                                            event.target.checked,
                                        }),
                                        "daily",
                                      )
                                    }
                                  />
                                  <span
                                    className="raid-watcher-switch"
                                    aria-hidden="true"
                                  />
                                  <span className="sr-only">Activar loro</span>
                                </span>
                              </span>
                            </label>
                            <AdminNumberField
                              label="Intervalo mínimo (min)"
                              onChange={(dailyMessagesMinMinutes) =>
                                editConfig(
                                  (current) => ({
                                    ...current,
                                    dailyMessagesMinMinutes:
                                      dailyMessagesMinMinutes ?? 1,
                                  }),
                                  "daily",
                                )
                              }
                              value={config.dailyMessagesMinMinutes ?? 15}
                            />
                            <AdminNumberField
                              label="Intervalo máximo (min)"
                              onChange={(dailyMessagesMaxMinutes) =>
                                editConfig(
                                  (current) => ({
                                    ...current,
                                    dailyMessagesMaxMinutes:
                                      dailyMessagesMaxMinutes ?? 1,
                                  }),
                                  "daily",
                                )
                              }
                              value={config.dailyMessagesMaxMinutes ?? 90}
                            />
                          </div>
                        </section>

                        <section className="admin-group">
                          <span className="admin-group-head">
                            <Quotes weight="fill" aria-hidden="true" />
                            Frases
                            <small>
                              {
                                dailyMessages.filter(
                                  (message) => message.enabled,
                                ).length
                              }{" "}
                              de {dailyMessages.length} activas
                            </small>
                          </span>
                          {/* La barra del módulo, como la del catálogo de
                              etiquetas: la acción a la izquierda y el buscador
                              ocupando el resto. El alta arriba, no después de
                              treinta frases. */}
                          <div className="module-toolbar">
                            <button
                              className="primary-button module-toolbar-button"
                              onClick={() => setDailyEditorId("new")}
                              type="button"
                            >
                              <Plus
                                aria-hidden="true"
                                size={16}
                                weight="bold"
                              />
                              Agregar frase
                            </button>
                            <ListFilterBar
                              onOrderChange={setDailyOrder}
                              onSearchChange={setDailySearch}
                              order={dailyOrder}
                              placeholder="Buscar frase…"
                              search={dailySearch}
                            />
                          </div>

                          {dailyMessages.length === 0 ? (
                            <p className="admin-empty">
                              No hay frases todavía. Agregar la primera para que
                              el loro empiece a hablar.
                            </p>
                          ) : visibleDailyMessages.length === 0 ? (
                            <p className="admin-empty">
                              Ninguna frase coincide con la búsqueda.
                            </p>
                          ) : (
                            <div className="admin-list">
                              {visibleDailyMessages.map((message) => (
                                <div className="admin-row" key={message.id}>
                                  <button
                                    className="admin-row-box admin-row-main"
                                    onClick={() =>
                                      setDailyEditorId(message.id)
                                    }
                                    title="Editar la frase"
                                    type="button"
                                  >
                                    <span
                                      className={`admin-row-title admin-row-quote${message.enabled ? "" : " admin-row-none"}`}
                                    >
                                      {message.content}
                                    </span>
                                    <span className="admin-row-spacer" />
                                    <span
                                      className={`admin-row-tag${message.enabled ? " admin-row-tag--add" : ""}`}
                                    >
                                      {message.enabled ? "Activa" : "Pausada"}
                                    </span>
                                    <PencilSimple
                                      aria-hidden="true"
                                      className="admin-row-action"
                                      weight="fill"
                                    />
                                  </button>
                                  <button
                                    aria-label={
                                      message.enabled
                                        ? "Pausar la frase"
                                        : "Activar la frase"
                                    }
                                    className="icon-button"
                                    onClick={() =>
                                      void handleToggleDailyMessage(message)
                                    }
                                    title={
                                      message.enabled
                                        ? "Pausar la frase"
                                        : "Activar la frase"
                                    }
                                    type="button"
                                  >
                                    {message.enabled ? (
                                      <Pause
                                        aria-hidden="true"
                                        className="icon-button-icon"
                                        weight="fill"
                                      />
                                    ) : (
                                      <Play
                                        aria-hidden="true"
                                        className="icon-button-icon"
                                        weight="fill"
                                      />
                                    )}
                                  </button>
                                  <button
                                    aria-label="Eliminar la frase"
                                    className="icon-button"
                                    onClick={() =>
                                      void handleDeleteDailyMessage(message)
                                    }
                                    title="Eliminar la frase"
                                    type="button"
                                  >
                                    <Trash
                                      aria-hidden="true"
                                      className="icon-button-icon"
                                      weight="fill"
                                    />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </section>

                        {isDirty("daily") ? (
                          <div className="admin-save">
                            <button
                              className="primary-button"
                              onClick={() => void handleSaveDailyConfig()}
                              disabled={savingAction !== null}
                              type="button"
                            >
                              {savingAction === "daily"
                                ? "Guardando…"
                                : "Guardar configuración"}
                            </button>
                          </div>
                        ) : null}
                      </div>

                      {dailyEditorId ? (
                        <DailyMessageModal
                          message={
                            dailyEditorId === "new"
                              ? null
                              : (dailyMessages.find(
                                  (entry) => entry.id === dailyEditorId,
                                ) ?? null)
                          }
                          onClose={() => setDailyEditorId(null)}
                          onSave={(content) =>
                            void handleSaveDailyMessage(content, dailyEditorId)
                          }
                          saving={savingAction === "dailyMessage"}
                        />
                      ) : null}
                    </details>
                  ) : null}

                  {sectionFor("admin") === "tags" && canAccess("eventos") ? (
                    <details
                      open
                      className="admin-card admin-card-acc admin-card--subofficer"
                    >
                      <summary className="admin-card-header admin-acc-header">
                        <div>
                          <h3>
                            Etiquetas{" "}
                            <span className="admin-tier-badge tier-subofficer">
                              Sub Officer
                            </span>
                          </h3>
                        </div>
                        <span className="admin-acc-chevron" aria-hidden="true">
                          ▸
                        </span>
                      </summary>
                      <div className="admin-card-body">
                        <section className="admin-group">
                          <span className="admin-group-head">
                            <Tag weight="fill" aria-hidden="true" />
                            Catálogo
                            <small>
                              {guildTags.length} etiqueta
                              {guildTags.length === 1 ? "" : "s"}
                            </small>
                          </span>
                          <div className="module-toolbar">
                            <button
                              className="primary-button module-toolbar-button"
                              onClick={() => setTagEditorId("new")}
                              type="button"
                            >
                              <Plus
                                aria-hidden="true"
                                size={16}
                                weight="bold"
                              />
                              Nueva etiqueta
                            </button>
                            <ListFilterBar
                              onSearchChange={setTagSearch}
                              placeholder="Buscar etiqueta…"
                              search={tagSearch}
                            />
                          </div>

                          {guildTags.length === 0 ? (
                            <p className="admin-empty">
                              No hay etiquetas todavía. Creá la primera para
                              poder usarla en eventos y comunicados.
                            </p>
                          ) : visibleGuildTags.length === 0 ? (
                            <p className="admin-empty">
                              Ninguna etiqueta coincide con la búsqueda.
                            </p>
                          ) : (
                            <div className="admin-list">
                              {visibleGuildTags.map((tag) => (
                                <div className="admin-row" key={tag.id}>
                                  <button
                                    className="admin-row-box admin-row-main"
                                    onClick={() => setTagEditorId(tag.id)}
                                    title="Editar la etiqueta"
                                    type="button"
                                  >
                                    <span className="guild-tag-chip">
                                      <ComunicadoTag
                                        color={tag.color}
                                        label={tag.label}
                                      />
                                    </span>
                                    <span className="admin-row-spacer" />
                                    <PencilSimple
                                      aria-hidden="true"
                                      className="admin-row-action"
                                      weight="fill"
                                    />
                                  </button>
                                  <button
                                    aria-label="Eliminar la etiqueta"
                                    className="icon-button"
                                    onClick={() => void handleDeleteGuildTag(tag)}
                                    title="Eliminar la etiqueta"
                                    type="button"
                                  >
                                    <Trash
                                      aria-hidden="true"
                                      className="icon-button-icon"
                                      weight="fill"
                                    />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </section>
                        {tagEditorId !== null ? (
                          <GuildTagModal
                            onClose={() => setTagEditorId(null)}
                            onSave={(input) => void handleSaveGuildTag(input)}
                            saving={savingTag}
                            tag={
                              guildTags.find(
                                (entry) => entry.id === tagEditorId,
                              ) ?? null
                            }
                          />
                        ) : null}
                      </div>
                    </details>
                  ) : null}

                  {sectionFor("admin") === "xp" && canAccess("xp") ? (
                    <details
                      open
                      className="admin-card admin-card-acc admin-card--admin"
                    >
                      <summary className="admin-card-header admin-acc-header">
                        <div>
                          <h3>
                            XP{" "}
                            <span className="admin-tier-badge tier-admin">
                              Admin
                            </span>
                          </h3>
                        </div>
                        <span className="admin-acc-chevron" aria-hidden="true">
                          ▸
                        </span>
                      </summary>
                      {xpConfig ? (
                        <div className="admin-card-body">
                          <XpSection
                            config={xpConfig}
                            dirty={xpDirty}
                            guildRoles={guildRoles}
                            notify={pushToast}
                            onChange={(updater) =>
                              setXpConfig((current) =>
                                current ? updater(current) : current,
                              )
                            }
                            onExport={() => void handleExportXp()}
                            onImport={() => importFileRef.current?.click()}
                            onResetAll={requestResetAllXp}
                            onSave={() => void handleSaveXp()}
                            onSyncRoles={requestSyncRoles}
                            saving={savingAction === "xp"}
                            savingAny={savingAction !== null}
                          />
                          <input
                            ref={importFileRef}
                            type="file"
                            accept="application/json,.json"
                            hidden
                            onChange={(event) =>
                              void handleImportXpFile(event)
                            }
                          />
                        </div>
                      ) : (
                        <div className="admin-card-body">
                          <p className="admin-card-loading">
                            Cargando configuración de XP…
                          </p>
                        </div>
                      )}
                    </details>
                  ) : null}

                  {sectionFor("admin") === "registros" && isAdminOwner ? (
                    <details
                      open
                      className="admin-card admin-card-acc admin-card--owner"
                    >
                      <summary className="admin-card-header admin-acc-header">
                        <div>
                          <h3>
                            Registros{" "}
                            <span className="admin-tier-badge tier-owner">
                              Owner
                            </span>
                          </h3>
                        </div>
                        <span className="admin-acc-chevron" aria-hidden="true">
                          ▸
                        </span>
                      </summary>
                      <div className="admin-card-body">
                        <section className="admin-group">
                          <span className="admin-group-head">
                            <ShieldCheck weight="fill" aria-hidden="true" />
                            Cambios en el panel
                          </span>
                          <div className="admin-actions">
                            <span className="audit-count">
                              {auditLogs.length} registro
                              {auditLogs.length === 1 ? "" : "s"}
                            </span>
                            <button
                              className="icon-button"
                              onClick={() => void refreshAuditLogs()}
                              title="Refrescar registro"
                              aria-label="Refrescar registro"
                              type="button"
                            >
                              <ArrowsClockwise weight="fill"
                                aria-hidden="true"
                                className="icon-button-icon"
                              />
                            </button>
                          </div>
                          {selectedGuild?.owner && auditLogs.length > 0 ? (
                            <ListFilterBar
                              onOrderChange={setAuditOrder}
                              onSearchChange={setAuditSearch}
                              order={auditOrder}
                              placeholder="Buscar en el registro…"
                              search={auditSearch}
                            />
                          ) : null}
                          {selectedGuild?.owner ? (
                            auditLogs.length === 0 ? (
                              <p className="admin-empty">
                                Aún no hay cambios registrados. Se anota cada
                                cambio real hecho desde el panel Admin, con qué
                                campo se tocó y de qué valor a cuál.
                              </p>
                            ) : visibleAuditLogs.length === 0 ? (
                              <p className="admin-empty">
                                Ningún registro coincide con la búsqueda.
                              </p>
                            ) : (
                            <div className="admin-list">
                              {visibleAuditLogs.map((entry) => (
                                <div
                                  className="admin-row-box audit-row"
                                  key={entry.id}
                                >
                                  <span className="audit-time">
                                    {formatDateTime24(entry.createdAt)}
                                  </span>
                                  <span className="audit-actor">
                                    {entry.actorName ??
                                      entry.actorUserId ??
                                      "—"}
                                  </span>
                                  <span
                                    className="audit-action"
                                    title={entry.action}
                                  >
                                    {auditActionLabel(entry.action)}
                                  </span>
                                  {entry.details ? (
                                    <span className="audit-detail">
                                      {entry.details}
                                    </span>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                          )
                        ) : (
                          <p className="admin-empty">
                            Solo el owner puede ver este registro.
                          </p>
                        )}
                        </section>
                      </div>
                    </details>
                  ) : null}

                  {sectionFor("admin") === "eventos" && canAccess("eventos") ? (
                    <details
                      open
                      className="admin-card admin-card-acc admin-card--subofficer"
                    >
                      <summary className="admin-card-header admin-acc-header">
                        <div>
                          <h3>
                            Plantillas{" "}
                            <span className="admin-tier-badge tier-subofficer">
                              Sub Officer
                            </span>
                          </h3>
                        </div>
                        <span className="admin-acc-chevron" aria-hidden="true">
                          ▸
                        </span>
                      </summary>
                      <div className="admin-card-body">
                        <section className="admin-group">
                          <span className="admin-group-head">
                            <Calendar weight="fill" aria-hidden="true" />
                            Tipos de evento
                          </span>
                          {eventTemplates.length === 0 ? (
                            <p className="admin-card-loading">
                              Cargando tipos de evento…
                            </p>
                          ) : (
                            eventTemplates.map((template) => (
                              <details
                                className="admin-sub"
                                key={template.key}
                              >
                                <summary>
                                  <strong>{template.label}</strong>
                                  {/* Mismo conteo que los grupos del Mapeo: cuántas
                                      respuestas (roles) trae el tipo de evento. */}
                                  <span className="sub-card-count">
                                    {template.roles.length} respuesta
                                    {template.roles.length === 1 ? "" : "s"}
                                  </span>
                                  <span
                                    className="admin-acc-chevron"
                                    aria-hidden="true"
                                  >
                                    ▸
                                  </span>
                                </summary>
                                <div className="event-template-roles">
                                  {template.roles.map((role) => (
                                    <span
                                      className="event-template-role"
                                      key={role.key}
                                    >
                                      <EventRoleEmoji
                                        role={role.key}
                                        roles={template.roles}
                                        size={18}
                                      />
                                      {role.label}
                                    </span>
                                  ))}
                                </div>
                              </details>
                            ))
                          )}
                        </section>
                      </div>
                    </details>
                  ) : null}
                  {sectionFor("admin") === "historial" &&
                  canAccess("eventos") &&
                  completedEvents.length > 0 ? (
                    <details
                      open
                      className="admin-card admin-card-acc admin-card--subofficer"
                    >
                      <summary className="admin-card-header admin-acc-header">
                        <div>
                          <h3>
                            Eventos{" "}
                            <span className="admin-tier-badge tier-subofficer">
                              Sub Officer
                            </span>
                          </h3>
                        </div>
                        <span className="admin-acc-chevron" aria-hidden="true">
                          ▸
                        </span>
                      </summary>
                      <div className="admin-card-body">
                        <section className="admin-group">
                          <span className="admin-group-head">
                            <ClockCounterClockwise weight="fill" aria-hidden="true" />
                            Eventos terminados
                          </span>
                          <EventHistoryCalendar
                            events={visibleEventHistory}
                            onOpen={setEventHistoryOpen}
                            onSearchChange={setEventHistorySearch}
                            search={eventHistorySearch}
                          />
                        </section>
                      </div>
                    </details>
                  ) : null}
                </div>
              ) : activeTab === "admin" ? (
                <div className="empty-state">
                  {selectedGuild
                    ? "No tienes permisos para ver el panel Admin en esta guild."
                    : "No hay guild seleccionada o no tenes permisos para ver una."}
                </div>
              ) : activeTab === "raids" ? (
                <div className="dashboard-stack">
                  {sectionFor("raids") === "roster" && selectedGuildId ? (
                    <RosterSection
                      canEditOthers={canAccess("raids")}
                      guildId={selectedGuildId}
                      guildRoles={guildRoles}
                      meId={me?.id}
                      notify={pushToast}
                      onOpenProfile={openMemberProfile}
                    />
                  ) : null}
                  {sectionFor("raids") === "logs" ? (
                    <div className="raid-logs-view">
                      {raidLogsLoading && raidLogs.length === 0 ? (
                        <LoadingState label="Cargando logs…" />
                      ) : (
                        <RaidLogsBoard
                          logs={raidLogs}
                          onAnalyze={
                            selectedGuildId
                              ? (log) =>
                                  getRaidLogAnalysis(selectedGuildId, log.id)
                              : undefined
                          }
                          onConfirmAlias={
                            canManageRaidLogs
                              ? handleConfirmRaidLogAlias
                              : undefined
                          }
                          onHide={
                            canManageRaidLogs ? requestHideRaidLog : undefined
                          }
                          onPublish={
                            canManageRaidLogs ? handlePublishRaidLog : undefined
                          }
                          onScan={
                            canManageRaidLogs
                              ? () => void handleScanRaidLogs()
                              : undefined
                          }
                          onUpdate={
                            canManageRaidLogs ? handleUpdateRaidLog : undefined
                          }
                          scanDisabled={
                            isDirty("logsWatch") ||
                            savingAction !== null ||
                            !config.logsWatchGuild?.trim() ||
                            !config.logsWatchServer?.trim()
                          }
                          scanning={scanningRaidLogs}
                          manage={
                            canManageRaidLogs ? (
                              <>
                                <section className="raid-logs-settings">
                                  <span className="rlb-label">
                                    Canal y fuente de los logs{" "}
                                    <span className="admin-tier-badge tier-subofficer">
                                      Sub Officer
                                    </span>
                                  </span>
                                  <div className="form-grid">
                                    <label>
                                      <span>Canal de publicación</span>
                                      <select
                                        className="select"
                                        value={config.logsChannelId ?? ""}
                                        onChange={(event) =>
                                          editConfig(
                                            (current) => ({
                                              ...current,
                                              logsChannelId:
                                                event.target.value || undefined,
                                            }),
                                            "logsChannel",
                                          )
                                        }
                                      >
                                        <option value="">
                                          Sin canal configurado
                                        </option>
                                        {textChannels.map((channel) => (
                                          <option
                                            key={channel.id}
                                            value={channel.id}
                                          >
                                            {channel.name}
                                          </option>
                                        ))}
                                      </select>
                                    </label>
                                    <label>
                                      <span>Guild de Warcraft Logs</span>
                                      <input
                                        autoComplete="off"
                                        value={config.logsWatchGuild ?? ""}
                                        onChange={(event) =>
                                          editConfig(
                                            (current) => ({
                                              ...current,
                                              logsWatchGuild:
                                                event.target.value || undefined,
                                            }),
                                            "logsWatch",
                                          )
                                        }
                                      />
                                    </label>
                                    <label>
                                      <span>Realm</span>
                                      <input
                                        autoComplete="off"
                                        value={config.logsWatchServer ?? ""}
                                        onChange={(event) =>
                                          editConfig(
                                            (current) => ({
                                              ...current,
                                              logsWatchServer:
                                                event.target.value || undefined,
                                            }),
                                            "logsWatch",
                                          )
                                        }
                                      />
                                    </label>
                                    <label>
                                      <span>Región</span>
                                      <select
                                        className="select"
                                        value={config.logsWatchRegion ?? "EU"}
                                        onChange={(event) =>
                                          editConfig(
                                            (current) => ({
                                              ...current,
                                              logsWatchRegion:
                                                event.target.value,
                                            }),
                                            "logsWatch",
                                          )
                                        }
                                      >
                                        <option value="EU">EU</option>
                                        <option value="US">US</option>
                                      </select>
                                    </label>
                                  </div>
                                  <div className="raid-logs-settings-actions">
                                    {isDirty("logsChannel") ? (
                                      <button
                                        className="ghost-button"
                                        disabled={savingAction !== null}
                                        onClick={() =>
                                          void handleSaveLogsConfig()
                                        }
                                        type="button"
                                      >
                                        Guardar canal
                                      </button>
                                    ) : null}
                                    {isDirty("logsWatch") ? (
                                      <button
                                        className="primary-button"
                                        disabled={savingAction !== null}
                                        onClick={() =>
                                          void handleSaveLogsWatch()
                                        }
                                        type="button"
                                      >
                                        Guardar fuente
                                      </button>
                                    ) : null}
                                  </div>
                                </section>
                                <div className="raid-logs-add">
                                  <label>
                                    <span>Agregar por URL</span>
                                    <input
                                      autoComplete="off"
                                      value={raidLogUrl}
                                      onChange={(event) =>
                                        setRaidLogUrl(event.target.value)
                                      }
                                      placeholder="https://www.warcraftlogs.com/reports/…"
                                    />
                                  </label>
                                  <button
                                    className="ghost-button"
                                    disabled={!raidLogUrl.trim()}
                                    onClick={() => void handleCreateRaidLog()}
                                    type="button"
                                  >
                                    Agregar
                                  </button>
                                </div>
                                {hiddenRaidLogs.length > 0 ? (
                                  <details className="hidden-raid-logs">
                                    <summary>
                                      Ocultos ({hiddenRaidLogs.length})
                                    </summary>
                                    <div className="admin-list">
                                      {hiddenRaidLogs.map((log) => (
                                        <div className="admin-row" key={log.id}>
                                          <div className="admin-row-box">
                                            <span className="admin-row-title">
                                              {log.title || log.reportCode}
                                            </span>
                                            <span className="muted-text log-counts">
                                              <Sword
                                                weight="fill"
                                                aria-hidden="true"
                                              />
                                              {log.fightCount}
                                              <Skull
                                                weight="fill"
                                                aria-hidden="true"
                                              />
                                              {log.kills}
                                            </span>
                                            <span className="admin-row-spacer" />
                                            <button
                                              className="ghost-button small"
                                              onClick={() =>
                                                requestShowRaidLog(log)
                                              }
                                              type="button"
                                            >
                                              Restaurar
                                            </button>
                                            <button
                                              className="ghost-button small danger"
                                              onClick={() =>
                                                requestPermanentDeleteRaidLog(
                                                  log,
                                                )
                                              }
                                              type="button"
                                            >
                                              Borrar definitivamente
                                            </button>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </details>
                                ) : null}
                              </>
                            ) : undefined
                          }
                        />
                      )}
                    </div>
                  ) : null}
                </div>
              ) : activeTab === "perfil" ? (
                <div className="profile-view">
                  {profileUserId ? (
                    <button
                      className="comunicado-back"
                      onClick={closeMemberProfile}
                      type="button"
                    >
                      <span
                        aria-hidden="true"
                        className="comunicado-back-arrow"
                      >
                        ←
                      </span>
                      Volver a {tabLabel(profileReturnTab)}
                    </button>
                  ) : null}
                  {profileLoading ? (
                    <div className="empty-state">Cargando perfil...</div>
                  ) : !profile ? (
                    <div className="empty-state">
                      No se pudo cargar el perfil.
                    </div>
                  ) : (
                    (() => {
                      const activity = profile.activity;
                      const xp = activity?.xp ?? null;
                      const month = activity?.month ?? null;
                      const games = activity?.games ?? [];
                      const voiceLabel = (minutes: number): string => {
                        const hours = Math.floor(minutes / 60);
                        return hours > 0
                          ? `${hours}h ${minutes % 60}m`
                          : `${minutes}m`;
                      };

                      return (
                        <>
                          <section className="profile-hero">
                            <div
                              className="profile-hero-banner"
                              style={
                                profile.bannerUrl
                                  ? {
                                      backgroundImage: `url(${profile.bannerUrl})`,
                                    }
                                  : profile.accentColor
                                    ? {
                                        backgroundColor: `#${profile.accentColor
                                          .toString(16)
                                          .padStart(6, "0")}`,
                                      }
                                    : undefined
                              }
                            />
                            <div className="profile-hero-main">
                              {profile.avatarUrl ? (
                                <img
                                  className="profile-avatar"
                                  src={profile.avatarUrl}
                                  alt={profile.displayName}
                                />
                              ) : profile.serverAvatarUrl ? (
                                <img
                                  className="profile-avatar"
                                  src={profile.serverAvatarUrl}
                                  alt={profile.displayName}
                                />
                              ) : (
                                <span className="profile-avatar profile-avatar-placeholder">
                                  {profile.displayName.slice(0, 1).toUpperCase()}
                                </span>
                              )}
                              <div className="profile-hero-identity">
                                <h3>{profile.displayName}</h3>
                                <span className="profile-username">
                                  @{profile.username}
                                </span>
                                <div className="profile-badges">
                                  {profile.isBooster ? (
                                    <span className="profile-badge booster">
                                      💎 Booster
                                    </span>
                                  ) : null}
                                  {profile.joinedAt ? (
                                    <span className="profile-badge">
                                      <Calendar
                                        aria-hidden="true"
                                        weight="fill"
                                      />
                                      Desde {formatDate24(profile.joinedAt)}
                                    </span>
                                  ) : null}
                                  {activity.karutaCards > 0 ? (
                                    <span className="profile-badge">
                                      <CardsThree
                                        aria-hidden="true"
                                        weight="fill"
                                      />
                                      {activity.karutaCards}{" "}
                                      {activity.karutaCards === 1
                                        ? "carta rara"
                                        : "cartas raras"}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                              {xp ? (
                                <div className="profile-hero-level">
                                  <strong>Nivel {xp.level}</strong>
                                  <span>#{xp.rank} del ranking</span>
                                </div>
                              ) : null}
                            </div>
                            {profile.roles.length > 0 ? (
                              <div className="profile-hero-roles">
                                {profile.roles.map((role) => (
                                  <span
                                    className={roleChipClass(role)}
                                    key={role.id}
                                    style={roleChipStyle(role)}
                                  >
                                    <span className="role-chip-name">
                                      {role.name}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </section>

                          <div className="profile-grid">
                            <section className="profile-panel">
                              <span className="profile-panel-head">
                                <Trophy aria-hidden="true" weight="fill" />
                                Actividad en Discord
                              </span>
                              {xp ? (
                                <>
                                  {xp.nextLevel ? (
                                    <LevelProgressBar
                                      nextLevel={xp.nextLevel}
                                      xp={xp.xp}
                                    />
                                  ) : (
                                    <p className="profile-panel-note">
                                      Nivel máximo alcanzado.
                                    </p>
                                  )}
                                  <div className="profile-stats">
                                    <div className="profile-stat">
                                      <strong>{xp.xp}</strong>
                                      <span>XP total</span>
                                    </div>
                                    <div className="profile-stat">
                                      <strong>{xp.messageCount}</strong>
                                      <span>Mensajes</span>
                                    </div>
                                    <div className="profile-stat">
                                      <strong>
                                        {voiceLabel(xp.voiceMinutes)}
                                      </strong>
                                      <span>En voz</span>
                                    </div>
                                    <div className="profile-stat">
                                      <strong>
                                        {month ? month.xp : "—"}
                                      </strong>
                                      <span>XP del mes</span>
                                    </div>
                                  </div>
                                  <p className="profile-panel-note">
                                    {month && month.xp > 0
                                      ? `Este mes lleva ${month.messageCount} mensajes y ${voiceLabel(month.voiceMinutes)} en voz${month.rank ? ` · #${month.rank} del mes` : ""}.`
                                      : "Sin actividad registrada este mes."}
                                  </p>
                                </>
                              ) : (
                                <p className="profile-panel-note">
                                  Todavía no tiene XP registrado.
                                </p>
                              )}
                            </section>

                            {games.length > 0 ? (
                              <section className="profile-panel">
                                <span className="profile-panel-head">
                                  <GameController
                                    aria-hidden="true"
                                    weight="fill"
                                  />
                                  Juegos más jugados
                                </span>
                                <div className="profile-games">
                                  {games.map((game) => (
                                    <article
                                      className="profile-game"
                                      key={game.name}
                                    >
                                      {game.coverUrl ? (
                                        <img
                                          alt=""
                                          className="profile-game-cover"
                                          src={game.coverUrl}
                                        />
                                      ) : (
                                        <span className="profile-game-cover profile-game-cover-placeholder">
                                          <GameController
                                            aria-hidden="true"
                                            weight="fill"
                                          />
                                        </span>
                                      )}
                                      <span className="profile-game-name">
                                        {game.name}
                                      </span>
                                      <span className="profile-game-days">
                                        {game.days}{" "}
                                        {game.days === 1 ? "día" : "días"}
                                      </span>
                                    </article>
                                  ))}
                                </div>
                              </section>
                            ) : null}
                          </div>
                        </>
                      );
                    })()
                  )}
                </div>
              ) : activeTab === "comunicados" ? (
                <div className="comunicados-stack">
                  {publishedLoading ? (
                    <LoadingState label="Cargando comunicados…" />
                  ) : published.length === 0 &&
                    draftComunicados.length === 0 ? (
                    <div className="empty-state">
                      <p>
                        {canManageComunicados
                          ? "No hay comunicados todavía."
                          : "Todavía no hay comunicados publicados."}
                      </p>
                      {newComunicadoButton}
                    </div>
                  ) : (
                    <>
                      {/* Barra del módulo, igual que la del roster y la de
                          eventos: la acción a la izquierda (con ícono), el
                          buscador ocupando el resto y los chips de etiqueta
                          debajo. */}
                      <div className="module-toolbar">
                        {newComunicadoButton}
                        <ListFilterBar
                          onOrderChange={setComunicadoOrder}
                          onSearchChange={setComunicadoSearch}
                          order={comunicadoOrder}
                          orderOptions={COMUNICADO_ORDER_OPTIONS}
                          placeholder="Buscar comunicado…"
                          search={comunicadoSearch}
                        />
                      </div>
                      <div className="event-tag-filter">
                        <AllFilterChip
                          active={comunicadoTagFilter.length === 0}
                          onToggle={() => setComunicadoTagFilter([])}
                        />
                        {boardTagOptions.map((tag) => {
                          const key = tag.label.toLowerCase();
                          return (
                            <EventTagFilterChip
                              active={comunicadoTagFilter.includes(key)}
                              color={tag.color}
                              key={tag.label}
                              label={tag.label}
                              onToggle={() =>
                                setComunicadoTagFilter((current) =>
                                  current.includes(key)
                                    ? current.filter((entry) => entry !== key)
                                    : [...current, key],
                                )
                              }
                            />
                          );
                        })}
                        {[...published, ...draftComunicados].some(
                          (comm) => (comm.tags ?? []).length === 0,
                        ) ? (
                          <ColorFilterChip
                            active={comunicadoTagFilter.includes(EVENT_TAG_NONE)}
                            color={FILTER_NONE_COLOR}
                            label="Sin etiqueta"
                            onToggle={() =>
                              setComunicadoTagFilter((current) =>
                                current.includes(EVENT_TAG_NONE)
                                  ? current.filter(
                                      (entry) => entry !== EVENT_TAG_NONE,
                                    )
                                  : [...current, EVENT_TAG_NONE],
                              )
                            }
                          />
                        ) : null}
                      </div>
                      {visiblePublished.length === 0 &&
                      visibleDrafts.length === 0 ? (
                        <div className="empty-state">
                          Ningún comunicado coincide con el filtro.
                        </div>
                      ) : null}
                      <div className="comunicado-board">
                        {visibleDrafts.map((comm) =>
                          renderComunicadoNote(comm, true),
                        )}
                        {visiblePublished.map((comm) =>
                          renderComunicadoNote(comm, false),
                        )}
                      </div>
                    </>
                  )}
                </div>
              ) : activeTab === "torneos" ? (
                <div className="module-maintenance">
                  <HourglassSimple aria-hidden="true" weight="fill" />
                  <h3>Bajo mantenimiento</h3>
                </div>
              ) : activeTab === "karuta" ? (
                <div className="karuta-view">
                  {karutaLoading ? (
                    <LoadingState label="Cargando Karuta…" />
                  ) : sectionFor("karuta") === "raras" ? (
                    <section className="karuta-section">
                      {karutaCards.length === 0 ? (
                        <div className="empty-state">
                          Todavía no hay cartas registradas.
                        </div>
                      ) : (
                        <>
                          <div className="karuta-filters">
                            <input
                              className="input list-search"
                              onChange={(event) =>
                                setKarutaSearch(event.target.value)
                              }
                              placeholder="Buscar carta…"
                              type="search"
                              value={karutaSearch}
                            />
                            <div className="event-tag-filter">
                              {KARUTA_RARITY_FILTERS.map(
                                ({ key, label, modifier }) => {
                                  const active = karutaRarity === key;
                                  const count =
                                    key === "all"
                                      ? karutaCards.length
                                      : karutaRarityCounts[key];
                                  return (
                                    <button
                                      className={`karuta-rarity-chip ${modifier}${active ? " active" : ""}`}
                                      key={key}
                                      onClick={() => setKarutaRarity(key)}
                                      type="button"
                                    >
                                      {active ? "✓ " : ""}
                                      {label} ({count})
                                    </button>
                                  );
                                },
                              )}
                            </div>
                          </div>
                          {visibleKarutaCards.length === 0 ? (
                            <div className="empty-state">
                              Ninguna carta coincide con el filtro.
                            </div>
                          ) : null}
                          <div className="karuta-drops-grid">
                            {visibleKarutaCards.map((card) => {
                              const tier = karutaCardTier(card, config);
                              const tierClass =
                                tier === "ultra"
                                  ? " karuta-ultra-rare"
                                  : tier === "super"
                                    ? " karuta-super-rare"
                                    : "";
                              return (
                                <article
                                  className={`karuta-drop-card${tierClass}`}
                                  key={card.id}
                                >
                                  {/* El tilt va en el arte, no en la ficha: el
                                      bloque de abajo es texto y en 3D se
                                      deformaba. */}
                                  <div
                                    className="karuta-card-art-wrap"
                                    onPointerEnter={
                                      handleKarutaCardPointerEnter
                                    }
                                    onPointerLeave={
                                      handleKarutaCardPointerLeave
                                    }
                                    onPointerMove={handleKarutaCardPointerMove}
                                  >
                                    {tier === "ultra" ? (
                                      <span className="karuta-tier-badge karuta-ultra-badge">
                                        💎 Ultra rara
                                      </span>
                                    ) : tier === "super" ? (
                                      <span className="karuta-tier-badge karuta-super-badge">
                                        ✨ Súper rara
                                      </span>
                                    ) : null}
                                    <KarutaCardArt
                                      name={card.cardName}
                                      url={
                                        card.imageUrl
                                          ? apiAssetUrl(card.imageUrl)
                                          : undefined
                                      }
                                    />
                                    {/* Solo las ultra raras llevan el foil: es
                                      lo que las hace sentir distintas. */}
                                    {tier === "ultra" ? (
                                      <span
                                        aria-hidden="true"
                                        className="karuta-card-glare"
                                      />
                                    ) : null}
                                    {/* El print y la edición van en el marco de
                                        la carta, no en la ficha: son datos de
                                        la carta. El print, a la izquierda, con
                                        el color de su rareza; la edición, a la
                                        derecha. */}
                                    {card.printNumber != null ? (
                                      <span
                                        className={`karuta-print-badge karuta-print-badge--${tier ?? "normal"}`}
                                        title={`Print #${card.printNumber}`}
                                      >
                                        #{card.printNumber}
                                      </span>
                                    ) : null}
                                    {card.edition != null ? (
                                      <span
                                        className="karuta-edition-badge"
                                        title={`Edición ${card.edition}`}
                                      >
                                        E-{card.edition}
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="karuta-drop-body">
                                    <strong>{card.cardName ?? "Carta"}</strong>
                                    {card.series ? (
                                      <span className="karuta-drop-series">
                                        {card.series}
                                      </span>
                                    ) : null}
                                    <span className="karuta-drop-user">
                                      {card.ownerUsername ?? "Desconocido"}{" "}
                                      posee la carta
                                    </span>
                                    <div className="karuta-drop-reasons">
                                      {card.wishlistCount != null ? (
                                        <span className="karuta-drop-badge">
                                          {card.wishlistCount} en wishlist
                                        </span>
                                      ) : null}
                                    </div>
                                    <code className="karuta-card-code">
                                      {card.code}
                                    </code>
                                    {canAccess("config") ? (
                                      <button
                                        className="ghost-button danger"
                                        onClick={() =>
                                          handleDeleteKarutaCard(card)
                                        }
                                        type="button"
                                      >
                                        Quitar
                                      </button>
                                    ) : null}
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </section>
                  ) : sectionFor("karuta") === "coleccion" ? (
                    <section className="karuta-section">
                      {karutaAlbums.length === 0 ? (
                        <div className="empty-state">
                          Todavía no hay colecciones. Se agregan cuando alguien
                          ve su álbum con <code>ka</code>.
                        </div>
                      ) : (
                        <>
                          <ListFilterBar
                            onOrderChange={setKarutaAlbumOrder}
                            onSearchChange={setKarutaAlbumSearch}
                            order={karutaAlbumOrder}
                            placeholder="Buscar colección…"
                            search={karutaAlbumSearch}
                          />
                          {visibleKarutaAlbums.length === 0 ? (
                            <div className="empty-state">
                              Ninguna colección coincide con la búsqueda.
                            </div>
                          ) : (
                            <div className="karuta-albums-grid">
                              {visibleKarutaAlbums.map((album) => (
                                <KarutaAlbumCard
                                  album={album}
                                  canDelete={canAccess("config")}
                                  key={album.id}
                                  onDelete={handleDeleteKarutaAlbum}
                                />
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </section>
                  ) : (
                    <section className="karuta-section">
                      <h3>Guía de comandos</h3>
                      <p className="meta-text">
                        Comandos de Karuta con el prefijo de este server.
                      </p>
                      <div className="karuta-filters">
                        <input
                          className="input list-search"
                          onChange={(event) =>
                            setKarutaCommandSearch(event.target.value)
                          }
                          placeholder="Buscar comando…"
                          type="search"
                          value={karutaCommandSearch}
                        />
                      </div>
                      {visibleKarutaCommandGroups.length === 0 ? (
                        <div className="empty-state">
                          Ningún comando coincide con la búsqueda.
                        </div>
                      ) : (
                        <div className="karuta-command-groups">
                          {visibleKarutaCommandGroups.map((group) => (
                            <div
                              className="karuta-command-group"
                              key={group.title}
                            >
                              <h4>{group.title}</h4>
                              <div className="karuta-command-list">
                                {group.commands.map((entry) => (
                                  <div
                                    className="karuta-command-row"
                                    key={entry.command}
                                  >
                                    <code>{entry.command}</code>
                                    <span>{entry.description}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  )}
                </div>
              ) : activeTab === "eventos" ? (
                <div className="dashboard-stack">
                  {/* El título y la vuelta a la lista van en la cabecera del
                      panel: la página del evento no repite una barra propia. */}

                  {/* El form es un MODAL, y va por PORTAL: el panel de contenido
                      tiene backdrop-filter, y eso convierte al panel en el
                      contenedor de los `position: fixed` de adentro. Sin el
                      portal el modal quedaba recortado por el borde del panel
                      (y el fondo, desenfocado, tapaba lo que sobresalía). */}
                  {showEventForm
                    ? createPortal(
                        <div
                          className="modal-overlay event-form-overlay"
                          onClick={handleCloseEventForm}
                        >
                          <div
                            className="modal event-form-modal"
                            onClick={(clickEvent) =>
                              clickEvent.stopPropagation()
                            }
                            role="dialog"
                            aria-modal="true"
                          >
                        {/* Cabecera estándar de las ventanas del panel: ícono +
                            título y la cruz a la derecha (la misma del editor de
                            XP y los del loro). */}
                        <header className="modal-head">
                          <h4>
                            <CalendarDots aria-hidden="true" weight="fill" />
                            {editingEventId
                              ? "Editar evento"
                              : duplicatingEvent
                                ? "Duplicar evento"
                                : "Nuevo evento"}
                          </h4>
                          <button
                            aria-label="Cerrar"
                            className="icon-button"
                            onClick={handleCloseEventForm}
                            title="Cerrar"
                            type="button"
                          >
                            <X
                              aria-hidden="true"
                              className="icon-button-icon"
                              weight="bold"
                            />
                          </button>
                        </header>
                        <div className="form-grid">
                          <label>
                            <span>Título</span>
                            <input
                              className="input"
                              value={eventForm.title}
                              onChange={(event) =>
                                setEventForm((current) => ({
                                  ...current,
                                  title: event.target.value,
                                }))
                              }
                              maxLength={120}
                            />
                          </label>
                          {/* Tipo de evento: define los roles de inscripción y el
                            catálogo que se ofrecen en este evento. */}
                          <label>
                            <span>Tipo de evento</span>
                            <select
                              className="select"
                              value={eventForm.game}
                              onChange={(event) => {
                                const key = event.target.value;
                                const template = eventGames.find(
                                  (game) => game.key === key,
                                );
                                setEventForm((current) => ({
                                  ...current,
                                  game: key,
                                  // Un cumpleaños se repite cada año: se
                                  // preajusta para no tener que armarlo a mano.
                                  ...(template?.birthday
                                    ? {
                                        recurrenceEnabled: true,
                                        recurrenceEvery: "12",
                                        recurrenceUnit: "months",
                                        signupEnabled: false,
                                      }
                                    : { signupEnabled: true }),
                                }));
                              }}
                            >
                              {eventGames.length === 0 ? (
                                <option value={eventForm.game}>
                                  {eventForm.game || "Cargando…"}
                                </option>
                              ) : (
                                eventGames.map((game) => (
                                  <option key={game.key} value={game.key}>
                                    {game.label}
                                  </option>
                                ))
                              )}
                            </select>
                          </label>
                          {/* Plantilla de encuesta: además del aviso se publica
                            una encuesta nativa de Discord (✅ Sí · ❌ No). */}
                          {eventFormGame?.poll ? (
                            <div className="event-form-wide">
                              <span className="event-form-note">
                                📊 Este tipo de evento publica también una
                                encuesta nativa de Discord (✅ SI · ❌ NO) en el
                                canal del aviso.
                              </span>
                            </div>
                          ) : null}
                          <div className="event-form-wide event-tag-field">
                            <span className="event-tag-title">Etiquetas</span>
                            <TagsField
                              library={guildTags}
                              onRemove={(label) =>
                                setEventForm((current) => ({
                                  ...current,
                                  tags: removeTagFromList(current.tags, label),
                                }))
                              }
                              onToggle={(tag) =>
                                setEventForm((current) => ({
                                  ...current,
                                  tags: toggleTagInList(current.tags, tag),
                                }))
                              }
                              tags={eventForm.tags}
                            />
                          </div>
                          {editingEventId ? (
                            <label>
                              <span>Estado</span>
                              <select
                                className="select"
                                value={eventForm.status}
                                onChange={(event) =>
                                  setEventForm((current) => ({
                                    ...current,
                                    status: event.target.value,
                                  }))
                                }
                              >
                                <option value="scheduled">Programado</option>
                                <option value="cancelled">Cancelado</option>
                                <option value="completed">Completado</option>
                              </select>
                            </label>
                          ) : null}
                          <div className="event-date-field">
                            <span>
                              {eventFormFields.dateOnly
                                ? "Fecha"
                                : "Fecha y hora"}
                            </span>
                            <EventDateTimeField
                              dateOnly={eventFormFields.dateOnly}
                              value={eventForm.startsAt}
                              onChange={(value) =>
                                setEventForm((current) => ({
                                  ...current,
                                  startsAt: value,
                                }))
                              }
                            />
                          </div>
                          {eventFormFields.duration ? (
                            <label>
                              <span>Duración (horas)</span>
                              <input
                                className="input"
                                type="number"
                                min="0"
                                step="any"
                                placeholder="3"
                                value={eventForm.durationHours}
                                onChange={(event) =>
                                  setEventForm((current) => ({
                                    ...current,
                                    durationHours: event.target.value,
                                  }))
                                }
                              />
                            </label>
                          ) : null}
                          {eventFormFields.pollDuration ? (
                            <div className="event-option-field">
                              <span>Duración de la encuesta</span>
                              {/* La encuesta puede durar horas o días: el API
                                  guarda horas, así que los días se convierten
                                  acá. Antes solo había un campo en horas y una
                                  encuesta de una semana pedía escribir 168. */}
                              <div className="event-duration-row">
                                <input
                                  className="input"
                                  type="number"
                                  min="0"
                                  placeholder="24"
                                  value={eventForm.pollHours}
                                  onChange={(event) =>
                                    setEventForm((current) => ({
                                      ...current,
                                      pollHours: event.target.value,
                                    }))
                                  }
                                />
                                <select
                                  className="select"
                                  onChange={(event) => {
                                    const unit = event.target.value;
                                    setEventForm((current) => ({
                                      ...current,
                                      pollHoursUnit: unit,
                                    }));
                                  }}
                                  value={eventForm.pollHoursUnit}
                                >
                                  <option value="hours">Horas</option>
                                  <option value="days">Días</option>
                                </select>
                              </div>
                            </div>
                          ) : null}
                          {eventFormFields.deadline ? (
                            <div className="event-date-field">
                              <span>Cierre de inscripciones</span>
                              <EventDateTimeField
                                value={eventForm.signupDeadline}
                                onChange={(value) =>
                                  setEventForm((current) => ({
                                    ...current,
                                    signupDeadline: value,
                                  }))
                                }
                              />
                            </div>
                          ) : null}
                          {eventFormFields.birthdayUser ? (
                            <div className="event-form-wide">
                              {/* Es el vínculo con la persona: sin esto el bot
                                  no sabe a quién darle el rol ese día. */}
                              <MemberSearchField
                                label="Cumpleaños de"
                                members={guildMembersForPicker}
                                onChange={(userId) =>
                                  setEventForm((current) => ({
                                    ...current,
                                    birthdayUserId: userId,
                                  }))
                                }
                                placeholder="Buscar por nombre o usuario…"
                                value={eventForm.birthdayUserId}
                              />
                            </div>
                          ) : null}
                          {eventFormFields.requiredRole ? (
                            <label>
                              <span>Rol mínimo para el roster (opcional)</span>
                              <select
                                className="select"
                                value={eventForm.requiredRoleId}
                                onChange={(event) =>
                                  setEventForm((current) => ({
                                    ...current,
                                    requiredRoleId: event.target.value,
                                  }))
                                }
                              >
                                <option value="">Sin requisitos</option>
                                {guildRoles.map((role) => (
                                  <option key={role.id} value={role.id}>
                                    {role.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                          ) : null}
                          {/* Opciones agrupadas por tema, sin cajas: una fila
                              por grupo con los switches en línea. */}
                          <div className="event-form-wide event-options">
                            {eventFormFields.signup ? (
                              <div className="event-option-row">
                                <span className="event-option-label">
                                  Inscripción
                                </span>
                                <div className="event-option-controls">
                                  <FormSwitch
                                    checked={eventForm.signupEnabled}
                                    label="Pedir asistencia"
                                    onChange={(checked) =>
                                      setEventForm((current) => ({
                                        ...current,
                                        signupEnabled: checked,
                                      }))
                                    }
                                  />
                                  {eventFormFields.signupEnabled ? (
                                    <>
                                      <span
                                        aria-hidden="true"
                                        className="event-switch-divider"
                                      />
                                      <FormSwitch
                                        checked={eventForm.characterEnabled}
                                        label="Pedir personaje"
                                        onChange={(checked) =>
                                          setEventForm((current) => ({
                                            ...current,
                                            characterEnabled: checked,
                                          }))
                                        }
                                      />
                                    </>
                                  ) : null}
                                  {eventFormFields.reminders ? (
                                    <>
                                      <span
                                        aria-hidden="true"
                                        className="event-switch-divider"
                                      />
                                      <span className="event-switch-hint">
                                        Recordatorios
                                      </span>
                                      {REMINDER_HOUR_OPTIONS.map((option) => (
                                        <FormSwitch
                                          checked={eventForm.reminderHours.includes(
                                            option.hours,
                                          )}
                                          disabled={!eventForm.requiredRoleId.trim()}
                                          key={option.hours}
                                          label={option.label}
                                          onChange={(checked) =>
                                            setEventForm((current) => ({
                                              ...current,
                                              reminderHours: checked
                                                ? [
                                                    ...current.reminderHours.filter(
                                                      (hours) =>
                                                        hours !== option.hours,
                                                    ),
                                                    option.hours,
                                                  ]
                                                : current.reminderHours.filter(
                                                    (hours) =>
                                                      hours !== option.hours,
                                                  ),
                                            }))
                                          }
                                        />
                                      ))}
                                    </>
                                  ) : null}
                                </div>
                              </div>
                            ) : null}
                            <div className="event-option-row">
                              <span className="event-option-label">
                                Repetición
                              </span>
                              <div className="event-option-controls">
                                <FormSwitch
                                  checked={eventForm.recurrenceEnabled}
                                  label="Repetir"
                                  onChange={(checked) =>
                                    setEventForm((current) => ({
                                      ...current,
                                      recurrenceEnabled: checked,
                                      recurrenceEvery:
                                        checked && !current.recurrenceEvery
                                          ? current.recurrenceUnit === "months"
                                            ? "1"
                                            : "7"
                                          : current.recurrenceEvery,
                                    }))
                                  }
                                />
                                {editingEventId ? (
                                  <FormSwitch
                                    checked={eventForm.paused}
                                    label="Pausar"
                                    onChange={(checked) =>
                                      setEventForm((current) => ({
                                        ...current,
                                        paused: checked,
                                      }))
                                    }
                                  />
                                ) : null}
                                {eventForm.recurrenceEnabled ? (
                                  <>
                                    <label className="event-option-field">
                                      <span>Cada</span>
                                      <input
                                        className="input"
                                        min="1"
                                        onChange={(event) =>
                                          setEventForm((current) => ({
                                            ...current,
                                            recurrenceEvery:
                                              event.target.value,
                                          }))
                                        }
                                        type="number"
                                        value={eventForm.recurrenceEvery}
                                      />
                                    </label>
                                    <label className="event-option-field">
                                      <span>Unidad</span>
                                      <select
                                        className="select"
                                        onChange={(event) =>
                                          setEventForm((current) => ({
                                            ...current,
                                            recurrenceUnit:
                                              event.target.value,
                                          }))
                                        }
                                        value={eventForm.recurrenceUnit}
                                      >
                                        <option value="days">Días</option>
                                        <option value="weeks">Semanas</option>
                                        <option value="months">Meses</option>
                                      </select>
                                    </label>
                                    {/* El cumpleaños se anuncia el día: no hay
                                        ventana que elegir. */}
                                    {eventFormFields.publishWindow ? (
                                      <label className="event-option-field">
                                        <span>Publicar (días antes)</span>
                                        <input
                                          className="input"
                                          max="365"
                                          min="1"
                                          onChange={(event) =>
                                            setEventForm((current) => ({
                                              ...current,
                                              recurrencePublishDaysBefore:
                                                event.target.value,
                                            }))
                                          }
                                          type="number"
                                          value={
                                            eventForm.recurrencePublishDaysBefore
                                          }
                                        />
                                      </label>
                                    ) : null}
                                  </>
                                ) : null}
                              </div>
                            </div>
                            <div className="event-option-row">
                              <span className="event-option-label">Discord</span>
                              <div className="event-option-controls">
                                <FormSwitch
                                  checked={eventForm.discord.createScheduledEvent}
                                  label="Scheduled Event"
                                  onChange={(checked) =>
                                    setEventForm((current) => ({
                                      ...current,
                                      discord: {
                                        ...current.discord,
                                        createScheduledEvent: checked,
                                      },
                                    }))
                                  }
                                />
                                <FormSwitch
                                  checked={eventForm.discord.publishMessage}
                                  label="Aviso en un canal"
                                  onChange={(checked) =>
                                    setEventForm((current) => ({
                                      ...current,
                                      discord: {
                                        ...current.discord,
                                        publishMessage: checked,
                                      },
                                    }))
                                  }
                                />
                                {eventForm.discord.createScheduledEvent ||
                                eventForm.discord.publishMessage ? (
                                  <FormSwitch
                                    checked={eventForm.discordCleanupOnComplete}
                                    label="Borrar al completar"
                                    onChange={(checked) =>
                                      setEventForm((current) => ({
                                        ...current,
                                        discordCleanupOnComplete: checked,
                                      }))
                                    }
                                  />
                                ) : null}
                                {eventForm.discord.createScheduledEvent ||
                                eventForm.discord.publishMessage ? (
                                  <div className="event-option-fields">
                                    {/* La sala de voz va primero: es la que ya
                                        estaba cuando sólo había Scheduled Event.
                                        Con el canal de publicación delante, la
                                        sala se corría a la derecha al prender
                                        el aviso. */}
                                    {eventForm.discord.createScheduledEvent ? (
                                      <label className="event-option-field">
                                        <span>Sala de voz</span>
                                        <select
                                          className="select"
                                          onChange={(event) =>
                                            setEventForm((current) => ({
                                              ...current,
                                              discord: {
                                                ...current.discord,
                                                voiceChannelId:
                                                  event.target.value,
                                              },
                                            }))
                                          }
                                          value={eventForm.discord.voiceChannelId}
                                        >
                                          <option value="">
                                            Seleccionar sala de voz…
                                          </option>
                                          {voiceChannels.map((channel) => (
                                            <option
                                              key={channel.id}
                                              value={channel.id}
                                            >
                                              {channel.name}
                                            </option>
                                          ))}
                                        </select>
                                      </label>
                                    ) : null}
                                    {eventForm.discord.publishMessage ? (
                                      <label className="event-option-field">
                                        <span>Canal de publicación</span>
                                        <select
                                          className="select"
                                          onChange={(event) =>
                                            setEventForm((current) => ({
                                              ...current,
                                              discord: {
                                                ...current.discord,
                                                publishChannelId:
                                                  event.target.value,
                                              },
                                            }))
                                          }
                                          value={
                                            eventForm.discord.publishChannelId
                                          }
                                        >
                                          <option value="">
                                            Seleccionar canal…
                                          </option>
                                          {textChannels.map((channel) => (
                                            <option
                                              key={channel.id}
                                              value={channel.id}
                                            >
                                              {channel.name}
                                            </option>
                                          ))}
                                        </select>
                                      </label>
                                    ) : null}
                                  </div>
                                ) : null}
                              </div>
                            </div>
                            <div className="event-option-row">
                              <span className="event-option-label">Imagen</span>
                              <div className="event-image-row">
                              {eventForm.imageUrl ? (
                                <img
                                  alt="Imagen del evento"
                                  className="event-image-thumb"
                                  src={eventImageSrc(eventForm.imageUrl)}
                                />
                              ) : (
                                <span className="event-image-thumb empty">
                                  <ImageSquare aria-hidden="true" weight="fill" />
                                </span>
                              )}
                              <div className="event-image-actions">
                                <div className="event-image-controls">
                                  <label className="ghost-button small event-upload-button">
                                    {uploadingImage ? "Subiendo…" : "Subir"}
                                    <input
                                      accept="image/*"
                                      hidden
                                      onChange={(event) =>
                                        void handleImageFileChange(event)
                                      }
                                      type="file"
                                    />
                                  </label>
                                  <input
                                    className="input"
                                    onChange={(event) =>
                                      setEventForm((current) => ({
                                        ...current,
                                        imageUrl: event.target.value,
                                      }))
                                    }
                                    placeholder="…o pegar una URL"
                                    value={
                                      eventForm.imageUrl.startsWith("data:") ||
                                      !isNewEventImage(eventForm.imageUrl)
                                        ? ""
                                        : eventForm.imageUrl
                                    }
                                  />
                                  {eventForm.imageUrl ? (
                                    <button
                                      aria-label="Quitar imagen"
                                      className="icon-button"
                                      onClick={() =>
                                        setEventForm((current) => ({
                                          ...current,
                                          imageUrl: "",
                                        }))
                                      }
                                      title="Quitar imagen"
                                      type="button"
                                    >
                                      <Trash
                                        aria-hidden="true"
                                        className="icon-button-icon"
                                        weight="fill"
                                      />
                                    </button>
                                  ) : null}
                                </div>
                                {eventImages.length > 0 ? (
                                  <div className="event-image-library-grid">
                                    {eventImages.map((image) => (
                                      <div
                                        className="event-image-library-item"
                                        key={image.id}
                                      >
                                        <img
                                          alt={image.name ?? "Imagen"}
                                          onClick={() =>
                                            void pickLibraryImage(image)
                                          }
                                          src={
                                            image.dataUrl ??
                                            eventImageSrc(image.url)
                                          }
                                        />
                                        <button
                                          aria-label="Eliminar de la biblioteca"
                                          className="event-image-library-delete"
                                          onClick={() =>
                                            void handleDeleteEventImage(image)
                                          }
                                          title="Eliminar de la biblioteca"
                                          type="button"
                                        >
                                          ✕
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </div>
                          </div>
                        </div>
                        <div className="admin-save">
                          <button
                            className="ghost-button small"
                            onClick={handleCloseEventForm}
                            type="button"
                          >
                            Cancelar
                          </button>
                          <button
                            className="primary-button"
                            onClick={() => void handleSaveEvent()}
                            disabled={creatingEvent}
                            type="button"
                          >
                            {creatingEvent
                              ? "Guardando…"
                              : editingEventId
                                ? "Guardar cambios"
                                : "Crear evento"}
                          </button>
                        </div>
                      </div>
                    </div>,
                        document.body,
                      )
                    : null}

                  {eventsLoading ? (
                    <LoadingState
                      label={eventKey ? "Cargando el evento…" : "Cargando eventos…"}
                    />
                  ) : eventKey ? (
                    pageEvent ? (
                      <div className="event-page">
                        <EventCard
                          canManage={canAccess("eventos")}
                          classEmojis={classEmojis}
                          config={config}
                          event={pageEvent}
                          eventPoll={
                            eventGames.find(
                              (game) => game.key === pageEvent.game,
                            )?.poll === true
                          }
                          gameRoles={rolesForGame(pageEvent.game)}
                          guildRoles={guildRoles}
                          key={pageEvent.id}
                          meId={me?.id}
                          onOpenProfile={openMemberProfile}
                          onRemoveSignup={handleRemoveEventSignup}
                          onResetSignup={handleResetEventSignup}
                          onSignup={handleEventSignup}
                          onStaffRemoveSignup={handleStaffRemoveEventSignup}
                          onStaffSignup={handleStaffEventSignup}
                          specs={specsForGame(pageEvent.game)}
                        />
                      </div>
                    ) : (
                      <div className="empty-state">
                        No encontramos este evento. Puede que se haya eliminado o
                        que sea de otra guild.
                      </div>
                    )
                  ) : (
                    <>
                      {/* Barra del módulo, como la del roster: las acciones a
                          la izquierda (con ícono) y el buscador ocupando el
                          resto. El título lo pone la cabecera del panel. */}
                      <div className="module-toolbar">
                        {canAccess("eventos") ? (
                          <button
                            className={
                              showEventForm
                                ? "ghost-button cancel-button module-toolbar-button"
                                : "primary-button module-toolbar-button"
                            }
                            onClick={() =>
                              showEventForm
                                ? handleCloseEventForm()
                                : startNewEvent()
                            }
                            type="button"
                          >
                            {showEventForm ? (
                              <X aria-hidden="true" size={16} weight="bold" />
                            ) : (
                              <Plus aria-hidden="true" size={16} weight="bold" />
                            )}
                            {showEventForm ? "Cancelar" : "Nuevo evento"}
                          </button>
                        ) : null}
                        <ListFilterBar
                          onOrderChange={setEventOrder}
                          onSearchChange={setEventSearch}
                          order={eventOrder}
                          orderOptions={EVENT_ORDER_OPTIONS}
                          placeholder="Buscar evento…"
                          search={eventSearch}
                        />
                      </div>
                      {activeTagOptions.length > 0 || untaggedEvents > 0 ? (
                        <div className="event-tag-filter">
                          <AllFilterChip
                            active={eventTagFilter.length === 0}
                            onToggle={() => setEventTagFilter([])}
                          />
                          {activeTagOptions.map((tag) => {
                            const key = tag.label.toLowerCase();
                            return (
                              <EventTagFilterChip
                                active={eventTagFilter.includes(key)}
                                color={tag.color}
                                key={tag.label}
                                label={tag.label}
                                onToggle={() =>
                                  setEventTagFilter((current) =>
                                    current.includes(key)
                                      ? current.filter((entry) => entry !== key)
                                      : [...current, key],
                                  )
                                }
                              />
                            );
                          })}
                          {untaggedEvents > 0 ? (
                            <ColorFilterChip
                              active={eventTagFilter.includes(EVENT_TAG_NONE)}
                              color={FILTER_NONE_COLOR}
                              label="Sin etiqueta"
                              onToggle={() =>
                                setEventTagFilter((current) =>
                                  current.includes(EVENT_TAG_NONE)
                                    ? current.filter(
                                        (entry) => entry !== EVENT_TAG_NONE,
                                      )
                                    : [...current, EVENT_TAG_NONE],
                                )
                              }
                            />
                          ) : null}
                        </div>
                      ) : null}
                      {filteredEvents.length === 0 ? (
                        <div className="empty-state">
                          {eventTagFilter.length > 0 || eventSearch.trim()
                            ? "Ningún evento coincide con el filtro."
                            : events.length > 0
                              ? "No hay eventos próximos. Las ocurrencias cerradas quedan en Admin → Historial de eventos."
                              : "Todavía no hay eventos."}
                        </div>
                      ) : (
                        <div className="events-grid">
                          {filteredEvents.map((event) => (
                            <EventSummaryCard
                              event={event}
                              key={event.id}
                              meId={me?.id}
                              onOpen={openEvent}
                            />
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : activeTab === "dashboard" ? null : (
                <div className="empty-state">
                  Módulo en preparación. Esta tab ya está lista para conectar su
                  backend específico en la próxima iteración.
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {currentComunicado ? (
        <div className="modal-overlay" onClick={closeComunicado}>
          <div
            aria-modal="true"
            className="modal comunicado-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <header className="comunicado-modal-head">
              <div>
                <h3>{currentComunicado.title}</h3>
                <div className="comunicado-modal-meta">
                  {currentComunicado.publishedAt ? (
                    <span>{formatDate24(currentComunicado.publishedAt)}</span>
                  ) : (
                    <span className="comunicado-note-draft">Borrador</span>
                  )}
                  {currentComunicado.authorName ? (
                    <span>Por {currentComunicado.authorName}</span>
                  ) : null}
                </div>
                <ComunicadoTags tags={currentComunicado.tags ?? []} />
              </div>
              <button
                aria-label="Cerrar"
                className="icon-button"
                onClick={closeComunicado}
                type="button"
              >
                ✕
              </button>
            </header>
            <div
              className="comunicado-content comunicado-markdown comunicado-modal-body"
              dangerouslySetInnerHTML={{
                __html: renderMarkdown(currentComunicado.content),
              }}
            />
            <div className="comunicado-modal-actions">
              <button
                className="ghost-button"
                onClick={() => void copyComunicadoContent(currentComunicado)}
                title="Copia el texto del comunicado, tal como se publica"
                type="button"
              >
                📋 Copiar mensaje
              </button>
              <button
                className="ghost-button"
                onClick={() => void copyComunicadoLink(currentComunicado)}
                type="button"
              >
                🔗 Copiar enlace
              </button>
              {canManageComunicados ? (
                <>
                  {currentComunicado.publishedAt ? null : (
                    <button
                      className="primary-button"
                      onClick={() =>
                        void handlePublishCommunication(currentComunicado.id)
                      }
                      type="button"
                    >
                      Publicar
                    </button>
                  )}
                  <button
                    className="ghost-button"
                    onClick={() => openComunicadoEditor(currentComunicado)}
                    type="button"
                  >
                    ✏️ Editar
                  </button>
                  <button
                    className="ghost-button"
                    onClick={() =>
                      setCommEditor({
                        id: null,
                        title: currentComunicado.title,
                        content: currentComunicado.content,
                        channelId: currentComunicado.channelId ?? "",
                        tags: currentComunicado.tags ?? [],
                      })
                    }
                    title="Crea un comunicado nuevo con este mismo texto"
                    type="button"
                  >
                    Duplicar
                  </button>
                  <button
                    className="ghost-button danger"
                    onClick={() =>
                      requestDeleteCommunication(currentComunicado)
                    }
                    type="button"
                  >
                    Eliminar comunicado
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {commEditor != null ? (
        <div className="modal-overlay" onClick={() => setCommEditor(null)}>
          <div
            className="modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <h4>{commEditor.id ? "Editar comunicado" : "Nuevo comunicado"}</h4>
            {commEditorPublished ? (
              <p className="modal-note">
                Este comunicado ya está publicado: al guardar también se
                actualiza el mensaje en Discord.
              </p>
            ) : null}
            <div className="comm-form">
              <label>
                <span>Título</span>
                <input
                  type="text"
                  value={commEditor.title}
                  onChange={(event) =>
                    setCommEditor((current) =>
                      current
                        ? { ...current, title: event.target.value }
                        : current,
                    )
                  }
                  placeholder="Ej: Reclutamiento abierto"
                />
              </label>
              <label>
                <span>Contenido</span>
                <textarea
                  className="textarea"
                  rows={8}
                  value={commEditor.content}
                  onChange={(event) =>
                    setCommEditor((current) =>
                      current
                        ? { ...current, content: event.target.value }
                        : current,
                    )
                  }
                />
              </label>
              <label>
                <span>Canal de publicación (Discord)</span>
                <select
                  className="select"
                  value={commEditor.channelId}
                  onChange={(event) =>
                    setCommEditor((current) =>
                      current
                        ? { ...current, channelId: event.target.value }
                        : current,
                    )
                  }
                >
                  <option value="">Sin canal (solo web)</option>
                  {textChannels.map((channel) => (
                    <option key={channel.id} value={channel.id}>
                      {channel.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="event-tag-field">
                <span className="event-tag-title">Etiquetas</span>
                <TagsField
                  library={guildTags}
                  onRemove={(label) =>
                    setCommEditor((current) =>
                      current
                        ? {
                            ...current,
                            tags: removeTagFromList(current.tags ?? [], label),
                          }
                        : current,
                    )
                  }
                  onToggle={(tag) =>
                    setCommEditor((current) =>
                      current
                        ? {
                            ...current,
                            tags: toggleTagInList(current.tags ?? [], tag),
                          }
                        : current,
                    )
                  }
                  tags={commEditor.tags ?? []}
                />
              </div>
            </div>
            <div className="form-actions">
              <button
                className="ghost-button cancel-button"
                onClick={() => setCommEditor(null)}
                type="button"
              >
                Cancelar
              </button>
              <button
                className="primary-button"
                onClick={() => void handleSaveCommunication()}
                type="button"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {eventHistoryOpen ? (
        <EventReportModal
          canEditRoster={canAccess("raids")}
          classEmojis={classEmojis}
          event={eventHistoryOpen}
          gameLabel={eventGameLabel(eventGames, eventHistoryOpen.game)}
          guildId={selectedGuildId}
          meId={me?.id}
          notify={pushToast}
          onClose={() => setEventHistoryOpen(null)}
          onDelete={(target) => {
            setEventHistoryOpen(null);
            handleDeleteEvent(target);
          }}
          onDownload={setReportDownloadEvent}
          reportBusy={reportBusyEventId === eventHistoryOpen.id}
          roles={rolesForGame(eventHistoryOpen.game)}
          specs={specsForGame(eventHistoryOpen.game)}
        />
      ) : null}

      {reportDownloadEvent ? (
        <ReportFormatModal
          busy={reportBusyEventId === reportDownloadEvent.id}
          onClose={() => setReportDownloadEvent(null)}
          onSelect={(format) => {
            const target = reportDownloadEvent;
            setReportDownloadEvent(null);
            void handleDownloadEventReport(target, format);
          }}
          title={reportDownloadEvent.title}
        />
      ) : null}

      {confirmDialog ? (
        <ConfirmModal
          dialog={confirmDialog}
          onClose={() => setConfirmDialog(null)}
        />
      ) : null}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
