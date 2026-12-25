import type { TableActionsCell } from './table'

/** Props de `GBTableActions`, los botones de una celda de acciones (pieza interna de `GBTable`). */
export interface TableActionsProps<Row extends object = object> {
  /** La fila sobre la que actúan. */
  row: Row
  /** Las opciones de la celda: sus acciones. */
  cell: TableActionsCell<Row>
  /** Nombre del grupo de botones: la cabecera de la columna. */
  label: string
}
