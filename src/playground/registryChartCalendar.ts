import GBChart from '@/charts/components/GBChart.vue'
import {
  CHART_EVENTS,
  CHART_INTERACTION_FIELDS,
  CHART_LIBRARY_FIELD,
  CHART_THEME_FIELD,
  chartBindings,
} from './chartFields'
import type { PropField } from './propTypes'
import type { RegistryEntry } from './registry'
import type { ChartCalendarConfig, ChartSeries } from '@/charts/types/chart'
import { DEMO_DAILY_RAIN } from './utils/calendarExample'

/**
 * Entrada "GBChart: calendario" del playground (la incluye
 * `registryCharts.ts`): `GBChart` con `calendar`, con la lluvia diaria de
 * ejemplo repartida a mano en una serie por tramo. El calendario con sus
 * tramos calculados es `GBCalendarChart`.
 */

type Values = Record<string, unknown>

const CALENDAR_HEIGHT = 360
/** Tramos de lluvia (mm): desde `from` (incluido) hasta el siguiente; los días secos, sin casilla de color. */
const CLASSES = [
  { id: 'debil', name: '0,1–5 mm', from: 0.1, color: 'var(--gb-data-seq-300)' },
  { id: 'moderada', name: '5–15 mm', from: 5, color: 'var(--gb-data-seq-400)' },
  { id: 'fuerte', name: '15–30 mm', from: 15, color: 'var(--gb-data-seq-550)' },
  { id: 'muy-fuerte', name: '≥ 30 mm', from: 30, color: 'var(--gb-data-seq-700)' },
] as const
/** Mes con el que empieza el año hidrológico. */
const OCTOBER = 10
const ONE_YEAR = 365

const CALENDAR_SCHEMA: PropField[] = [
  CHART_LIBRARY_FIELD,
  {
    key: 'years',
    label: { es: 'Años de datos', en: 'Years of data' },
    type: 'select',
    options: ['1', '2'],
    default: '1',
    playgroundOnly: true,
    description: {
      es: 'Del playground: uno o dos años hidrológicos de lluvia diaria; cada año, una fila del calendario.',
      en: 'Playground only: one or two hydrological years of daily rainfall; each year, one calendar row.',
    },
  },
  {
    key: 'startMonth',
    label: { es: 'Mes de inicio (startMonth)', en: 'Start month (startMonth)' },
    type: 'select',
    options: ['1', '10'],
    optionLabels: {
      1: { es: 'Enero (año natural)', en: 'January (calendar year)' },
      10: { es: 'Octubre (año hidrológico)', en: 'October (hydrological year)' },
    },
    default: '10',
    description: {
      es: 'calendar.startMonth: mes (1–12) con el que empieza cada fila. Por defecto, 1.',
      en: 'calendar.startMonth: month (1–12) each row starts with. Defaults to 1.',
    },
  },
  {
    key: 'orient',
    label: { es: 'Orientación (orient)', en: 'Orientation (orient)' },
    type: 'select',
    options: ['auto', 'horizontal', 'vertical'],
    default: 'auto',
    docType: "'auto' | 'horizontal' | 'vertical'",
    description: {
      es: 'calendar.orient: un año por fila (semanas en columnas) o por columna (semanas hacia abajo). auto elige la que deja las casillas más grandes.',
      en: 'calendar.orient: one year per row (weeks in columns) or per column (weeks downwards). auto picks the one with the largest cells.',
    },
  },
  {
    key: 'firstDay',
    label: { es: 'Primer día (firstDay)', en: 'First day (firstDay)' },
    type: 'select',
    options: ['', '1', '0'],
    optionLabels: {
      '': { es: 'El del idioma', en: 'The locale one' },
      1: { es: 'Lunes', en: 'Monday' },
      0: { es: 'Domingo', en: 'Sunday' },
    },
    default: '',
    docType: '0 | 1',
    description: {
      es: 'calendar.firstDay: primer día de la semana. Por defecto, el del idioma (lunes en es y en, domingo en en-US).',
      en: 'calendar.firstDay: first day of the week. Defaults to the locale one (Monday in es and en, Sunday in en-US).',
    },
  },
  ...CHART_INTERACTION_FIELDS.filter(({ key }) => key !== 'zoom'),
  {
    key: 'height',
    label: { es: 'Alto (px)', en: 'Height (px)' },
    type: 'number',
    default: CALENDAR_HEIGHT,
    min: 160,
    max: 900,
    step: 20,
  },
  CHART_THEME_FIELD,
]

/** Una serie por tramo, con los días de lluvia de ese tramo. */
function calendarSeries(values: Values): ChartSeries[] {
  const days = values.years === '2' ? DEMO_DAILY_RAIN : DEMO_DAILY_RAIN.slice(-ONE_YEAR)
  return CLASSES.map(({ id, name, from, color }, index) => {
    const to = CLASSES[index + 1]?.from ?? Infinity
    return {
      id,
      name,
      type: 'bar',
      color,
      data: days.filter(([, mm]) => mm >= from && mm < to),
    }
  })
}

function calendarConfig(values: Values): ChartCalendarConfig {
  return {
    startMonth: Number(values.startMonth),
    orient: values.orient as ChartCalendarConfig['orient'],
    firstDay: values.firstDay === '' ? undefined : (Number(values.firstDay) as 0 | 1),
  }
}

function calendarSnippet(values: Values): string {
  const config = [
    ...(values.startMonth === String(OCTOBER) ? [`startMonth: ${OCTOBER}`] : []),
    ...(values.orient !== 'auto' ? [`orient: '${String(values.orient)}'`] : []),
    ...(values.firstDay ? [`firstDay: ${String(values.firstDay)}`] : []),
  ]
  const attributes = [
    ':series="series"',
    config.length ? `:calendar="{ ${config.join(', ')} }"` : 'calendar',
    ":y-axes=\"[{ id: 'lluvia', label: 'Lluvia', unit: 'mm' }]\"",
    ...(values.chartLibrary === 'chartjs' ? ['chart-library="chartjs"'] : []),
    ...(values.patterns ? ['patterns'] : []),
    ...(values.height !== CALENDAR_HEIGHT ? [`:height="${String(values.height)}"`] : []),
    ...(values.theme ? [`theme="${String(values.theme)}"`] : []),
  ]
  return `<script setup lang="ts">
import { GBChart } from '@pedrocalasblasco/geoblocks/charts'
import type { ChartSeries } from '@pedrocalasblasco/geoblocks/charts'

// Una serie por tramo; cada punto, [día, lluvia en mm]. La casilla toma el color de su serie.
const series: ChartSeries[] = [
  { id: 'debil', name: '0,1–5 mm', type: 'bar', color: 'var(--gb-data-seq-300)', data: [[new Date(2025, 9, 3), 2.4] /* ... */] },
  // ...
]
</script>

<template>
  <GBChart
    ${attributes.join('\n    ')}
  />
</template>`
}

export const chartCalendarEntry: RegistryEntry = {
  id: 'gb-chart-calendar',
  name: 'GBChart: calendario',
  title: { es: 'GBChart: calendario', en: 'GBChart: calendar' },
  category: 'charts',
  description: {
    es: 'GBChart con calendar: un calendario de calor con un año por fila, las semanas en columnas y una casilla por día del color de su serie, con líneas entre meses y el mismo tooltip, leyenda, tramas, exportación y tabla de datos que en el resto de gráficas. Con los dos motores.',
    en: 'GBChart with calendar: a heat calendar with one year per row, weeks in columns and one cell per day in the colour of its series, with lines between months and the same tooltip, legend, patterns, export and data table as the other charts. With both engines.',
  },
  propsSchema: CALENDAR_SCHEMA,
  events: CHART_EVENTS,
  toProps: (values) => ({
    chartLibrary: values.chartLibrary,
    series: calendarSeries(values),
    calendar: calendarConfig(values),
    yAxes: [{ id: 'lluvia', label: 'Lluvia', unit: 'mm' }],
    tooltip: values.tooltip === 'time' ? 'time' : values.tooltip !== 'false',
    legend: values.legend,
    legendValues: values.legendValues,
    toolbar: values.toolbar,
    fileName: values.fileName || undefined,
    patterns: values.patterns,
    dataTable: values.dataTable,
    ariaLabel: values.ariaLabel || undefined,
    description: values.description || undefined,
    animation: values.animation,
    height: values.height,
    theme: values.theme || undefined,
  }),
  toSnippet: calendarSnippet,
  notes: {
    es: 'Datos inventados: la lluvia diaria de una estación mediterránea, repartida a mano en una serie por tramo (los días secos quedan sin color). En Chart.js, que no tiene calendario, lo dibuja un plugin propio con la misma geometría que el calendario de ECharts.',
    en: 'Made-up data: the daily rainfall of a Mediterranean station, split by hand into one series per band (dry days stay uncoloured). In Chart.js, which has no calendar, our own plugin draws it with the same geometry as the ECharts calendar.',
  },
  component: GBChart,
  bindings: chartBindings,
}
