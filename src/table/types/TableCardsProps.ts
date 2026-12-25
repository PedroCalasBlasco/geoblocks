import type { TableColumn, TableRowKey, TableSelectionMode, TableSort } from './table'
import type { SelectionState } from '@/table/utils/selection'

/** Props de `GBTableCards`, las filas como tarjetas (pieza interna de `GBTable`). */
export interface TableCardsProps<Row extends object = object> {
  /** Las filas, ya resueltas. */
  rows: readonly Row[]
  /** Las columnas: la primera es el título y el resto, los campos. */
  columns: readonly TableColumn<Row>[]
  /** Clave de cada fila. */
  rowKey: (row: Row) => TableRowKey
  /** Claves seleccionadas. */
  selectedKeys: ReadonlySet<TableRowKey>
  /** Selección de la tabla: con `'multiple'`, cada tarjeta lleva su casilla. */
  selectionMode: TableSelectionMode
  /** Estado de la casilla de "todas". */
  allState: SelectionState
  /** Las tarjetas se pueden pulsar (con selección simple o filas pulsables). */
  clickable: boolean
  /** El orden actual. */
  sort: TableSort | null
  /** Nombre accesible de la lista (el `caption` de la tabla). */
  label?: string
  /** Tema ya resuelto de la tabla, para el selector de orden. */
  theme: 'light' | 'dark'
}

/** Eventos de `GBTableCards`. */
export interface TableCardsEmits<Row extends object = object> {
  /** Se marcó o desmarcó la casilla de una tarjeta. */
  toggle: [row: Row]
  /** Se pulsó una tarjeta. */
  click: [row: Row]
  /** El ratón entró en una tarjeta (`null` al salir de la lista). */
  hover: [row: Row | null]
  /** Se eligió otro orden en el selector. */
  sort: [sort: TableSort | null]
  /** Se pulsó la casilla de "todas". */
  'toggle-all': []
}
