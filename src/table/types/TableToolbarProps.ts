import type { TableColumn, TableFilterOption, TableFilters } from './table'

/**
 * Props de `GBTableToolbar`: la barra sobre una tabla, controlada. Tiene la
 * búsqueda, un filtro por cada columna con `filter: 'select'`, el recuento de
 * filas, el botón de quitar filtros, el menú de columnas visibles y el de
 * exportar.
 *
 * @example
 * ```vue
 * <GBTableToolbar
 *   v-model:search="search"
 *   v-model:filters="filters"
 *   v-model:hidden-columns="hiddenColumns"
 *   :columns="columns"
 *   :filter-options="filterOptions"
 *   :total="total"
 *   exportable
 *   @export="exportar"
 * />
 * ```
 */
export interface TableToolbarProps<Row extends object> {
  /** Todas las columnas de la tabla, también las ocultas (salen en el menú de columnas). */
  columns: readonly TableColumn<Row>[]
  /**
   * Texto de búsqueda (`v-model:search`).
   * @default ''
   */
  search?: string
  /**
   * Filtros activos (`v-model:filters`): por `id` de columna, los valores elegidos.
   * @default {}
   */
  filters?: TableFilters
  /**
   * Opciones de cada filtro, por `id` de columna (las calcula `useTableState`,
   * o el servidor). Una columna con `filter: 'select'` sin opciones no muestra filtro.
   * @default {}
   */
  filterOptions?: Record<string, readonly TableFilterOption[]>
  /**
   * Columnas ocultas, por `id` (`v-model:hidden-columns`).
   * @default []
   */
  hiddenColumns?: readonly string[]
  /** Filas que pasan la búsqueda y los filtros: se muestra y se anuncia ("12 filas"). Sin él, no sale. */
  total?: number
  /**
   * Muestra la búsqueda.
   * @default true
   */
  searchable?: boolean
  /**
   * Muestra el menú para mostrar u ocultar columnas (si hay más de una).
   * @default true
   */
  columnToggle?: boolean
  /**
   * Muestra el botón de exportar, que emite `export` (el proyecto genera el CSV,
   * p. ej. con `tableToCsv` y `downloadCsv`).
   * @default false
   */
  exportable?: boolean
  /** Deshabilita los controles (p. ej. mientras carga). */
  disabled?: boolean
  /**
   * Tema. Si se omite, hereda el de `provideTheme` y, si no hay ninguno, oscuro.
   */
  theme?: 'light' | 'dark'
}

/** Eventos de `GBTableToolbar`. */
export interface TableToolbarEmits {
  /** Nuevo texto de búsqueda (para `v-model:search`). */
  'update:search': [search: string]
  /** Nuevos filtros (para `v-model:filters`). Sin valores en una columna, la quita. */
  'update:filters': [filters: TableFilters]
  /** Nuevas columnas ocultas (para `v-model:hidden-columns`). */
  'update:hiddenColumns': [hiddenColumns: string[]]
  /** Se pulsó exportar. */
  export: []
}
