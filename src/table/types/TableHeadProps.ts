import type { TableColumn, TableSelectionMode, TableSort } from './table'
import type { ColumnLayouts } from '@/table/utils/columns'
import type { SelectionState } from '@/table/utils/selection'

/** Props de `GBTableHead`, la cabecera de la tabla (pieza interna de `GBTable`). */
export interface TableHeadProps<Row extends object = object> {
  /** Las columnas, en orden. */
  columns: readonly TableColumn<Row>[]
  /** El orden actual. */
  sort: TableSort | null
  /** Selección de la tabla: con `'multiple'`, la cabecera lleva la casilla de "todas". */
  selectionMode: TableSelectionMode
  /** Estado de la casilla de "todas". */
  allState: SelectionState
  /** Hay filas (sin ellas, la casilla de "todas" se deshabilita). */
  hasRows: boolean
  /** Ancho y fijación de las casillas y de cada columna. */
  layouts?: ColumnLayouts
  /** Las columnas se pueden redimensionar (salvo las que digan otra cosa). */
  resizable?: boolean
  /** `aria-rowindex` de la fila de cabecera; solo al virtualizar. */
  rowIndex?: number
}

/** Eventos de `GBTableHead`. */
export interface TableHeadEmits {
  /** Se pulsó la cabecera ordenable de una columna. */
  sort: [column: string]
  /** Se pulsó la casilla de "todas". */
  'toggle-all': []
  /** Nuevo ancho de una columna, en px; `null`, el automático. */
  resize: [column: string, width: number | null]
}
