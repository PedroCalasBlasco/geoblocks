/**
 * Entry `@pedrocalasblasco/geoblocks/table`: tablas de datos controladas,
 * sin dependencias, y la lógica pura para resolverlas en el cliente.
 */
export { default as GBTable } from './components/GBTable.vue'
export { default as GBTableToolbar } from './components/GBTableToolbar.vue'
export { default as GBTablePagination } from './components/GBTablePagination.vue'
export type {
  TableCellSlotProps,
  TableEmits,
  TableErrorSlotProps,
  TableProps,
} from './types/TableProps'
export type { TableToolbarEmits, TableToolbarProps } from './types/TableToolbarProps'
export type { TablePaginationEmits, TablePaginationProps } from './types/TablePaginationProps'
export type {
  TableActionsCell,
  TableAlertCell,
  TableAlign,
  TableBarCell,
  TableCell,
  TableCellType,
  TableColumn,
  TableColumnFormat,
  TableDensity,
  TableField,
  TableFilterOption,
  TableFilters,
  TableFilterType,
  TableLinkCell,
  TableRowAction,
  TableRowKey,
  TableSelectionMode,
  TableSort,
  TableSortDirection,
  TableSparklineCell,
} from './types/table'
export { useTableState, type TableState, type TableStateOptions } from './composables/useTableState'
export { nextSort, sortRows, type SortRowsOptions } from './utils/sort'
export { cellValue, formatCell, type CellFormatters } from './utils/cells'
export {
  filterKey,
  filterOptions,
  filterRows,
  type FilterOptionsOptions,
  type FilterRowsOptions,
} from './utils/filter'
export { clampPage, pageCount, pageRange, paginate, type PageRange } from './utils/paginate'
export { tableToCsv, type TableCsvOptions } from './utils/csv'
export {
  selectionState,
  toggleAllSelection,
  toggleRowSelection,
  type SelectionState,
} from './utils/selection'
