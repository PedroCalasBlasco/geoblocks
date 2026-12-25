import type {
  TableBarCell,
  TableCellType,
  TableColumn,
  TableSparklineCell,
} from '@/table/types/table'
import { cellValue } from './cells'

/** Tipos de celda que no pintan un texto: una serie o botones. */
const NON_TEXT_CELLS: readonly TableCellType[] = ['sparkline', 'actions']

/** Esquemas que puede llevar un enlace de una celda; el resto (`javascript:`...) no se enlaza. */
const SAFE_SCHEMES = ['http:', 'https:', 'mailto:', 'tel:']
/** Esquema al principio de una URL (`https:`, `javascript:`...). */
const SCHEME_RE = /^[a-z][a-z\d+.-]*:/i

/** Mínimo y máximo de los valores de una columna. */
export interface ColumnExtent {
  min: number
  max: number
}

/** Escala de una celda: de `min` a `max` (los que falten, los de cada serie). */
export interface CellScale {
  min?: number
  max?: number
}

/**
 * Tipo de celda de una columna, con o sin opciones.
 *
 * @param column - La columna.
 * @returns El nombre del tipo; `'text'` si no lo declara.
 */
export function cellType<Row extends object>(column: TableColumn<Row>): TableCellType {
  const cell = column.cell
  if (cell === undefined) return 'text'
  return typeof cell === 'string' ? cell : cell.type
}

/**
 * La columna pinta algo más que texto (una píldora, una barra...): la
 * pinta `GBTableCell`. El texto va en línea, sin un componente por celda.
 *
 * @param column - La columna.
 * @returns `true` si su `cell` no es `'text'`.
 */
export function isRichCell<Row extends object>(column: TableColumn<Row>): boolean {
  return cellType(column) !== 'text'
}

/**
 * La celda de la columna es un texto que se puede buscar o exportar: no lo
 * son un sparkline (una serie) ni las acciones (no tienen valor).
 *
 * @param column - La columna.
 * @returns `true` salvo con `'sparkline'` o `'actions'`.
 */
export function hasTextValue<Row extends object>(column: TableColumn<Row>): boolean {
  return !NON_TEXT_CELLS.includes(cellType(column))
}

/**
 * El valor es una serie para un sparkline: un array de números o `null`.
 *
 * @param value - El valor de la celda.
 * @returns `true` si es una serie.
 */
export function isSeries(value: unknown): value is (number | null)[] {
  return Array.isArray(value) && value.every((item) => item === null || typeof item === 'number')
}

/**
 * Mínimo y máximo de las columnas que escalan con sus datos: las barras sin
 * `min` y `max` fijos y los sparklines con `scale: 'column'`. Para el resto
 * no hace falta recorrer las filas.
 *
 * @param rows - Las filas de la tabla.
 * @param columns - Las columnas.
 * @returns Por `id` de columna, su extensión; sin entrada si no tiene valores.
 */
export function columnExtents<Row extends object>(
  rows: readonly Row[],
  columns: readonly TableColumn<Row>[],
): Record<string, ColumnExtent> {
  const extents: Record<string, ColumnExtent> = {}
  for (const column of columns) {
    if (!needsExtent(column)) continue
    const extent = extentOf(rows.flatMap((row) => numbersOf(cellValue(row, column))))
    if (extent) extents[column.id] = extent
  }
  return extents
}

/**
 * Escala de una barra: lo que fije la celda y, si no, de 0 (o el mínimo de
 * la columna, si es negativo) al máximo de la columna.
 *
 * @param cell - Las opciones de la celda (`{}` con `cell: 'bar'`).
 * @param extent - La extensión de la columna, si se calculó.
 * @returns La escala, con los dos extremos.
 */
export function barScale(
  cell: Omit<TableBarCell, 'type'>,
  extent: ColumnExtent | undefined,
): Required<CellScale> {
  return {
    min: cell.min ?? Math.min(0, extent?.min ?? 0),
    max: cell.max ?? extent?.max ?? 0,
  }
}

/**
 * Parte de la barra que llena un valor, entre 0 y 1.
 *
 * @param value - El valor.
 * @param scale - La escala de la barra.
 * @returns La fracción; 0 si la escala está vacía.
 */
export function barFraction(value: number, scale: Required<CellScale>): number {
  const span = scale.max - scale.min
  if (span <= 0) return 0
  return Math.min(Math.max((value - scale.min) / span, 0), 1)
}

/**
 * Escala de un sparkline: con `scale: 'column'`, la de la columna (lo que no
 * fije la celda); con `'row'`, solo lo que fije la celda.
 *
 * @param cell - Las opciones de la celda (`{}` con `cell: 'sparkline'`).
 * @param extent - La extensión de la columna, si se calculó.
 * @returns La escala; un extremo sin valor es el de cada serie.
 */
export function sparklineScale(
  cell: Omit<TableSparklineCell, 'type'>,
  extent: ColumnExtent | undefined,
): CellScale {
  if (cell.scale !== 'column') return { min: cell.min, max: cell.max }
  return { min: cell.min ?? extent?.min, max: cell.max ?? extent?.max }
}

/**
 * Dirección que se puede poner en un enlace: las relativas y las de
 * `http(s)`, `mailto` y `tel`. Una URL de los datos con otro esquema
 * (`javascript:`, `data:`) no se enlaza.
 *
 * @param value - La dirección.
 * @returns La dirección, o `null` si no es texto o su esquema no es seguro.
 */
export function safeHref(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const url = value.trim()
  if (!url) return null
  const scheme = SCHEME_RE.exec(url)?.[0].toLowerCase()
  return scheme === undefined || SAFE_SCHEMES.includes(scheme) ? url : null
}

function needsExtent<Row extends object>(column: TableColumn<Row>): boolean {
  const cell = column.cell
  if (cell === 'bar') return true
  if (typeof cell !== 'object') return false
  if (cell.type === 'bar') return cell.min === undefined || cell.max === undefined
  return cell.type === 'sparkline' && cell.scale === 'column'
}

function numbersOf(value: unknown): number[] {
  const values = Array.isArray(value) ? value : [value]
  return values.filter((item): item is number => typeof item === 'number' && Number.isFinite(item))
}

function extentOf(values: number[]): ColumnExtent | undefined {
  if (values.length === 0) return undefined
  // Un bucle y no Math.min(...values): una columna puede tener miles de valores.
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  for (const value of values) {
    min = Math.min(min, value)
    max = Math.max(max, value)
  }
  return { min, max }
}
