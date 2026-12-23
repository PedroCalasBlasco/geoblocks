/**
 * Entry `@pedrocalasblasco/geoblocks/table`: tablas de datos controladas,
 * sin dependencias, y la lógica pura para resolverlas en el cliente.
 */
export type {
  TableAlign,
  TableColumn,
  TableColumnFormat,
  TableDensity,
  TableField,
  TableRowKey,
  TableSelectionMode,
  TableSort,
  TableSortDirection,
} from './types/table'
export { useTableState, type TableState, type TableStateOptions } from './composables/useTableState'
export { nextSort, sortRows, type SortRowsOptions } from './utils/sort'
export { cellValue, formatCell, type CellFormatters } from './utils/cells'
export {
  selectionState,
  toggleAllSelection,
  toggleRowSelection,
  type SelectionState,
} from './utils/selection'
