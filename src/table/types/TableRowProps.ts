import type { TableColumn, TableSelectionMode } from './table'

/** Props de `GBTableRow`, una fila del cuerpo (pieza interna de `GBTable`). */
export interface TableRowProps<Row extends object = object> {
  /** La fila. */
  row: Row
  /** Las columnas, en orden. */
  columns: readonly TableColumn<Row>[]
  /** Selección de la tabla: con `'multiple'`, la fila lleva su casilla. */
  selectionMode: TableSelectionMode
  /** La fila está seleccionada. */
  selected: boolean
  /** La fila se puede pulsar (cursor de mano). */
  clickable: boolean
  /**
   * Posición de la fila en la tabla entera, desde 1 y contando la cabecera
   * (`aria-rowindex`). Solo al virtualizar, cuando no están todas en el DOM.
   */
  rowIndex?: number
}

/** Eventos de `GBTableRow`. */
export interface TableRowEmits {
  /** Se marcó o desmarcó su casilla. */
  toggle: []
  /** Se pulsó la fila (fuera de la casilla). */
  click: []
  /** El ratón entró en la fila. */
  hover: []
}
