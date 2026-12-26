import type { LocaleContext } from '@/core/composables/useLocale'
import { hydroYearLabel, placeStatistics, statisticsYears } from './hydroYear'
import { reservoirStatistics, type ReservoirStatistic } from './reservoir'
import {
  lastValue,
  resolveYear,
  withOverrides,
  yearChartPassThrough,
  yearXAxis,
  type YearData,
} from './yearChart'
import type {
  ChartPoint,
  ChartProps,
  ChartRangePoint,
  ChartSeries,
  ChartYAnnotation,
  ChartYAxis,
} from '@/charts/types/chart'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import type { ReservoirProps } from '@/charts/types/ReservoirProps'

const VOLUME_AXIS = 'volume'
const PERCENT = 100
/** Gris de contexto: el histórico se ve, pero no compite con el año actual. */
const CONTEXT_COLOR = 'var(--gb-color-text-muted)'
const RANGE_OPACITY = 0.18
const CURRENT_WIDTH = 3
const SECONDARY_WIDTH = 1.5

/** Lo que el constructor necesita del idioma activo. */
export type ReservoirLocale = Pick<LocaleContext, 't' | 'formatUnit'>

/** Datos ya resueltos de la gráfica: el año, sus puntos y el histórico. */
interface ReservoirData extends YearData {
  statistics: ReservoirStatistic[]
  /** Años de las estadísticas, si salen de `history` (para nombrar el periodo). */
  period: number[]
}

/**
 * Construye los props de `GBChart` para la gráfica de un embalse: el año
 * hidrológico en curso frente a la banda mínimo–máximo y la media de los
 * años anteriores, con la capacidad como línea y, si se pide, el año
 * anterior. Función pura: se dibuja igual con cualquier motor.
 *
 * - Eje (`volume`): hm³ o, con `display: 'percent'`, % de la capacidad.
 * - Series (`'range'`, `'mean'`, `'previous'`, `'current'`): el histórico
 *   en gris de contexto y el año actual, el más marcado, con su último
 *   volumen y su % de llenado en la leyenda.
 *
 * @param props - Las props de `GBReservoirChart`.
 * @param locale - Textos y formato de unidades del idioma activo.
 * @returns Las props de `GBChart`.
 */
export function buildReservoir(props: ReservoirProps, locale: ReservoirLocale): ChartProps {
  const data = resolveData(props)
  const toAxis = axisScale(props)
  const series = withOverrides(
    [...historySeries(data, toAxis, locale), ...yearSeries(props, data, toAxis, locale)],
    props.seriesOverrides,
  )
  return {
    ...yearChartPassThrough(props),
    series,
    xAxis: yearXAxis(data, props.xAxis),
    yAxes: [volumeAxis(props, locale)],
    annotations: {
      x: props.annotations?.x,
      y: [capacityLine(props, locale), ...(props.annotations?.y ?? [])],
    },
  }
}

function resolveData(props: ReservoirProps): ReservoirData {
  const year = resolveYear(props)
  const history = props.history ?? []
  const options = { yearStart: year.yearStart, ...props.statisticsYears, exclude: [year.year] }
  return {
    ...year,
    statistics: props.statistics ?? reservoirStatistics(history, options),
    period: props.statistics ? [] : statisticsYears(history, options),
  }
}

/** Pasa un volumen a la unidad del eje. */
function axisScale(props: ReservoirProps): (value: number) => number {
  if (props.display !== 'percent' || props.capacity <= 0) return (value) => value
  return (value) => (value / props.capacity) * PERCENT
}

/** La banda mínimo–máximo y la media, en un grupo de la leyenda con su periodo. */
function historySeries(
  data: ReservoirData,
  toAxis: (value: number) => number,
  { t }: ReservoirLocale,
): ChartSeries[] {
  const placed = placeStatistics(data.statistics, data.year, data.yearStart)
  if (!placed.length) return []
  const group = historyGroup(data, t)
  const range: ChartRangePoint[] = placed.map((s) => [s.date, toAxis(s.min), toAxis(s.max)])
  const mean: ChartPoint[] = placed.map((s) => [s.date, toAxis(s.mean)])
  return [
    {
      id: 'range',
      name: t('reservoir.rangeName'),
      legendLabel: t('reservoir.range'),
      legendGroup: group,
      type: 'range',
      data: range,
      yAxis: VOLUME_AXIS,
      color: CONTEXT_COLOR,
      opacity: RANGE_OPACITY,
    },
    {
      id: 'mean',
      name: t('reservoir.meanName'),
      legendLabel: t('reservoir.mean'),
      legendGroup: group,
      type: 'line',
      data: mean,
      yAxis: VOLUME_AXIS,
      color: CONTEXT_COLOR,
      lineWidth: SECONDARY_WIDTH,
      lineStyle: 'dashed',
    },
  ]
}

/** Título del histórico en la leyenda: con su periodo, si sale de `history`. */
function historyGroup(data: ReservoirData, t: ReservoirLocale['t']): string {
  const first = data.period[0]
  const last = data.period[data.period.length - 1]
  if (first === undefined || last === undefined) return t('reservoir.history')
  return t('reservoir.historyPeriod', {
    from: hydroYearLabel(first, data.yearStart),
    to: hydroYearLabel(last, data.yearStart),
  })
}

/** El año anterior (si lo hay) y el actual, con su último valor en la leyenda. */
function yearSeries(
  props: ReservoirProps,
  data: ReservoirData,
  toAxis: (value: number) => number,
  locale: ReservoirLocale,
): ChartSeries[] {
  const series: ChartSeries[] = []
  if (data.previous.length) {
    series.push({
      id: 'previous',
      name: hydroYearLabel(data.year - 1, data.yearStart),
      type: 'line',
      data: scalePoints(data.previous, toAxis),
      yAxis: VOLUME_AXIS,
      color: 'var(--gb-data-cat-2)',
      lineWidth: SECONDARY_WIDTH,
    })
  }
  const name = hydroYearLabel(data.year, data.yearStart)
  series.push({
    id: 'current',
    name,
    legendLabel: currentLegend(name, data.current, props.capacity, locale),
    type: 'line',
    data: scalePoints(data.current, toAxis),
    yAxis: VOLUME_AXIS,
    color: 'var(--gb-data-cat-1)',
    lineWidth: CURRENT_WIDTH,
  })
  return series
}

/** "2025-26: 845 hm³ (70,4 %)": el último volumen y su llenado. Sin datos, solo el año. */
function currentLegend(
  name: string,
  points: readonly HydroPoint[],
  capacity: number,
  { t, formatUnit }: ReservoirLocale,
): string {
  const last = lastValue(points)
  if (last === undefined) return name
  return t('reservoir.currentLegend', {
    year: name,
    volume: formatUnit(last, 'hm³'),
    percent: capacity > 0 ? formatUnit((last / capacity) * PERCENT, '%') : '—',
  })
}

function scalePoints(
  points: readonly HydroPoint[],
  toAxis: (value: number) => number,
): ChartPoint[] {
  return points.map(([date, value]) => [date, value === null ? null : toAxis(value)])
}

function volumeAxis(props: ReservoirProps, { t }: ReservoirLocale): ChartYAxis {
  const isPercent = props.display === 'percent'
  return {
    id: VOLUME_AXIS,
    position: 'left',
    label: t('reservoir.volume'),
    unit: isPercent ? '%' : 'hm³',
    beginAtZero: true,
    ...props.yAxisOverrides?.[VOLUME_AXIS],
  }
}

/** La capacidad, arriba: el 100 % o su volumen. */
function capacityLine(props: ReservoirProps, { t, formatUnit }: ReservoirLocale): ChartYAnnotation {
  return {
    yAxis: VOLUME_AXIS,
    value: props.display === 'percent' ? PERCENT : props.capacity,
    label: t('reservoir.capacity', { value: formatUnit(props.capacity, 'hm³') }),
    lineStyle: 'solid',
  }
}
