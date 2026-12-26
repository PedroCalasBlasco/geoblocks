import type { LocaleContext } from '@/core/composables/useLocale'
import { hydroYearLabel, placeStatistics, statisticsYears } from './hydroYear'
import { seasonalStatistics, type SeasonalStatistic } from './seasonal'
import {
  lastValue,
  resolveYear,
  withOverrides,
  yearChartPassThrough,
  yearXAxis,
  type YearData,
} from './yearChart'
import type { MessageKey } from '@/core/i18n/messages'
import type {
  ChartPoint,
  ChartProps,
  ChartRangePoint,
  ChartSeries,
  ChartYAxis,
} from '@/charts/types/chart'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import type { SeasonalBand, SeasonalProps, SeasonalVariable } from '@/charts/types/SeasonalProps'
import type { MeasureUnit } from '@/core/utils/format'
import { warnOnce } from '@/core/utils/warn'

const VALUE_AXIS = 'value'
/** Bandas por defecto: el 80 % central de los años y, encima, el 50 %. */
export const DEFAULT_SEASONAL_BANDS: readonly SeasonalBand[] = [
  [10, 90],
  [25, 75],
]
const MEDIAN = 50
const MIN_PERCENTILE = 0
const MAX_PERCENTILE = 100
/** Gris de contexto: el histórico se ve, pero no compite con el año actual. */
const CONTEXT_COLOR = 'var(--gb-color-text-muted)'
/** Opacidad de cada banda: al apilarse, las estrechas (encima) se ven más oscuras. */
const BAND_OPACITY = 0.15
const CURRENT_WIDTH = 3
const SECONDARY_WIDTH = 1.5

/** Título y unidad de cada variable. */
const VARIABLES: Record<SeasonalVariable, { label: MessageKey; unit: MeasureUnit }> = {
  flow: { label: 'seasonal.flow', unit: 'm³/s' },
  level: { label: 'seasonal.level', unit: 'm' },
  volume: { label: 'seasonal.volume', unit: 'hm³' },
  snow: { label: 'seasonal.snow', unit: 'mm' },
  precipitation: { label: 'seasonal.precipitation', unit: 'mm' },
}

/** Lo que el constructor necesita del idioma activo. */
export type SeasonalLocale = Pick<LocaleContext, 't' | 'formatUnit'>

/** Datos ya resueltos de la gráfica: el año, sus puntos y el histórico. */
interface SeasonalData extends YearData {
  statistics: SeasonalStatistic[]
  /** Años de las estadísticas, si salen de `history` (para nombrar el periodo). */
  period: number[]
  /** Pasa un valor al eje: con escala logarítmica, los ≤ 0 se quedan fuera. */
  toAxis: (value: number | null | undefined) => number | null
}

/**
 * Construye los props de `GBChart` para la gráfica estacional de una
 * variable (caudal, nivel, nieve...): el año hidrológico en curso frente a
 * bandas de percentiles y la mediana de los años anteriores, día a día, y,
 * si se pide, el año anterior. Función pura: se dibuja igual con cualquier motor.
 *
 * - Eje (`value`): título y unidad de `variable` (o `label` y `unit`),
 *   lineal o logarítmico (`logScale`).
 * - Series (`'band-10-90'`..., `'median'`, `'previous'`, `'current'`): el
 *   histórico en gris de contexto y el año actual, el más marcado, con su
 *   último valor en la leyenda.
 *
 * @param props - Las props de `GBSeasonalChart`.
 * @param locale - Textos y formato de unidades del idioma activo.
 * @returns Las props de `GBChart`.
 */
export function buildSeasonal(props: SeasonalProps, locale: SeasonalLocale): ChartProps {
  const data = resolveData(props)
  const series = withOverrides(
    [...historySeries(props, data, locale), ...yearSeries(props, data, locale)],
    props.seriesOverrides,
  )
  return {
    ...yearChartPassThrough(props),
    series,
    xAxis: yearXAxis(data, props.xAxis),
    yAxes: [valueAxis(props, locale.t)],
    annotations: props.annotations,
  }
}

function resolveData(props: SeasonalProps): SeasonalData {
  const year = resolveYear(props)
  const history = props.history ?? []
  const options = { yearStart: year.yearStart, ...props.statisticsYears, exclude: [year.year] }
  return {
    ...year,
    statistics:
      props.statistics ?? seasonalStatistics(history, { ...options, percentiles: wanted(props) }),
    period: props.statistics ? [] : statisticsYears(history, options),
    toAxis: (value) => {
      if (value === null || value === undefined || Number.isNaN(value)) return null
      return props.logScale && value <= 0 ? null : value
    },
  }
}

/** Los percentiles que hacen falta: los de las bandas y, si hay mediana, el 50. */
function wanted(props: SeasonalProps): number[] {
  const percentiles = new Set(bandsOf(props).flat())
  if (props.median ?? true) percentiles.add(MEDIAN)
  return Array.from(percentiles).sort((a, b) => a - b)
}

/** Las bandas válidas, de la más ancha a la más estrecha (así las estrechas van encima). */
function bandsOf(props: SeasonalProps): SeasonalBand[] {
  return (props.bands ?? DEFAULT_SEASONAL_BANDS)
    .map(([a, b]): SeasonalBand => [Math.min(a, b), Math.max(a, b)])
    .filter(([low, high]) => low >= MIN_PERCENTILE && high <= MAX_PERCENTILE && low < high)
    .sort((a, b) => b[1] - b[0] - (a[1] - a[0]))
}

/** Las bandas y la mediana, en un grupo de la leyenda con su periodo. */
function historySeries(
  props: SeasonalProps,
  data: SeasonalData,
  locale: SeasonalLocale,
): ChartSeries[] {
  const placed = placeStatistics(data.statistics, data.year, data.yearStart)
  if (!placed.length) return []
  const group = historyGroup(data, locale.t)
  const series = bandsOf(props)
    .filter((band) => band.every((p) => hasPercentile(placed, p)))
    .map((band) => bandSeries(band, placed, data, locale.t))
  if ((props.median ?? true) && hasPercentile(placed, MEDIAN)) {
    series.push(medianSeries(placed, data, locale.t))
  }
  return series.map((generated) => ({ ...generated, legendGroup: group }))
}

/** Si las estadísticas traen un percentil; si no, avisa una vez. */
function hasPercentile(statistics: readonly SeasonalStatistic[], p: number): boolean {
  const isPresent = statistics.some((statistic) => statistic.percentiles[p] !== undefined)
  if (!isPresent) warnOnce('warn.seasonalMissingPercentile', { p })
  return isPresent
}

function bandSeries(
  [low, high]: SeasonalBand,
  placed: readonly (SeasonalStatistic & { date: Date })[],
  data: SeasonalData,
  t: SeasonalLocale['t'],
): ChartSeries {
  const points: ChartRangePoint[] = placed.map((s) => [
    s.date,
    data.toAxis(s.percentiles[low]),
    data.toAxis(s.percentiles[high]),
  ])
  return {
    id: `band-${low}-${high}`,
    ...bandNames(low, high, t),
    type: 'range',
    data: points,
    yAxis: VALUE_AXIS,
    color: CONTEXT_COLOR,
    opacity: BAND_OPACITY,
  }
}

/** Nombre de la banda: "Mínimo–máximo" o, si no, sus dos extremos ("P10–P90"). */
function bandNames(
  low: number,
  high: number,
  t: SeasonalLocale['t'],
): Pick<ChartSeries, 'name' | 'legendLabel'> {
  if (low === MIN_PERCENTILE && high === MAX_PERCENTILE) {
    return { name: t('seasonal.rangeName'), legendLabel: t('seasonal.range') }
  }
  const bounds = { low: boundLabel(low, t), high: boundLabel(high, t) }
  return { name: t('seasonal.bandName', bounds), legendLabel: t('seasonal.band', bounds) }
}

/** "P10", o "Mínimo" y "Máximo" en los extremos. */
function boundLabel(p: number, t: SeasonalLocale['t']): string {
  if (p === MIN_PERCENTILE) return t('seasonal.min')
  if (p === MAX_PERCENTILE) return t('seasonal.max')
  return t('seasonal.percentile', { p })
}

function medianSeries(
  placed: readonly (SeasonalStatistic & { date: Date })[],
  data: SeasonalData,
  t: SeasonalLocale['t'],
): ChartSeries {
  const points: ChartPoint[] = placed.map((s) => [s.date, data.toAxis(s.percentiles[MEDIAN])])
  return {
    id: 'median',
    name: t('seasonal.medianName'),
    legendLabel: t('seasonal.median'),
    type: 'line',
    data: points,
    yAxis: VALUE_AXIS,
    color: CONTEXT_COLOR,
    lineWidth: SECONDARY_WIDTH,
    lineStyle: 'dashed',
  }
}

/** Título del histórico en la leyenda: con su periodo, si sale de `history`. */
function historyGroup(data: SeasonalData, t: SeasonalLocale['t']): string {
  const first = data.period[0]
  const last = data.period[data.period.length - 1]
  if (first === undefined || last === undefined) return t('seasonal.history')
  return t('seasonal.historyPeriod', {
    from: hydroYearLabel(first, data.yearStart),
    to: hydroYearLabel(last, data.yearStart),
  })
}

/** El año anterior (si lo hay) y el actual, con su último valor en la leyenda. */
function yearSeries(
  props: SeasonalProps,
  data: SeasonalData,
  { t, formatUnit }: SeasonalLocale,
): ChartSeries[] {
  const series: ChartSeries[] = []
  if (data.previous.length) {
    series.push({
      id: 'previous',
      name: hydroYearLabel(data.year - 1, data.yearStart),
      type: 'line',
      data: axisPoints(data.previous, data),
      yAxis: VALUE_AXIS,
      color: 'var(--gb-data-cat-2)',
      lineWidth: SECONDARY_WIDTH,
    })
  }
  const name = hydroYearLabel(data.year, data.yearStart)
  const last = lastValue(data.current)
  series.push({
    id: 'current',
    name,
    legendLabel:
      last === undefined
        ? name
        : t('seasonal.currentLegend', { year: name, value: formatUnit(last, unitOf(props)) }),
    type: 'line',
    data: axisPoints(data.current, data),
    yAxis: VALUE_AXIS,
    color: 'var(--gb-data-cat-1)',
    lineWidth: CURRENT_WIDTH,
  })
  return series
}

function axisPoints(points: readonly HydroPoint[], data: SeasonalData): ChartPoint[] {
  return points.map(([date, value]) => [date, data.toAxis(value)])
}

function unitOf(props: SeasonalProps): string {
  return props.unit ?? VARIABLES[props.variable ?? 'flow'].unit
}

function valueAxis(props: SeasonalProps, t: SeasonalLocale['t']): ChartYAxis {
  const isLog = props.logScale ?? false
  return {
    id: VALUE_AXIS,
    position: 'left',
    label: props.label ?? t(VARIABLES[props.variable ?? 'flow'].label),
    unit: unitOf(props),
    scale: isLog ? 'log' : 'linear',
    // En logarítmica no hay cero: el eje empieza donde empiezan los datos.
    beginAtZero: !isLog,
    ...props.yAxisOverrides?.[VALUE_AXIS],
  }
}
