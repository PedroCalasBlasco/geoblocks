import type { LocaleContext } from '@/core/composables/useLocale'
import { MISSING_VALUE } from '@/core/utils/format'
import type {
  TableAlign,
  TableColumn,
  TableColumnFormat,
  TableField,
  TableRowKey,
} from '@/table/types/table'
import type { TableCellSlotProps } from '@/table/types/TableProps'

/** Formateadores ligados al idioma que necesita una celda (los de `useLocale()`). */
export type CellFormatters = Pick<LocaleContext, 'formatNumber' | 'formatDate' | 'formatUnit'>

/**
 * Valor de una celda: `value(row)` si la columna lo define y, si no, la
 * propiedad `field` de la fila.
 *
 * @param row - La fila.
 * @param column - La columna.
 * @returns El valor sin formatear (`undefined` si la columna no dice de dónde sale).
 */
export function cellValue<Row extends object>(row: Row, column: TableColumn<Row>): unknown {
  if (column.value) return column.value(row)
  if (column.field === undefined) return undefined
  return readField(row, column.field)
}

/**
 * Lo que recibe el slot `#cell-<id>` de una celda: la fila, la columna y su
 * valor, crudo y ya formateado.
 *
 * @param row - La fila.
 * @param column - La columna.
 * @param formatters - Los formateadores de `useLocale()`.
 * @returns Las props del slot.
 */
export function cellSlotProps<Row extends object>(
  row: Row,
  column: TableColumn<Row>,
  formatters: CellFormatters,
): TableCellSlotProps<Row> {
  const value = cellValue(row, column)
  return { row, column, value, formatted: formatCell(value, column.format, formatters) }
}

/**
 * Clave de una fila según `rowKey` (una propiedad o una función).
 *
 * @param row - La fila.
 * @param rowKey - La prop `rowKey` de la tabla.
 * @returns La clave; si la propiedad no es texto ni número, su texto.
 */
export function rowKeyOf<Row extends object>(
  row: Row,
  rowKey: TableField<Row> | ((row: Row) => TableRowKey),
): TableRowKey {
  if (typeof rowKey === 'function') return rowKey(row)
  const key = readField(row, rowKey)
  return typeof key === 'number' || typeof key === 'string' ? key : String(key)
}

/**
 * Texto de una celda con el formato de su columna y el idioma activo. Un
 * valor ausente (`null`, `undefined`, texto vacío o fecha inválida) sale como "—".
 *
 * @param value - El valor de la celda.
 * @param format - El formato de la columna; sin él, se deduce del tipo del valor.
 * @param formatters - Los formateadores de `useLocale()`.
 * @returns El texto que se pinta.
 */
export function formatCell(
  value: unknown,
  format: TableColumnFormat | undefined,
  formatters: CellFormatters,
): string {
  if (value === null || value === undefined || value === '') return MISSING_VALUE
  if (format === undefined) return formatByType(value, formatters)
  if (format === 'text') return String(value)
  if (format === 'number') return formatters.formatNumber(toNumber(value))
  if (format === 'date' || format === 'datetime') {
    return formatters.formatDate(toDate(value), format)
  }
  if ('date' in format) return formatters.formatDate(toDate(value), format.date)
  const digits =
    format.decimals === undefined
      ? {}
      : { minimumFractionDigits: format.decimals, maximumFractionDigits: format.decimals }
  if ('unit' in format) return formatters.formatUnit(toNumber(value), format.unit, digits)
  return formatters.formatNumber(toNumber(value), digits)
}

/**
 * Alineación de una columna: la suya o, si no la declara, a la derecha los
 * números (formato numérico o con unidad) y a la izquierda el resto.
 *
 * @param column - La columna.
 * @returns `'start'`, `'center'` o `'end'`.
 */
export function columnAlign<Row extends object>(column: TableColumn<Row>): TableAlign {
  if (column.align) return column.align
  const format = column.format
  if (format === 'number') return 'end'
  if (typeof format === 'object' && !('date' in format)) return 'end'
  return 'start'
}

/**
 * Ancho de una columna en CSS: un número son px.
 *
 * @param width - El `width` de la columna.
 * @returns El valor CSS, o `undefined` si no tiene.
 */
export function columnWidth(width: number | string | undefined): string | undefined {
  return typeof width === 'number' ? `${width}px` : width
}

/** Lee una propiedad por su nombre; los tipos de `field` y `rowKey` ya la limitan a las de la fila. */
function readField(row: object, field: string): unknown {
  return (row as Record<string, unknown>)[field]
}

function formatByType(value: unknown, formatters: CellFormatters): string {
  if (typeof value === 'number') return formatters.formatNumber(value)
  if (value instanceof Date) return formatters.formatDate(value, 'datetime')
  return String(value)
}

function toNumber(value: unknown): number | null {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isNaN(number) ? null : number
}

function toDate(value: unknown): Date | number | null {
  if (value instanceof Date || typeof value === 'number') return value
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date
}
