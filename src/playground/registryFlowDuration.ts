import GBFlowDurationChart from '@/charts/components/GBFlowDurationChart.vue'
import {
  CHART_EVENTS,
  CHART_INTERACTION_FIELDS,
  CHART_LIBRARY_FIELD,
  CHART_THEME_FIELD,
  chartBindings,
} from './chartFields'
import type { PropField } from './propTypes'
import type { CodeExample, RegistryEntry } from './registry'
import type { FlowDurationCompare } from '@/charts/types/FlowDurationProps'
import { DEMO_DRY_YEAR, DEMO_FLOW_SERIES, DEMO_WET_YEAR } from './utils/flowDurationExample'
import { docField } from './yearChartFields'
import { FLOW_DURATION_GUIDE } from './chartGuides'

/** Entrada de `GBFlowDurationChart` en el playground (la incluye `registryCharts.ts`). */

type Values = Record<string, unknown>

/** Alto por defecto de `GBFlowDurationChart`. */
const FLOW_DURATION_HEIGHT = 360

/** Caudales característicos de cada opción del selector. */
const QUANTILE_PRESETS: Record<string, number[]> = {
  default: [10, 50, 90],
  extremes: [5, 50, 95],
  none: [],
}

const FLOW_DURATION_SCHEMA: PropField[] = [
  CHART_LIBRARY_FIELD,
  {
    key: 'compare',
    label: { es: 'Comparar con (compare)', en: 'Compare with (compare)' },
    type: 'select',
    options: ['', 'dry', 'wet', 'both'],
    optionLabels: {
      '': { es: 'Nada', en: 'Nothing' },
      dry: {
        es: `Año más seco (${DEMO_DRY_YEAR.label})`,
        en: `Driest year (${DEMO_DRY_YEAR.label})`,
      },
      wet: {
        es: `Año más húmedo (${DEMO_WET_YEAR.label})`,
        en: `Wettest year (${DEMO_WET_YEAR.label})`,
      },
      both: { es: 'Los dos', en: 'Both' },
    },
    default: 'dry',
    docType: 'FlowDurationCompare[]',
    description: {
      es: 'Otras curvas sobre la principal ({ id, name?, values, color? }), cada una con el siguiente color de la paleta: otro periodo, un año seco, otra estación.',
      en: 'Other curves over the main one ({ id, name?, values, color? }), each with the next palette color: another period, a dry year, another station.',
    },
  },
  {
    key: 'quantiles',
    label: { es: 'Caudales característicos (quantiles)', en: 'Characteristic flows (quantiles)' },
    type: 'select',
    options: ['default', 'extremes', 'none'],
    optionLabels: {
      default: { es: 'Q10, Q50 y Q90', en: 'Q10, Q50 and Q90' },
      extremes: { es: 'Q5, Q50 y Q95', en: 'Q5, Q50 and Q95' },
      none: { es: 'Ninguno ([])', en: 'None ([])' },
    },
    default: 'default',
    docType: 'number[]',
    description: {
      es: '% del tiempo en que se supera cada caudal marcado: Q10 es un caudal alto (solo se supera el 10 % del tiempo) y Q90, uno de estiaje. Se marcan sobre la curva principal con un punto y una línea con su valor.',
      en: '% of the time each marked flow is exceeded: Q10 is a high flow (exceeded only 10% of the time) and Q90 a low flow. They are marked on the main curve with a point and a line with its value.',
    },
  },
  {
    key: 'logScale',
    label: { es: 'Eje logarítmico (log-scale)', en: 'Log axis (log-scale)' },
    type: 'boolean',
    default: true,
    description: {
      es: 'La curva abarca varios órdenes de magnitud: en logarítmica se leen a la vez las avenidas y el estiaje. Los caudales ≤ 0 no se dibujan en ella.',
      en: 'The curve spans several orders of magnitude: on a log axis floods and low flows read at once. Flows ≤ 0 are not drawn on it.',
    },
  },
  ...CHART_INTERACTION_FIELDS.map((field) =>
    field.key === 'legend' ? { ...field, default: 'bottom' } : field,
  ),
  {
    key: 'height',
    label: { es: 'Alto (px)', en: 'Height (px)' },
    type: 'number',
    default: FLOW_DURATION_HEIGHT,
    min: 240,
    max: 720,
    step: 20,
  },
  CHART_THEME_FIELD,
  docField('values', 'HydroPoint[]', '—', {
    es: 'Serie de caudales de la curva principal. Cada valor pesa lo mismo: conviene una serie regular, como la media diaria.',
    en: 'Flow series of the main curve. Every value weighs the same: a regular series, such as the daily mean, works best.',
  }),
  docField('name', 'string', '—', {
    es: 'Nombre de la curva principal. Por defecto, los años que abarca (en el ejemplo, "2000–2026").',
    en: 'Name of the main curve. By default, the years it spans (in the example, "2000–2026").',
  }),
  docField('label', 'string', '"Caudal"', {
    es: 'Título del eje Y.',
    en: 'Y axis title.',
  }),
  docField('unit', 'string', "'m³/s'", {
    es: 'Unidad de los caudales (también en las etiquetas de Q10, Q50...).',
    en: 'Unit of the flows (also in the Q10, Q50... labels).',
  }),
]

const FLOW_DURATION_EXAMPLES: CodeExample[] = [
  {
    title: { es: 'Con un caudal ecológico', en: 'With an ecological flow' },
    description: {
      es: 'Las anotaciones Y de GBChart marcan un caudal de referencia; la curva dice cuánto tiempo se supera.',
      en: 'GBChart Y annotations mark a reference flow; the curve tells how long it is exceeded.',
    },
    code: `<GBFlowDurationChart
  :values="caudalesDiarios"
  :annotations="{ y: [{ value: 1.2, label: 'Caudal ecológico', level: 'naranja' }] }"
/>`,
  },
  {
    title: { es: 'Calcular aparte', en: 'Computing apart' },
    description: {
      es: 'flowDurationCurve() y flowQuantile() son las funciones puras que usa la gráfica: sirven para una tabla o una ficha con las mismas cifras.',
      en: 'flowDurationCurve() and flowQuantile() are the pure functions the chart uses: they serve a table or a card with the same figures.',
    },
    code: `import { flowDurationCurve, flowQuantile } from '@pedrocalasblasco/geoblocks/charts'

const curva = flowDurationCurve(caudalesDiarios) // [[% del tiempo, caudal], ...]
const q90 = flowQuantile(caudalesDiarios, 90) // caudal que se supera el 90 % del tiempo`,
  },
]

function compareOf(values: Values): FlowDurationCompare[] | undefined {
  const dry = { id: 'seco', name: DEMO_DRY_YEAR.label, values: DEMO_DRY_YEAR.values }
  const wet = { id: 'humedo', name: DEMO_WET_YEAR.label, values: DEMO_WET_YEAR.values }
  if (values.compare === 'dry') return [dry]
  if (values.compare === 'wet') return [wet]
  return values.compare === 'both' ? [dry, wet] : undefined
}

function flowDurationSnippet(values: Values): string {
  const compare = compareOf(values)
  const script = `<script setup lang="ts">
import { GBFlowDurationChart } from '@pedrocalasblasco/geoblocks/charts'
import type { HydroPoint } from '@pedrocalasblasco/geoblocks/charts'

// Caudales medios diarios ([fecha, m³/s]).
const caudalesDiarios: HydroPoint[] = await cargarCaudales()${
    compare
      ? `\nconst comparar = [\n${compare
          .map(
            (curve) =>
              `  { id: '${curve.id}', name: '${curve.name}', values: await cargarCaudales('${curve.name}') },`,
          )
          .join('\n')}\n]`
      : ''
  }
</script>`
  const attributes = [
    ':values="caudalesDiarios"',
    ...(compare ? [':compare="comparar"'] : []),
    ...flowDurationAttributes(values),
  ]
  const tag = `<GBFlowDurationChart\n    ${attributes.join('\n    ')}\n  />`
  return `${script}\n\n<template>\n  ${tag}\n</template>`
}

/** Los atributos del snippet que cambian algo respecto a los valores por defecto del componente. */
function flowDurationAttributes(values: Values): string[] {
  const quantiles = QUANTILE_PRESETS[String(values.quantiles)] ?? []
  const flags: [unknown, string][] = [
    [values.chartLibrary === 'chartjs', 'chart-library="chartjs"'],
    [values.quantiles !== 'default', `:quantiles="[${quantiles.join(', ')}]"`],
    [!values.logScale, ':log-scale="false"'],
    [values.toolbar, 'toolbar'],
    [values.zoom, 'zoom'],
    [values.legend !== 'bottom', `legend="${String(values.legend)}"`],
    [values.tooltip === 'time', 'tooltip="time"'],
    [values.tooltip === 'false', ':tooltip="false"'],
    [values.legendValues, 'legend-values'],
    [values.patterns, 'patterns'],
    [values.height !== FLOW_DURATION_HEIGHT, `:height="${String(values.height)}"`],
    [values.theme, `theme="${String(values.theme)}"`],
  ]
  return flags.filter(([isOn]) => Boolean(isOn)).map(([, attribute]) => attribute)
}

export const flowDurationEntry: RegistryEntry = {
  id: 'gb-flow-duration-chart',
  name: 'GBFlowDurationChart',
  category: 'charts',
  description: {
    es: 'Curva de caudales clasificados: para cada % del tiempo, el caudal que se supera durante ese tiempo, sobre un eje logarítmico, con Q10, Q50 y Q90 marcados y otras curvas opcionales para comparar (otro periodo, un año seco, otra estación).',
    en: 'Flow duration curve: for each % of the time, the flow exceeded during that time, on a log axis, with Q10, Q50 and Q90 marked and optional extra curves to compare (another period, a dry year, another station).',
  },
  propsSchema: FLOW_DURATION_SCHEMA,
  events: CHART_EVENTS,
  examples: FLOW_DURATION_EXAMPLES,
  toProps: (values) => ({
    chartLibrary: values.chartLibrary,
    values: DEMO_FLOW_SERIES,
    compare: compareOf(values),
    quantiles: QUANTILE_PRESETS[String(values.quantiles)],
    logScale: values.logScale,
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
  toSnippet: flowDurationSnippet,
  guide: FLOW_DURATION_GUIDE,
  notes: {
    es: 'Datos sintéticos: los caudales diarios de la estación inventada de GBSeasonalChart desde octubre de 2000, y su año hidrológico más seco y el más húmedo para comparar. Quita el eje logarítmico para ver cómo las avenidas aplastan el resto de la curva.',
    en: 'Synthetic data: the daily flows of the made-up GBSeasonalChart station since October 2000, and its driest and wettest hydrological years to compare. Turn the log axis off to see how floods flatten the rest of the curve.',
  },
  component: GBFlowDurationChart,
  bindings: chartBindings,
}
