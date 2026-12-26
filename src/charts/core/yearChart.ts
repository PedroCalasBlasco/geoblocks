import {
  DEFAULT_YEAR_START,
  hydroYearOf,
  hydroYearPoints,
  hydroYearStartDate,
  shiftYears,
} from './hydroYear'
import type {
  ChartProps,
  ChartSeries,
  ChartToolbarConfig,
  ChartXAxisConfig,
} from '@/charts/types/chart'
import type { HydroPoint } from '@/charts/types/HydrographProps'

/**
 * Lo común de las gráficas que dibujan un año hidrológico sobre el
 * histórico de los anteriores (`GBReservoirChart`, `GBSeasonalChart`):
 * qué año se dibuja, sus puntos, el año anterior y el eje de meses.
 */

/** Las fechas del eje, como meses: el año hidrológico se lee de mes en mes. */
const MONTH_TICKS = { month: 'short' } as const

/** Props comunes de las gráficas de un año frente al histórico. */
export interface YearChartProps extends Pick<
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
  current?: HydroPoint[]
  history?: HydroPoint[]
  year?: number
  yearStart?: number
  previousYear?: boolean | HydroPoint[]
  now?: Date | boolean
  tooltip?: ChartProps['tooltip']
  legend?: ChartProps['legend']
  legendValues?: boolean
  toolbar?: boolean | ChartToolbarConfig
  height?: number | string
  xAxis?: Omit<ChartXAxisConfig, 'type'>
  seriesOverrides?: Record<string, Partial<Omit<ChartSeries, 'id' | 'data'>>>
}

/** El año que se dibuja, ya resuelto: sus puntos y los del anterior. */
export interface YearData {
  year: number
  yearStart: number
  current: HydroPoint[]
  /** El año anterior, ya sobre las fechas del actual (vacío si no se pide). */
  previous: HydroPoint[]
}

/**
 * Resuelve el año que se dibuja: el de `year` o el de la última lectura,
 * sus puntos (de `current` o de `history`) y, si se pide, el año anterior
 * pasado a las fechas del actual.
 *
 * @param props - Las props de la gráfica.
 * @returns El año y sus puntos.
 */
export function resolveYear(props: YearChartProps): YearData {
  const yearStart = props.yearStart ?? DEFAULT_YEAR_START
  const history = props.history ?? []
  const year = props.year ?? defaultYear(props, yearStart)
  return {
    year,
    yearStart,
    current: props.current
      ? [...props.current].sort((a, b) => a[0].getTime() - b[0].getTime())
      : hydroYearPoints(history, year, yearStart),
    previous: previousPoints(props, history, year, yearStart),
  }
}

/**
 * El eje de tiempo de un año hidrológico entero, con las fechas como meses.
 *
 * @param data - El año que se dibuja.
 * @param xAxis - Retoques del proyecto.
 * @returns La configuración del eje X.
 */
export function yearXAxis(
  data: YearData,
  xAxis?: Omit<ChartXAxisConfig, 'type'>,
): ChartXAxisConfig {
  return {
    min: hydroYearStartDate(data.year, data.yearStart),
    max: hydroYearStartDate(data.year + 1, data.yearStart),
    format: MONTH_TICKS,
    ...xAxis,
    type: 'time',
  }
}

/**
 * Aplica `seriesOverrides` a las series generadas, sin dejar cambiar su id ni sus datos.
 *
 * @param series - Las series generadas.
 * @param overrides - Retoques por id.
 * @returns Las series retocadas.
 */
export function withOverrides(
  series: readonly ChartSeries[],
  overrides: YearChartProps['seriesOverrides'],
): ChartSeries[] {
  return series.map((generated) => ({
    ...generated,
    ...overrides?.[generated.id],
    id: generated.id,
    data: generated.data,
  }))
}

/**
 * El último valor no nulo de una serie.
 *
 * @param points - Los puntos, en orden.
 * @returns El valor, o `undefined` si no hay ninguno.
 */
export function lastValue(points: readonly HydroPoint[]): number | undefined {
  for (let index = points.length - 1; index >= 0; index--) {
    const value = points[index]?.[1]
    if (value !== null && value !== undefined) return value
  }
  return undefined
}

/**
 * Lo que pasa tal cual a `GBChart`, con los valores por defecto de estas gráficas.
 *
 * @param props - Las props de la gráfica.
 * @returns Las props de `GBChart`, salvo las series.
 */
export function yearChartPassThrough(props: YearChartProps): Omit<ChartProps, 'series'> {
  return {
    chartLibrary: props.chartLibrary,
    now: props.now ?? false,
    tooltip: props.tooltip ?? true,
    legend: props.legend ?? 'bottom',
    legendValues: props.legendValues ?? false,
    zoom: props.zoom,
    toolbar: props.toolbar,
    fileName: props.fileName,
    patterns: props.patterns,
    description: props.description,
    dataTable: props.dataTable,
    currentTime: props.currentTime,
    syncGroup: props.syncGroup,
    height: props.height,
    animation: props.animation,
    loading: props.loading,
    emptyText: props.emptyText,
    error: props.error,
    theme: props.theme,
    ariaLabel: props.ariaLabel,
    nativeOptions: props.nativeOptions,
  }
}

/** El año de la última lectura (de `current` o de `history`) o, sin datos, el de hoy. */
function defaultYear(props: YearChartProps, yearStart: number): number {
  const points = props.current?.length ? props.current : (props.history ?? [])
  const last = points.reduce<Date | undefined>(
    (latest, [date]) => (!latest || date > latest ? date : latest),
    undefined,
  )
  return hydroYearOf(last ?? new Date(), yearStart)
}

function previousPoints(
  props: YearChartProps,
  history: readonly HydroPoint[],
  year: number,
  yearStart: number,
): HydroPoint[] {
  if (!props.previousYear) return []
  const points =
    props.previousYear === true ? hydroYearPoints(history, year - 1, yearStart) : props.previousYear
  return shiftYears(points)
}
