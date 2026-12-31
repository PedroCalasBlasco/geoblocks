import GBCalendarChart from '@/charts/components/GBCalendarChart.vue'
import {
  CHART_EVENTS,
  CHART_INTERACTION_FIELDS,
  CHART_LIBRARY_FIELD,
  CHART_THEME_FIELD,
  chartBindings,
} from './chartFields'
import type { PropField } from './propTypes'
import type { CodeExample, RegistryEntry } from './registry'
import type { CalendarClass } from '@/charts/types/CalendarChartProps'
import { DEMO_DAILY_RAIN } from './utils/calendarExample'
import { docField } from './yearChartFields'

/** Entrada de `GBCalendarChart` en el playground (la incluye `registryCharts.ts`). */

type Values = Record<string, unknown>

/** Alto por defecto de `GBCalendarChart`. */
const CALENDAR_HEIGHT = 320
const ONE_YEAR = 365
/** Mes con el que empieza el año hidrológico. */
const OCTOBER = 10
/** Umbrales fijos del selector (mm). */
const FIXED_THRESHOLDS = [1, 10, 30]
/** Clases por niveles de aviso del selector: lluvia diaria (mm) desde la que salta cada uno. */
const LEVEL_CLASSES: CalendarClass[] = [
  { from: 0, level: 'normal' },
  { from: 20, level: 'amarillo' },
  { from: 40, level: 'naranja' },
  { from: 60, level: 'rojo' },
]

const CALENDAR_CHART_SCHEMA: PropField[] = [
  CHART_LIBRARY_FIELD,
  {
    key: 'years',
    label: { es: 'Años de datos', en: 'Years of data' },
    type: 'select',
    options: ['1', '2'],
    default: '1',
    playgroundOnly: true,
    description: {
      es: 'Del playground: uno o dos años hidrológicos de lluvia diaria.',
      en: 'Playground only: one or two hydrological years of daily rainfall.',
    },
  },
  {
    key: 'classes',
    label: { es: 'Clases', en: 'Classes' },
    type: 'select',
    options: ['auto', 'thresholds', 'levels'],
    optionLabels: {
      auto: { es: 'Umbrales redondos (por defecto)', en: 'Round thresholds (default)' },
      thresholds: { es: 'thresholds: [1, 10, 30]', en: 'thresholds: [1, 10, 30]' },
      levels: { es: 'classes: niveles de aviso', en: 'classes: alert levels' },
    },
    default: 'auto',
    playgroundOnly: true,
    description: {
      es: 'Del playground: cómo se reparten los días en clases. Por defecto, umbrales redondos según los datos; thresholds fija los umbrales y classes da a cada clase su nombre y color (aquí, niveles de aviso con level).',
      en: 'Playground only: how the days are split into classes. By default, round thresholds from the data; thresholds sets the thresholds and classes gives each class its name and colour (here, alert levels with level).',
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
      es: 'mes (1–12) con el que empieza cada fila. Por defecto, 1.',
      en: 'month (1–12) each row starts with. Defaults to 1.',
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
      es: 'un año por fila (semanas en columnas) o por columna (semanas hacia abajo). auto elige la que deja las casillas más grandes.',
      en: 'one year per row (weeks in columns) or per column (weeks downwards). auto picks the one with the largest cells.',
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
      es: 'primer día de la semana. Por defecto, el del idioma (lunes en es y en, domingo en en-US).',
      en: 'first day of the week. Defaults to the locale one (Monday in es and en, Sunday in en-US).',
    },
  },
  ...CHART_INTERACTION_FIELDS.filter(({ key }) => key !== 'zoom' && key !== 'legendValues').map(
    (field) => (field.key === 'legend' ? { ...field, default: 'bottom' } : field),
  ),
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
  docField('values', 'HydroPoint[]', '—', {
    es: 'Puntos [instante, valor]. Si hay varios en un día (datos horarios, diezminutales...), se juntan con aggregate; null no cuenta.',
    en: 'Points [instant, value]. If a day has several (hourly, 10-minute data...), aggregate combines them; null does not count.',
  }),
  docField('aggregate', "'sum' | 'mean' | 'max' | 'min'", "'sum'", {
    es: 'Cómo se juntan los valores de un día: suma (lluvia), media (caudal, temperatura), máximo o mínimo.',
    en: 'How the values of a day are combined: sum (rainfall), mean (flow, temperature), maximum or minimum.',
  }),
  docField('thresholds', 'number[]', '—', {
    es: 'Umbrales entre clases, de menor a mayor: con [1, 10], "Menos de 1", "1 – 10" y "10 o más". Por defecto, umbrales redondos según los datos (calendarThresholds). Cada clase toma un paso de la paleta secuencial.',
    en: 'Thresholds between classes, ascending: with [1, 10], "Below 1", "1 – 10" and "10 or more". By default, round thresholds from the data (calendarThresholds). Each class takes a step of the sequential palette.',
  }),
  docField('classes', 'CalendarClass[]', '—', {
    es: 'Clases { from, level?, name?, color? }, cada una desde from hasta la siguiente. level pone el nombre y el color de un nivel de aviso. Mandan sobre thresholds.',
    en: 'Classes { from, level?, name?, color? }, each from from up to the next one. level sets the name and colour of an alert level. They win over thresholds.',
  }),
  docField('unit', 'MeasureUnit | string', '—', {
    es: 'Unidad de los valores: en los nombres de las clases, el tooltip y la tabla.',
    en: 'Unit of the values: in the class names, the tooltip and the table.',
  }),
]

const CALENDAR_CHART_EXAMPLES: CodeExample[] = [
  {
    title: { es: 'Caudal medio con niveles de aviso', en: 'Mean flow with alert levels' },
    description: {
      es: 'Con datos diezminutales, aggregate junta cada día; classes con level pinta cada día con el color de su nivel y lo nombra en la leyenda.',
      en: 'With 10-minute data, aggregate combines each day; classes with level paints each day in the colour of its level and names it in the legend.',
    },
    code: `<GBCalendarChart
  :values="caudal10min"
  aggregate="max"
  unit="m³/s"
  :classes="[
    { from: 0, level: 'normal' },
    { from: 120, level: 'amarillo' },
    { from: 250, level: 'naranja' },
    { from: 400, level: 'rojo' },
  ]"
/>`,
  },
  {
    title: { es: 'Calcular aparte', en: 'Computing apart' },
    description: {
      es: 'dailyValues() y calendarThresholds() son las funciones puras que usa la gráfica: sirven para una tabla o un mapa con las mismas clases.',
      en: 'dailyValues() and calendarThresholds() are the pure functions the chart uses: they serve a table or a map with the same classes.',
    },
    code: `import { calendarThresholds, dailyValues } from '@pedrocalasblasco/geoblocks/charts'

const dias = dailyValues(lluvia10min, 'sum')
const umbrales = calendarThresholds(dias.map(([, mm]) => mm))`,
  },
]

function classProps(values: Values): { thresholds?: number[]; classes?: CalendarClass[] } {
  if (values.classes === 'thresholds') return { thresholds: FIXED_THRESHOLDS }
  if (values.classes === 'levels') return { classes: LEVEL_CLASSES }
  return {}
}

function calendarChartSnippet(values: Values): string {
  const levels = LEVEL_CLASSES.map(
    ({ from, level }) => `{ from: ${from}, level: '${level ?? ''}' }`,
  )
  const flags: [unknown, string][] = [
    [values.chartLibrary === 'chartjs', 'chart-library="chartjs"'],
    [values.classes === 'thresholds', `:thresholds="[${FIXED_THRESHOLDS.join(', ')}]"`],
    [values.classes === 'levels', `:classes="[${levels.join(', ')}]"`],
    [values.startMonth === String(OCTOBER), `:start-month="${OCTOBER}"`],
    [values.orient !== 'auto', `orient="${String(values.orient)}"`],
    [values.firstDay, `:first-day="${String(values.firstDay)}"`],
    [values.toolbar, 'toolbar'],
    [values.legend !== 'bottom', `legend="${String(values.legend)}"`],
    [values.tooltip === 'time', 'tooltip="time"'],
    [values.tooltip === 'false', ':tooltip="false"'],
    [values.patterns, 'patterns'],
    [values.height !== CALENDAR_HEIGHT, `:height="${String(values.height)}"`],
    [values.theme, `theme="${String(values.theme)}"`],
  ]
  const attributes = [
    ':values="lluvia"',
    'unit="mm"',
    ...flags.filter(([isOn]) => Boolean(isOn)).map(([, attribute]) => attribute),
  ]
  return `<script setup lang="ts">
import { GBCalendarChart } from '@pedrocalasblasco/geoblocks/charts'
import type { HydroPoint } from '@pedrocalasblasco/geoblocks/charts'

// Lluvia [instante, mm]: diaria o más fina (se suma por día).
const lluvia: HydroPoint[] = await cargarLluvia()
</script>

<template>
  <GBCalendarChart
    ${attributes.join('\n    ')}
  />
</template>`
}

export const calendarChartEntry: RegistryEntry = {
  id: 'gb-calendar-chart',
  name: 'GBCalendarChart',
  category: 'charts',
  description: {
    es: 'Calendario de calor: un año por fila (o por columna), con las semanas en columnas y una casilla por día del color de su clase. Junta los valores de cada día y los reparte en clases por umbrales: redondos según los datos, fijos o con nombre y color propios, como los niveles de aviso.',
    en: 'Heat calendar: one year per row (or per column), with weeks in columns and one cell per day in the colour of its class. It combines the values of each day and splits them into classes by thresholds: round ones from the data, fixed ones or classes with their own name and colour, such as alert levels.',
  },
  propsSchema: CALENDAR_CHART_SCHEMA,
  events: CHART_EVENTS,
  examples: CALENDAR_CHART_EXAMPLES,
  toProps: (values) => ({
    chartLibrary: values.chartLibrary,
    values: values.years === '2' ? DEMO_DAILY_RAIN : DEMO_DAILY_RAIN.slice(-ONE_YEAR),
    unit: 'mm',
    ...classProps(values),
    startMonth: Number(values.startMonth),
    orient: values.orient,
    firstDay: values.firstDay === '' ? undefined : Number(values.firstDay),
    tooltip: values.tooltip === 'time' ? 'time' : values.tooltip !== 'false',
    legend: values.legend,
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
  toSnippet: calendarChartSnippet,
  notes: {
    es: 'Datos inventados: la lluvia diaria de una estación mediterránea, la misma que en "GBChart: calendario", que la reparte a mano. Los días secos caen en la primera clase; los umbrales de los niveles de aviso también son inventados.',
    en: 'Made-up data: the daily rainfall of a Mediterranean station, the same as in "GBChart: calendar", which splits it by hand. Dry days fall into the first class; the alert level thresholds are made up too.',
  },
  component: GBCalendarChart,
  bindings: chartBindings,
}
