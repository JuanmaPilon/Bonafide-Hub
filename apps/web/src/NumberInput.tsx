import { useEffect, useRef, useState } from "react";

// Input numérico controlado que se puede VACIAR.
//
// Un `<input type="number" value={number}>` no deja borrar: al quedar vacío el
// valor es `""`, el `Number("")` da 0 y el padre vuelve a escribir 0, así que el
// cursor queda pegado a un cero y escribir "25" termina en "025" o en "0". Acá
// el texto vive en un estado local mientras el campo tiene el foco, y el número
// se avisa al padre sin pisar lo que la persona está escribiendo.
//
// Al salir del campo se normaliza: si quedó vacío o inválido vuelve al valor
// anterior (nunca se guarda "nada" en un contador), y si se pasó de rango se
// ajusta al mínimo/máximo.
export function NumberInput({
  className,
  clampMax,
  clampMin,
  onChange,
  onEmpty,
  placeholder,
  step,
  value,
}: {
  className?: string;
  clampMax?: number;
  clampMin?: number;
  onChange: (value: number) => void;
  // Se llama cuando el campo queda vacío al salir. Sin esto, vaciar restaura el
  // valor anterior; con esto, quien lo usa decide (p. ej. volver al default).
  onEmpty?: () => void;
  placeholder?: string;
  step?: number;
  value: number;
}) {
  const [text, setText] = useState(String(value));
  const editing = useRef(false);

  // Sólo se sincroniza desde el padre cuando NO se está escribiendo: si no, cada
  // tecla volvería a pintar el número ya normalizado y no se podría escribir
  // "1.5" (al tipear "1." el padre recibiría 1).
  useEffect(() => {
    if (!editing.current) {
      setText(String(value));
    }
  }, [value]);

  const parse = (raw: string): number | null => {
    const clean = raw.replace(",", ".").trim();
    if (clean === "") {
      return null;
    }
    const parsed = Number(clean);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const clamp = (next: number): number => {
    let result = next;
    if (clampMin !== undefined) {
      result = Math.max(clampMin, result);
    }
    if (clampMax !== undefined) {
      result = Math.min(clampMax, result);
    }
    return result;
  };

  return (
    <input
      className={className}
      inputMode={step === undefined ? "numeric" : "decimal"}
      onBlur={() => {
        editing.current = false;
        const parsed = parse(text);
        if (parsed === null) {
          if (onEmpty) {
            // Quien permite vaciar decide qué significa (volver al default).
            setText("");
            onEmpty();
          } else {
            setText(String(value));
          }
          return;
        }
        const next = clamp(parsed);
        setText(String(next));
        if (next !== value) {
          onChange(next);
        }
      }}
      onChange={(event) => {
        const raw = event.target.value;
        setText(raw);
        const parsed = parse(raw);
        if (parsed !== null) {
          onChange(clamp(parsed));
        }
      }}
      // Selecciona el contenido al entrar: el primer tipeo reemplaza el valor en
      // vez de insertarse al lado del 0.
      onFocus={(event) => {
        editing.current = true;
        event.target.select();
      }}
      placeholder={placeholder}
      step={step}
      type="number"
      value={text}
    />
  );
}
