import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowsClockwise,
  CaretDown,
  DownloadSimple,
  Lightning,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Trash,
  TrendDown,
  TrendUp,
  UploadSimple,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import type {
  DecayMultipliers,
  GuildRole,
  XpConfig,
  XpRoleRule,
} from "./api";
import { FormSwitch } from "./FormSwitch";
import { NumberInput } from "./NumberInput";
import { roleChipClass, roleChipStyle, roleColorHex, roleNameStyle } from "./roles";

// Los cuatro patrones de actividad del decaimiento, en el orden en que se
// muestran los campos. El rótulo dice CUÁNDO se aplica cada uno: el "último mes"
// describe cómo venía participando la persona, no que esté activa ahora (si
// estuviera activa no habría pasado la gracia).
const DECAY_PATTERN_FIELDS: Array<{
  key: keyof DecayMultipliers;
  label: string;
}> = [
  { key: "both", label: "Venía de voz y chat" },
  { key: "voice", label: "Venía sólo de voz" },
  { key: "message", label: "Venía sólo de chat" },
  { key: "none", label: "Sin voz ni chat" },
];

type XpSectionProps = {
  config: XpConfig;
  dirty: boolean;
  guildRoles: GuildRole[];
  onChange: (updater: (current: XpConfig) => XpConfig) => void;
  onExport: () => void;
  onImport: () => void;
  onResetAll: () => void;
  onSave: () => void;
  onSyncRoles: () => void;
  saving: boolean;
  savingAny: boolean;
  notify: (message: string, kind?: "success" | "error") => void;
};

function ConfigNumber({
  clampMin,
  label,
  onChange,
  step,
  value,
}: {
  clampMin?: number;
  label: string;
  onChange: (value: number) => void;
  step?: number;
  value: number;
}) {
  return (
    <label>
      <span>{label}</span>
      <NumberInput
        clampMin={clampMin}
        onChange={onChange}
        step={step}
        value={value}
      />
    </label>
  );
}

// Campo con etiqueta: el mismo par etiqueta + control del resto del panel.
function Field({ children, label }: { children: ReactNode; label: string }) {
  return (
    <label>
      <span>{label}</span>
      {children}
    </label>
  );
}

function roleName(role?: GuildRole): string {
  return role?.name ?? "Nombre";
}

// Traduce los multiplicadores a XP concreta, que es lo que no se entiende de la
// configuración: "1 nivel por semana" no dice nada sin saber cuánto cuesta un
// nivel. Se muestra sobre un nivel de referencia (30, el primer hito con rol
// alto) y se recalcula al cambiar cualquier valor, incluida la XP base.
function DecayPreview({ config }: { config: XpConfig }) {
  const level = 30;
  // Un nivel cuesta `base * nivel`: es la derivada de la fórmula de niveles.
  const levelCost = config.levelBaseXp * level;
  const weekly = (multiplier: number): number =>
    Math.round(config.decayLevelsPerWeek * levelCost * multiplier);
  const fmt = (value: number): string => value.toLocaleString("es-AR");

  return (
    <p className="admin-group-note">
      En el nivel {level} un nivel cuesta {fmt(levelCost)} XP. Con estos valores
      resta por semana: <b>{fmt(weekly(config.decayMultipliers.both))}</b> si
      venía de voz y chat, <b>{fmt(weekly(config.decayMultipliers.voice))}</b> si
      venía sólo de voz, <b>{fmt(weekly(config.decayMultipliers.message))}</b> si
      venía sólo de chat y{" "}
      <b>{fmt(weekly(config.decayMultipliers.none))}</b> si no tenía ninguna.
    </p>
  );
}

// Editor del módulo de XP: los números de configuración, los roles por nivel
// (una fila por nivel, el detalle en una ventana emergente) y los
// multiplicadores. El estado vive en el App: acá solo se edita.
export function XpSection({
  config,
  dirty,
  guildRoles,
  onChange,
  onExport,
  onImport,
  onResetAll,
  onSave,
  onSyncRoles,
  saving,
  savingAny,
  notify,
}: XpSectionProps) {
  const [editingLevel, setEditingLevel] = useState<number | null>(null);
  const [editingMultiplier, setEditingMultiplier] = useState<string | null>(
    null,
  );
  const [extrasView, setExtrasView] = useState<"add" | "remove" | null>(null);
  const [roleSearch, setRoleSearch] = useState("");

  const rules = useMemo(
    () => [...config.levelRoles].sort((left, right) => left.level - right.level),
    [config.levelRoles],
  );
  const editing =
    editingLevel === null
      ? undefined
      : config.levelRoles.find((rule) => rule.level === editingLevel);
  // Los multiplicadores se listan por valor: los que más suman primero, que es
  // como se leen al mirar el panel.
  const multipliers = useMemo(
    () =>
      [...config.roleMultipliers].sort(
        (left, right) => right.multiplier - left.multiplier,
      ),
    [config.roleMultipliers],
  );
  const editingMultiplierEntry =
    editingMultiplier === null
      ? undefined
      : config.roleMultipliers.find(
          (entry) => entry.roleId === editingMultiplier,
        );
  const modalOpen = Boolean(editing) || Boolean(editingMultiplierEntry);

  const closeEditor = (): void => {
    setEditingLevel(null);
    setEditingMultiplier(null);
    setExtrasView(null);
    setRoleSearch("");
  };

  const openEditor = (level: number): void => {
    setEditingLevel(level);
    setEditingMultiplier(null);
    setExtrasView(null);
    setRoleSearch("");
  };

  const openMultiplier = (roleId: string): void => {
    setEditingLevel(null);
    setEditingMultiplier(roleId);
    setExtrasView(null);
    setRoleSearch("");
  };

  useEffect(() => {
    if (!editing && !editingMultiplierEntry) {
      return undefined;
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        closeEditor();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [editing, editingMultiplierEntry]);

  function patch(updater: (current: XpConfig) => XpConfig): void {
    onChange(updater);
  }

  function patchRule(level: number, values: Partial<XpRoleRule>): void {
    patch((current) => ({
      ...current,
      levelRoles: current.levelRoles.map((rule) =>
        rule.level === level ? { ...rule, ...values } : rule,
      ),
    }));
  }

  // Cambiar el nivel es cambiar la clave de la regla: si el nivel destino ya
  // existe, se avisa y no se toca nada.
  function changeLevel(from: number, rawValue: number): void {
    if (!Number.isFinite(rawValue)) {
      return;
    }
    const level = Math.floor(rawValue);
    if (level < 0 || level === from) {
      return;
    }
    if (config.levelRoles.some((rule) => rule.level === level)) {
      notify("Ese nivel ya está asignado a otro rol.", "error");
      return;
    }
    patchRule(from, { level });
    setEditingLevel(level);
  }

  function addRule(): void {
    const nextLevel =
      config.levelRoles.reduce((max, rule) => Math.max(max, rule.level), 0) + 1;
    patch((current) => ({
      ...current,
      levelRoles: [
        ...current.levelRoles,
        {
          addRoleIds: [],
          level: nextLevel,
          nicknamePrefix: "",
          removeRoleIds: [],
          roleId: "",
          stacking: "stack",
        },
      ],
    }));
    openEditor(nextLevel);
  }

  function removeRule(level: number): void {
    patch((current) => ({
      ...current,
      levelRoles: current.levelRoles.filter((rule) => rule.level !== level),
    }));
    if (editingLevel === level) {
      closeEditor();
    }
  }

  function addMultiplier(): void {
    const used = new Set(config.roleMultipliers.map((entry) => entry.roleId));
    const available = guildRoles.find((role) => !used.has(role.id));
    patch((current) => ({
      ...current,
      roleMultipliers: [
        ...current.roleMultipliers,
        {
          multiplier: 2,
          nicknamePrefix: "",
          roleId: available?.id ?? "",
        },
      ],
    }));
    openMultiplier(available?.id ?? "");
  }

  function patchMultiplier(
    roleId: string,
    values: Partial<{ multiplier: number; nicknamePrefix: string }>,
  ): void {
    patch((current) => ({
      ...current,
      roleMultipliers: current.roleMultipliers.map((entry) =>
        entry.roleId === roleId ? { ...entry, ...values } : entry,
      ),
    }));
  }

  // Cambiar el rol es cambiar la clave del multiplicador: si el destino ya tiene
  // uno, se avisa y no se toca nada (mismo criterio que el nivel de una regla).
  function changeMultiplierRole(fromRoleId: string, nextRoleId: string): void {
    if (nextRoleId === fromRoleId) {
      return;
    }
    if (
      nextRoleId &&
      config.roleMultipliers.some((entry) => entry.roleId === nextRoleId)
    ) {
      notify("Ese rol ya tiene un multiplicador.", "error");
      return;
    }
    patch((current) => ({
      ...current,
      roleMultipliers: current.roleMultipliers.map((entry) =>
        entry.roleId === fromRoleId ? { ...entry, roleId: nextRoleId } : entry,
      ),
    }));
    setEditingMultiplier(nextRoleId);
  }

  function removeMultiplier(roleId: string): void {
    patch((current) => ({
      ...current,
      roleMultipliers: current.roleMultipliers.filter(
        (entry) => entry.roleId !== roleId,
      ),
    }));
  }

  const editingRole = guildRoles.find((role) => role.id === editing?.roleId);
  const previewStyle = editing
    ? roleNameStyle(
        roleColorHex(editingRole?.color) ?? undefined,
        roleColorHex(editingRole?.secondaryColor) ?? undefined,
      )
    : undefined;

  const extrasIds =
    extrasView === "remove"
      ? (editing?.removeRoleIds ?? [])
      : (editing?.addRoleIds ?? []);
  const search = roleSearch.trim().toLowerCase();
  const extrasRoles = guildRoles.filter(
    (role) => !search || role.name.toLowerCase().includes(search),
  );

  return (
    <div className="xp-section">
      <section className="admin-group">
        <span className="admin-group-head">
          <Lightning weight="fill" aria-hidden="true" />
          Cómo se gana XP
        </span>
        <div className="form-grid">
          <ConfigNumber
            label="XP por mensaje"
            onChange={(messageXp) =>
              patch((current) => ({ ...current, messageXp }))
            }
            value={config.messageXp}
          />
          <ConfigNumber
            label="XP por minuto en voz"
            onChange={(voiceXpPerMinute) =>
              patch((current) => ({ ...current, voiceXpPerMinute }))
            }
            value={config.voiceXpPerMinute}
          />
          <ConfigNumber
            label="Cooldown anti-spam (segundos)"
            onChange={(cooldownSeconds) =>
              patch((current) => ({ ...current, cooldownSeconds }))
            }
            value={config.cooldownSeconds}
          />
        </div>
      </section>

      <section className="admin-group">
        <span className="admin-group-head">
          <TrendUp weight="fill" aria-hidden="true" />
          Progresión
        </span>
        <div className="form-grid">
          <ConfigNumber
            label="XP base por nivel"
            onChange={(levelBaseXp) =>
              patch((current) => ({ ...current, levelBaseXp }))
            }
            value={config.levelBaseXp}
          />
          <ConfigNumber
            clampMin={0}
            label="Cap de nivel (0 = sin límite)"
            onChange={(maxLevel) =>
              patch((current) => ({ ...current, maxLevel }))
            }
            value={config.maxLevel}
          />
        </div>
      </section>

      <section className="admin-group admin-group--sep xp-decay">
        <span className="admin-group-head">
          <TrendDown weight="fill" aria-hidden="true" />
          Decaimiento por inactividad
        </span>
        <FormSwitch
          checked={config.decayEnabled}
          label="Activar decaimiento"
          onChange={(decayEnabled) =>
            patch((current) => ({ ...current, decayEnabled }))
          }
        />
        {/* Apagado, el resto del bloque no existe: son ajustes que no hacen
            nada mientras el interruptor está en off. */}
        {config.decayEnabled ? (
          <>
            <div className="form-grid">
              <ConfigNumber
                clampMin={0}
                label="Días de gracia"
                onChange={(decayGraceDays) =>
                  patch((current) => ({ ...current, decayGraceDays }))
                }
                value={config.decayGraceDays}
              />
              <ConfigNumber
                clampMin={0}
                label="Niveles que pierde por semana"
                onChange={(decayLevelsPerWeek) =>
                  patch((current) => ({ ...current, decayLevelsPerWeek }))
                }
                step={0.05}
                value={config.decayLevelsPerWeek}
              />
            </div>
            <p className="admin-group-note">
              Pasados los días de gracia sin actividad empieza a restar. Cuánto
              resta depende de cómo venía participando en el último mes:
            </p>
            <div className="form-grid">
              {DECAY_PATTERN_FIELDS.map((field) => (
                <ConfigNumber
                  clampMin={0}
                  key={field.key}
                  label={field.label}
                  onChange={(value) =>
                    patch((current) => ({
                      ...current,
                      decayMultipliers: {
                        ...current.decayMultipliers,
                        [field.key]: value,
                      },
                    }))
                  }
                  step={0.05}
                  value={config.decayMultipliers[field.key]}
                />
              ))}
            </div>
            <DecayPreview config={config} />
            <FormSwitch
              checked={config.decayExpelEnabled}
              label="Expulsar del servidor al quedarse sin XP"
              onChange={(decayExpelEnabled) =>
                patch((current) => ({ ...current, decayExpelEnabled }))
              }
            />
          </>
        ) : null}
      </section>

      <section className="admin-group admin-group--sep">
        <span className="admin-group-head">Roles por nivel</span>
        {rules.length === 0 ? (
          <p className="admin-empty">Aún no hay roles por nivel configurados.</p>
        ) : (
          <div className="admin-list">
            {rules.map((rule) => {
              const role = guildRoles.find((entry) => entry.id === rule.roleId);
              return (
                <div className="admin-row" key={rule.level}>
                  <button
                    className="admin-row-box admin-row-main"
                    onClick={() => openEditor(rule.level)}
                    title={`Editar el nivel ${rule.level}`}
                    type="button"
                  >
                    <span className="admin-row-label">
                      Nivel <b>{rule.level}</b>
                    </span>
                    {role ? (
                      <span
                        className={roleChipClass(role)}
                        style={roleChipStyle(role)}
                      >
                        <span className="role-chip-name">{role.name}</span>
                      </span>
                    ) : (
                      <span className="admin-row-none">Sin rol</span>
                    )}
                    {rule.nicknamePrefix ? (
                      <span
                        className="xp-rule-prefix"
                        title="Adorno del nivel (va al final del nombre)"
                      >
                        {rule.nicknamePrefix}
                      </span>
                    ) : null}
                    <span className="admin-row-spacer" />
                    {rule.addRoleIds.length > 0 ? (
                      <span
                        className="admin-row-tag admin-row-tag--add"
                        title={`Al llegar al nivel se da${rule.addRoleIds.length === 1 ? "" : "n"} ${rule.addRoleIds.length} rol${rule.addRoleIds.length === 1 ? "" : "es"}`}
                      >
                        +{rule.addRoleIds.length}
                      </span>
                    ) : null}
                    {rule.removeRoleIds.length > 0 ? (
                      <span
                        className="admin-row-tag admin-row-tag--remove"
                        title={`Al llegar al nivel se quita${rule.removeRoleIds.length === 1 ? "" : "n"} ${rule.removeRoleIds.length} rol${rule.removeRoleIds.length === 1 ? "" : "es"}`}
                      >
                        −{rule.removeRoleIds.length}
                      </span>
                    ) : null}
                    <span className="admin-row-tag">
                      {rule.stacking === "replace" ? "Reemplaza" : "Acumula"}
                    </span>
                    <PencilSimple
                      aria-hidden="true"
                      className="admin-row-action"
                      weight="fill"
                    />
                  </button>
                  <button
                    aria-label={`Borrar el nivel ${rule.level}`}
                    className="icon-button"
                    onClick={() => removeRule(rule.level)}
                    title="Borrar el nivel"
                    type="button"
                  >
                    <Trash
                      aria-hidden="true"
                      className="icon-button-icon"
                      weight="fill"
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
        <button
          className="ghost-button small admin-add"
          onClick={addRule}
          type="button"
        >
          <Plus weight="bold" aria-hidden="true" />
          Agregar nivel
        </button>
      </section>

      <section className="admin-group admin-group--sep">
        <span className="admin-group-head">Multiplicadores por rol</span>
        {multipliers.length === 0 ? (
          <p className="admin-empty">Ningún rol multiplica la XP.</p>
        ) : (
          <div className="admin-list">
            {multipliers.map((entry) => {
              const role = guildRoles.find((item) => item.id === entry.roleId);
              return (
                <div className="admin-row" key={entry.roleId}>
                  <button
                    className="admin-row-box admin-row-main"
                    onClick={() => openMultiplier(entry.roleId)}
                    title="Editar el multiplicador"
                    type="button"
                  >
                    <span className="admin-row-label xp-multiplier-value">
                      <b>×{entry.multiplier}</b>
                    </span>
                    {role ? (
                      <span
                        className={roleChipClass(role)}
                        style={roleChipStyle(role)}
                      >
                        <span className="role-chip-name">{role.name}</span>
                      </span>
                    ) : (
                      <span className="admin-row-none">Sin rol</span>
                    )}
                    {entry.nicknamePrefix ? (
                      <span
                        className="xp-rule-prefix"
                        title="Adorno del multiplicador (va después del de nivel)"
                      >
                        {entry.nicknamePrefix}
                      </span>
                    ) : null}
                    <span className="admin-row-spacer" />
                    <PencilSimple
                      aria-hidden="true"
                      className="admin-row-action"
                      weight="fill"
                    />
                  </button>
                  <button
                    aria-label="Quitar el multiplicador"
                    className="icon-button"
                    onClick={() => removeMultiplier(entry.roleId)}
                    title="Quitar el multiplicador"
                    type="button"
                  >
                    <Trash
                      aria-hidden="true"
                      className="icon-button-icon"
                      weight="fill"
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
        <button
          className="ghost-button small admin-add"
          onClick={addMultiplier}
          type="button"
        >
          <Plus weight="bold" aria-hidden="true" />
          Agregar multiplicador
        </button>
      </section>

      <section className="admin-group admin-group--sep">
        <span className="admin-group-head">Datos</span>
        <div className="admin-actions">
          <button
            className="ghost-button small"
            onClick={onExport}
            type="button"
          >
            <DownloadSimple aria-hidden="true" weight="fill" />
            Exportar XP
          </button>
          <button
            className="ghost-button small"
            onClick={onImport}
            type="button"
          >
            <UploadSimple aria-hidden="true" weight="fill" />
            Importar XP
          </button>
          <button
            className="ghost-button small"
            onClick={onSyncRoles}
            type="button"
          >
            <ArrowsClockwise aria-hidden="true" weight="fill" />
            Sincronizar roles con los niveles
          </button>
          <button
            className="ghost-button small danger"
            onClick={onResetAll}
            type="button"
          >
            <WarningCircle aria-hidden="true" weight="fill" />
            Resetear los niveles de todos
          </button>
        </div>
      </section>

      {dirty ? (
        <div className="admin-save">
          <button
            className="primary-button"
            disabled={savingAny}
            onClick={onSave}
            type="button"
          >
            {saving ? "Guardando…" : "Guardar configuración"}
          </button>
        </div>
      ) : null}

      {editing
        ? createPortal(
            <div
              className="modal-overlay"
              onClick={(event) => {
                if (event.target === event.currentTarget) {
                  closeEditor();
                }
              }}
              role="presentation"
            >
              <div
                aria-label={`Rol del nivel ${editing.level}`}
                aria-modal="true"
                className="modal xp-rule-modal"
                role="dialog"
              >
                <header className="modal-head">
                  <h4>
                    <PencilSimple weight="fill" aria-hidden="true" />
                    Nivel {editing.level}
                  </h4>
                  <button
                    aria-label="Cerrar"
                    className="icon-button"
                    onClick={closeEditor}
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
                  <Field label="Nivel">
                    <NumberInput
                      clampMin={0}
                      onChange={(level) => changeLevel(editing.level, level)}
                      value={editing.level}
                    />
                  </Field>
                  <Field label="Rol del nivel">
                    <select
                      className="select"
                      onChange={(event) =>
                        patchRule(editing.level, { roleId: event.target.value })
                      }
                      value={editing.roleId}
                    >
                      <option value="">Sin rol</option>
                      {guildRoles.map((role) => (
                        <option key={role.id} value={role.id}>
                          {role.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Adorno del nivel">
                    <input
                      maxLength={8}
                      onChange={(event) =>
                        patchRule(editing.level, {
                          nicknamePrefix: event.target.value,
                        })
                      }
                      placeholder="🔵"
                      type="text"
                      value={editing.nicknamePrefix ?? ""}
                    />
                  </Field>
                </div>

                <div className="xp-preview">
                  <span className="admin-group-head">Así se ve el nombre</span>
                  <span
                    className="xp-preview-name"
                    style={previewStyle}
                  >{`${roleName(editingRole)} ${editing.nicknamePrefix ?? ""}`.trim()}</span>
                </div>

                <div className="xp-inline-row">
                  <span className="admin-group-head">Al llegar al nivel</span>
                  <div className="xp-mode-toggle" role="group">
                    <button
                      className={editing.stacking !== "replace" ? "active" : ""}
                      onClick={() =>
                        patchRule(editing.level, { stacking: "stack" })
                      }
                      type="button"
                    >
                      Acumular
                    </button>
                    <button
                      className={editing.stacking === "replace" ? "active" : ""}
                      onClick={() =>
                        patchRule(editing.level, { stacking: "replace" })
                      }
                      type="button"
                    >
                      Reemplazar
                    </button>
                  </div>
                  <span className="xp-mode-hint">
                    {editing.stacking === "replace"
                      ? "Quita el rol de los niveles anteriores."
                      : "Suma el rol sin quitar los anteriores."}
                  </span>
                </div>

                <div className="xp-extras">
                  <div className="xp-extras-heads">
                    <button
                      aria-expanded={extrasView === "add"}
                      className={`xp-extras-head${extrasView === "add" ? " active" : ""}`}
                      onClick={() =>
                        setExtrasView(extrasView === "add" ? null : "add")
                      }
                      type="button"
                    >
                      <CaretDown aria-hidden="true" weight="bold" />
                      Roles que se dan
                      <span className="sub-card-count">
                        {editing.addRoleIds.length}
                      </span>
                    </button>
                    <button
                      aria-expanded={extrasView === "remove"}
                      className={`xp-extras-head${extrasView === "remove" ? " active" : ""}`}
                      onClick={() =>
                        setExtrasView(extrasView === "remove" ? null : "remove")
                      }
                      type="button"
                    >
                      <CaretDown aria-hidden="true" weight="bold" />
                      Roles que se quitan
                      <span className="sub-card-count">
                        {editing.removeRoleIds.length}
                      </span>
                    </button>
                  </div>
                  {extrasView ? (
                    <div className="xp-extras-body">
                      <div className="xp-role-search">
                        <MagnifyingGlass
                          aria-hidden="true"
                          className="rlb-search-icon"
                          weight="fill"
                        />
                        <input
                          aria-label="Buscar rol"
                          autoComplete="off"
                          onChange={(event) =>
                            setRoleSearch(event.target.value)
                          }
                          placeholder="Buscar rol…"
                          type="search"
                          value={roleSearch}
                        />
                      </div>
                      <div className="modal-role-list xp-role-options">
                        {extrasRoles.map((role) => {
                          const checked = extrasIds.includes(role.id);
                          return (
                            <label className="xp-role-option" key={role.id}>
                              <input
                                checked={checked}
                                onChange={(event) => {
                                  const nextIds = event.target.checked
                                    ? [...extrasIds, role.id]
                                    : extrasIds.filter((id) => id !== role.id);
                                  patchRule(
                                    editing.level,
                                    extrasView === "add"
                                      ? { addRoleIds: nextIds }
                                      : { removeRoleIds: nextIds },
                                  );
                                }}
                                type="checkbox"
                              />
                              <span
                                className={roleChipClass(role)}
                                style={roleChipStyle(role)}
                              >
                                <span className="role-chip-name">
                                  {role.name}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                        {extrasRoles.length === 0 ? (
                          <p className="admin-empty">Ningún rol coincide.</p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="xp-modal-actions">
                  <button
                    className="ghost-button small danger"
                    onClick={() => removeRule(editing.level)}
                    type="button"
                  >
                    <Trash aria-hidden="true" weight="fill" />
                    Borrar nivel
                  </button>
                  <button
                    className="primary-button"
                    onClick={closeEditor}
                    type="button"
                  >
                    Listo
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      {editingMultiplierEntry
        ? createPortal(
            <div
              className="modal-overlay"
              onClick={(event) => {
                if (event.target === event.currentTarget) {
                  closeEditor();
                }
              }}
              role="presentation"
            >
              <div
                aria-label="Multiplicador de XP"
                aria-modal="true"
                className="modal xp-rule-modal"
                role="dialog"
              >
                <header className="modal-head">
                  <h4>
                    <PencilSimple weight="fill" aria-hidden="true" />
                    Multiplicador
                  </h4>
                  <button
                    aria-label="Cerrar"
                    className="icon-button"
                    onClick={closeEditor}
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
                  <Field label="Rol">
                    <select
                      className="select"
                      onChange={(event) =>
                        changeMultiplierRole(
                          editingMultiplierEntry.roleId,
                          event.target.value,
                        )
                      }
                      value={editingMultiplierEntry.roleId}
                    >
                      <option value="">Sin rol</option>
                      {guildRoles.map((role) => (
                        <option key={role.id} value={role.id}>
                          {role.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Multiplicador (x)">
                    <NumberInput
                      clampMin={1}
                      onChange={(multiplier) =>
                        patchMultiplier(editingMultiplierEntry.roleId, {
                          multiplier,
                        })
                      }
                      step={0.5}
                      value={editingMultiplierEntry.multiplier}
                    />
                  </Field>
                  <Field label="Adorno del multiplicador">
                    <input
                      maxLength={8}
                      onChange={(event) =>
                        patchMultiplier(editingMultiplierEntry.roleId, {
                          nicknamePrefix: event.target.value,
                        })
                      }
                      placeholder="🔵"
                      type="text"
                      value={editingMultiplierEntry.nicknamePrefix ?? ""}
                    />
                  </Field>
                </div>

                <div className="xp-preview">
                  <span className="admin-group-head">Así se ve el nombre</span>
                  <span className="xp-preview-name">
                    {`${roleName(
                      guildRoles.find(
                        (role) => role.id === editingMultiplierEntry.roleId,
                      ),
                    )} ${editingMultiplierEntry.nicknamePrefix ?? ""}`.trim()}
                  </span>
                </div>

                <p className="admin-empty">
                  Los roles que tenga una persona se suman: ×2 con ×3 da ×5.
                </p>

                <div className="xp-modal-actions">
                  <button
                    className="ghost-button small danger"
                    onClick={() => {
                      removeMultiplier(editingMultiplierEntry.roleId);
                      closeEditor();
                    }}
                    type="button"
                  >
                    <Trash aria-hidden="true" weight="fill" />
                    Quitar multiplicador
                  </button>
                  <button
                    className="primary-button"
                    onClick={closeEditor}
                    type="button"
                  >
                    Listo
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
