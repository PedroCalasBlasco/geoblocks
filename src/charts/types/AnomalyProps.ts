import type { AnomalyMode, AnomalyNormal } from '@/charts/core/anomaly'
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

export type { AnomalyMode, AnomalyNormal }

/**
 * Variable de `GBAnomalyChart`, con su título, su unidad y sus colores:
 * temperatura (°C; por encima de la normal, cálido), precipitación (mm) o
 * caudal (m³/s; por encima de la normal, frío: más húmedo).
 */
export type AnomalyVariable = 'temperature' | 'precipitation' | 'flow'

/**
 * Qué signo va en color cálido: `'warm-positive'`, por encima de la normal
 * en rojo (temperatura); `'cool-positive'`, por encima en azul (lluvia, caudal).
 */
export type AnomalyPolarity = 'warm-positive' | 'cool-positive'

/**
 * Props de `GBAnomalyChart`.
 *
 * @example
 * ```vue
 * <GBAnomalyChart :values="temperaturasAnuales" :normal="15.2" :running-mean="10" />
 * <GBAnomalyChart variable="precipitation" :values="lluviaMensual" :normal="normales" mode="percent" />
 * ```
 */
export interface AnomalyProps extends Pick<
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
  /** Valores de cada periodo (mes o año), con su fecha: de ellos y de `normal` sale la anomalía. */
  values?: HydroPoint[]
  /** Normal de referencia: un valor, o 12 valores mensuales de enero a diciembre. */
  normal?: AnomalyNormal
  /**
   * Anomalías ya calculadas (en la unidad de `mode`): mandan sobre `values`
   * y `normal`. `anomalies` las calcula con la misma forma.
   */
  anomalies?: HydroPoint[]
  /**
   * `'difference'`: valor menos normal, en la unidad de la variable;
   * `'percent'`: la diferencia en % de la normal.
   * @default 'difference'
   */
  mode?: AnomalyMode
  /**
   * Qué se mide: da el título del eje, la unidad y qué signo va en color
   * cálido. Para otra variable, `label`, `unit` y `polarity`.
   * @default 'temperature'
   */
  variable?: AnomalyVariable
  /** Título del eje Y. Por defecto, el de `variable`. */
  label?: string
  /** Unidad de la anomalía con `mode: 'difference'`. Por defecto, la de `variable`. */
  unit?: string
  /** Qué signo va en color cálido. Por defecto, el de `variable`. */
  polarity?: AnomalyPolarity
  /**
   * Media móvil sobre las barras: cuántos periodos entran en cada media
   * (p. ej. 10 años o 12 meses), los últimos hasta cada punto. Sin ella, solo las barras.
   */
  runningMean?: number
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
  /** Alto total (px, o CSS si es string). @default 360 */
  height?: number | string
  /**
   * Eje de tiempo: título, formato y límites. Por defecto, las fechas como
   * años si la serie es anual y como meses si es mensual.
   */
  xAxis?: Omit<ChartXAxisConfig, 'type'>
  /** Anotaciones adicionales, como en `GBChart`. */
  annotations?: ChartAnnotations
  /**
   * Retoques de las series generadas, por id: `'above'` y `'below'` (las
   * barras por encima y por debajo de la normal) y `'running-mean'`.
   */
  seriesOverrides?: Record<string, Partial<Omit<ChartSeries, 'id' | 'data'>>>
  /** Retoques del eje generado: `'anomaly'`. */
  yAxisOverrides?: Record<string, Partial<Omit<ChartYAxis, 'id'>>>
}

/** Eventos de `GBAnomalyChart`: los de `GBChart`. */
export type AnomalyEmits = ChartEmits
