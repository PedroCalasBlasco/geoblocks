import GBClimogramChart from '@/charts/components/GBClimogramChart.vue'
import {
  CHART_EVENTS,
  CHART_INTERACTION_FIELDS,
  CHART_LIBRARY_FIELD,
  CHART_THEME_FIELD,
  chartBindings,
} from './chartFields'
import type { PropField, TypeDoc } from './propTypes'
import type { CodeExample, RegistryEntry } from './registry'
import {
  DEMO_CLIMATES,
  demoClimateStation,
  demoClimogram,
  type DemoClimate,
} from './utils/climogramExample'
import { docField } from './yearChartFields'

/** Entrada de `GBClimogramChart` en el playground (la incluye `registryCharts.ts`). */

type Values = Record<string, unknown>

/** Alto por defecto de `GBClimogramChart`. */
const CLIMOGRAM_HEIGHT = 360
/** Opciones de interacción que tienen sentido con 12 meses (sin zoom). */
const INTERACTION_FIELDS = CHART_INTERACTION_FIELDS.filter((field) => field.key !== 'zoom').map(
  (field) => (field.key === 'legend' ? { ...field, default: 'bottom' } : field),
)

const CLIMOGRAM_SCHEMA: PropField[] = [
  CHART_LIBRARY_FIELD,
  {
    key: 'climate',
    label: { es: 'Clima del ejemplo', en: 'Example climate' },
    type: 'select',
    options: DEMO_CLIMATES,
    optionLabels: {
      mediterranean: { es: 'Mediterráneo (verano seco)', en: 'Mediterranean (dry summer)' },
      oceanic: { es: 'Oceánico (sin periodo seco)', en: 'Oceanic (no dry period)' },
      continental: { es: 'Continental (con heladas)', en: 'Continental (with frost)' },
    },
    default: 'mediterranean',
    playgroundOnly: true,
    description: {
      es: 'Del playground: tres normales inventadas, para ver el periodo seco y temperaturas bajo cero.',
      en: 'Playground only: three made-up normals, to see the dry period and temperatures below zero.',
    },
  },
  {
    key: 'gaussen',
    label: { es: 'Escala de Gaussen', en: 'Gaussen scale' },
    type: 'boolean',
    default: false,
    description: {
      es: 'El eje de precipitación vale el doble que el de temperatura (10 °C a la altura de 20 mm) y se sombrean los meses secos (P < 2T).',
      en: 'The precipitation axis is worth twice the temperature one (10 °C level with 20 mm) and the dry months (P < 2T) are shaded.',
    },
  },
  {
    key: 'temperatureRange',
    label: { es: 'Máximas y mínimas', en: 'Highs and lows' },
    type: 'boolean',
    default: true,
    playgroundOnly: true,
    description: {
      es: 'Del playground: si los meses traen temperatureMax y temperatureMin, se dibuja una banda entre ellas.',
      en: 'Playground only: if the months bring temperatureMax and temperatureMin, a band is drawn between them.',
    },
  },
  {
    key: 'yearStart',
    label: { es: 'Primer mes (yearStart)', en: 'First month (yearStart)' },
    type: 'select',
    options: ['1', '10'],
    optionLabels: {
      '1': { es: 'Enero', en: 'January' },
      '10': { es: 'Octubre (año hidrológico)', en: 'October (hydrological year)' },
    },
    default: '1',
    docType: 'number',
    description: {
      es: 'Mes con el que empieza el eje (1–12).',
      en: 'Month the axis starts with (1–12).',
    },
  },
  ...INTERACTION_FIELDS,
  {
    key: 'height',
    label: { es: 'Alto (px)', en: 'Height (px)' },
    type: 'number',
    default: CLIMOGRAM_HEIGHT,
    min: 240,
    max: 720,
    step: 20,
  },
  CHART_THEME_FIELD,
  docField('months', 'ClimogramMonth[]', '—', {
    es: 'Obligatoria. Los meses: precipitación total (mm) y temperatura media (°C) y, para la banda, las medias de máximas y mínimas. climateNormals() los calcula desde series diarias.',
    en: 'Required. The months: total precipitation (mm) and mean temperature (°C) and, for the band, the mean highs and lows. climateNormals() computes them from daily series.',
  }),
]

const CLIMOGRAM_MONTH_DOC: TypeDoc = {
  name: 'ClimogramMonth',
  description: {
    es: 'Valores de un mes, normalmente promediados en muchos años (una normal climatológica).',
    en: 'Values of one month, usually averaged over many years (a climate normal).',
  },
  fields: [
    {
      key: 'month',
      type: 'number',
      required: true,
      description: { es: 'Mes, de 1 a 12.', en: 'Month, 1 to 12.' },
    },
    {
      key: 'precipitation',
      type: 'number | null',
      required: true,
      description: { es: 'Precipitación total, en mm.', en: 'Total precipitation, in mm.' },
    },
    {
      key: 'temperature',
      type: 'number | null',
      required: true,
      description: { es: 'Temperatura media, en °C.', en: 'Mean temperature, in °C.' },
    },
    {
      key: 'temperatureMax',
      type: 'number | null',
      description: {
        es: 'Media de las máximas diarias, en °C.',
        en: 'Mean of the daily highs, in °C.',
      },
    },
    {
      key: 'temperatureMin',
      type: 'number | null',
      description: {
        es: 'Media de las mínimas diarias, en °C.',
        en: 'Mean of the daily lows, in °C.',
      },
    },
  ],
}

const CLIMOGRAM_EXAMPLES: CodeExample[] = [
  {
    title: { es: 'Desde series diarias', en: 'From daily series' },
    description: {
      es: 'climateNormals() calcula los 12 meses: la media en los años de la precipitación total y la temperatura media de cada mes. Un mes de un año solo cuenta si está completo: sin días sin lluvia registrada y con 10 días sin temperatura como mucho (regla de la OMM).',
      en: 'climateNormals() computes the 12 months: the mean over the years of each month’s total precipitation and mean temperature. A month of a year only counts if it is complete: no day without rainfall data and at most 10 days without temperature (WMO rule).',
    },
    code: `import { climateNormals } from '@pedrocalasblasco/geoblocks/charts'

const normales = climateNormals(
  { precipitation: lluviaDiaria, temperature: temperaturaDiaria },
  { from: 1991, to: 2020 },
)`,
  },
]

function climogramSnippet(values: Values): string {
  const station = demoClimateStation(values.climate as DemoClimate)
  const script = `<script setup lang="ts">
import { GBClimogramChart } from '@pedrocalasblasco/geoblocks/charts'
import type { ClimogramMonth } from '@pedrocalasblasco/geoblocks/charts'

// Normal climatológica: { month, precipitation, temperature, temperatureMax?, temperatureMin? }
const normales: ClimogramMonth[] = await cargarNormales('${station}')
</script>`
  const attributes = [':months="normales"', ...climogramAttributes(values)]
  const tag = `<GBClimogramChart\n    ${attributes.join('\n    ')}\n  />`
  return `${script}\n\n<template>\n  ${tag}\n</template>`
}

/** Los atributos del snippet que cambian algo respecto a los valores por defecto del componente. */
function climogramAttributes(values: Values): string[] {
  const flags: [unknown, string][] = [
    [values.chartLibrary === 'chartjs', 'chart-library="chartjs"'],
    [values.gaussen, 'gaussen'],
    [values.yearStart !== '1', `:year-start="${String(values.yearStart)}"`],
    [values.toolbar, 'toolbar'],
    [values.legend !== 'bottom', `legend="${String(values.legend)}"`],
    [values.tooltip === 'time', 'tooltip="time"'],
    [values.tooltip === 'false', ':tooltip="false"'],
    [values.legendValues, 'legend-values'],
    [values.patterns, 'patterns'],
    [values.height !== CLIMOGRAM_HEIGHT, `:height="${String(values.height)}"`],
    [values.theme, `theme="${String(values.theme)}"`],
  ]
  return flags.filter(([isOn]) => Boolean(isOn)).map(([, attribute]) => attribute)
}

export const climogramEntry: RegistryEntry = {
  id: 'gb-climogram-chart',
  name: 'GBClimogramChart',
  category: 'charts',
  description: {
    es: 'Climograma: la precipitación de cada mes en barras y la temperatura media en línea, con dos ejes y la banda de máximas y mínimas si llegan. Con la escala de Gaussen, 10 °C quedan a la altura de 20 mm y se sombrea el periodo seco. Recibe los 12 meses ya calculados, o climateNormals() los saca de series diarias.',
    en: 'Climogram: each month’s precipitation as bars and the mean temperature as a line, with two axes and the band of highs and lows if they come. With the Gaussen scale, 10 °C is level with 20 mm and the dry period is shaded. It takes the 12 months already computed, or climateNormals() gets them from daily series.',
  },
  propsSchema: CLIMOGRAM_SCHEMA,
  events: CHART_EVENTS.filter((event) => event.name !== 'range-change'),
  types: [CLIMOGRAM_MONTH_DOC],
  examples: CLIMOGRAM_EXAMPLES,
  toProps: (values) => ({
    chartLibrary: values.chartLibrary,
    months: demoClimogram(values.climate as DemoClimate, Boolean(values.temperatureRange)),
    gaussen: values.gaussen,
    yearStart: Number(values.yearStart),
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
  toSnippet: climogramSnippet,
  notes: {
    es: 'Datos sintéticos: normales inventadas de tres climas. Activa la escala de Gaussen con el mediterráneo para ver el periodo seco, o el continental para un eje que baja de 0 °C.',
    en: 'Synthetic data: made-up normals of three climates. Turn on the Gaussen scale with the Mediterranean one to see the dry period, or the continental one for an axis that goes below 0 °C.',
  },
  component: GBClimogramChart,
  bindings: chartBindings,
}
