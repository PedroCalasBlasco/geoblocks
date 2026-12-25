<template>
  <GBTable
    v-bind="tableProps"
    v-model:sort="sort"
    v-model:selection="selection"
    v-model:column-widths="columnWidths"
    :class="{ 'demo-table--cell-types': props.showCellTypes }"
    :columns="columns"
    :rows="shownRows"
    row-key="code"
    @update:sort="emit('update:sort', $event)"
    @update:selection="emit('update:selection', $event)"
    @update:column-widths="emit('update:columnWidths', $event)"
    @row-clicked="emit('row-clicked', $event)"
    @row-hovered="emit('row-hovered', $event)"
    @row-action="(action, row) => emit('row-action', action, row)"
  />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import GBTable from '@/table/components/GBTable.vue'
import { useTableState } from '@/table/composables/useTableState'
import type {
  TableColumn,
  TableDensity,
  TableRowKey,
  TableSelectionMode,
} from '@/table/types/table'
import type { TableEmits } from '@/table/types/TableProps'
import { cellType } from '@/table/utils/richCells'
import {
  DEMO_ACTIONS_COLUMN,
  DEMO_TABLE_COLUMNS,
  makeDemoStations,
  type DemoStation,
} from '../utils/tableExample'

/**
 * Ejemplo de `GBTable` para el playground: estaciones de ejemplo ordenadas en
 * el cliente con `useTableState` y la selección en un `ref`, como lo haría un
 * proyecto. Las props del editor pasan tal cual; `empty` vacía las filas para
 * ver el estado sin datos, `pinLast` fija la última columna (las acciones)
 * al final y `showCellTypes` pone bajo cada cabecera su tipo de celda.
 * Reemite los eventos para el registro.
 */
/** Las estaciones de siempre, sin las sintéticas. */
const DEFAULT_ROW_COUNT = 12

const props = defineProps<{
  caption?: string
  selectionMode?: TableSelectionMode
  clickableRows?: boolean
  density?: TableDensity
  loading?: boolean
  error?: string
  emptyText?: string
  maxHeight?: string
  virtual?: boolean
  resizable?: boolean
  cardsBelow?: number
  theme?: 'light' | 'dark'
  /** Del playground: sin filas, para ver el estado vacío o el de carga. */
  empty?: boolean
  /** Del playground: cuántas estaciones, para probar la virtualización. */
  rowCount?: string
  /** Del playground: fija la última columna al final. */
  pinLast?: boolean
  /** Del playground: el tipo de celda de cada columna bajo su cabecera. */
  showCellTypes?: boolean
}>()
const emit = defineEmits<TableEmits<DemoStation>>()

const stations = computed(() => makeDemoStations(Number(props.rowCount ?? DEFAULT_ROW_COUNT)))
const allColumns = [...DEMO_TABLE_COLUMNS, DEMO_ACTIONS_COLUMN]
const columns = computed<TableColumn<DemoStation>[]>(() =>
  allColumns.map((column, index) => ({
    ...column,
    // El salto de línea lo pinta el estilo de la demo (`white-space: pre-line`).
    label: props.showCellTypes ? `${column.label}\n${cellType(column)}` : column.label,
    pinned: props.pinLast && index === allColumns.length - 1 ? 'end' : column.pinned,
  })),
)
const { rows, sort, columnWidths } = useTableState(stations, { columns: DEMO_TABLE_COLUMNS })
const selection = ref<TableRowKey[]>([])

const shownRows = computed(() => (props.empty ? [] : rows.value))
const tableProps = computed(() => {
  const {
    empty: _empty,
    rowCount: _rowCount,
    pinLast: _pinLast,
    showCellTypes: _showCellTypes,
    ...rest
  } = props
  return rest
})

// Al cambiar de modo, la selección anterior ya no tiene sentido.
watch(
  () => props.selectionMode,
  () => (selection.value = []),
)
</script>

<style scoped lang="scss">
/* El tipo de celda, en una segunda línea de la cabecera (y de la etiqueta de cada tarjeta). */
.demo-table--cell-types {
  & :deep(th),
  & :deep(.gb-table-cards__label) {
    white-space: pre-line;
  }
}
</style>
