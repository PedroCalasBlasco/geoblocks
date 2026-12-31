import type { LocaleContext } from '@/core/composables/useLocale'
import type { MessageKey } from '@/core/i18n/messages'
import { calendarThresholds, classOf, dailyValues, type DailyValue } from './calendarClasses'
import { sequentialClassColor } from './color'
import type { ChartPoint, ChartProps, ChartSeries, ChartYAxis } from '@/charts/types/chart'
import type { CalendarChartProps, CalendarClass } from '@/charts/types/CalendarChartProps'

const VALUE_AXIS = 'value'
const CLASS_PREFIX = 'class-'
const DEFAULT_AGGREGATE = 'sum'

/** Lo que el constructor necesita del idioma activo. */
export type CalendarLocale = Pick<LocaleContext, 't' | 'formatNumber' | 'formatUnit'>

/** Una clase ya resuelta: límite inferior, nombre y color. */
interface ResolvedClass {
  from: number
  name: string
  color: string
}

/**
 * Construye los props de `GBChart` para un calendario de calor: un valor
 * por día (los de cada día, juntos con `aggregate`) y cada casilla del color
 * de su clase. Las clases salen de `classes`, de `thresholds` o, por
 * defecto, de umbrales redondos según los datos, en la paleta secuencial
 * (más oscura, más valor). Función pura: se dibuja igual con cualquier motor.
 *
 * - Series: `'class-<i>'`, una por clase, con sus días.
 * - Eje: `'value'`, con la unidad.
 *
 * @param props - Las props de `GBCalendarChart`.
 * @param locale - Textos y formatos del idioma activo.
 * @returns Las props de `GBChart`.
 */
export function buildCalendar(props: CalendarChartProps, locale: CalendarLocale): ChartProps {
  const days = dailyValues(props.values ?? [], props.aggregate ?? DEFAULT_AGGREGATE)
  const classes = resolveClasses(props, days, locale)
  const lowers = classes.map((item) => item.from)
  const byClass = classes.map((): ChartPoint[] => [])
  for (const [day, value] of days) byClass[classOf(value, lowers)]?.push([day, value])
  const series = classes.map((item, index) => {
    const id = `${CLASS_PREFIX}${index}`
    const generated: ChartSeries = {
      id,
      name: item.name,
      type: 'bar',
      yAxis: VALUE_AXIS,
      color: item.color,
      data: byClass[index] ?? [],
    }
    return { ...generated, ...props.seriesOverrides?.[id], id, data: generated.data }
  })
  return {
    ...passThrough(props),
    series,
    calendar: { startMonth: props.startMonth, firstDay: props.firstDay, orient: props.orient },
    xAxis: { type: 'time', label: locale.t('calendarChart.day') },
    yAxes: [valueAxis(props, locale.t)],
  }
}

/** Las clases: las de `classes` o, si no, una más que umbrales (por debajo del primero, entre cada par y desde el último). */
function resolveClasses(
  props: CalendarChartProps,
  days: readonly DailyValue[],
  locale: CalendarLocale,
): ResolvedClass[] {
  if (props.classes?.length) {
    const sorted = [...props.classes].sort((a, b) => a.from - b.from)
    return sorted.map((item, index) => customClass(item, index, sorted, props.unit, locale))
  }
  const thresholds = [...(props.thresholds ?? calendarThresholds(days.map(([, value]) => value)))]
    .filter(Number.isFinite)
    .sort((a, b) => a - b)
  const lowers = [-Infinity, ...thresholds]
  return lowers.map((from, index) => ({
    from,
    name: rangeName(from, lowers[index + 1], props.unit, locale),
    color: sequentialClassColor(index, lowers.length),
  }))
}

/** Una clase de `classes`: sus valores o, si faltan, los de su nivel, su tramo y la paleta. */
function customClass(
  item: CalendarClass,
  index: number,
  sorted: readonly CalendarClass[],
  unit: string | undefined,
  locale: CalendarLocale,
): ResolvedClass {
  const levelKey: MessageKey | undefined = item.level && `detail.level.${item.level}`
  const fallbackName = levelKey
    ? locale.t(levelKey)
    : rangeName(index ? item.from : -Infinity, sorted[index + 1]?.from, unit, locale)
  const fallbackColor = item.level
    ? `var(--gb-alert-${item.level})`
    : sequentialClassColor(index, sorted.length)
  return { from: item.from, name: item.name ?? fallbackName, color: item.color ?? fallbackColor }
}

/** "Menos de 1 mm", "1 – 5 mm", "20 mm o más"; con una sola clase, "Todos los días". */
function rangeName(
  from: number,
  to: number | undefined,
  unit: string | undefined,
  { t, formatNumber, formatUnit }: CalendarLocale,
): string {
  const hasFrom = Number.isFinite(from)
  if (!hasFrom && to === undefined) return t('calendarChart.all')
  if (!hasFrom) return t('legend.classBelow', { value: withUnit(to ?? 0) })
  if (to === undefined) return t('legend.classAbove', { value: withUnit(from) })
  return t('legend.classRange', { from: formatNumber(from), to: withUnit(to) })

  function withUnit(value: number): string {
    return unit ? formatUnit(value, unit) : formatNumber(value)
  }
}

function valueAxis(props: CalendarChartProps, t: CalendarLocale['t']): ChartYAxis {
  return {
    id: VALUE_AXIS,
    label: t('calendarChart.value'),
    unit: props.unit,
    ...props.yAxisOverrides?.[VALUE_AXIS],
  }
}

/** Lo que pasa tal cual a `GBChart`, con los valores por defecto de esta gráfica. */
function passThrough(props: CalendarChartProps): Omit<ChartProps, 'series'> {
  return {
    chartLibrary: props.chartLibrary,
    tooltip: props.tooltip ?? true,
    legend: props.legend ?? 'bottom',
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
