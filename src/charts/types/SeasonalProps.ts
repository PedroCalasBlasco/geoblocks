import type { SeasonalStatistic } from '@/charts/core/seasonal'
import type {
  ChartAnnotations,
  ChartEmits,
  ChartProps,
  ChartSeries,
  ChartToolbarConfig,
  ChartXAxisConfig,
  ChartYAxis,
} from './chart'
import type { HydroPoint } from './HydrographProps'

export type { SeasonalStatistic }

/**
 * Variable de `GBSeasonalChart`, con su título y su unidad: caudal (m³/s),
 * nivel (m), volumen (hm³), nieve (equivalente en agua, mm) o precipitación (mm).
 */
export type SeasonalVariable = 'flow' | 'level' | 'volume' | 'snow' | 'precipitation'

/** Una banda entre dos percentiles, de 0 (mínimo) a 100 (máximo): `[10, 90]`. */
export type SeasonalBand = readonly [low: number, high: number]

/** Años hidrológicos que entran en las bandas y la mediana calculadas desde `history`. */
export interface SeasonalStatisticsYears {
  /** Primer año hidrológico (el año en que empieza, p. ej. 1990 para 1990-91). */
  from?: number
  /** Último año hidrológico. */
  to?: number
}

/**
 * Props de `GBSeasonalChart`.
 *
 * @example
 * ```vue
 * <GBSeasonalChart :history="caudales" log-scale previous-year />
 * <GBSeasonalChart variable="snow" :current="esteAño" :statistics="estadisticas" :bands="[[0, 100]]" />
 * ```
 */
export interface SeasonalProps extends Pick<
  ChartProps,
  | 'chartLibrary'
  | 'currentTime'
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
  /**
   * Qué se mide: da el título del eje y la unidad. Para otra variable,
   * `label` y `unit`.
   * @default 'flow'
   */
  variable?: SeasonalVariable
  /** Título del eje Y. Por defecto, el de `variable`. */
  label?: string
  /** Unidad del eje Y (`'m³/s'`, `'cm'`...). Por defecto, la de `variable`. */
  unit?: string
  /**
   * Valores del año que se dibuja. Sin ellos, los de ese año en `history`.
   */
  current?: HydroPoint[]
  /**
   * Valores de años anteriores en una sola serie (diaria, semanal...). De
   * ella salen las bandas y la mediana (sin el año que se dibuja), el año
   * anterior y, si falta `current`, el actual. Varias lecturas de un día
   * cuentan como su media.
   */
  history?: HydroPoint[]
  /**
   * Estadísticas ya calculadas por día del año (p. ej. por el servidor):
   * mandan sobre las que saldrían de `history`. `seasonalStatistics` las
   * calcula con la misma forma; tienen que traer los percentiles de `bands`
   * (y el 50, si hay `median`).
   */
  statistics?: SeasonalStatistic[]
  /** Años de `history` que entran en las estadísticas. Por defecto, todos menos el que se dibuja. */
  statisticsYears?: SeasonalStatisticsYears
  /**
   * Bandas del histórico, cada una entre dos percentiles (0 es el mínimo y
   * 100 el máximo). Las más anchas se ven más claras y las estrechas, encima,
   * más oscuras.
   * @default [[10, 90], [25, 75]]
   */
  bands?: readonly SeasonalBand[]
  /** Mediana del histórico como línea discontinua. @default true */
  median?: boolean
  /**
   * Eje Y logarítmico: los caudales varían de un estiaje a una crecida en
   * varios órdenes de magnitud. Los valores ≤ 0 no se dibujan.
   * @default false
   */
  logScale?: boolean
  /**
   * Año hidrológico que se dibuja: el año en que empieza (2025 para
   * 2025-26). Por defecto, el de la última lectura (de `current` o, si no
   * hay, de `history`) o el de hoy.
   */
  year?: number
  /** Mes en que empieza el año hidrológico (1–12). @default 10 (octubre, como en España) */
  yearStart?: number
  /**
   * Año hidrológico anterior, como línea fina sobre las fechas del actual:
   * `true` lo saca de `history`; o sus valores, en sus propias fechas.
   * @default false
   */
  previousYear?: boolean | HydroPoint[]
  /** Línea "hoy" (`true`, la fecha actual; `false`, sin ella). @default false */
  now?: Date | boolean
  /** Tooltip, como en `GBChart`. @default true */
  tooltip?: ChartProps['tooltip']
  /** Leyenda, como en `GBChart`. @default 'bottom' */
  legend?: ChartProps['legend']
  /** Valores de cada serie en la leyenda bajo el cursor. @default false */
  legendValues?: boolean
  /** Barra de herramientas, como en `GBChart`. */
  toolbar?: boolean | ChartToolbarConfig
  /** Alto total (px, o CSS si es string). @default 400 */
  height?: number | string
  /** Eje de tiempo: título, formato y límites. Por defecto, el año hidrológico entero. */
  xAxis?: Omit<ChartXAxisConfig, 'type'>
  /** Anotaciones adicionales, como en `GBChart`. */
  annotations?: ChartAnnotations
  /**
   * Retoques de las series generadas, por id: `'current'`, `'previous'`,
   * `'median'` y cada banda (`'band-10-90'`, `'band-25-75'`...).
   */
  seriesOverrides?: Record<string, Partial<Omit<ChartSeries, 'id' | 'data'>>>
  /** Retoques del eje generado: `'value'`. */
  yAxisOverrides?: Record<string, Partial<Omit<ChartYAxis, 'id'>>>
}

/** Eventos de `GBSeasonalChart`: los de `GBChart`. */
export type SeasonalEmits = ChartEmits
