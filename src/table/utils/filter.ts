import type { TableColumn, TableFilterOption, TableFilters } from '@/table/types/table'
import { cellValue, formatCell, type CellFormatters } from './cells'
import { hasTextValue } from './richCells'

/** Opciones de `filterRows`. */
export interface FilterRowsOptions {
  /** Texto de búsqueda: cada palabra tiene que aparecer en alguna columna buscable. */
  search?: string
  /** Filtros por columna. */
  filters?: TableFilters
  /** Formateadores del idioma: se busca en el texto que se ve en la celda. */
  formatters: CellFormatters
}

/** Opciones de `filterOptions`. */
export interface FilterOptionsOptions {
  /** Formateadores del idioma, para el texto de cada opción. */
  formatters: CellFormatters
  /** Etiqueta BCP 47 para ordenar las opciones como en ese idioma. @default 'es-ES' */
  locale?: string
}

/**
 * Texto para comparar sin distinguir mayúsculas ni acentos ("Jalón" = "jalon").
 *
 * @param text - El texto.
 * @returns El texto en minúsculas y sin diacríticos.
 */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase()
}

/**
 * Clave de filtro de un valor: el valor en texto (una fecha, en ISO), o `''`
 * si falta. No depende del idioma, así que los filtros guardados siguen
 * valiendo al cambiarlo.
 *
 * @param value - El valor de la celda.
 * @returns La clave.
 */
export function filterKey(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString()
  return String(value)
}

/**
 * Filtra las filas por la búsqueda y por los filtros de columna, sin tocar
 * el array original ni su orden. La búsqueda mira el texto formateado de las
 * columnas con `searchable` distinto de `false`, sin distinguir mayúsculas ni
 * acentos, y exige todas sus palabras. Un filtro sin valores elegidos, o de
 * una columna que no está, no filtra.
 *
 * @param rows - Las filas.
 * @param columns - Las columnas donde se busca y filtra (normalmente, las visibles).
 * @param options - Búsqueda, filtros y formateadores.
 * @returns Un array nuevo con las filas que pasan.
 *
 * @example
 * ```ts
 * filterRows(estaciones, columns, { search: 'ebro', filters: { estado: ['alerta'] }, formatters })
 * ```
 */
export function filterRows<Row extends object>(
  rows: readonly Row[],
  columns: readonly TableColumn<Row>[],
  { search = '', filters = {}, formatters }: FilterRowsOptions,
): Row[] {
  const words = normalizeSearch(search).split(/\s+/).filter(Boolean)
  // Un sparkline (una serie) o unas acciones no son un texto: no se buscan salvo que se pida.
  const searchable = columns.filter((column) => column.searchable ?? hasTextValue(column))
  const active = columns
    .filter((column) => (filters[column.id]?.length ?? 0) > 0)
    .map((column) => ({ column, keys: new Set(filters[column.id]) }))
  if (!words.length && !active.length) return [...rows]

  return rows.filter((row) => {
    const isFiltered = active.every(({ column, keys }) =>
      keys.has(filterKey(cellValue(row, column))),
    )
    if (!isFiltered || !words.length) return isFiltered
    const text = searchable
      .map((column) =>
        normalizeSearch(formatCell(cellValue(row, column), column.format, formatters)),
      )
      .join('\n')
    return words.every((word) => text.includes(word))
  })
}

/**
 * Valores distintos de una columna, para su filtro `'select'`: cada uno con
 * su texto formateado y cuántas filas lo tienen, ordenados por el texto (el
 * valor ausente, "—", al final).
 *
 * @param rows - Las filas sobre las que se cuenta.
 * @param column - La columna.
 * @param options - Formateadores e idioma.
 * @returns Las opciones del filtro.
 */
export function filterOptions<Row extends object>(
  rows: readonly Row[],
  column: TableColumn<Row>,
  { formatters, locale = 'es-ES' }: FilterOptionsOptions,
): TableFilterOption[] {
  const options = new Map<string, TableFilterOption>()
  for (const row of rows) {
    const value = cellValue(row, column)
    const key = filterKey(value)
    const option = options.get(key)
    if (option) option.count++
    else
      options.set(key, {
        value: key,
        label: formatCell(value, column.format, formatters),
        count: 1,
      })
  }
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
  return [...options.values()].sort((a, b) => {
    if (a.value === '' || b.value === '') return Number(a.value === '') - Number(b.value === '')
    return collator.compare(a.label, b.label)
  })
}
