import type { LocaleContext } from '@/core/composables/useLocale'
import { anomalies, runningMean } from './anomaly'
import type { MessageKey } from '@/core/i18n/messages'
import type {
  ChartPoint,
  ChartProps,
  ChartSeries,
  ChartXAxisConfig,
  ChartYAnnotation,
  ChartYAxis,
} from '@/charts/types/chart'
import type { AnomalyPolarity, AnomalyProps, AnomalyVariable } from '@/charts/types/AnomalyProps'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import type { MeasureUnit } from '@/core/utils/format'

const ANOMALY_AXIS = 'anomaly'
const STACK = 'anomaly'
const WARM_COLOR = 'var(--gb-data-div-warm-2)'
const COOL_COLOR = 'var(--gb-data-div-cool-2)'
/** Gris de contexto: la media móvil resume las barras sin competir con ellas. */
const MEAN_COLOR = 'var(--gb-color-text-muted)'
const MEAN_WIDTH = 2.5
const DAY_MS = 86_400_000
/** Separación típica entre fechas (en días) a partir de la que la serie es anual o mensual. */
const YEARLY_GAP_DAYS = 300
const MONTHLY_GAP_DAYS = [27, 32] as const

/** Título, unidad y colores de cada variable. */
const VARIABLES: Record<
  AnomalyVariable,
  { label: MessageKey; unit: MeasureUnit; polarity: AnomalyPolarity }
> = {
  temperature: { label: 'anomaly.temperature', unit: '°C', polarity: 'warm-positive' },
  precipitation: { label: 'anomaly.precipitation', unit: 'mm', polarity: 'cool-positive' },
  flow: { label: 'anomaly.flow', unit: 'm³/s', polarity: 'cool-positive' },
}

/** Cada cuánto va la serie: decide cómo se escriben sus fechas. */
type Period = 'year' | 'month' | 'other'

/** Lo que el constructor necesita del idioma activo. */
export type AnomalyLocale = Pick<LocaleContext, 't'>

/**
 * Construye los props de `GBChart` para una gráfica de anomalías: cada
 * periodo (mes o año) como una barra que sube o baja desde la normal, en
 * color cálido o frío según el signo, y, si se pide, la media móvil. Función
 * pura: se dibuja igual con cualquier motor.
 *
 * - Eje (`anomaly`): título y unidad de `variable` (o `label` y `unit`), o % con `mode: 'percent'`.
 * - Series: `'above'` y `'below'` (las barras por encima y por debajo de la normal) y `'running-mean'`.
 *
 * @param props - Las props de `GBAnomalyChart`.
 * @param locale - Textos del idioma activo.
 * @returns Las props de `GBChart`.
 */
export function buildAnomaly(props: AnomalyProps, { t }: AnomalyLocale): ChartProps {
  const points = resolveAnomalies(props)
  const period = periodOf(points)
  const series = [...barSeries(props, points, t), ...meanSeries(props, points, period, t)].map(
    (generated) => ({
      ...generated,
      ...props.seriesOverrides?.[generated.id],
      id: generated.id,
      data: generated.data,
    }),
  )
  return {
    ...passThrough(props),
    series,
    xAxis: { ...periodFormats(period), ...props.xAxis, type: 'time' },
    yAxes: [anomalyAxis(props, t)],
    annotations: {
      x: props.annotations?.x,
      y: [normalLine(t), ...(props.annotations?.y ?? [])],
    },
  }
}

/** Las anomalías: las dadas o las de `values` frente a `normal`, en orden. */
function resolveAnomalies(props: AnomalyProps): HydroPoint[] {
  const points =
    props.anomalies ??
    (props.values && props.normal !== undefined
      ? anomalies(props.values, props.normal, props.mode ?? 'difference')
      : [])
  return [...points].sort((a, b) => a[0].getTime() - b[0].getTime())
}

/** Las barras, partidas por signo para pintar cada una con su color. */
function barSeries(
  props: AnomalyProps,
  points: HydroPoint[],
  t: AnomalyLocale['t'],
): ChartSeries[] {
  const isWarmPositive = polarityOf(props) === 'warm-positive'
  const above: ChartPoint[] = points.map(([date, v]) => [date, v !== null && v > 0 ? v : null])
  const below: ChartPoint[] = points.map(([date, v]) => [date, v !== null && v < 0 ? v : null])
  return [
    {
      id: 'above',
      name: t('anomaly.above'),
      type: 'bar',
      data: above,
      yAxis: ANOMALY_AXIS,
      stack: STACK,
      color: isWarmPositive ? WARM_COLOR : COOL_COLOR,
    },
    {
      id: 'below',
      name: t('anomaly.below'),
      type: 'bar',
      data: below,
      yAxis: ANOMALY_AXIS,
      stack: STACK,
      color: isWarmPositive ? COOL_COLOR : WARM_COLOR,
    },
  ]
}

function meanSeries(
  props: AnomalyProps,
  points: HydroPoint[],
  period: Period,
  t: AnomalyLocale['t'],
): ChartSeries[] {
  if (!props.runningMean || props.runningMean < 2) return []
  const count = Math.round(props.runningMean)
  const names: Record<Period, MessageKey> = {
    year: 'anomaly.runningMeanYears',
    month: 'anomaly.runningMeanMonths',
    other: 'anomaly.runningMean',
  }
  return [
    {
      id: 'running-mean',
      name: t(names[period], { count }),
      type: 'line',
      data: runningMean(points, count),
      yAxis: ANOMALY_AXIS,
      color: MEAN_COLOR,
      lineWidth: MEAN_WIDTH,
    },
  ]
}

function polarityOf(props: AnomalyProps): AnomalyPolarity {
  return props.polarity ?? VARIABLES[props.variable ?? 'temperature'].polarity
}

/** Si la serie es anual o mensual, por la separación típica (la mediana) entre sus fechas. */
function periodOf(points: readonly HydroPoint[]): Period {
  const gaps = points
    .slice(1)
    .map(([date], index) => (date.getTime() - (points[index]?.[0].getTime() ?? 0)) / DAY_MS)
    .sort((a, b) => a - b)
  const median = gaps[Math.floor(gaps.length / 2)]
  if (median === undefined) return 'other'
  if (median >= YEARLY_GAP_DAYS) return 'year'
  return median >= MONTHLY_GAP_DAYS[0] && median <= MONTHLY_GAP_DAYS[1] ? 'month' : 'other'
}

/** Las fechas como años o como meses, en el eje y en el tooltip. */
function periodFormats(period: Period): Omit<ChartXAxisConfig, 'type'> {
  if (period === 'year') return { format: { year: 'numeric' }, tooltipFormat: { year: 'numeric' } }
  if (period === 'month') {
    return {
      format: { month: 'short', year: 'numeric' },
      tooltipFormat: { month: 'long', year: 'numeric' },
    }
  }
  return { tooltipFormat: 'date' }
}

function anomalyAxis(props: AnomalyProps, t: AnomalyLocale['t']): ChartYAxis {
  const preset = VARIABLES[props.variable ?? 'temperature']
  return {
    id: ANOMALY_AXIS,
    position: 'left',
    label: props.label ?? t(preset.label),
    unit: props.mode === 'percent' ? '%' : (props.unit ?? preset.unit),
    beginAtZero: true,
    ...props.yAxisOverrides?.[ANOMALY_AXIS],
  }
}

/** La normal, en el 0: la referencia de las barras. */
function normalLine(t: AnomalyLocale['t']): ChartYAnnotation {
  return { yAxis: ANOMALY_AXIS, value: 0, label: t('anomaly.normal'), lineStyle: 'solid' }
}

/** Lo que pasa tal cual a `GBChart`, con los valores por defecto de esta gráfica. */
function passThrough(props: AnomalyProps): Omit<ChartProps, 'series'> {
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
