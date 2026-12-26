import type { LocaleContext } from '@/core/composables/useLocale'
import type { ClimogramMonth } from './climogram'
import type {
  ChartPoint,
  ChartProps,
  ChartRangePoint,
  ChartSeries,
  ChartYAxis,
} from '@/charts/types/chart'
import type { ClimogramProps } from '@/charts/types/ClimogramProps'

const PRECIPITATION_AXIS = 'precipitation'
const TEMPERATURE_AXIS = 'temperature'
const MONTHS = 12
const DEFAULT_YEAR_START = 1
/** Escala de Gaussen: 1 °C a la altura de 2 mm. */
const GAUSSEN_RATIO = 2
/** Pasos "bonitos" del eje de temperatura con Gaussen, y cuántos intervalos caben como mucho. */
const NICE_STEPS = [1, 2, 5, 10, 20, 50, 100]
const MAX_INTERVALS = 6
const PRECIPITATION_COLOR = 'var(--gb-data-cat-1)'
const TEMPERATURE_COLOR = 'var(--gb-data-cat-8)'
/** Amarillo del periodo seco, como en el diagrama de Walter y Lieth. */
const DRY_COLOR = 'var(--gb-data-cat-4)'
const RANGE_OPACITY = 0.15
const DRY_OPACITY = 0.4
const TEMPERATURE_WIDTH = 2.5
/** Un año cualquiera, para nombrar los meses con el formateador de fechas. */
const SAMPLE_YEAR = 2001

/** Lo que el constructor necesita del idioma activo. */
export type ClimogramLocale = Pick<LocaleContext, 't' | 'formatUnit' | 'formatDate'>

/** Un mes ya colocado en el eje: su nombre y sus valores (vacíos si falta). */
interface PlacedMonth {
  label: string
  data: ClimogramMonth | undefined
}

/** Límites y paso de los dos ejes con la escala de Gaussen. */
interface GaussenScale {
  temperature: Pick<ChartYAxis, 'min' | 'max' | 'step'>
  precipitation: Pick<ChartYAxis, 'min' | 'max' | 'step'>
}

/**
 * Construye los props de `GBChart` para un climograma: la precipitación de
 * cada mes en barras (eje izquierdo) y la temperatura media en línea (eje
 * derecho), con la banda de máximas y mínimas si llegan. Con `gaussen`, el
 * eje de precipitación vale el doble que el de temperatura y se sombrea el
 * periodo seco. Función pura: se dibuja igual con cualquier motor.
 *
 * - Ejes: `'precipitation'` (mm) y `'temperature'` (°C).
 * - Series: `'precipitation'`, `'dry'`, `'temperature-range'` y `'temperature'`.
 *
 * @param props - Las props de `GBClimogramChart`.
 * @param locale - Textos, formato de unidades y nombres de los meses del idioma activo.
 * @returns Las props de `GBChart`.
 */
export function buildClimogram(props: ClimogramProps, locale: ClimogramLocale): ChartProps {
  const months = placeMonths(props, locale)
  const scale = props.gaussen ? gaussenScale(props.months) : undefined
  const series = [
    precipitationSeries(months, locale),
    ...(props.gaussen ? drySeries(months, locale) : []),
    ...temperatureRangeSeries(months, locale),
    temperatureSeries(months, locale),
  ].map((generated) => ({
    ...generated,
    ...props.seriesOverrides?.[generated.id],
    id: generated.id,
    data: generated.data,
  }))
  return {
    ...passThrough(props),
    series,
    xAxis: { type: 'category' },
    yAxes: axes(props, scale, locale.t),
    annotations: { y: props.annotations?.y },
  }
}

/** Los 12 meses en el orden del eje, empezando por `yearStart`. */
function placeMonths(props: ClimogramProps, { formatDate }: ClimogramLocale): PlacedMonth[] {
  const start = props.yearStart ?? DEFAULT_YEAR_START
  return Array.from({ length: MONTHS }, (_, index) => {
    const month = ((start - 1 + index) % MONTHS) + 1
    return {
      label: formatDate(new Date(SAMPLE_YEAR, month - 1, 1), { month: 'short' }),
      data: props.months.find((entry) => entry.month === month),
    }
  })
}

function precipitationSeries(
  months: PlacedMonth[],
  { t, formatUnit }: ClimogramLocale,
): ChartSeries {
  const values = months.map((m) => m.data?.precipitation ?? null)
  const total = sumIfComplete(values)
  return {
    id: 'precipitation',
    name: t('climogram.precipitation'),
    legendLabel:
      total === undefined
        ? undefined
        : t('climogram.precipitationLegend', { total: formatUnit(total, 'mm') }),
    type: 'bar',
    data: months.map((m, index): ChartPoint => [m.label, values[index] ?? null]),
    yAxis: PRECIPITATION_AXIS,
    color: PRECIPITATION_COLOR,
  }
}

function temperatureSeries(months: PlacedMonth[], { t, formatUnit }: ClimogramLocale): ChartSeries {
  const values = months.map((m) => m.data?.temperature ?? null)
  const total = sumIfComplete(values)
  return {
    id: 'temperature',
    name: t('climogram.temperature'),
    legendLabel:
      total === undefined
        ? undefined
        : t('climogram.temperatureLegend', { mean: formatUnit(total / MONTHS, '°C') }),
    type: 'line',
    data: months.map((m, index): ChartPoint => [m.label, values[index] ?? null]),
    yAxis: TEMPERATURE_AXIS,
    color: TEMPERATURE_COLOR,
    lineWidth: TEMPERATURE_WIDTH,
  }
}

/** La banda entre la media de las máximas y la de las mínimas, si algún mes las trae. */
function temperatureRangeSeries(months: PlacedMonth[], { t }: ClimogramLocale): ChartSeries[] {
  const points = months.map((m): ChartRangePoint => [
    m.label,
    m.data?.temperatureMin ?? null,
    m.data?.temperatureMax ?? null,
  ])
  if (!points.some(([, low, high]) => low !== null && high !== null)) return []
  return [
    {
      id: 'temperature-range',
      name: t('climogram.temperatureRangeName'),
      legendLabel: t('climogram.temperatureRange'),
      type: 'range',
      data: points,
      yAxis: TEMPERATURE_AXIS,
      color: TEMPERATURE_COLOR,
      opacity: RANGE_OPACITY,
    },
  ]
}

/**
 * El periodo seco de Gaussen, en el eje de precipitación: entre la
 * precipitación y el doble de la temperatura en los meses en que la
 * primera queda por debajo. Los meses vecinos van sin alto, pegados a la
 * curva, para que la banda baje hasta ella; los demás, vacíos.
 */
function drySeries(months: PlacedMonth[], { t }: ClimogramLocale): ChartSeries[] {
  const curves = months.map((m) => dryCurve(m.data))
  const isDry = curves.map((curve) => curve !== undefined && curve.precipitation < curve.limit)
  if (!isDry.some(Boolean)) return []
  const points = months.map((m, index): ChartRangePoint => {
    const curve = curves[index]
    const isNextToDry = Boolean(isDry[index - 1] || isDry[index + 1])
    if (!curve || (!isDry[index] && !isNextToDry)) return [m.label, null, null]
    return [m.label, Math.min(curve.precipitation, curve.limit), curve.limit]
  })
  return [
    {
      id: 'dry',
      name: t('climogram.dryName'),
      legendLabel: t('climogram.dry'),
      type: 'range',
      data: points,
      yAxis: PRECIPITATION_AXIS,
      color: DRY_COLOR,
      opacity: DRY_OPACITY,
    },
  ]
}

/** La precipitación de un mes y su límite de sequía (2T), si tiene los dos datos. */
function dryCurve(
  month: ClimogramMonth | undefined,
): { precipitation: number; limit: number } | undefined {
  if (month?.precipitation == null || month.temperature == null) return undefined
  return { precipitation: month.precipitation, limit: month.temperature * GAUSSEN_RATIO }
}

/** La suma de los 12 meses, o `undefined` si falta alguno. */
function sumIfComplete(values: (number | null)[]): number | undefined {
  if (values.some((value) => value === null)) return undefined
  return values.reduce<number>((total, value) => total + (value ?? 0), 0)
}

/**
 * Límites y paso de los ejes con Gaussen: la temperatura en pasos bonitos
 * desde el 0 (o por debajo, si hiela) hasta cubrir la temperatura y la
 * mitad de la precipitación; la precipitación, el doble. Así las marcas de
 * los dos ejes caen a la misma altura.
 */
function gaussenScale(months: readonly ClimogramMonth[]): GaussenScale | undefined {
  const temperatures = months.flatMap((m) =>
    [m.temperature, m.temperatureMax, m.temperatureMin].filter((v): v is number => v != null),
  )
  const halfRain = months.flatMap((m) =>
    m.precipitation == null ? [] : [m.precipitation / GAUSSEN_RATIO],
  )
  if (!temperatures.length && !halfRain.length) return undefined
  const high = Math.max(0, ...temperatures, ...halfRain)
  const low = Math.min(0, ...temperatures)
  const step =
    NICE_STEPS.find((s) => Math.ceil(high / s) - Math.floor(low / s) <= MAX_INTERVALS) ??
    NICE_STEPS[NICE_STEPS.length - 1] ??
    1
  const min = Math.floor(low / step) * step
  const max = Math.max(Math.ceil(high / step), 1) * step
  return {
    temperature: { min, max, step },
    precipitation: {
      min: min * GAUSSEN_RATIO,
      max: max * GAUSSEN_RATIO,
      step: step * GAUSSEN_RATIO,
    },
  }
}

function axes(
  props: ClimogramProps,
  scale: GaussenScale | undefined,
  t: ClimogramLocale['t'],
): ChartYAxis[] {
  return [
    {
      id: PRECIPITATION_AXIS,
      position: 'left',
      label: t('climogram.precipitation'),
      unit: 'mm',
      beginAtZero: true,
      ...scale?.precipitation,
      ...props.yAxisOverrides?.[PRECIPITATION_AXIS],
    },
    {
      id: TEMPERATURE_AXIS,
      position: 'right',
      label: t('climogram.temperature'),
      unit: '°C',
      // Sin Gaussen, la temperatura no tiene por qué empezar en 0 °C.
      beginAtZero: Boolean(scale),
      ...scale?.temperature,
      ...props.yAxisOverrides?.[TEMPERATURE_AXIS],
    },
  ]
}

/** Lo que pasa tal cual a `GBChart`, con los valores por defecto de esta gráfica. */
function passThrough(props: ClimogramProps): Omit<ChartProps, 'series'> {
  return {
    chartLibrary: props.chartLibrary,
    now: false,
    tooltip: props.tooltip ?? true,
    legend: props.legend ?? 'bottom',
    legendValues: props.legendValues ?? false,
    toolbar: props.toolbar,
    fileName: props.fileName,
    patterns: props.patterns,
    description: props.description,
    dataTable: props.dataTable,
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
