# Panel Admin

El catálogo de etiquetas y el vocabulario visual que comparten todas las
secciones del panel.

Volver al [índice del API](../api.md).

## Etiquetas

1. `GET /guilds/:guildId/tags` — la lista ordenada por nombre. La **primera vez**
   que se pide con el catálogo vacío importa las etiquetas que ya están en uso
   (eventos, comunicados y fichas del roster, incluida la etiqueta única de los
   registros viejos) para no perder lo cargado antes de que existiera la pantalla.
   Después no vuelve a importar: si borrás una a mano, no reaparece.
2. `POST /guilds/:guildId/tags` — `{ label, color }`. El color se normaliza a
   `#rrggbb` y los nombres se comparan **sin mayúsculas** para los duplicados.
3. `PATCH /guilds/:guildId/tags/:tagId` — `{ label?, color? }`.
4. `DELETE /guilds/:guildId/tags/:tagId`.

**Las etiquetas que ya tiene un registro no se tocan al editar el catálogo.** Cada
evento, comunicado y ficha sigue guardando su propia copia `{ label, color }`: el
catálogo sólo decide qué se ofrece. Editar una etiqueta cambia los chips para lo
nuevo, no reescribe el historial; borrarla deja los registros viejos como estaban
(y el editor los sigue mostrando aparte, con su ✕, para poder sacarlos).

Los cuatro endpoints de escritura piden el módulo **`eventos`**, que es el que ya
tienen admin, officer y subofficer: así el permiso es "subofficer y arriba" sin
crear un módulo nuevo, que obligaría a reconfigurar los roles de todas las guilds
(`tierForModules` compara la lista de módulos exacta).

## Piezas compartidas del panel

Todas las páginas del panel se arman con el mismo vocabulario, así ninguna se ve
distinta de la otra (el editor de XP fue el primero en usarlo):

- `admin-group` — un bloque con rótulo y contenido. Dos grupos seguidos se
  separan con una línea: no hay cajas adentro de cajas (la página ya es un
  panel).
- `admin-group-head` — el rótulo chico en mayúsculas, con ícono opcional.
- `admin-list` / `admin-row` / `admin-row-box` — listas de filas compactas
  (44 px): la caja, el rótulo, el espaciador y los chips (`admin-row-tag`) los
  comparten los niveles del XP, los módulos, el registro de auditoría, el
  historial de eventos, las frases del loro y los catálogos del Mapeo. Lo que se
  abre (una fila con detalle) es un `button.admin-row-main` con el lápiz
  (`admin-row-action`) y los botones chicos al costado.
- `admin-sub` — sub-card plegable (grupos del Mapeo, tipos de evento, lista de
  roles): misma caja y mismas medidas que una fila.
- `admin-actions` — fila de botones chicos, y `admin-save` — la fila de guardado
  al pie de la sección (aparece solo si hay cambios, en todas las secciones
  igual).
- `modal-head` — la cabecera de las ventanas del panel (ícono + título y la cruz
  a la derecha). La comparten el editor de XP y el del loro.
- `form-grid--three` — variante de tres columnas para grupos de tres campos
  cortos (umbrales del watcher de Karuta), porque con dos columnas quedaba media
  fila vacía.
- `form-grid` estiliza **sólo sus etiquetas de campo** (`.form-grid > label`).
  Con el selector suelto también entraban los `<label>` anidados dentro de un
  campo —las opciones del multi-select de roles—, que heredaban `display: grid` y
  el tamaño de rótulo: la lista se veía como chips apilados en vez de filas
  checkbox + nombre. Lo mismo con `.form-grid > label > span`.
- **Checkbox: uno solo para toda la app** (`input[type="checkbox"]`): redondo de
  18 px, borde `--line-strong`, relleno `--accent` con el tilde en
  `--checkbox-mark` (oscuro en dark, blanco en light, porque el acento de cada
  tema tiene luminancia opuesta). Antes convivían tres looks —el nativo con
  `accent-color`, un cuadrado de 5 px en Permisos y otro más chico en el
  multi-select— y ninguno seguía el tema. Tres trampas: hay que resetear
  `padding: 0` (la regla `.select, input, textarea` le mete 11/12 y la caja no
  baja de 26×24), el tema claro pintaba `input { background }` y borraba el
  relleno (se excluye con `:not([type="checkbox"])`) y **no** se puede usar
  `opacity` en `:disabled`: los interruptores son un input invisible con
  `opacity: 0` y esa regla pesa más, así que el overlay asomaba encima del
  switch.
- **Input numérico: `NumberInput`, nunca `type="number"` con `value={number}`.**
  Un input controlado con el número tal cual no deja borrar: al quedar vacío el
  valor es `""`, `Number("")` da 0 y el padre vuelve a escribir 0, así que el
  cursor queda pegado a un cero ("0" → "025"). `NumberInput` guarda el texto en
  un estado local mientras el campo tiene foco y avisa el número sin pisar lo que
  se está escribiendo; al salir normaliza (vacío vuelve al valor anterior, salvo
  que el que lo usa pase `onEmpty` y decida otra cosa, como volver al default) y
  selecciona el contenido al entrar para que el primer tipeo reemplace.
- `role-multiselect` — multi-select de roles (roles vetados, rol cárcel). Usa el
  **mismo patrón que `EmojiSelect`**: el disparador es un `<button>` con la clase
  `.select` (mide igual que un select: 47 px, radio 14, padding 11/12 y el mismo
  texto) y la lista va por **portal** con `position: fixed` anclado al
  disparador. Antes era un `<details>` que crecía dentro del flujo: abrirlo
  empujaba todo el panel hacia abajo. Un `<button>` maqueta su contenido 2 px más
  bajo que un `<select>` nativo, así que el disparador lleva `min-height: 47px`
  para que ambos coincidan. Los `<label>` de las opciones quedan fuera de
  `.form-grid`, así que no heredan las reglas de campo. Cada opción reusa el chip
  compartido de rol (`role-chip`), que ya resuelve el brillo por tema; con el
  color inline el nombre quedaba lavado en tema claro. No cierra al elegir: es
  multi-selección.
- `admin-switch-field` — un campo cuyo control es un interruptor (`+ su chip de
  estado`), con el mismo padding vertical que los controles: el switch entra
  como un campo más y queda alineado con el select de al lado. Los encendidos
  **no** ocupan una fila estirada a lo ancho del panel (quedaban con ~900 px de
  aire en el medio).

Con eso quedaron migrados los dos últimos módulos: **Karuta** (watcher, canal y
los umbrales por print y por wishlist, en tres grupos) y **Karpindomo** (la
publicación del loro y la lista de frases). En los dos, el canal y su interruptor
comparten la primera fila del grupo, así que no hay cajas solas ocupando media
fila. Las frases dejaron de ser un textarea
siempre abierto: son filas compactas (texto, chip Activa/Pausada y los botones de
pausar y borrar) y el alta y la edición pasan por una ventana con el texto. Antes
no había forma de corregir una frase: había que borrarla y crearla de nuevo.

El editor de XP vive en `apps/web/src/XpSection.tsx` y no guarda nada por su
cuenta: recibe la config y devuelve los cambios al App, que es el que sabe si
quedó sucia (`dirty`) para ofrecer "Guardar configuración". Los roles por nivel
son una fila cada uno y todo el detalle se edita en una **ventana emergente**
(con la búsqueda de roles adentro), así el módulo no se vuelve una página larga
con ocho controles por regla.
Los colores de rol (chip y nombre con degradado) salen de
`apps/web/src/roles.ts`, compartidos con el perfil y el ranking: un rol se ve
igual en todos lados.

Las secciones del panel son: **Configuraciones**, **Mapeo**, **Roles**, **Módulos**,
**Permisos**, **XP**, **Karpindomo**, **Karuta**, **Plantillas** (el catálogo de
tipos de evento), **Eventos** (el historial de los que ya terminaron) y
**Registros** (auditoría). El nombre visible de las dos últimas cambió, pero las
claves siguen siendo `eventos` y `historial`: los enlaces `#/admin/eventos` y
`#/admin/historial` abren lo mismo de siempre.
