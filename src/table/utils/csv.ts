import {
  csvDate,
  csvNumber,
  csvSeparators,
  csvText,
  joinCsv,
  type CsvSeparatorOptions,
} from '@/core/utils/csv'
import type { TableColumn } from '@/table/types/table'
import { cellValue } from './cells'
import { hasTextValue } from './richCells'

/** Opciones de `tableToCsv`. */
export interface TableCsvOptions extends CsvSeparatorOptions {
  /** Etiqueta BCP 47 del idioma: decide los separadores que no se fijen. @default 'es-ES' */
  locale?: string
}

/** Longitud de `aaaa-mm-dd`: una columna `'date'` se exporta sin la hora. */
const DAY_LENGTH = 10

/**
 * La tabla en CSV, con los datos en bruto para que una hoja de cálculo los
 * entienda: números sin separador de miles y con el decimal del idioma,
 * fechas como `aaaa-mm-dd hh:mm` y la unidad en la cabecera ("Caudal (m³/s)")
 * en vez de en cada celda. Los textos van escapados y protegidos contra
 * fórmulas. En español, `;` entre columnas y coma decimal.
 *
 * @param rows - Las filas que se exportan (normalmente, las filtradas y ordenadas).
 * @param columns - Las columnas que se exportan (normalmente, las visibles). Las de
 *   `cell: 'sparkline'` se saltan (una serie no cabe en una celda de hoja de cálculo),
 *   y las de acciones también (no tienen valor).
 * @param options - Idioma y separadores.
 * @returns El texto del CSV, con CRLF entre filas y sin BOM (lo añade `downloadCsv`).
 *
 * @example
 * ```ts
 * downloadCsv(tableToCsv(filteredRows.value, visibleColumns.value), 'estaciones')
 * ```
 */
export function tableToCsv<Row extends object>(
  rows: readonly Row[],
  allColumns: readonly TableColumn<Row>[],
  { locale = 'es-ES', ...separators }: TableCsvOptions = {},
): string {
  const { separator, decimal } = csvSeparators(locale, separators)
  const exported = allColumns.filter(hasTextValue)
  const header = exported.map((column) => csvText(headerLabel(column), separator))
  const body = rows.map((row) =>
    exported.map((column) => csvCell(cellValue(row, column), column, separator, decimal)),
  )
  return joinCsv([header, ...body], separator)
}

function headerLabel<Row extends object>(column: TableColumn<Row>): string {
  const format = column.format
  if (typeof format === 'object' && 'unit' in format) return `${column.label} (${format.unit})`
  return column.label
}

function csvCell<Row extends object>(
  value: unknown,
  column: TableColumn<Row>,
  separator: string,
  decimal: '.' | ',',
): string {
  if (value === null || value === undefined || value === '') return ''
  const format = column.format
  if (format === 'text') return csvText(String(value), separator)
  if (format === 'date') return csvDate(toTime(value)).slice(0, DAY_LENGTH)
  if (format === 'datetime' || (typeof format === 'object' && 'date' in format)) {
    return csvDate(toTime(value))
  }
  if (format !== undefined) return csvNumber(Number(value), decimal)
  if (typeof value === 'number') return csvNumber(value, decimal)
  if (value instanceof Date) return csvDate(value)
  return csvText(String(value), separator)
}

/** Instante de un valor de fecha (`Date`, milisegundos o texto ISO); `NaN` si no lo es. */
function toTime(value: unknown): number {
  if (value instanceof Date) return value.getTime()
  if (typeof value === 'number') return value
  return new Date(String(value)).getTime()
}
