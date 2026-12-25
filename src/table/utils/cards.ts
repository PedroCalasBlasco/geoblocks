import type { TableColumn, TableSort, TableSortDirection } from '@/table/types/table'
import { cellType } from './richCells'

/** Separador entre la columna y el sentido en la clave de un orden. */
const SORT_KEY_SEPARATOR = ':'
/** Clave del orden vacío ("sin ordenar") en el selector de las tarjetas. */
export const UNSORTED_KEY = ''

/** Qué pinta una tarjeta: el título, los campos en orden y sus acciones. */
export interface CardLayout<Row extends object> {
  /** Columna del título: la primera que no es de acciones. */
  title: TableColumn<Row> | undefined
  /** El resto, de más a menos importante. */
  fields: TableColumn<Row>[]
  /** Las columnas de acciones, en su orden: van al pie de la tarjeta. */
  actions: TableColumn<Row>[]
}

/**
 * Reparte las columnas en una tarjeta: la primera es el título y el resto
 * son sus campos, ordenados por `priority` (de menor a mayor). Las que no la
 * declaran van detrás, en el orden en que llegan; el orden es estable. Las
 * columnas de acciones no son ni título ni campo: van aparte, al pie.
 *
 * @param columns - Las columnas de la tabla, en orden.
 * @returns El título y los campos.
 *
 * @example
 * ```ts
 * cardLayout([{ id: 'nombre', ... }, { id: 'fecha', ... }, { id: 'caudal', priority: 1, ... }])
 * // { title: nombre, fields: [caudal, fecha], actions: [] }
 * ```
 */
export function cardLayout<Row extends object>(
  columns: readonly TableColumn<Row>[],
): CardLayout<Row> {
  const actions = columns.filter((column) => cellType(column) === 'actions')
  const [title, ...rest] = columns.filter((column) => cellType(column) !== 'actions')
  const fields = rest
    .map((column, index) => ({ column, index }))
    .sort((a, b) => rank(a.column) - rank(b.column) || a.index - b.index)
    .map(({ column }) => column)
  return { title, fields, actions }
}

/**
 * Clave de un orden para un selector: `'<columna>:<sentido>'`, o
 * `UNSORTED_KEY` sin orden.
 *
 * @param sort - El orden.
 * @returns Su clave.
 */
export function sortKey(sort: TableSort | null): string {
  return sort ? `${sort.column}${SORT_KEY_SEPARATOR}${sort.direction}` : UNSORTED_KEY
}

/**
 * Orden a partir de la clave de `sortKey`. El `id` de la columna puede
 * llevar el separador: el sentido es lo que va tras el último.
 *
 * @param key - La clave.
 * @returns El orden, o `null` si es `UNSORTED_KEY` o no es válida.
 */
export function sortFromKey(key: string): TableSort | null {
  const at = key.lastIndexOf(SORT_KEY_SEPARATOR)
  if (at <= 0) return null
  const direction = key.slice(at + 1)
  if (!isDirection(direction)) return null
  return { column: key.slice(0, at), direction }
}

function rank(column: { priority?: number }): number {
  return column.priority ?? Number.POSITIVE_INFINITY
}

function isDirection(value: string): value is TableSortDirection {
  return value === 'asc' || value === 'desc'
}
