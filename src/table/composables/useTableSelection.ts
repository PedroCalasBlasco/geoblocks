import { computed, type ComputedRef } from 'vue'
import type { GridActivationKey } from '@/table/composables/useGridNavigation'
import type { TableField, TableRowKey, TableSelectionMode } from '@/table/types/table'
import { rowKeyOf } from '@/table/utils/cells'
import {
  selectionState,
  toggleAllSelection,
  toggleRowSelection,
  type SelectionState,
} from '@/table/utils/selection'

/** Qué necesita `useTableSelection`. */
export interface TableSelectionOptions<Row extends object> {
  /** Las filas que se ven. */
  rows: () => readonly Row[]
  /** Claves seleccionadas. */
  selection: () => readonly TableRowKey[]
  /** Modo de selección. */
  mode: () => TableSelectionMode
  /** Las filas se pueden pulsar (`row-clicked`). */
  clickableRows: () => boolean
  /** La prop `rowKey` de la tabla. */
  rowKey: () => TableField<Row> | ((row: Row) => TableRowKey)
  /** Se pide otra selección (`update:selection`). */
  onSelect: (selection: TableRowKey[]) => void
  /** Se pulsó una fila pulsable (`row-clicked`). */
  onRowClick: (row: Row) => void
}

/** Selección y pulsación de filas de una tabla. */
export interface TableSelection<Row extends object> {
  /** Claves seleccionadas, para consultarlas en O(1). */
  selectedKeys: ComputedRef<ReadonlySet<TableRowKey>>
  /** Estado de la casilla de "todas" respecto a las filas que se ven. */
  allState: ComputedRef<SelectionState>
  /** Cada fila lleva casilla (selección múltiple). */
  hasCheckboxes: ComputedRef<boolean>
  /** Pulsar una fila hace algo (la pulsa o la selecciona). */
  isClickable: ComputedRef<boolean>
  /** La clave de una fila. */
  keyOf(row: Row): TableRowKey
  /** La fila está seleccionada. */
  isSelected(row: Row): boolean
  /** Marca o desmarca una fila. */
  toggleRow(row: Row): void
  /** Marca o desmarca todas las filas que se ven. */
  toggleAll(): void
  /** Se pulsó una fila: la selecciona (en `'single'`) y la pulsa (con `clickableRows`). */
  clickRow(row: Row): void
  /** Intro pulsa la fila (o la selecciona, si no es pulsable); espacio la selecciona. */
  activate(row: Row, key: GridActivationKey): void
}

/**
 * Selección y pulsación de las filas de `GBTable`, comunes a la tabla y a
 * las tarjetas. Es controlada: no guarda la selección, pide la nueva con
 * `onSelect`. Uso interno de `GBTable`.
 *
 * @param options - Filas, selección, modo, filas pulsables, clave y avisos.
 * @returns El estado de la selección y las acciones sobre las filas.
 */
export function useTableSelection<Row extends object>(
  options: TableSelectionOptions<Row>,
): TableSelection<Row> {
  const selectedKeys = computed(() => new Set(options.selection()))
  const visibleKeys = computed(() => options.rows().map(keyOf))
  const allState = computed(() => selectionState(options.selection(), visibleKeys.value))
  const hasCheckboxes = computed(() => options.mode() === 'multiple')
  const isClickable = computed(() => options.clickableRows() || options.mode() === 'single')

  return {
    selectedKeys,
    allState,
    hasCheckboxes,
    isClickable,
    keyOf,
    isSelected,
    toggleRow,
    toggleAll,
    clickRow,
    activate,
  }

  function keyOf(row: Row): TableRowKey {
    return rowKeyOf(row, options.rowKey())
  }
  function isSelected(row: Row): boolean {
    return selectedKeys.value.has(keyOf(row))
  }
  function toggleRow(row: Row): void {
    options.onSelect(toggleRowSelection(options.selection(), keyOf(row), options.mode()))
  }
  function toggleAll(): void {
    options.onSelect(toggleAllSelection(options.selection(), visibleKeys.value))
  }
  function clickRow(row: Row): void {
    if (options.mode() === 'single') toggleRow(row)
    if (options.clickableRows()) options.onRowClick(row)
  }
  function activate(row: Row, key: GridActivationKey): void {
    if (key === 'Enter' && options.clickableRows()) options.onRowClick(row)
    else if (options.mode() !== 'none') toggleRow(row)
  }
}
