import type { ReservoirStatistic } from '@/charts/core/reservoir'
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

export type { ReservoirStatistic }

/** Unidad del eje Y de `GBReservoirChart`: volumen (hm³) o porcentaje de la capacidad. */
export type ReservoirDisplay = 'volume' | 'percent'

/** Años hidrológicos que entran en la banda y la media calculadas desde `history`. */
export interface ReservoirStatisticsYears {
  /** Primer año hidrológico (el año en que empieza, p. ej. 1995 para 1995-96). */
  from?: number
  /** Último año hidrológico. */
  to?: number
}

/**
 * Props de `GBReservoirChart`. Los volúmenes van en hm³.
 *
 * @example
 * ```vue
 * <GBReservoirChart :capacity="1200" :history="volumenes" previous-year />
 * <GBReservoirChart :capacity="1200" :current="esteAño" :statistics="estadisticas" display="percent" />
 * ```
 */
export interface ReservoirProps extends Pick<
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
  /** Capacidad del embalse, en hm³: la línea de arriba y la base del porcentaje. */
  capacity: number
  /**
   * Volúmenes del año que se dibuja, en hm³. Sin ellos, los de ese año en
   * `history`.
   */
  current?: HydroPoint[]
  /**
   * Volúmenes de años anteriores, en hm³, en una sola serie (diaria,
   * semanal...). De ella salen la banda mínimo–máximo y la media (sin el
   * año que se dibuja), el año anterior y, si falta `current`, el actual.
   */
  history?: HydroPoint[]
  /**
   * Estadísticas ya calculadas por día del año (p. ej. por el servidor):
   * mandan sobre las que saldrían de `history`. `reservoirStatistics` las
   * calcula con la misma forma.
   */
  statistics?: ReservoirStatistic[]
  /** Años de `history` que entran en las estadísticas. Por defecto, todos menos el que se dibuja. */
  statisticsYears?: ReservoirStatisticsYears
  /**
   * Año hidrológico que se dibuja: el año en que empieza (2025 para
   * 2025-26). Por defecto, el de la última lectura (de `current` o, si no
   * hay, de `history`) o el de hoy.
   */
  year?: number
  /** Mes en que empieza el año hidrológico (1–12). @default 10 (octubre, como en España) */
  yearStart?: number
  /**
   * Unidad del eje: `'volume'` (hm³) o `'percent'` (% de la capacidad, para
   * comparar embalses de tamaños distintos). La leyenda da los dos.
   * @default 'volume'
   */
  display?: ReservoirDisplay
  /**
   * Año hidrológico anterior, como línea fina sobre las fechas del actual:
   * `true` lo saca de `history`; o sus volúmenes, en sus propias fechas.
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
   * `'range'` (la banda) y `'mean'`.
   */
  seriesOverrides?: Record<string, Partial<Omit<ChartSeries, 'id' | 'data'>>>
  /** Retoques del eje generado: `'volume'`. */
  yAxisOverrides?: Record<string, Partial<Omit<ChartYAxis, 'id'>>>
}

/** Eventos de `GBReservoirChart`: los de `GBChart`. */
export type ReservoirEmits = ChartEmits
