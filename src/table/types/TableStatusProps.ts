/** Lo que ocupa el cuerpo de `GBTable` en lugar de las filas. */
export type TableStatus = 'error' | 'loading' | 'empty'

/** Props de `GBTableStatus`, la fila de estado del cuerpo (pieza interna de `GBTable`). */
export interface TableStatusProps {
  /** Qué estado se muestra. */
  status: TableStatus
  /** Columnas que ocupa (todas, con la de las casillas). */
  colspan: number
  /** Se pinta como un bloque (`<p>`) en lugar de una fila: en el modo tarjetas. */
  block?: boolean
  /** El mensaje de error (`''`, el genérico). */
  error?: string
  /** Texto sin filas; por defecto, "No hay datos" (traducido). */
  emptyText?: string
}
