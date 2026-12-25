import type { TableColumn, TableSort } from '@/table/types/table'
import { ALERT_LEVELS, isAlertLevel } from '@/core/utils/alert'
import { cellValue } from './cells'

/** Opciones de `sortRows`. */
export interface SortRowsOptions {
  /** Etiqueta BCP 47 para comparar textos como en ese idioma (acentos, ñ...). @default 'es-ES' */
  locale?: string
}

/**
 * Ordena las filas por una columna, sin tocar el array original. Compara
 * números como números, fechas por su instante y textos con `Intl.Collator`
 * del idioma ("Ávila" junto a "Avilés", y "10" después de "9"). Los valores
 * ausentes van siempre al final, en los dos sentidos. Es estable: las filas
 * iguales mantienen su orden.
 *
 * @param rows - Las filas.
 * @param columns - Las columnas (de ellas sale el valor de la columna del orden).
 * @param sort - El orden; `null`, o una columna que no existe, las devuelve como están.
 * @param options - El idioma de los textos.
 * @returns Un array nuevo con las filas ordenadas.
 *
 * @example
 * ```ts
 * sortRows(estaciones, columns, { column: 'caudal', direction: 'desc' })
 * ```
 */
export function sortRows<Row extends object>(
  rows: readonly Row[],
  columns: readonly TableColumn<Row>[],
  sort: TableSort | null,
  { locale = 'es-ES' }: SortRowsOptions = {},
): Row[] {
  const column = sort ? columns.find((candidate) => candidate.id === sort.column) : undefined
  if (!sort || !column) return [...rows]
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
  const sign = sort.direction === 'asc' ? 1 : -1
  const isAlert = column.cell === 'alert'
  const keyed = rows.map((row) => ({ row, value: comparable(cellValue(row, column), isAlert) }))
  keyed.sort((a, b) => {
    if (a.value === null || b.value === null) return nullsLast(a.value, b.value)
    return sign * compareValues(a.value, b.value, collator)
  })
  return keyed.map(({ row }) => row)
}

/**
 * Orden siguiente al pulsar la cabecera de una columna: ascendente, luego
 * descendente y luego sin orden. Pulsar otra columna empieza en ascendente.
 *
 * @param current - El orden actual.
 * @param column - El `id` de la columna pulsada.
 * @returns El nuevo orden, o `null` para quitarlo.
 */
export function nextSort(current: TableSort | null, column: string): TableSort | null {
  if (current?.column !== column) return { column, direction: 'asc' }
  return current.direction === 'asc' ? { column, direction: 'desc' } : null
}

/** Valor con el que se compara: número, texto o `null` si falta. */
type Comparable = number | string | null

/** Valor con el que se compara; un nivel de aviso (con `cell: 'alert'`), por su gravedad. */
function comparable(value: unknown, isAlert: boolean): Comparable {
  if (value === null || value === undefined || value === '') return null
  if (isAlert && isAlertLevel(value)) return ALERT_LEVELS.indexOf(value)
  if (typeof value === 'number') return Number.isNaN(value) ? null : value
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.getTime()
  if (typeof value === 'boolean') return value ? 1 : 0
  return String(value)
}

function compareValues(a: number | string, b: number | string, collator: Intl.Collator): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return collator.compare(String(a), String(b))
}

function nullsLast(a: Comparable, b: Comparable): number {
  if (a === null && b === null) return 0
  return a === null ? 1 : -1
}
