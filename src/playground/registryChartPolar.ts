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
import type { ChartSeries } from '@/charts/types/chart'

/**
 * Entrada "GBChart: coordenadas polares" del playground (la incluye
 * `registryCharts.ts`): `GBChart` con `polar`, con unos datos de rumbos
 * inventados. La rosa de vientos con su cálculo es `GBWindRoseChart`.
 */

type Values = Record<string, unknown>

const POLAR_HEIGHT = 400
const DIRECTIONS_16 = [
  'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
  'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO',
] // prettier-ignore
/** Frecuencia (%) de cada clase por rumbo: un viento dominante del oeste y otro secundario del NE. */
const CLASSES: { id: string; name: string; weights: number[] }[] = [
  { id: 'flojo', name: '0–4 m/s', weights: [3, 3, 4, 3, 2, 2, 1, 1, 2, 2, 3, 4, 5, 4, 3, 3] },
  { id: 'moderado', name: '4–8 m/s', weights: [2, 2, 3, 2, 1, 1, 0.5, 0.5, 1, 1.5, 2.5, 4, 5, 3.5, 2, 1.5] },
  { id: 'fuerte', name: '> 8 m/s', weights: [0.5, 1, 1.5, 0.5, 0, 0, 0, 0, 0.5, 0.5, 1, 2, 3, 2, 0.5, 0.5] },
] // prettier-ignore
/** Paso entre rumbos al pasar de 16 a 8 (se suman de dos en dos). */
const MERGE = 2

const POLAR_SCHEMA: PropField[] = [
  CHART_LIBRARY_FIELD,
  {
    key: 'sectors',
    label: { es: 'Categorías (rumbos)', en: 'Categories (directions)' },
    type: 'select',
    options: ['16', '8'],
    default: '16',
    playgroundOnly: true,
    description: {
      es: 'Del playground: cuántas categorías tiene el eje X, que se reparten alrededor del círculo (la primera arriba, en el sentido de las agujas del reloj).',
      en: 'Playground only: how many categories the X axis has, spread around the circle (the first at the top, clockwise).',
    },
  },
  {
    key: 'stacked',
    label: { es: 'Apiladas (stack)', en: 'Stacked (stack)' },
    type: 'boolean',
    default: true,
    playgroundOnly: true,
    description: {
      es: 'Del playground: las series con el mismo stack se apilan hacia fuera; sin él, cada una ocupa su parte del sector.',
      en: 'Playground only: series with the same stack pile outwards; without it, each one takes its share of the sector.',
    },
  },
  {
    key: 'centerLabel',
    label: { es: 'Texto del centro (centerLabel)', en: 'Center text (centerLabel)' },
    type: 'string',
    default: 'Calmas\\n6 %',
    description: {
      es: 'polar.centerLabel: un texto en el centro, que deja un hueco para él (p. ej. las calmas de una rosa de vientos); cada \\n empieza una línea.',
      en: 'polar.centerLabel: a text in the center, which leaves a hole for it (e.g. the calms of a wind rose); each \\n starts a new line.',
    },
  },
  {
    key: 'hole',
    label: { es: 'Hueco central (hole)', en: 'Center hole (hole)' },
    type: 'number',
    default: 0.26,
    min: 0,
    max: 0.5,
    step: 0.02,
    description: {
      es: 'polar.hole: hueco central en fracción del radio. Por defecto, 0,26 con centerLabel y 0 sin él.',
      en: 'polar.hole: center hole as a fraction of the radius. By default, 0.26 with centerLabel and 0 without it.',
    },
  },
  ...CHART_INTERACTION_FIELDS.filter(({ key }) => key !== 'zoom'),
  {
    key: 'height',
    label: { es: 'Alto (px)', en: 'Height (px)' },
    type: 'number',
    default: POLAR_HEIGHT,
    min: 240,
    max: 720,
    step: 20,
  },
  CHART_THEME_FIELD,
]

function polarSeries(values: Values): ChartSeries[] {
  const isEight = values.sectors === '8'
  const directions = isEight ? DIRECTIONS_16.filter((_, i) => i % MERGE === 0) : DIRECTIONS_16
  return CLASSES.map(({ id, name, weights }) => ({
    id,
    name,
    type: 'bar',
    stack: values.stacked ? 'viento' : undefined,
    data: directions.map((direction, i) => {
      const value = isEight
        ? (weights[i * MERGE] ?? 0) + (weights[i * MERGE + 1] ?? 0)
        : (weights[i] ?? 0)
      return [direction, value]
    }),
  }))
}

/** El texto del centro, con los `\n` escritos en el campo convertidos en saltos de línea. */
function centerLabelOf(values: Values): string | undefined {
  const text = typeof values.centerLabel === 'string' ? values.centerLabel : ''
  return text ? text.replaceAll('\\n', '\n') : undefined
}

function polarSnippet(values: Values): string {
  const attributes = [
    ':series="series"',
    `:polar="{ centerLabel: '${String(values.centerLabel)}', hole: ${String(values.hole)} }"`,
    ':x-axis="{ type: \'category\' }"',
    ":y-axes=\"[{ id: 'frecuencia', unit: '%' }]\"",
    ...(values.chartLibrary === 'chartjs' ? ['chart-library="chartjs"'] : []),
    ...(values.patterns ? ['patterns'] : []),
    ...(values.height !== POLAR_HEIGHT ? [`:height="${String(values.height)}"`] : []),
    ...(values.theme ? [`theme="${String(values.theme)}"`] : []),
  ]
  return `<script setup lang="ts">
import { GBChart } from '@pedrocalasblasco/geoblocks/charts'
import type { ChartSeries } from '@pedrocalasblasco/geoblocks/charts'

// Una serie de barras por clase; cada punto, [rumbo, frecuencia en %].
const series: ChartSeries[] = [
  { id: 'flojo', name: '0–4 m/s', type: 'bar', stack: 'viento', data: [['N', 3], ['NNE', 3] /* ... */] },
  // ...
]
</script>

<template>
  <GBChart
    ${attributes.join('\n    ')}
  />
</template>`
}

export const chartPolarEntry: RegistryEntry = {
  id: 'gb-chart-polar',
  name: 'GBChart: coordenadas polares',
  title: { es: 'GBChart: coordenadas polares', en: 'GBChart: polar coordinates' },
  category: 'charts',
  description: {
    es: 'GBChart con polar: las categorías del eje X alrededor del círculo (la primera arriba, en sentido horario) y el primer eje Y como radio, con barras apiladas, un texto en el centro y el mismo tooltip, leyenda, tramas, exportación y tabla de datos que en cartesianas. Con los dos motores.',
    en: 'GBChart with polar: the X axis categories around the circle (the first at the top, clockwise) and the first Y axis as the radius, with stacked bars, a center text and the same tooltip, legend, patterns, export and data table as in Cartesian charts. With both engines.',
  },
  propsSchema: POLAR_SCHEMA,
  events: CHART_EVENTS,
  toProps: (values) => ({
    chartLibrary: values.chartLibrary,
    series: polarSeries(values),
    polar: { centerLabel: centerLabelOf(values), hole: values.hole },
    xAxis: { type: 'category' },
    yAxes: [{ id: 'frecuencia', unit: '%' }],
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
  toSnippet: polarSnippet,
  notes: {
    es: 'Datos inventados: la frecuencia del viento por rumbo y clase de velocidad, con un viento dominante del oeste. En Chart.js, que no apila barras en polar, la rosa la dibuja un plugin propio con la misma geometría que ECharts.',
    en: 'Made-up data: wind frequency by direction and speed class, with a prevailing westerly. In Chart.js, which does not stack bars in polar, the rose is drawn by our own plugin with the same geometry as ECharts.',
  },
  component: GBChart,
  bindings: chartBindings,
}
