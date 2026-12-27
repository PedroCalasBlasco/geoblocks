import type { LocaleContext } from '@/core/composables/useLocale'
import { flowDurationCurve, flowQuantile } from './flowDuration'
import type {
  ChartPoint,
  ChartProps,
  ChartSeries,
  ChartXAnnotation,
  ChartYAxis,
} from '@/charts/types/chart'
import type { FlowDurationProps } from '@/charts/types/FlowDurationProps'
import type { HydroPoint } from '@/charts/types/HydrographProps'

const FLOW_AXIS = 'flow'
const CURVE_ID = 'curve'
const QUANTILES_ID = 'quantiles'
const COMPARE_PREFIX = 'compare-'
const DEFAULT_QUANTILES = [10, 50, 90] as const
const DEFAULT_UNIT = 'm³/s'
/** Color de la curva principal: el primero de la paleta, el que toma si no se fija otro. */
const CURVE_COLOR = 'var(--gb-data-cat-1)'
const CURVE_WIDTH = 2.5
const PERCENT_RANGE = { min: 0, max: 100 } as const

/** Lo que el constructor necesita del idioma activo. */
export type FlowDurationLocale = Pick<
  LocaleContext,
  't' | 'formatDate' | 'formatNumber' | 'formatUnit'
>

/**
 * Construye los props de `GBChart` para una curva de caudales clasificados:
 * para cada % del tiempo (eje X, de 0 a 100 %), el caudal que se supera
 * durante ese tiempo, con los caudales característicos (Q10, Q50, Q90)
 * marcados y, si se pide, otras curvas para comparar. Función pura: se
 * dibuja igual con cualquier motor.
 *
 * - Eje (`flow`): caudal, logarítmico salvo `logScale: false`.
 * - Series: `'curve'`, `'compare-<id>'` y `'quantiles'`.
 *
 * @param props - Las props de `GBFlowDurationChart`.
 * @param locale - Textos y formatos del idioma activo.
 * @returns Las props de `GBChart`.
 */
export function buildFlowDuration(
  props: FlowDurationProps,
  locale: FlowDurationLocale,
): ChartProps {
  const values = props.values ?? []
  const quantiles = quantilePoints(props, values)
  const series = [
    ...curveSeries(props, values, locale),
    ...quantileSeries(props, quantiles, locale.t),
  ].map((generated) => ({
    ...generated,
    ...props.seriesOverrides?.[generated.id],
    id: generated.id,
    data: generated.data,
  }))
  return {
    ...passThrough(props),
    series,
    xAxis: {
      label: locale.t('flowDuration.exceedance'),
      ...PERCENT_RANGE,
      ...props.xAxis,
      type: 'value',
      unit: '%',
    },
    yAxes: [flowAxis(props, locale.t)],
    annotations: {
      x: [...quantileLines(props, quantiles, locale), ...(props.annotations?.x ?? [])],
      y: props.annotations?.y,
    },
  }
}

/** La curva principal y las de comparación (sin color: toman la paleta en orden). */
function curveSeries(
  props: FlowDurationProps,
  values: HydroPoint[],
  locale: FlowDurationLocale,
): ChartSeries[] {
  const curves: ChartSeries[] = []
  if (values.length) {
    curves.push({
      id: CURVE_ID,
      name: props.name ?? periodName(values, locale),
      type: 'line',
      data: toAxis(props, flowDurationCurve(values)),
      yAxis: FLOW_AXIS,
      lineWidth: CURVE_WIDTH,
    })
  }
  for (const other of props.compare ?? []) {
    curves.push({
      id: `${COMPARE_PREFIX}${other.id}`,
      name: other.name ?? periodName(other.values, locale),
      type: 'line',
      data: toAxis(props, flowDurationCurve(other.values)),
      yAxis: FLOW_AXIS,
      color: other.color,
    })
  }
  return curves
}

/** Los caudales característicos de la curva principal: `[% del tiempo, caudal]`. */
function quantilePoints(props: FlowDurationProps, values: HydroPoint[]): [number, number][] {
  if (!values.length) return []
  return (props.quantiles ?? DEFAULT_QUANTILES)
    .filter((p) => p >= PERCENT_RANGE.min && p <= PERCENT_RANGE.max)
    .flatMap((p) => {
      const flow = flowQuantile(values, p)
      return flow === null ? [] : [[p, flow] as [number, number]]
    })
}

/** Los puntos de los caudales característicos, del color de la curva principal. */
function quantileSeries(
  props: FlowDurationProps,
  quantiles: [number, number][],
  t: FlowDurationLocale['t'],
): ChartSeries[] {
  if (!quantiles.length) return []
  return [
    {
      id: QUANTILES_ID,
      name: t('flowDuration.quantiles'),
      type: 'scatter',
      data: toAxis(props, quantiles),
      yAxis: FLOW_AXIS,
      color: props.seriesOverrides?.[CURVE_ID]?.color ?? CURVE_COLOR,
    },
  ]
}

/** Una línea vertical en cada caudal característico, con su nombre y su valor ("Q90: 1,2 m³/s"). */
function quantileLines(
  props: FlowDurationProps,
  quantiles: [number, number][],
  { t, formatNumber, formatUnit }: FlowDurationLocale,
): ChartXAnnotation[] {
  return quantiles.map(([p, flow]) => ({
    value: p,
    label: t('flowDuration.quantileLabel', {
      p: formatNumber(p),
      value: formatUnit(flow, props.unit ?? DEFAULT_UNIT),
    }),
  }))
}

/** Pasa los caudales al eje: con escala logarítmica, los ≤ 0 se quedan fuera. */
function toAxis(props: FlowDurationProps, points: [number, number][]): ChartPoint[] {
  const isLog = props.logScale ?? true
  return points.map(([p, flow]) => [p, isLog && flow <= 0 ? null : flow])
}

/** Los años que abarca una serie: "2023", "1991–2020", o un nombre genérico sin fechas. */
function periodName(values: readonly HydroPoint[], { t, formatDate }: FlowDurationLocale): string {
  const times = values.map(([date]) => date.getTime()).filter(Number.isFinite)
  if (!times.length) return t('flowDuration.curve')
  const from = formatDate(Math.min(...times), { year: 'numeric' })
  const to = formatDate(Math.max(...times), { year: 'numeric' })
  return from === to ? from : t('flowDuration.period', { from, to })
}

function flowAxis(props: FlowDurationProps, t: FlowDurationLocale['t']): ChartYAxis {
  const isLog = props.logScale ?? true
  return {
    id: FLOW_AXIS,
    position: 'left',
    label: props.label ?? t('flowDuration.flow'),
    unit: props.unit ?? DEFAULT_UNIT,
    scale: isLog ? 'log' : 'linear',
    // En logarítmica no hay cero: el eje empieza donde empiezan los datos.
    beginAtZero: !isLog,
    ...props.yAxisOverrides?.[FLOW_AXIS],
  }
}

/** Lo que pasa tal cual a `GBChart`, con los valores por defecto de esta gráfica. */
function passThrough(props: FlowDurationProps): Omit<ChartProps, 'series'> {
  return {
    chartLibrary: props.chartLibrary,
    tooltip: props.tooltip ?? true,
    legend: props.legend ?? 'bottom',
    legendValues: props.legendValues ?? false,
    zoom: props.zoom,
    toolbar: props.toolbar,
    fileName: props.fileName,
    patterns: props.patterns,
    description: props.description,
    dataTable: props.dataTable,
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
