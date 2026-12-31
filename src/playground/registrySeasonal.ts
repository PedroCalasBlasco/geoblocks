import GBSeasonalChart from '@/charts/components/GBSeasonalChart.vue'
import type { SeasonalBand } from '@/charts/types/SeasonalProps'
import {
  CHART_EVENTS,
  CHART_INTERACTION_FIELDS,
  CHART_LIBRARY_FIELD,
  CHART_THEME_FIELD,
  chartBindings,
} from './chartFields'
import type { PropField, TypeDoc } from './propTypes'
import type { CodeExample, RegistryEntry } from './registry'
import { DEMO_FLOW_HISTORY, DEMO_FLOW_STATION } from './utils/seasonalExample'
import {
  docField,
  HEIGHT_FIELD,
  HYDRO_YEAR_FIELD,
  NOW_FIELD,
  previousYearField,
  statisticsYearsField,
  yearChartAttributes,
  yearChartProps,
} from './yearChartFields'
import { SEASONAL_GUIDE } from './chartGuides'

/** Entrada de `GBSeasonalChart` en el playground (la incluye `registryCharts.ts`). */

type Values = Record<string, unknown>

/** Juegos de bandas del selector, por nombre; el primero es el de por defecto. */
const BAND_PRESETS: Record<string, readonly SeasonalBand[]> = {
  '10-90,25-75': [
    [10, 90],
    [25, 75],
  ],
  '0-100,10-90': [
    [0, 100],
    [10, 90],
  ],
  '25-75': [[25, 75]],
  '0-100': [[0, 100]],
}
const DEFAULT_BANDS = '10-90,25-75'
const VARIABLES = ['flow', 'level', 'volume', 'snow', 'precipitation']

const SEASONAL_SCHEMA: PropField[] = [
  CHART_LIBRARY_FIELD,
  {
    key: 'logScale',
    label: { es: 'Escala logarítmica', en: 'Log scale' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Del estiaje a una avenida hay varios órdenes de magnitud: en logarítmica se ven los dos. Los valores ≤ 0 no se dibujan.',
      en: 'From low water to a flood there are several orders of magnitude: a log scale shows both. Values ≤ 0 are not drawn.',
    },
  },
  {
    key: 'bands',
    label: { es: 'Bandas (bands)', en: 'Bands (bands)' },
    type: 'select',
    options: Object.keys(BAND_PRESETS),
    optionLabels: {
      '10-90,25-75': { es: 'P10–P90 y P25–P75', en: 'P10–P90 and P25–P75' },
      '0-100,10-90': { es: 'Mínimo–máximo y P10–P90', en: 'Min–max and P10–P90' },
      '25-75': { es: 'P25–P75', en: 'P25–P75' },
      '0-100': { es: 'Mínimo–máximo', en: 'Min–max' },
    },
    default: DEFAULT_BANDS,
    docType: 'SeasonalBand[]',
    description: {
      es: 'Pares de percentiles: 0 es el mínimo y 100 el máximo. Por defecto, [[10, 90], [25, 75]]; las anchas se ven más claras.',
      en: 'Pairs of percentiles: 0 is the minimum and 100 the maximum. By default, [[10, 90], [25, 75]]; the wide ones look lighter.',
    },
  },
  {
    key: 'median',
    label: { es: 'Mediana', en: 'Median' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'variable',
    label: { es: 'Variable', en: 'Variable' },
    type: 'select',
    options: VARIABLES,
    default: 'flow',
    docType: "'flow' | 'level' | 'volume' | 'snow' | 'precipitation'",
    description: {
      es: 'Da el título del eje y la unidad (m³/s, m, hm³, mm, mm). Los datos del ejemplo son caudales: cambia solo los textos. Para otra variable, label y unit.',
      en: 'Gives the axis title and the unit (m³/s, m, hm³, mm, mm). The example data are flows: it only changes the texts. For another variable, label and unit.',
    },
  },
  {
    key: 'unit',
    label: { es: 'Unidad (unit)', en: 'Unit (unit)' },
    type: 'string',
    default: '',
    description: {
      es: 'Vacío: la de variable.',
      en: 'Empty: that of variable.',
    },
  },
  {
    key: 'label',
    label: { es: 'Título del eje (label)', en: 'Axis title (label)' },
    type: 'string',
    default: '',
    description: {
      es: 'Vacío: el de variable, traducido.',
      en: 'Empty: that of variable, translated.',
    },
  },
  previousYearField({
    es: 'Línea fina con el año hidrológico anterior sobre las fechas del actual: true lo saca de history; o sus valores aparte.',
    en: "Thin line with the previous hydrological year on the current one's dates: true takes it from history; or pass its values apart.",
  }),
  HYDRO_YEAR_FIELD,
  statisticsYearsField('SeasonalStatisticsYears', {
    es: '{ from, to }: los años de history que entran en las bandas y la mediana. Vacío: todos menos el que se dibuja.',
    en: '{ from, to }: the years of history in the bands and the median. Empty: all but the drawn one.',
  }),
  NOW_FIELD,
  ...CHART_INTERACTION_FIELDS.map((field) =>
    field.key === 'legend' ? { ...field, default: 'bottom' } : field,
  ),
  HEIGHT_FIELD,
  CHART_THEME_FIELD,
  docField('history', 'HydroPoint[]', '—', {
    es: 'Valores de varios años en una sola serie ([fecha, valor], diaria o semanal; varias lecturas de un día cuentan como su media): de ella salen las bandas, la mediana, el año anterior y, si falta current, el actual. En el ejemplo, caudales diarios desde 2000.',
    en: 'Values of several years in one series ([date, value], daily or weekly; several readings of a day count as their mean): the bands, the median, the previous year and, without current, the current one come from it. In the example, daily flows since 2000.',
  }),
  docField('current', 'HydroPoint[]', '—', {
    es: 'Valores del año que se dibuja. Sin ellos, los de ese año en history.',
    en: 'Values of the drawn year. Without them, those of that year in history.',
  }),
  docField('statistics', 'SeasonalStatistic[]', '—', {
    es: 'Percentiles ya calculados por día del año (p. ej. por el servidor): mandan sobre history. seasonalStatistics() los calcula con la misma forma.',
    en: 'Percentiles already computed per day of the year (e.g. by the server): they win over history. seasonalStatistics() computes them in the same shape.',
  }),
  docField('yearStart', 'number', '10', {
    es: 'Mes en que empieza el año hidrológico (1–12): octubre, como en España.',
    en: 'Month the hydrological year starts (1–12): October, as in Spain.',
  }),
]

const SEASONAL_STATISTIC_DOC: TypeDoc = {
  name: 'SeasonalStatistic',
  description: {
    es: 'Percentiles de un día del año (mes y día del calendario): lo que dibujan las bandas y la mediana.',
    en: 'Percentiles of one day of the year (calendar month and day): what the bands and the median draw.',
  },
  fields: [
    {
      key: 'month',
      type: 'number',
      required: true,
      description: { es: 'Mes, de 1 a 12.', en: 'Month, 1 to 12.' },
    },
    {
      key: 'day',
      type: 'number',
      required: true,
      description: { es: 'Día del mes.', en: 'Day of the month.' },
    },
    {
      key: 'percentiles',
      type: 'Record<number, number>',
      required: true,
      description: {
        es: 'Valor de cada percentil por su número: { 10: 2.1, 50: 4.8, 90: 12.3 }. Tiene que traer los de bands y, con median, el 50.',
        en: 'Value of each percentile by its number: { 10: 2.1, 50: 4.8, 90: 12.3 }. It must have those of bands and, with median, the 50th.',
      },
    },
    {
      key: 'count',
      type: 'number',
      description: { es: 'Años con dato ese día.', en: 'Years with data that day.' },
    },
  ],
}

const SEASONAL_SNIPPET_SCRIPT = `<script setup lang="ts">
import { GBSeasonalChart } from '@pedrocalasblasco/geoblocks/charts'
import type { HydroPoint } from '@pedrocalasblasco/geoblocks/charts'

// Caudales en m³/s de varios años, en una sola serie ([fecha, valor], diaria o semanal).
const caudales: HydroPoint[] = await cargarCaudales('${DEMO_FLOW_STATION}')
</script>`

const SEASONAL_EXAMPLES: CodeExample[] = [
  {
    title: { es: 'Otra variable', en: 'Another variable' },
    description: {
      es: 'variable da el título y la unidad de las más comunes. Para cualquier otra, label y unit; con bands, el mínimo–máximo en vez de los percentiles.',
      en: 'variable gives the title and unit of the most common ones. For any other, label and unit; with bands, the min–max instead of the percentiles.',
    },
    code: `<GBSeasonalChart variable="snow" :history="nieve" previous-year />

<GBSeasonalChart
  :history="temperaturas"
  label="Temperatura del agua"
  unit="°C"
  :bands="[[0, 100]]"
/>`,
  },
  {
    title: { es: 'Calcular los percentiles aparte', en: 'Computing the percentiles apart' },
    description: {
      es: 'seasonalStatistics() es la función pura que usa la gráfica: sirve para una tabla o para decir si hoy va por encima de lo normal. percentile() interpola como NumPy (tipo 7).',
      en: 'seasonalStatistics() is the pure function the chart uses: it serves a table or to tell whether today is above normal. percentile() interpolates like NumPy (type 7).',
    },
    code: `import { seasonalStatistics } from '@pedrocalasblasco/geoblocks/charts'

const normal = seasonalStatistics(caudales, { from: 1991, to: 2020, percentiles: [10, 50, 90] })
// [{ month: 10, day: 1, percentiles: { 10: 1.2, 50: 3.4, 90: 9.8 }, count: 30 }, ...]`,
  },
]

function seasonalSnippet(values: Values): string {
  const attributes = [':history="caudales"', ...seasonalAttributes(values)]
  const tag = `<GBSeasonalChart\n    ${attributes.join('\n    ')}\n  />`
  return `${SEASONAL_SNIPPET_SCRIPT}\n\n<template>\n  ${tag}\n</template>`
}

/** Los atributos del snippet que cambian algo respecto a los valores por defecto del componente. */
function seasonalAttributes(values: Values): string[] {
  const bands = BAND_PRESETS[String(values.bands)]
  const own: [unknown, string][] = [
    [values.chartLibrary === 'chartjs', 'chart-library="chartjs"'],
    [values.logScale, 'log-scale'],
    [values.bands !== DEFAULT_BANDS && bands, `:bands="${JSON.stringify(bands)}"`],
    [!values.median, ':median="false"'],
    [values.variable !== 'flow', `variable="${String(values.variable)}"`],
    [values.unit, `unit="${String(values.unit)}"`],
    [values.label, `label="${String(values.label)}"`],
  ]
  return [
    ...own.filter(([isOn]) => Boolean(isOn)).map(([, attribute]) => attribute),
    ...yearChartAttributes(values),
  ]
}

export const seasonalEntry: RegistryEntry = {
  id: 'gb-seasonal-chart',
  name: 'GBSeasonalChart',
  category: 'charts',
  description: {
    es: 'Estacional: el año hidrológico en curso frente a bandas de percentiles y la mediana de los años anteriores, día a día, para ver si un caudal, un nivel o la nieve van por encima o por debajo de lo normal. Bandas configurables, escala logarítmica y, si se pide, el año anterior. El histórico se calcula desde una serie larga (diaria o semanal) o llega ya calculado.',
    en: 'Seasonal: the current hydrological year against percentile bands and the median of previous years, day by day, to see whether a flow, a level or the snow is above or below normal. Configurable bands, log scale and, if asked, the previous year. The history is computed from a long series (daily or weekly) or arrives already computed.',
  },
  propsSchema: SEASONAL_SCHEMA,
  events: CHART_EVENTS,
  types: [SEASONAL_STATISTIC_DOC],
  examples: SEASONAL_EXAMPLES,
  toProps: (values) => ({
    ...yearChartProps(values),
    history: DEMO_FLOW_HISTORY,
    logScale: values.logScale,
    bands: BAND_PRESETS[String(values.bands)],
    median: values.median,
    variable: values.variable,
    unit: values.unit || undefined,
    label: values.label || undefined,
  }),
  toSnippet: seasonalSnippet,
  guide: SEASONAL_GUIDE,
  notes: {
    es: `Datos sintéticos: caudales diarios del ${DEMO_FLOW_STATION} (inventado) desde octubre de 2000, con estiajes, avenidas y años secos y húmedos, y el año en curso hasta hoy. Prueba la escala logarítmica, otras bandas o el año anterior.`,
    en: `Synthetic data: daily flows of the ${DEMO_FLOW_STATION} (made up) since October 2000, with low water, floods and dry and wet years, and the current year up to today. Try the log scale, other bands or the previous year.`,
  },
  component: GBSeasonalChart,
  bindings: chartBindings,
}
