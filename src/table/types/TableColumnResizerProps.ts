/** Props de `GBTableColumnResizer`, el tirador para cambiar el ancho de una columna (pieza interna de `GBTable`). */
export interface TableColumnResizerProps {
  /** Texto de la cabecera de la columna, para el nombre accesible del tirador. */
  label: string
  /** Ancho actual de la columna, en px. */
  width: number
  /** Ancho mínimo, en px. */
  minWidth: number
}

/** Eventos de `GBTableColumnResizer`. */
export interface TableColumnResizerEmits {
  /** Nuevo ancho, en px; `null` para volver al ancho automático (doble clic). */
  resize: [width: number | null]
}
