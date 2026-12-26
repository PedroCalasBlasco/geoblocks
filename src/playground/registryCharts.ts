import GBReservoirChart from '@/charts/components/GBReservoirChart.vue'
import GBSparkline from '@/charts/components/GBSparkline.vue'
import { hydroYearLabel, hydroYearOf } from '@/charts/core/reservoir'
import {
  CHART_EVENTS,
  CHART_INTERACTION_FIELDS,
  CHART_LIBRARY_FIELD,
  CHART_THEME_FIELD,
  chartBindings,
} from './chartFields'
import type { LocalizedText } from './types'
import type { PropField, TypeDoc } from './propTypes'
import type { CodeExample, RegistryEntry } from './registry'
import { EXAMPLE_NOW } from './utils/chartExamples'
import { formsToSnippet } from './utils/formsExample'
import {
  DEMO_RESERVOIR_CAPACITY,
  DEMO_RESERVOIR_HISTORY,
  DEMO_RESERVOIR_NAME,
} from './utils/reservoirExample'

/**
 * Entradas de gráficas que van aparte de `registry.ts` por tamaño:
 * `GBSparkline` y las gráficas de dominio de la fase 4 (`GBReservoirChart`).
 * `registry` las incluye al final.
 */

type Values = Record<string, unknown>

/** Caudal de ejemplo de las últimas 24 h, con un hueco (la estación no dio dato). */
const DEMO_SERIES = [
  12.4,
  12.6,
  12.9,
  13.4,
  14.2,
  15.8,
  18.1,
  21.6,
  24.9,
  27.3,
  null,
  30.2,
  31.0,
  30.4,
  29.1,
  27.5,
  25.8,
  24.0,
  22.7,
  21.5,
  20.6,
  19.9,
  19.4,
  19.1,
]
/** Escala común del ejemplo, como la de una columna de tabla con varias estaciones. */
const SHARED_SCALE = { min: 0, max: 50 }

const SPARKLINE_SCHEMA: PropField[] = [
  {
    key: 'width',
    label: { es: 'Ancho (px)', en: 'Width (px)' },
    type: 'number',
    default: 96,
    min: 48,
    max: 320,
    step: 8,
  },
  {
    key: 'height',
    label: { es: 'Alto (px)', en: 'Height (px)' },
    type: 'number',
    default: 24,
    min: 16,
    max: 96,
    step: 4,
  },
  {
    key: 'area',
    label: { es: 'Área', en: 'Area' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Rellena el área bajo la línea.',
      en: 'Fills the area under the line.',
    },
  },
  {
    key: 'showLast',
    label: { es: 'Último valor', en: 'Last value' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Marca el último valor con un punto.',
      en: 'Marks the last value with a dot.',
    },
  },
  {
    key: 'color',
    label: { es: 'Color', en: 'Color' },
    type: 'select',
    options: ['', 'var(--gb-data-cat-2)', 'var(--gb-data-cat-3)', 'var(--gb-alert-rojo-strong)'],
    default: '',
    description: {
      es: 'Cualquier color CSS. Vacío: --gb-data-cat-1.',
      en: 'Any CSS color. Empty: --gb-data-cat-1.',
    },
  },
  {
    key: 'sharedScale',
    label: { es: 'Escala común (0–50)', en: 'Shared scale (0–50)' },
    type: 'boolean',
    default: false,
    playgroundOnly: true,
    description: {
      es: 'Del playground: min 0 y max 50, como varias estaciones en una columna. Sin ella, la escala es la de la serie.',
      en: "Playground only: min 0 and max 50, like several stations in a column. Without it, the scale is the series' own.",
    },
  },
  {
    key: 'label',
    label: { es: 'Nombre accesible', en: 'Accessible name' },
    type: 'string',
    default: '',
    description: {
      es: 'Vacío: un resumen traducido (último valor, mínimo, máximo y tendencia), con el formato de format.',
      en: 'Empty: a translated summary (last value, minimum, maximum and trend), formatted with format.',
    },
  },
  {
    key: 'theme',
    label: { es: 'Tema', en: 'Theme' },
    type: 'select',
    options: ['', 'dark', 'light'],
    default: '',
    description: {
      es: 'Vacío: sigue el de lo que lo rodea (la tabla, la tarjeta), como GBChart.',
      en: 'Empty: follows its surroundings (the table, the card), like GBChart.',
    },
  },
]

const tagSnippet = formsToSnippet('GBSparkline', SPARKLINE_SCHEMA, {
  extra: [':values="caudales"', ':format="(v) => formatUnit(v, \'m³/s\')"'],
})

/** Año hidrológico en curso del ejemplo, y los dos anteriores para el selector. */
const CURRENT_HYDRO_YEAR = hydroYearOf(EXAMPLE_NOW)
const YEAR_OPTIONS = [0, 1, 2].map((back) => String(CURRENT_HYDRO_YEAR - back))
/** Periodos de la banda en el ejemplo: dos tramos de 15 años. */
const STATISTICS_PERIODS: Record<string, { from: number; to: number }> = {
  '2000-2014': { from: 2000, to: 2014 },
  '2010-2024': { from: 2010, to: 2024 },
}
/** Alto por defecto de `GBReservoirChart`. */
const RESERVOIR_HEIGHT = 400

/** Prop que solo se documenta (datos que enlaza el ejemplo). */
function docField(
  key: string,
  docType: string,
  defaultText: string,
  description: LocalizedText,
): PropField {
  return {
    key,
    label: { es: key, en: key },
    type: 'string',
    default: defaultText,
    docType,
    description,
    docOnly: true,
  }
}

const RESERVOIR_SCHEMA: PropField[] = [
  CHART_LIBRARY_FIELD,
  {
    key: 'display',
    label: { es: 'Unidad del eje (display)', en: 'Axis unit (display)' },
    type: 'select',
    options: ['volume', 'percent'],
    default: 'volume',
    docType: "'volume' | 'percent'",
    description: {
      es: 'hm³ o % de la capacidad (para comparar embalses de tamaños distintos). La leyenda da los dos.',
      en: 'hm³ or % of capacity (to compare reservoirs of different sizes). The legend gives both.',
    },
  },
  {
    key: 'previousYear',
    label: { es: 'Año anterior', en: 'Previous year' },
    type: 'boolean',
    default: false,
    docType: 'boolean | HydroPoint[]',
    description: {
      es: 'Línea fina con el año hidrológico anterior sobre las fechas del actual: true lo saca de history; o sus volúmenes aparte.',
      en: "Thin line with the previous hydrological year on the current one's dates: true takes it from history; or pass its volumes apart.",
    },
  },
  {
    key: 'year',
    label: { es: 'Año hidrológico (year)', en: 'Hydrological year (year)' },
    type: 'select',
    options: ['', ...YEAR_OPTIONS],
    optionLabels: Object.fromEntries(
      YEAR_OPTIONS.map((year) => {
        const label = hydroYearLabel(Number(year))
        return [year, { es: label, en: label }]
      }),
    ),
    default: '',
    docType: 'number',
    description: {
      es: 'El año en que empieza (2025 para 2025-26). Vacío: el de la última lectura.',
      en: 'The year it starts (2025 for 2025-26). Empty: that of the last reading.',
    },
  },
  {
    key: 'statisticsYears',
    label: { es: 'Periodo de la banda', en: 'Band period' },
    type: 'select',
    options: ['', ...Object.keys(STATISTICS_PERIODS)],
    default: '',
    docType: 'ReservoirStatisticsYears',
    description: {
      es: '{ from, to }: los años de history que entran en la banda y la media. Vacío: todos menos el que se dibuja.',
      en: '{ from, to }: the years of history in the band and the mean. Empty: all but the drawn one.',
    },
  },
  {
    key: 'now',
    label: { es: 'Línea de hoy', en: 'Today line' },
    type: 'boolean',
    default: false,
  },
  ...CHART_INTERACTION_FIELDS.map((field) =>
    field.key === 'legend' ? { ...field, default: 'bottom' } : field,
  ),
  {
    key: 'height',
    label: { es: 'Alto (px)', en: 'Height (px)' },
    type: 'number',
    default: RESERVOIR_HEIGHT,
    min: 260,
    max: 800,
    step: 20,
  },
  CHART_THEME_FIELD,
  docField('capacity', 'number', '—', {
    es: 'Obligatoria. Capacidad en hm³: la línea de arriba y la base del %. En el ejemplo, 835.',
    en: 'Required. Capacity in hm³: the top line and the base of the %. In the example, 835.',
  }),
  docField('history', 'HydroPoint[]', '—', {
    es: 'Volúmenes de varios años en una sola serie ([fecha, hm³], diaria o semanal): de ella salen la banda, la media, el año anterior y, si falta current, el actual. En el ejemplo, semanal desde 2000.',
    en: 'Volumes of several years in one series ([date, hm³], daily or weekly): the band, the mean, the previous year and, without current, the current one come from it. In the example, weekly since 2000.',
  }),
  docField('current', 'HydroPoint[]', '—', {
    es: 'Volúmenes del año que se dibuja. Sin ellos, los de ese año en history.',
    en: 'Volumes of the drawn year. Without them, those of that year in history.',
  }),
  docField('statistics', 'ReservoirStatistic[]', '—', {
    es: 'Estadísticas ya calculadas por día del año (p. ej. por el servidor): mandan sobre history. reservoirStatistics() las calcula con la misma forma.',
    en: 'Statistics already computed per day of the year (e.g. by the server): they win over history. reservoirStatistics() computes them in the same shape.',
  }),
  docField('yearStart', 'number', '10', {
    es: 'Mes en que empieza el año hidrológico (1–12): octubre, como en España.',
    en: 'Month the hydrological year starts (1–12): October, as in Spain.',
  }),
]

const RESERVOIR_STATISTIC_DOC: TypeDoc = {
  name: 'ReservoirStatistic',
  description: {
    es: 'Estadística de un día del año (mes y día del calendario): lo que dibujan la banda y la media.',
    en: 'Statistic of one day of the year (calendar month and day): what the band and the mean draw.',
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
      key: 'min',
      type: 'number',
      required: true,
      description: { es: 'Mínimo, en hm³.', en: 'Minimum, in hm³.' },
    },
    {
      key: 'max',
      type: 'number',
      required: true,
      description: { es: 'Máximo, en hm³.', en: 'Maximum, in hm³.' },
    },
    {
      key: 'mean',
      type: 'number',
      required: true,
      description: { es: 'Media, en hm³.', en: 'Mean, in hm³.' },
    },
    {
      key: 'count',
      type: 'number',
      description: { es: 'Años con dato ese día.', en: 'Years with data that day.' },
    },
  ],
}

const RESERVOIR_SNIPPET_SCRIPT = `<script setup lang="ts">
import { GBReservoirChart } from '@pedrocalasblasco/geoblocks/charts'
import type { HydroPoint } from '@pedrocalasblasco/geoblocks/charts'

// Volúmenes en hm³ de varios años, en una sola serie ([fecha, valor], diaria o semanal).
const volumenes: HydroPoint[] = await cargarVolumenes('${DEMO_RESERVOIR_NAME}')
</script>`

const RESERVOIR_EXAMPLES: CodeExample[] = [
  {
    title: { es: 'Con las estadísticas del servidor', en: 'With statistics from the server' },
    description: {
      es: 'Si el servidor ya da el mínimo, el máximo y la media por día del año, no hace falta mandar todo el histórico: statistics manda sobre history.',
      en: 'If the server already gives the minimum, maximum and mean per day of the year, there is no need to send the whole history: statistics wins over history.',
    },
    code: `<GBReservoirChart
  :capacity="835"
  :current="volumenesDeEsteAño"
  :statistics="estadisticas"
  display="percent"
/>

<!-- estadisticas: [{ month: 10, day: 1, min: 210, max: 640, mean: 410 }, ...] -->`,
  },
  {
    title: { es: 'Calcular las estadísticas aparte', en: 'Computing the statistics apart' },
    description: {
      es: 'reservoirStatistics() es la función pura que usa la gráfica: sirve para una tabla o un resumen con las mismas cifras. Pasa cada año a diario (interpolando las lecturas semanales) y compara día a día.',
      en: 'reservoirStatistics() is the pure function the chart uses: it serves a table or a summary with the same figures. It turns each year into daily values (interpolating weekly readings) and compares day by day.',
    },
    code: `import { reservoirStatistics } from '@pedrocalasblasco/geoblocks/charts'

const normal = reservoirStatistics(volumenes, { from: 1991, to: 2020 })`,
  },
]

function reservoirSnippet(values: Values): string {
  const attributes = [
    `:capacity="${DEMO_RESERVOIR_CAPACITY}"`,
    ':history="volumenes"',
    ...reservoirAttributes(values),
  ]
  const tag = `<GBReservoirChart\n    ${attributes.join('\n    ')}\n  />`
  return `${RESERVOIR_SNIPPET_SCRIPT}\n\n<template>\n  ${tag}\n</template>`
}

/** Los atributos del snippet que cambian algo respecto a los valores por defecto del componente. */
function reservoirAttributes(values: Values): string[] {
  const period = STATISTICS_PERIODS[String(values.statisticsYears)]
  const flags: [unknown, string][] = [
    [values.chartLibrary === 'chartjs', 'chart-library="chartjs"'],
    [values.display === 'percent', 'display="percent"'],
    [values.previousYear, 'previous-year'],
    [values.year, `:year="${String(values.year)}"`],
    [period, `:statistics-years="{ from: ${period?.from}, to: ${period?.to} }"`],
    [values.now, 'now'],
    [values.toolbar, 'toolbar'],
    [values.zoom, 'zoom'],
    [values.legend !== 'bottom', `legend="${String(values.legend)}"`],
    [values.tooltip === 'time', 'tooltip="time"'],
    [values.tooltip === 'false', ':tooltip="false"'],
    [values.legendValues, 'legend-values'],
    [values.patterns, 'patterns'],
    [values.height !== RESERVOIR_HEIGHT, `:height="${String(values.height)}"`],
    [values.theme, `theme="${String(values.theme)}"`],
  ]
  return flags.filter(([isOn]) => Boolean(isOn)).map(([, attribute]) => attribute)
}

export const chartEntries: RegistryEntry[] = [
  {
    id: 'gb-sparkline',
    name: 'GBSparkline',
    category: 'charts',
    description: {
      es: 'Serie pequeña sin ejes, para tablas, tarjetas y fichas: SVG puro, sin motor de gráficas, así que cabe en cada celda de una tabla larga. Un hueco (null) corta la línea. Para lectores de pantalla es una imagen con un resumen: último valor, mínimo, máximo y tendencia.',
      en: 'Small series without axes, for tables, cards and detail panels: pure SVG, with no chart engine, so it fits in every cell of a long table. A gap (null) breaks the line. For screen readers it is an image with a summary: last value, minimum, maximum and trend.',
    },
    propsSchema: SPARKLINE_SCHEMA,
    events: [],
    toProps: sparklineProps,
    toSnippet: (values) => {
      const tag = tagSnippet(values)
      return values.sharedScale ? tag.replace(/\n\/>$/, '\n  :min="0"\n  :max="50"\n/>') : tag
    },
    notes: {
      es: 'En GBTable, una columna con cell: "sparkline" lo pinta en cada fila; con scale: "column", todas las filas comparten la escala.',
      en: 'In GBTable, a column with cell: "sparkline" paints one in every row; with scale: "column", every row shares the scale.',
    },
    component: GBSparkline,
  },
  {
    id: 'gb-reservoir-chart',
    name: 'GBReservoirChart',
    category: 'charts',
    description: {
      es: 'Embalse: el volumen del año hidrológico en curso frente a la banda mínimo–máximo y la media de los años anteriores, con la capacidad como línea y, si se pide, el año anterior. En hm³ o en % de la capacidad; la leyenda da el último volumen y su llenado. El histórico se calcula desde una serie larga (diaria o semanal) o llega ya calculado.',
      en: 'Reservoir: the volume of the current hydrological year against the min–max band and the mean of previous years, with the capacity as a line and, if asked, the previous year. In hm³ or in % of capacity; the legend gives the last volume and its fill. The history is computed from a long series (daily or weekly) or arrives already computed.',
    },
    propsSchema: RESERVOIR_SCHEMA,
    events: CHART_EVENTS,
    types: [RESERVOIR_STATISTIC_DOC],
    examples: RESERVOIR_EXAMPLES,
    toProps: (values) => ({
      chartLibrary: values.chartLibrary,
      capacity: DEMO_RESERVOIR_CAPACITY,
      history: DEMO_RESERVOIR_HISTORY,
      display: values.display,
      previousYear: values.previousYear,
      year: values.year ? Number(values.year) : undefined,
      statisticsYears: STATISTICS_PERIODS[String(values.statisticsYears)],
      now: values.now,
      tooltip: values.tooltip === 'time' ? 'time' : values.tooltip !== 'false',
      legend: values.legend,
      legendValues: values.legendValues,
      zoom: values.zoom,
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
    toSnippet: reservoirSnippet,
    notes: {
      es: `Datos sintéticos: el ${DEMO_RESERVOIR_NAME} (inventado, ${DEMO_RESERVOIR_CAPACITY} hm³) con lecturas semanales desde octubre de 2000, años secos y húmedos y el año en curso hasta hoy. Pasa el eje a %, añade el año anterior, elige otro año o acota el periodo de la banda.`,
      en: `Synthetic data: the ${DEMO_RESERVOIR_NAME} (made up, ${DEMO_RESERVOIR_CAPACITY} hm³) with weekly readings since October 2000, dry and wet years and the current year up to today. Switch the axis to %, add the previous year, pick another year or narrow the band period.`,
    },
    component: GBReservoirChart,
    bindings: chartBindings,
  },
]

function sparklineProps(values: Values): Record<string, unknown> {
  const { sharedScale, ...rest } = values
  const props = Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== ''))
  return {
    ...props,
    ...(sharedScale ? SHARED_SCALE : {}),
    // Sin format: el resumen usa formatNumber del idioma de la barra superior.
    values: DEMO_SERIES,
  }
}
