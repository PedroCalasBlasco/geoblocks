/**
 * Props de `GBSparkline`: una serie pequeña, sin ejes, para tablas,
 * tarjetas y fichas. SVG puro, sin motor de gráficas.
 *
 * @example
 * ```vue
 * <GBSparkline :values="caudales24h" :format="(v) => formatUnit(v, 'm³/s')" area />
 * ```
 */
export interface SparklineProps {
  /** La serie, en orden; `null` donde falta el dato (corta la línea). */
  values: readonly (number | null)[]
  /** Ancho, en px. @default 96 */
  width?: number
  /** Alto, en px. @default 24 */
  height?: number
  /**
   * Mínimo de la escala. Por defecto, el de la serie: fíjalo (con `max`)
   * para comparar varias series entre sí, p. ej. en una columna.
   */
  min?: number
  /** Máximo de la escala. Por defecto, el de la serie. */
  max?: number
  /** Color CSS de la línea. Por defecto, el primero de la paleta (`--gb-data-cat-1`). */
  color?: string
  /** Rellena el área bajo la línea. @default false */
  area?: boolean
  /** Marca el último valor con un punto. @default true */
  showLast?: boolean
  /**
   * Nombre accesible. Por defecto, un resumen traducido: el último valor,
   * el mínimo, el máximo y la tendencia.
   */
  label?: string
  /** Formato de los valores del resumen (p. ej. con su unidad). Por defecto, `formatNumber`. */
  format?: (value: number) => string
  /**
   * Tema. Si se omite, sigue el de lo que la rodea (la tabla, la tarjeta),
   * como `GBChart`.
   */
  theme?: 'light' | 'dark'
}
