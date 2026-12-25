import type { IconValue } from '@/core/types/icon'
import type { AlertLevel } from '@/core/types/theme'
import type { DateFormat, MeasureUnit } from '@/core/utils/format'

/** Clave de una propiedad de la fila que se puede leer como columna (`field`). */
export type TableField<Row> = Extract<keyof Row, string>

/** Identificador estable de una fila: lo que da `rowKey`. */
export type TableRowKey = string | number

/** Alineación del contenido de una columna. */
export type TableAlign = 'start' | 'center' | 'end'

/**
 * Qué es el valor de una columna, para formatearlo con el idioma activo:
 * - `'text'`: tal cual;
 * - `'number'`: con los separadores del idioma;
 * - `'date'` / `'datetime'`: fecha, o fecha y hora (el valor puede ser
 *   `Date`, milisegundos o un texto ISO);
 * - `{ unit, decimals? }`: magnitud con su unidad ("12,4 m³/s");
 * - `{ decimals }`: número con esos decimales fijos;
 * - `{ date }`: fecha con un preset, opciones de Intl o un patrón de date-fns.
 */
export type TableColumnFormat =
  | 'text'
  | 'number'
  | 'date'
  | 'datetime'
  | { unit: MeasureUnit | (string & {}); decimals?: number }
  | { decimals: number }
  | { date: DateFormat }

/**
 * Columna de `GBTable`: declara qué es el dato (de dónde sale y su formato),
 * no cómo se pinta. Para pintar algo propio, el slot `#cell-<id>`.
 *
 * @example
 * ```ts
 * const columns: TableColumn<Estacion>[] = [
 *   { id: 'nombre', label: 'Estación', field: 'nombre', sortable: true },
 *   { id: 'caudal', label: 'Caudal', field: 'caudal', format: { unit: 'm³/s' }, sortable: true },
 *   { id: 'fecha', label: 'Actualizado', value: (e) => e.lectura.fecha, format: 'datetime' },
 * ]
 * ```
 */
export interface TableColumn<Row extends object = object> {
  /** Identificador único de la columna: el del orden (`TableSort`) y el del slot `#cell-<id>`. */
  id: string
  /** Texto de la cabecera. */
  label: string
  /** Propiedad de la fila que se muestra. Sin ella, `value`. */
  field?: TableField<Row>
  /** Valor calculado a partir de la fila (tiene prioridad sobre `field`). */
  value?(row: Row): unknown
  /**
   * Cómo se pinta la celda: texto (por defecto), una píldora, un nivel de
   * aviso, una barra, un sparkline, un enlace o botones de acción. Ver `TableCell`.
   */
  cell?: TableCell<Row>
  /**
   * Formato del valor. Sin él, los números salen con los separadores del
   * idioma, las fechas como fecha y hora, y el resto tal cual.
   */
  format?: TableColumnFormat
  /**
   * Alineación. Sin ella, los números (y las magnitudes) a la derecha y el
   * resto a la izquierda, según el sentido de escritura.
   */
  align?: TableAlign
  /** Ancho de la columna: un número son px; un string se usa tal cual (`'20%'`, `'12rem'`). */
  width?: number | string
  /** La cabecera ordena la tabla al pulsarla (ascendente, descendente y sin orden). */
  sortable?: boolean
  /**
   * Fija la columna a un lado al hacer scroll horizontal. Si ninguna columna
   * lo declara, la primera queda fija al inicio; `false` en la primera lo evita.
   */
  pinned?: TablePinSide | false
  /** Se puede cambiar su ancho. Sin él, lo que diga la prop `resizable` de la tabla. */
  resizable?: boolean
  /** Ancho mínimo al redimensionar, en px. @default 64 */
  minWidth?: number
  /**
   * Importancia en el modo tarjetas (`cardsBelow`): ordena los campos de cada
   * tarjeta, de menor a mayor; los que no la declaran van detrás, en su
   * orden. La primera columna siempre es el título de la tarjeta.
   */
  priority?: number
  /**
   * Filtro de la columna en `GBTableToolbar`: `'select'` ofrece sus valores
   * distintos (para categorías: cuenca, estado, provincia...).
   */
  filter?: TableFilterType
  /**
   * La búsqueda de la barra mira esta columna (su texto ya formateado).
   * @default true (false con `cell: 'sparkline'` y con acciones)
   */
  searchable?: boolean
}

/**
 * Cómo se pinta una celda. El valor sigue saliendo de `field` o `value`, y
 * el formato de `format`; el orden, la búsqueda y el CSV no cambian, salvo
 * donde se dice:
 * - `'text'`: el valor formateado (por defecto);
 * - `'badge'`: el valor formateado en una píldora neutra (estado, tipo, categoría);
 * - `'alert'`: el valor es un nivel de aviso (`AlertLevel`) y sale su nombre
 *   en la píldora de su color; ordena por gravedad. Con `{ type: 'alert', level }`,
 *   el valor formateado en la píldora del nivel que diga `level(row)`;
 * - `'bar'`: el valor formateado junto a una barra (ver `TableBarCell`);
 * - `'sparkline'`: el valor es una serie (`(number | null)[]`) y sale como
 *   `GBSparkline` (ver `TableSparklineCell`). No entra en la búsqueda ni en el CSV;
 * - `'link'`: el valor es una URL y sale como enlace. Con `{ type: 'link', href }`,
 *   el valor formateado enlazado a `href(row)`;
 * - `{ type: 'actions', actions }`: botones que actúan sobre la fila (ver
 *   `TableActionsCell`). La columna no tiene valor: no entra en la búsqueda
 *   ni en el CSV, y no se ordena.
 *
 * @example
 * ```ts
 * { id: 'estado', label: 'Aviso', field: 'nivel', cell: 'alert', sortable: true }
 * { id: 'caudal', label: 'Caudal', field: 'caudal', format: { unit: 'm³/s' },
 *   cell: { type: 'alert', level: (e) => e.nivel } }
 * { id: 'llenado', label: 'Llenado', field: 'llenado', format: { unit: '%' },
 *   cell: { type: 'bar', max: 100 } }
 * { id: 'serie', label: 'Últimas 24 h', field: 'serie', cell: 'sparkline' }
 * { id: 'acciones', label: 'Acciones',
 *   cell: { type: 'actions', actions: [{ id: 'centrar', label: 'Centrar', icon: mdiCrosshairsGps }] } }
 * ```
 */
export type TableCell<Row extends object = object> =
  | Exclude<TableCellType, 'actions'>
  | TableAlertCell<Row>
  | TableBarCell
  | TableSparklineCell
  | TableLinkCell<Row>
  | TableActionsCell<Row>

/** Nombre de cada tipo de celda. `'actions'` solo existe con sus opciones (`TableActionsCell`). */
export type TableCellType = 'text' | 'badge' | 'alert' | 'bar' | 'sparkline' | 'link' | 'actions'

/** Celda de aviso: el valor formateado, en la píldora del nivel de la fila. */
export interface TableAlertCell<Row extends object = object> {
  type: 'alert'
  /** Nivel de la fila (p. ej. el de su caudal); sin nivel, texto normal. */
  level: (row: Row) => AlertLevel | null | undefined
}

/**
 * Celda de barra: el valor formateado y una barra de su magnitud, con el
 * color secuencial de los datos (`--gb-data-seq-*`). La escala va de `min` a
 * `max`; por defecto, de 0 (o el mínimo de la columna, si es negativo) al
 * máximo de la columna en las filas que recibe la tabla.
 */
export interface TableBarCell {
  type: 'bar'
  /** Inicio de la escala. */
  min?: number
  /** Fin de la escala. */
  max?: number
}

/** Celda de sparkline: la serie de la fila como `GBSparkline`. */
export interface TableSparklineCell {
  type: 'sparkline'
  /**
   * Escala vertical: `'row'`, la de cada serie (se ve su forma); `'column'`,
   * la misma para todas (se comparan entre filas). `min`/`max` la fijan.
   * @default 'row'
   */
  scale?: 'row' | 'column'
  /** Mínimo fijo de la escala. */
  min?: number
  /** Máximo fijo de la escala. */
  max?: number
  /** Color CSS de la línea. Por defecto, `--gb-data-cat-1`. */
  color?: string
  /** Rellena el área bajo la línea. @default false */
  area?: boolean
}

/** Celda de enlace: el valor formateado, enlazado a `href(row)`. */
export interface TableLinkCell<Row extends object = object> {
  type: 'link'
  /** Dirección del enlace; sin ella, texto normal. */
  href: (row: Row) => string | null | undefined
  /** Se abre en otra pestaña (`target="_blank"`, y se anuncia). @default false */
  external?: boolean
}

/**
 * Celda de acciones: un botón por acción, que hace emitir a la tabla
 * `row-action` con el `id` de la acción y la fila. Pulsar un botón no pulsa
 * ni selecciona la fila. Con teclado, la celda es una parada más de la
 * tabla, y las flechas izquierda y derecha pasan de un botón a otro.
 */
export interface TableActionsCell<Row extends object = object> {
  type: 'actions'
  /** Las acciones, en el orden en que salen. */
  actions: readonly TableRowAction<Row>[]
}

/**
 * Una acción de la celda de acciones. Con icono, sale un botón solo con el
 * icono y `label` es su nombre accesible y su tooltip; sin icono, un botón
 * con el texto.
 *
 * @example
 * ```ts
 * { id: 'borrar', label: 'Borrar estación', icon: mdiDelete, disabled: (e) => e.bloqueada }
 * ```
 */
export interface TableRowAction<Row extends object = object> {
  /** Identificador: lo que llega en `row-action`. */
  id: string
  /** Texto del botón, o su nombre accesible si tiene icono. */
  label: string
  /** Icono: trazado SVG (`@mdi/js`), componente o nombre (ver `IconValue`). */
  icon?: IconValue
  /** La acción no está disponible para esta fila (el botón sale desactivado). */
  disabled?: (row: Row) => boolean
  /** La acción no se ofrece para esta fila (el botón no sale). */
  hidden?: (row: Row) => boolean
}

/** Tipo de filtro de una columna: por ahora, elegir entre sus valores. */
export type TableFilterType = 'select'

/**
 * Filtros activos: por `id` de columna, los valores elegidos (la clave de
 * cada opción de `TableFilterOption`). Una fila pasa si su valor está entre
 * los elegidos en todas las columnas filtradas.
 */
export type TableFilters = Record<string, readonly string[]>

/** Opción de un filtro `'select'`: un valor distinto de la columna. */
export interface TableFilterOption {
  /** Clave del valor (el valor en texto; `''` si falta): lo que se guarda en `TableFilters`. */
  value: string
  /** Texto visible: el valor con el formato de la columna. */
  label: string
  /** Filas con ese valor entre las que dejan pasar la búsqueda y el resto de filtros. */
  count: number
}

/** Lado en que queda fija una columna: el inicio o el final de la fila (según el sentido de escritura). */
export type TablePinSide = 'start' | 'end'

/** Sentido del orden. */
export type TableSortDirection = 'asc' | 'desc'

/** Orden de la tabla: una columna y su sentido. */
export interface TableSort {
  /** `id` de la columna. */
  column: string
  /** Sentido. */
  direction: TableSortDirection
}

/**
 * Qué filas se pueden seleccionar: ninguna, una (al pulsar la fila) o varias
 * (con una casilla en cada fila y otra en la cabecera para todas).
 */
export type TableSelectionMode = 'none' | 'single' | 'multiple'

/** Densidad de las filas: holgada o compacta (más filas a la vista). */
export type TableDensity = 'comfortable' | 'compact'
