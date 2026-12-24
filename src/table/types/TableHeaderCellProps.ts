import type { TableColumn, TableSort } from './table'
import type { ColumnLayout } from '@/table/utils/columns'

/** Props de `GBTableHeaderCell`, la cabecera de una columna (pieza interna de `GBTable`). */
export interface TableHeaderCellProps<Row extends object = object> {
  /** La columna. */
  column: TableColumn<Row>
  /** El orden actual de la tabla. */
  sort: TableSort | null
  /** Ancho y fijación de la columna; sin él, solo su `width`. */
  layout?: ColumnLayout
}

/** Eventos de `GBTableHeaderCell`. */
export interface TableHeaderCellEmits {
  /** Se pulsó la cabecera ordenable: el `id` de su columna. */
  sort: [column: string]
}
