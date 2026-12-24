import {
  computed,
  ref,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { CsvSeparatorOptions } from '@/core/utils/csv'
import type { TableColumn, TableFilterOption, TableFilters, TableSort } from '@/table/types/table'
import { filterOptions as optionsOf, filterRows } from '@/table/utils/filter'
import { tableToCsv } from '@/table/utils/csv'
import { clampPage, paginate } from '@/table/utils/paginate'
import { sortRows } from '@/table/utils/sort'

/** Opciones de `useTableState`. */
export interface TableStateOptions<Row extends object> {
  /** Las columnas de la tabla (de ellas salen los valores por los que se ordena, busca y filtra). */
  columns: MaybeRefOrGetter<readonly TableColumn<Row>[]>
  /** Orden inicial. @default null */
  sort?: TableSort | null
  /** Búsqueda inicial. @default '' */
  search?: string
  /** Filtros iniciales. @default {} */
  filters?: TableFilters
  /** Columnas ocultas al empezar (sus `id`). @default [] */
  hiddenColumns?: readonly string[]
  /** Filas por página. Sin él, no se pagina: `rows` las trae todas. */
  pageSize?: number
  /** Anchos iniciales de las columnas, en px, por `id`. @default {} */
  columnWidths?: Record<string, number>
}

/** Estado de una tabla resuelta en el cliente. */
export interface TableState<Row extends object> {
  /** Las filas de la página actual, filtradas y ordenadas: para la prop `rows` de `GBTable`. */
  rows: ComputedRef<Row[]>
  /** Todas las filas que pasan la búsqueda y los filtros, ordenadas (sin paginar): para exportar. */
  filteredRows: ComputedRef<Row[]>
  /** Cuántas filas pasan la búsqueda y los filtros: el `total` de `GBTablePagination`. */
  total: ComputedRef<number>
  /** El orden: para `v-model:sort`. */
  sort: Ref<TableSort | null>
  /** La búsqueda: para `v-model:search` de `GBTableToolbar`. */
  search: Ref<string>
  /** Los filtros: para `v-model:filters` de `GBTableToolbar`. */
  filters: Ref<TableFilters>
  /** Opciones de cada columna con `filter: 'select'`, contadas con el resto de filtros aplicados. */
  filterOptions: ComputedRef<Record<string, TableFilterOption[]>>
  /**
   * Columnas ocultas: para `v-model:hidden-columns` de `GBTableToolbar`. La
   * búsqueda y los filtros no miran las ocultas (su filtro tampoco se ve en la barra).
   */
  hiddenColumns: Ref<string[]>
  /** Anchos de las columnas redimensionadas: para `v-model:column-widths` de `GBTable`. */
  columnWidths: Ref<Record<string, number>>
  /** Las columnas sin las ocultas: para la prop `columns` de `GBTable`. */
  visibleColumns: ComputedRef<TableColumn<Row>[]>
  /** Página actual, desde 1: para `v-model:page`. Vuelve a 1 al cambiar la búsqueda, los filtros o el orden. */
  page: Ref<number>
  /** Filas por página (`null`, sin paginar): para `v-model:page-size`. */
  pageSize: Ref<number | null>
  /** Las filas filtradas y las columnas visibles en CSV, con los separadores del idioma. */
  toCsv(options?: CsvSeparatorOptions): string
}

/**
 * Hace en el cliente lo que `GBTable`, `GBTableToolbar` y `GBTablePagination`
 * piden por eventos: guarda búsqueda, filtros, columnas ocultas, orden y
 * página, y devuelve las filas que tocan. Los textos se comparan con el
 * idioma activo. Para datos en un servidor, no se usa: el proyecto atiende
 * los eventos y pasa las filas (y el `total`) que le devuelva.
 *
 * @param rows - Todas las filas (un array, un ref o un getter).
 * @param options - Las columnas y el estado inicial.
 * @returns El estado y las filas derivadas, para enlazarlos con los componentes.
 *
 * @example
 * ```vue
 * <script setup lang="ts">
 * const table = useTableState(() => estaciones.value, { columns, pageSize: 50 })
 * const { rows, total, sort, search, filters, filterOptions, hiddenColumns, visibleColumns, page, pageSize } = table
 * </script>
 *
 * <template>
 *   <GBTableToolbar
 *     v-model:search="search"
 *     v-model:filters="filters"
 *     v-model:hidden-columns="hiddenColumns"
 *     :columns="columns"
 *     :filter-options="filterOptions"
 *     :total="total"
 *     exportable
 *     @export="downloadCsv(table.toCsv(), 'estaciones')"
 *   />
 *   <GBTable :columns="visibleColumns" :rows="rows" row-key="id" v-model:sort="sort" />
 *   <GBTablePagination v-model:page="page" v-model:page-size="pageSize" :total="total" />
 * </template>
 * ```
 */
export function useTableState<Row extends object>(
  rows: MaybeRefOrGetter<readonly Row[]>,
  options: TableStateOptions<Row>,
): TableState<Row> {
  const { intlLocale, formatNumber, formatDate, formatUnit } = useLocale()
  const formatters = { formatNumber, formatDate, formatUnit }

  const sort = ref<TableSort | null>(options.sort ?? null)
  const search = ref(options.search ?? '')
  const filters = ref<TableFilters>({ ...options.filters })
  const hiddenColumns = ref<string[]>([...(options.hiddenColumns ?? [])])
  const page = ref(1)
  const pageSize = ref<number | null>(options.pageSize ?? null)
  const columnWidths = ref<Record<string, number>>({ ...options.columnWidths })

  const visibleColumns = computed(() => {
    const hidden = new Set(hiddenColumns.value)
    return toValue(options.columns).filter((column) => !hidden.has(column.id))
  })
  const filteredRows = computed(() => {
    const matching = filterRows(toValue(rows), visibleColumns.value, {
      search: search.value,
      filters: filters.value,
      formatters,
    })
    // Ordena con todas las columnas: ocultar la del orden no debe deshacerlo.
    return sortRows(matching, toValue(options.columns), sort.value, { locale: intlLocale.value })
  })
  const total = computed(() => filteredRows.value.length)
  const pageRows = computed(() =>
    pageSize.value ? paginate(filteredRows.value, page.value, pageSize.value) : filteredRows.value,
  )
  const filterOptions = computed(() => facetedOptions())

  watch([search, filters, sort, pageSize], () => {
    page.value = 1
  })
  // Un filtro, o filas nuevas, pueden dejar la página actual fuera de rango.
  watch(total, (count) => {
    if (pageSize.value) page.value = clampPage(page.value, count, pageSize.value)
  })

  return {
    rows: pageRows,
    filteredRows,
    total,
    sort,
    search,
    filters,
    filterOptions,
    hiddenColumns,
    columnWidths,
    visibleColumns,
    page,
    pageSize,
    toCsv,
  }

  /**
   * Opciones de cada filtro contadas sobre las filas que dejan pasar la
   * búsqueda y los demás filtros (no el suyo: si no, elegir una opción
   * vaciaría las otras).
   */
  function facetedOptions(): Record<string, TableFilterOption[]> {
    const result: Record<string, TableFilterOption[]> = {}
    for (const column of visibleColumns.value) {
      if (column.filter !== 'select') continue
      const { [column.id]: _own, ...others } = filters.value
      const candidates = filterRows(toValue(rows), visibleColumns.value, {
        search: search.value,
        filters: others,
        formatters,
      })
      result[column.id] = optionsOf(candidates, column, { formatters, locale: intlLocale.value })
    }
    return result
  }

  function toCsv(csvOptions: CsvSeparatorOptions = {}): string {
    return tableToCsv(filteredRows.value, visibleColumns.value, {
      ...csvOptions,
      locale: intlLocale.value,
    })
  }
}
