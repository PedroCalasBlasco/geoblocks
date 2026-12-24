import type { TableColumn } from './table'

/** Props de `GBTableCell`, el contenido de una celda (pieza interna de `GBTable`). */
export interface TableCellProps<Row extends object = object> {
  /** La fila. */
  row: Row
  /** La columna: de ella salen el valor, su formato y cómo se pinta. */
  column: TableColumn<Row>
}
