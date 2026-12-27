import type { Gauging, RatingSegment } from '@/charts/core/ratingCurve'
import type {
  ChartAnnotations,
  ChartEmits,
  ChartProps,
  ChartSeries,
  ChartToolbarConfig,
  ChartXAxisConfig,
  ChartYAxis,
} from './chart'

export type { Gauging, RatingSegment }

/** Curva de gasto de `GBRatingCurveChart`, con sus tramos y su vigencia. */
export interface RatingCurve {
  /** Identificador estable: las series generadas son `curve-<id>` y `gaugings-<id>`. */
  id: string
  /** Nombre en la leyenda. Por defecto, su vigencia (p. ej. "Desde mar 2021"). */
  name?: string
  /** Tramos Q = a·(h − h0)^b, cada uno con su rango de niveles. */
  segments: RatingSegment[]
  /** Desde cuándo vale (incluido). Sin fecha, desde siempre. */
  validFrom?: Date
  /** Hasta cuándo vale (excluido). Sin fecha, sigue vigente. */
  validTo?: Date
  /** Color CSS de la curva y de sus aforos. Por defecto, el de su posición en la paleta categórica. */
  color?: string
}

/**
 * Props de `GBRatingCurveChart`.
 *
 * @example
 * ```vue
 * <GBRatingCurveChart :curves="curvas" :gaugings="aforos" :current="1.32" :tolerance="10" />
 * ```
 */
export interface RatingCurveProps extends Pick<
  ChartProps,
  | 'chartLibrary'
  | 'zoom'
  | 'fileName'
  | 'patterns'
  | 'description'
  | 'dataTable'
  | 'syncGroup'
  | 'animation'
  | 'loading'
  | 'emptyText'
  | 'error'
  | 'theme'
  | 'ariaLabel'
  | 'nativeOptions'
> {
  /** Curvas de gasto, cada una con su vigencia. La vigente se resalta y las demás salen discontinuas. */
  curves?: RatingCurve[]
  /**
   * Aforos: cada uno toma el color de la curva vigente en su fecha, y el
   * tooltip da su desvío respecto a ella. Los que no caen en ninguna, en gris.
   */
  gaugings?: Gauging[]
  /** Id de la curva que se resalta. Por defecto, la de vigencia más reciente. */
  activeCurve?: string
  /** Nivel actual: se marca sobre la curva resaltada con su caudal. */
  current?: number
  /**
   * Banda de tolerancia alrededor de la curva resaltada, en % del caudal
   * (p. ej. 10 = ±10 %), para ver qué aforos se salen. Hasta 90. Sin ella, ninguna.
   */
  tolerance?: number
  /**
   * Los dos ejes en escala logarítmica (la curva se vuelve casi una recta).
   * Los caudales y niveles ≤ 0 no se dibujan en ella.
   * @default false
   */
  logScale?: boolean
  /** Título del eje X. @default "Caudal" (en el idioma activo) */
  dischargeLabel?: string
  /** Unidad del caudal. @default 'm³/s' */
  dischargeUnit?: string
  /** Título del eje Y. @default "Nivel" (en el idioma activo) */
  levelLabel?: string
  /** Unidad del nivel. @default 'm' */
  levelUnit?: string
  /** Tooltip, como en `GBChart`. @default { mode: 'item' } (el punto señalado) */
  tooltip?: ChartProps['tooltip']
  /** Leyenda, como en `GBChart`. @default 'bottom' */
  legend?: ChartProps['legend']
  /** Barra de herramientas, como en `GBChart`. */
  toolbar?: boolean | ChartToolbarConfig
  /** Alto total (px, o CSS si es string). @default 400 */
  height?: number | string
  /** Eje X (caudal): título y límites. */
  xAxis?: Pick<ChartXAxisConfig, 'label' | 'min' | 'max'>
  /** Anotaciones adicionales, como en `GBChart` (p. ej. el nivel de desbordamiento en `y`). */
  annotations?: ChartAnnotations
  /**
   * Retoques de las series generadas, por id: `'curve-<id>'`,
   * `'gaugings-<id>'`, `'gaugings-other'` (fuera de vigencia), `'tolerance'` y `'current'`.
   */
  seriesOverrides?: Record<string, Partial<Omit<ChartSeries, 'id' | 'data'>>>
  /** Retoques del eje generado: `'level'`. */
  yAxisOverrides?: Record<string, Partial<Omit<ChartYAxis, 'id'>>>
}

/** Eventos de `GBRatingCurveChart`: los de `GBChart`. */
export type RatingCurveEmits = ChartEmits
