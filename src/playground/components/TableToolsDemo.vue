<template>
  <div class="table-tools-demo">
    <GBTableToolbar
      v-model:search="search"
      v-model:filters="filters"
      v-model:hidden-columns="hiddenColumns"
      :columns="DEMO_TABLE_COLUMNS"
      :filter-options="filterOptions"
      :total="total"
      :searchable="props.searchable"
      :column-toggle="props.columnToggle"
      :exportable="props.exportable"
      :disabled="props.disabled"
      :theme="props.theme"
      @update:search="emit('update:search', $event)"
      @update:filters="emit('update:filters', $event)"
      @update:hidden-columns="emit('update:hiddenColumns', $event)"
      @export="handleExport"
    />
    <GBTable
      v-model:sort="sort"
      :columns="visibleColumns"
      :rows="rows"
      row-key="code"
      caption="Estaciones de aforo"
      density="compact"
      :theme="props.theme"
    />
    <GBTablePagination
      v-model:page="page"
      v-model:page-size="pageSize"
      :total="total"
      :page-sizes="props.pageSizes"
      :disabled="props.disabled"
      :theme="props.theme"
      @update:page="emit('update:page', $event)"
      @update:page-size="emit('update:pageSize', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import { watch } from 'vue'
import GBTable from '@/table/components/GBTable.vue'
import GBTablePagination from '@/table/components/GBTablePagination.vue'
import GBTableToolbar from '@/table/components/GBTableToolbar.vue'
import { useTableState } from '@/table/composables/useTableState'
import type { TablePaginationEmits } from '@/table/types/TablePaginationProps'
import type { TableToolbarEmits } from '@/table/types/TableToolbarProps'
import { downloadCsv } from '@/core/utils/csv'
import { DEMO_PAGE_SIZES, DEMO_TABLE_COLUMNS, DEMO_TABLE_STATIONS } from '../utils/tableExample'

/**
 * Ejemplo de `GBTableToolbar` y `GBTablePagination` para el playground: las
 * dos piezas con una `GBTable` y todo el estado en `useTableState`, como lo
 * haría un proyecto con los datos en el cliente. Exportar descarga el CSV de
 * las filas filtradas. Reemite los eventos para el registro.
 */
const props = withDefaults(
  defineProps<{
    searchable?: boolean
    columnToggle?: boolean
    exportable?: boolean
    disabled?: boolean
    pageSizes?: number[]
    /** Filas por página al empezar. */
    initialPageSize?: number
    theme?: 'light' | 'dark'
  }>(),
  {
    searchable: true,
    columnToggle: true,
    exportable: true,
    disabled: false,
    pageSizes: () => [...DEMO_PAGE_SIZES],
    initialPageSize: DEMO_PAGE_SIZES[0],
    theme: undefined,
  },
)
const emit = defineEmits<TableToolbarEmits & TablePaginationEmits>()

const {
  rows,
  total,
  sort,
  search,
  filters,
  filterOptions,
  hiddenColumns,
  visibleColumns,
  page,
  pageSize,
  toCsv,
} = useTableState(DEMO_TABLE_STATIONS, {
  columns: DEMO_TABLE_COLUMNS,
  pageSize: props.initialPageSize,
})

watch(
  () => props.initialPageSize,
  (size) => (pageSize.value = size),
)

function handleExport(): void {
  downloadCsv(toCsv(), 'estaciones')
  emit('export')
}
</script>

<style scoped lang="scss">
.table-tools-demo {
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-3, 12px);
}
</style>
