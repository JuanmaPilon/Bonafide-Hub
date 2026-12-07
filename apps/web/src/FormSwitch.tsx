// Switch chico para los formularios: una fila con el interruptor y su rótulo,
// sin la caja grande de `.module-toggle` (pensada para paneles de configuración).
// Vive en su archivo porque lo usan el panel y el editor de XP.
export function FormSwitch({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      className={`form-switch${checked ? " checked" : ""}${disabled ? " disabled" : ""}`}
    >
      <span className="module-switch">
        <input
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          type="checkbox"
        />
        <span aria-hidden="true" className="module-switch-track">
          <span className="module-switch-thumb" />
        </span>
      </span>
      <span className="form-switch-label">{label}</span>
    </label>
  );
}
