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
   * @default true
   */
  searchable?: boolean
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
