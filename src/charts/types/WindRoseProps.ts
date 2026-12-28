import type { ChartEmits, ChartProps, ChartSeries, ChartToolbarConfig, ChartYAxis } from './chart'
import type { WindObservation, WindRoseTable, WindSpeedUnit } from '@/charts/core/windRose'

export type { WindObservation, WindRoseTable, WindSpeedUnit }

/** Rumbos de `GBWindRoseChart`. */
export type WindRoseSectors = 8 | 16

/**
 * Props de `GBWindRoseChart`.
 *
 * @example
 * ```vue
 * <GBWindRoseChart :observations="viento" />
 * <GBWindRoseChart
 *   :observations="viento"
 *   :sectors="8"
 *   unit="km/h"
 *   :speed-classes="[0, 10, 20, 40]"
 * />
 * <GBWindRoseChart :table="{ frequencies: tablaPublicada, calm: 4.2 }" />
 * ```
 */
export interface WindRoseProps extends Pick<
  ChartProps,
  | 'chartLibrary'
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
   * Observaciones de viento (dirección de procedencia en grados y velocidad
   * en `unit`), de las que sale la rosa con `windRoseTable`. Cada una pesa lo
   * mismo, así que conviene una serie regular (p. ej. diezminutal u horaria).
   */
  observations?: WindObservation[]
  /**
   * La rosa ya calculada: % de cada clase de velocidad (filas) en cada rumbo
   * (columnas, desde el norte en sentido horario) y % de calmas. Si llega,
   * manda sobre `observations`, y sus columnas fijan los rumbos.
   */
  table?: WindRoseTable
  /**
   * Rumbos en que se reparte el círculo (con `observations`).
   * @default 16
   */
  sectors?: WindRoseSectors
  /**
   * Límite inferior de cada clase de velocidad, de menor a mayor: la
   * última no tiene tope ("10 m/s o más").
   * @default [0, 2, 4, 6, 8, 10] en m/s; [0, 10, 20, 30, 40, 50] en km/h
   */
  speedClasses?: number[]
  /**
   * Unidad de las velocidades (de las observaciones y de las clases).
   * @default 'm/s'
   */
  unit?: WindSpeedUnit
  /**
   * Umbral de calma: por debajo de esta velocidad, el viento no cuenta en
   * ningún rumbo y su % sale en el centro, la tabla de datos y la descripción.
   * @default 0.5 en m/s; 2 en km/h
   */
  calm?: number
  /** Tooltip, como en `GBChart`: por defecto, todas las clases del rumbo. @default true */
  tooltip?: ChartProps['tooltip']
  /** Leyenda, como en `GBChart`. @default 'bottom' */
  legend?: ChartProps['legend']
  /** Valores de cada clase en la leyenda bajo el cursor. @default false */
  legendValues?: boolean
  /** Barra de herramientas, como en `GBChart`. */
  toolbar?: boolean | ChartToolbarConfig
  /** Alto total (px, o CSS si es string). @default 400 */
  height?: number | string
  /**
   * Retoques de las series generadas, por id: `'class-<i>'`, una por clase
   * de velocidad desde la 0 (p. ej. otro color).
   */
  seriesOverrides?: Record<string, Partial<Omit<ChartSeries, 'id' | 'data'>>>
  /**
   * Retoques del eje generado: `'frequency'` (el radio). Con `max`, varias
   * rosas comparten escala.
   */
  yAxisOverrides?: Record<string, Partial<Omit<ChartYAxis, 'id'>>>
}

/** Eventos de `GBWindRoseChart`: los de `GBChart` (en `x`, el nombre del rumbo). */
export type WindRoseEmits = ChartEmits
