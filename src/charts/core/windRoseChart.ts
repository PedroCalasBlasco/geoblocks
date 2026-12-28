import type { LocaleContext } from '@/core/composables/useLocale'
import type { MessageKey } from '@/core/i18n/messages'
import { WIND_CALM, WIND_SPEED_CLASSES, windRoseTable, type WindRoseTable } from './windRose'
import type { ChartProps, ChartSeries, ChartYAxis } from '@/charts/types/chart'
import type { WindRoseProps } from '@/charts/types/WindRoseProps'

const FREQUENCY_AXIS = 'frequency'
const CLASS_PREFIX = 'class-'
const STACK = 'wind'
const DEFAULT_SECTORS = 16
const DEFAULT_UNIT = 'm/s'
const FULL_TURN = 360
/** Los 16 rumbos, desde el norte en el sentido de las agujas del reloj (sus claves de texto). */
const DIRECTION_KEYS = [
  'windRose.n', 'windRose.nne', 'windRose.ne', 'windRose.ene',
  'windRose.e', 'windRose.ese', 'windRose.se', 'windRose.sse',
  'windRose.s', 'windRose.ssw', 'windRose.sw', 'windRose.wsw',
  'windRose.w', 'windRose.wnw', 'windRose.nw', 'windRose.nnw',
] as const satisfies readonly MessageKey[] // prettier-ignore
/**
 * Tramo de la paleta secuencial para las clases (`--gb-data-seq-300` a
 * `-700`): los pasos más claros no contrastan con la superficie.
 */
const SEQUENTIAL_FROM = 4
const SEQUENTIAL_TO = 12
const SEQUENTIAL_FIRST = 100
const SEQUENTIAL_STEP = 50

/** Lo que el constructor necesita del idioma activo. */
export type WindRoseLocale = Pick<LocaleContext, 't' | 'formatNumber' | 'formatUnit'>

/**
 * Construye los props de `GBChart` para una rosa de vientos: en cada rumbo,
 * una barra con el % del tiempo de cada clase de velocidad apilada hacia
 * fuera, en la paleta secuencial (más oscura, más velocidad), y el % de
 * calmas en el centro. Función pura: se dibuja igual con cualquier motor.
 *
 * - Ángulo: los rumbos (N, NNE…), el norte arriba y en sentido horario.
 * - Radio (`frequency`): % del tiempo.
 * - Series: `'class-<i>'`, una por clase de velocidad.
 *
 * @param props - Las props de `GBWindRoseChart`.
 * @param locale - Textos y formatos del idioma activo.
 * @returns Las props de `GBChart`.
 */
export function buildWindRose(props: WindRoseProps, locale: WindRoseLocale): ChartProps {
  const unit = props.unit ?? DEFAULT_UNIT
  const classes = props.speedClasses?.length ? props.speedClasses : WIND_SPEED_CLASSES[unit]
  const table = roseTable(props, classes)
  const sectors = table.frequencies[0]?.length ?? props.sectors ?? DEFAULT_SECTORS
  const directions = directionNames(sectors, locale)
  const series = table.frequencies
    .map((row, index) => classSeries(row, index, table.frequencies.length, directions))
    .map((generated, index) => ({
      ...generated,
      name: className(classes, index, unit, locale),
      ...props.seriesOverrides?.[generated.id],
      id: generated.id,
      data: generated.data,
    }))
  return {
    ...passThrough(props),
    series,
    polar: { center: { label: locale.t('windRose.calm'), value: table.calm ?? 0 } },
    xAxis: { type: 'category', label: locale.t('windRose.direction') },
    yAxes: [frequencyAxis(props, locale.t)],
  }
}

/** La tabla de la rosa: la que llega en `table` o, si no, la calculada con las observaciones. */
function roseTable(props: WindRoseProps, classes: readonly number[]): WindRoseTable {
  if (props.table) return props.table
  if (!props.observations?.length) return { frequencies: [], calm: 0 }
  return windRoseTable(props.observations, {
    sectors: props.sectors ?? DEFAULT_SECTORS,
    speedClasses: classes,
    calm: props.calm ?? WIND_CALM[props.unit ?? DEFAULT_UNIT],
  })
}

/** Una clase de velocidad: su % en cada rumbo, apilado con las demás. */
function classSeries(
  row: readonly number[],
  index: number,
  count: number,
  directions: readonly string[],
): ChartSeries {
  return {
    id: `${CLASS_PREFIX}${index}`,
    name: '',
    type: 'bar',
    stack: STACK,
    yAxis: FREQUENCY_AXIS,
    color: classColor(index, count),
    data: directions.map((direction, sector) => [direction, row[sector] ?? 0]),
  }
}

/** Los nombres de los rumbos: N, NNE… con 4, 8 o 16; en grados con otro número. */
function directionNames(sectors: number, { t, formatNumber }: WindRoseLocale): string[] {
  const step = DIRECTION_KEYS.length / sectors
  return Array.from({ length: sectors }, (_, index) => {
    const key = Number.isInteger(step) ? DIRECTION_KEYS[index * step] : undefined
    return key ? t(key) : `${formatNumber((index * FULL_TURN) / sectors)}°`
  })
}

/** "0 – 2 m/s"…, y la última sin tope: "10 m/s o más". */
function className(
  classes: readonly number[],
  index: number,
  unit: string,
  { t, formatNumber, formatUnit }: WindRoseLocale,
): string {
  const from = classes[index]
  if (from === undefined) return t('windRose.class', { n: index + 1 })
  const to = classes[index + 1]
  if (to === undefined) return t('legend.classAbove', { value: formatUnit(from, unit) })
  return t('legend.classRange', { from: formatNumber(from), to: formatUnit(to, unit) })
}

/** El color de una clase: pasos de la paleta secuencial repartidos de la más clara a la más oscura. */
function classColor(index: number, count: number): string {
  const share = count > 1 ? index / (count - 1) : 1
  const step = Math.round(SEQUENTIAL_FROM + share * (SEQUENTIAL_TO - SEQUENTIAL_FROM))
  return `var(--gb-data-seq-${SEQUENTIAL_FIRST + step * SEQUENTIAL_STEP})`
}

function frequencyAxis(props: WindRoseProps, t: WindRoseLocale['t']): ChartYAxis {
  return {
    id: FREQUENCY_AXIS,
    label: t('windRose.frequency'),
    unit: '%',
    ...props.yAxisOverrides?.[FREQUENCY_AXIS],
  }
}

/** Lo que pasa tal cual a `GBChart`, con los valores por defecto de esta gráfica. */
function passThrough(props: WindRoseProps): Omit<ChartProps, 'series'> {
  return {
    chartLibrary: props.chartLibrary,
    tooltip: props.tooltip ?? true,
    legend: props.legend ?? 'bottom',
    legendValues: props.legendValues ?? false,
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
