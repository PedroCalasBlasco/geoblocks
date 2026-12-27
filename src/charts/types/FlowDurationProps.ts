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

/** Otra curva de `GBFlowDurationChart`, para comparar (otro periodo, un año seco, otra estación). */
export interface FlowDurationCompare {
  /** Identificador estable: la serie generada es `compare-<id>`. */
  id: string
  /** Nombre en la leyenda. Por defecto, los años que abarca (p. ej. "2022" o "1991–2020"). */
  name?: string
  /** Serie de caudales de la que sale la curva. */
  values: HydroPoint[]
  /** Color CSS. Por defecto, el siguiente de la paleta categórica. */
  color?: string
}

/**
 * Props de `GBFlowDurationChart`.
 *
 * @example
 * ```vue
 * <GBFlowDurationChart :values="caudalesDiarios" />
 * <GBFlowDurationChart
 *   :values="caudales1991a2020"
 *   :compare="[{ id: 'seco', name: '2023', values: caudales2023 }]"
 *   :quantiles="[5, 50, 95]"
 * />
 * ```
 */
export interface FlowDurationProps extends Pick<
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
  /**
   * Serie de caudales de la que sale la curva principal. Cada valor pesa lo
   * mismo, así que conviene una serie regular (p. ej. la media diaria); los nulos no cuentan.
   */
  values?: HydroPoint[]
  /** Nombre de la curva principal. Por defecto, los años que abarca (p. ej. "1991–2020"). */
  name?: string
  /** Otras curvas para comparar con la principal, cada una con su color de la paleta. */
  compare?: FlowDurationCompare[]
  /**
   * Caudales característicos que se marcan sobre la curva principal, como %
   * del tiempo en que se superan (Q10 se supera el 10 % del tiempo). `[]`
   * no marca ninguno.
   * @default [10, 50, 90]
   */
  quantiles?: number[]
  /**
   * Eje de caudal logarítmico: la curva abarca varios órdenes de magnitud y
   * así se leen a la vez las avenidas y el estiaje. Los caudales ≤ 0 no se dibujan en él.
   * @default true
   */
  logScale?: boolean
  /** Título del eje Y. @default "Caudal" (en el idioma activo) */
  label?: string
  /** Unidad de los caudales. @default 'm³/s' */
  unit?: string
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
  /** Eje X (% del tiempo): título y límites. Por defecto, de 0 a 100 %. */
  xAxis?: Pick<ChartXAxisConfig, 'label' | 'min' | 'max'>
  /** Anotaciones adicionales, como en `GBChart` (p. ej. un caudal ecológico en `y`). */
  annotations?: ChartAnnotations
  /**
   * Retoques de las series generadas, por id: `'curve'` (la principal),
   * `'compare-<id>'` y `'quantiles'` (los puntos de los caudales característicos).
   */
  seriesOverrides?: Record<string, Partial<Omit<ChartSeries, 'id' | 'data'>>>
  /** Retoques del eje generado: `'flow'`. */
  yAxisOverrides?: Record<string, Partial<Omit<ChartYAxis, 'id'>>>
}

/** Eventos de `GBFlowDurationChart`: los de `GBChart`. */
export type FlowDurationEmits = ChartEmits
