import type { ClimogramMonth } from '@/charts/core/climogram'
import type {
  ChartAnnotations,
  ChartEmits,
  ChartProps,
  ChartSeries,
  ChartToolbarConfig,
  ChartYAxis,
} from './chart'

export type { ClimogramMonth }

/**
 * Props de `GBClimogramChart`.
 *
 * @example
 * ```vue
 * <GBClimogramChart :months="normales" gaussen />
 * <GBClimogramChart :months="climateNormals({ precipitation, temperature })" :year-start="10" />
 * ```
 */
export interface ClimogramProps extends Pick<
  ChartProps,
  | 'chartLibrary'
  | 'fileName'
  | 'patterns'
  | 'description'
  | 'dataTable'
  | 'animation'
  | 'loading'
  | 'emptyText'
  | 'error'
  | 'theme'
  | 'ariaLabel'
  | 'nativeOptions'
> {
  /**
   * Los meses: precipitación total (mm) y temperatura media (°C), y, si se
   * quiere la banda, las medias de las máximas y de las mínimas. En
   * cualquier orden; un mes que falte queda vacío. `climateNormals` los
   * calcula desde series diarias.
   */
  months: ClimogramMonth[]
  /**
   * Escala de Gaussen: el eje de precipitación vale el doble que el de
   * temperatura (10 °C a la altura de 20 mm) y se sombrean los meses secos,
   * en los que la precipitación queda por debajo de la curva de temperatura.
   * @default false
   */
  gaussen?: boolean
  /** Mes con el que empieza el eje (1–12): 10 para el año hidrológico. @default 1 (enero) */
  yearStart?: number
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
  /** Anotaciones de los ejes Y (`'precipitation'` y `'temperature'`), como en `GBChart`. */
  annotations?: Pick<ChartAnnotations, 'y'>
  /**
   * Retoques de las series generadas, por id: `'precipitation'`,
   * `'temperature'`, `'temperature-range'` y `'dry'` (el periodo seco).
   */
  seriesOverrides?: Record<string, Partial<Omit<ChartSeries, 'id' | 'data'>>>
  /** Retoques de los ejes generados: `'precipitation'` y `'temperature'`. */
  yAxisOverrides?: Record<string, Partial<Omit<ChartYAxis, 'id'>>>
}

/** Eventos de `GBClimogramChart`: los de `GBChart`. */
export type ClimogramEmits = ChartEmits
