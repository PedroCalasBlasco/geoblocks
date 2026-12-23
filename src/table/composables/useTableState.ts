import { computed, ref, toValue, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { TableColumn, TableSort } from '@/table/types/table'
import { sortRows } from '@/table/utils/sort'

/** Opciones de `useTableState`. */
export interface TableStateOptions<Row extends object> {
  /** Las columnas de la tabla (de ellas sale el valor por el que se ordena). */
  columns: MaybeRefOrGetter<readonly TableColumn<Row>[]>
  /** Orden inicial. @default null */
  sort?: TableSort | null
}

/** Estado de una tabla resuelta en el cliente. */
export interface TableState<Row extends object> {
  /** Las filas ya ordenadas: para la prop `rows` de `GBTable`. */
  rows: ComputedRef<Row[]>
  /** El orden: para `v-model:sort`. */
  sort: Ref<TableSort | null>
}

/**
 * Hace en el cliente lo que `GBTable` pide por eventos: guarda el orden y
 * devuelve las filas ordenadas, comparando los textos con el idioma activo.
 * Para datos en un servidor, no se usa: el proyecto atiende `update:sort` y
 * pasa las filas que le devuelva el servidor.
 *
 * @param rows - Todas las filas (un array, un ref o un getter).
 * @param options - Las columnas y el orden inicial.
 * @returns Las filas ordenadas y el orden, para enlazarlos con la tabla.
 *
 * @example
 * ```vue
 * <script setup lang="ts">
 * const { rows, sort } = useTableState(() => estaciones.value, { columns })
 * </script>
 *
 * <template>
 *   <GBTable :columns="columns" :rows="rows" row-key="id" v-model:sort="sort" />
 * </template>
 * ```
 */
export function useTableState<Row extends object>(
  rows: MaybeRefOrGetter<readonly Row[]>,
  options: TableStateOptions<Row>,
): TableState<Row> {
  const { intlLocale } = useLocale()

  const sort = ref<TableSort | null>(options.sort ?? null)

  const sortedRows = computed(() =>
    sortRows(toValue(rows), toValue(options.columns), sort.value, { locale: intlLocale.value }),
  )

  return { rows: sortedRows, sort }
}
