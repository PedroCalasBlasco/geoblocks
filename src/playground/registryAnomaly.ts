import GBAnomalyChart from '@/charts/components/GBAnomalyChart.vue'
import {
  CHART_EVENTS,
  CHART_INTERACTION_FIELDS,
  CHART_LIBRARY_FIELD,
  CHART_THEME_FIELD,
  chartBindings,
} from './chartFields'
import type { PropField } from './propTypes'
import type { CodeExample, RegistryEntry } from './registry'
import {
  DEMO_ANNUAL_TEMPERATURE,
  DEMO_MONTHLY_NORMALS,
  DEMO_MONTHLY_RAIN,
  DEMO_TEMPERATURE_NORMAL,
} from './utils/anomalyExample'
import { docField } from './yearChartFields'
import { ANOMALY_GUIDE } from './chartGuides'

/** Entrada de `GBAnomalyChart` en el playground (la incluye `registryCharts.ts`). */

type Values = Record<string, unknown>

/** Alto por defecto de `GBAnomalyChart`. */
const ANOMALY_HEIGHT = 360
/** Media móvil del selector que equivale a no ponerla. */
const NO_RUNNING_MEAN = 0

const ANOMALY_SCHEMA: PropField[] = [
  CHART_LIBRARY_FIELD,
  {
    key: 'example',
    label: { es: 'Datos del ejemplo', en: 'Example data' },
    type: 'select',
    options: ['temperature', 'precipitation'],
    optionLabels: {
      temperature: {
        es: 'Temperatura anual desde 1961 (normal 1991-2020)',
        en: 'Yearly temperature since 1961 (1991-2020 normal)',
      },
      precipitation: {
        es: 'Precipitación mensual desde 2016 (normales mensuales)',
        en: 'Monthly precipitation since 2016 (monthly normals)',
      },
    },
    default: 'temperature',
    playgroundOnly: true,
    description: {
      es: 'Del playground: cambia values, normal y variable a la vez.',
      en: 'Playground only: switches values, normal and variable at once.',
    },
  },
  {
    key: 'mode',
    label: { es: 'Anomalía en (mode)', en: 'Anomaly as (mode)' },
    type: 'select',
    options: ['difference', 'percent'],
    optionLabels: {
      difference: { es: 'Diferencia (°C, mm)', en: 'Difference (°C, mm)' },
      percent: { es: '% de la normal', en: '% of normal' },
    },
    default: 'difference',
    docType: "'difference' | 'percent'",
    description: {
      es: 'Valor menos normal, en la unidad de la variable, o esa diferencia en % de la normal (+20 % es un 20 % por encima; habitual en precipitación).',
      en: "Value minus normal, in the variable's unit, or that difference as % of normal (+20% is 20% above; usual for precipitation).",
    },
  },
  {
    key: 'runningMean',
    label: { es: 'Media móvil (periodos)', en: 'Running mean (periods)' },
    type: 'number',
    default: 10,
    min: 0,
    max: 36,
    step: 1,
    description: {
      es: 'Cuántos periodos entran en cada media (los últimos hasta cada punto): 10 años, 12 meses... Con 0, sin media móvil (en el componente, sin la prop).',
      en: 'How many periods go into each mean (the last ones up to each point): 10 years, 12 months... With 0, no running mean (in the component, without the prop).',
    },
  },
  {
    key: 'polarity',
    label: { es: 'Colores (polarity)', en: 'Colors (polarity)' },
    type: 'select',
    options: ['', 'warm-positive', 'cool-positive'],
    optionLabels: {
      '': { es: 'Los de la variable', en: "The variable's" },
      'warm-positive': { es: 'Por encima, rojo', en: 'Above, red' },
      'cool-positive': { es: 'Por encima, azul', en: 'Above, blue' },
    },
    default: '',
    docType: "'warm-positive' | 'cool-positive'",
    description: {
      es: 'Qué signo va en color cálido. Por defecto lo decide variable: temperatura, rojo por encima; precipitación y caudal, azul por encima (más húmedo).',
      en: 'Which sign takes the warm color. By default variable decides: temperature, red above; precipitation and flow, blue above (wetter).',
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
    default: ANOMALY_HEIGHT,
    min: 240,
    max: 720,
    step: 20,
  },
  CHART_THEME_FIELD,
  docField('values', 'HydroPoint[]', '—', {
    es: 'Valores de cada periodo (mes o año) con su fecha: de ellos y de normal sale la anomalía.',
    en: 'Values of each period (month or year) with their date: the anomaly comes from them and normal.',
  }),
  docField('normal', 'number | number[]', '—', {
    es: 'Normal de referencia: un valor (en el ejemplo anual, la media de 1991-2020) o 12 valores mensuales de enero a diciembre (en el mensual).',
    en: 'Reference normal: one value (in the yearly example, the 1991-2020 mean) or 12 monthly values from January to December (in the monthly one).',
  }),
  docField('anomalies', 'HydroPoint[]', '—', {
    es: 'Anomalías ya calculadas: mandan sobre values y normal. anomalies() las calcula con la misma forma.',
    en: 'Anomalies already computed: they win over values and normal. anomalies() computes them in the same shape.',
  }),
  docField('variable', "'temperature' | 'precipitation' | 'flow'", "'temperature'", {
    es: 'Da el título del eje, la unidad y los colores. En el ejemplo, la cambia "Datos del ejemplo".',
    en: 'Gives the axis title, the unit and the colors. In the example, "Example data" switches it.',
  }),
  docField('label', 'string', '—', {
    es: 'Título del eje. Por defecto, el de variable.',
    en: 'Axis title. By default, that of variable.',
  }),
  docField('unit', 'string', '—', {
    es: 'Unidad con mode "difference". Por defecto, la de variable.',
    en: 'Unit with mode "difference". By default, that of variable.',
  }),
]

const ANOMALY_EXAMPLES: CodeExample[] = [
  {
    title: { es: 'Con las anomalías ya calculadas', en: 'With anomalies already computed' },
    description: {
      es: 'Si el servicio ya da las anomalías, anomalies manda sobre values y normal. Para otra variable, label, unit y polarity.',
      en: 'If the service already gives the anomalies, anomalies wins over values and normal. For another variable, label, unit and polarity.',
    },
    code: `<GBAnomalyChart
  :anomalies="anomaliasNivel"
  label="Anomalía del nivel freático"
  unit="m"
  polarity="cool-positive"
/>`,
  },
  {
    title: { es: 'Calcular aparte', en: 'Computing apart' },
    description: {
      es: 'anomalies() y runningMean() son las funciones puras que usa la gráfica: sirven para una tabla o un texto con las mismas cifras.',
      en: 'anomalies() and runningMean() are the pure functions the chart uses: they serve a table or a text with the same figures.',
    },
    code: `import { anomalies, runningMean } from '@pedrocalasblasco/geoblocks/charts'

const anomalia = anomalies(lluviaMensual, normalesMensuales, 'percent')
const tendencia = runningMean(anomalia, 12)`,
  },
]

function anomalySnippet(values: Values): string {
  const isRain = values.example === 'precipitation'
  const script = isRain
    ? `<script setup lang="ts">
import { GBAnomalyChart } from '@pedrocalasblasco/geoblocks/charts'
import type { HydroPoint } from '@pedrocalasblasco/geoblocks/charts'

// Precipitación de cada mes ([fecha, mm]) y sus normales, de enero a diciembre.
const lluviaMensual: HydroPoint[] = await cargarLluviaMensual()
const normales = [${DEMO_MONTHLY_NORMALS.join(', ')}]
</script>`
    : `<script setup lang="ts">
import { GBAnomalyChart } from '@pedrocalasblasco/geoblocks/charts'
import type { HydroPoint } from '@pedrocalasblasco/geoblocks/charts'

// Temperatura media de cada año ([fecha, °C]).
const temperaturasAnuales: HydroPoint[] = await cargarTemperaturas()
</script>`
  const data = isRain
    ? ['variable="precipitation"', ':values="lluviaMensual"', ':normal="normales"']
    : [':values="temperaturasAnuales"', `:normal="${DEMO_TEMPERATURE_NORMAL}"`]
  const attributes = [...data, ...anomalyAttributes(values)]
  const tag = `<GBAnomalyChart\n    ${attributes.join('\n    ')}\n  />`
  return `${script}\n\n<template>\n  ${tag}\n</template>`
}

/** Los atributos del snippet que cambian algo respecto a los valores por defecto del componente. */
function anomalyAttributes(values: Values): string[] {
  const flags: [unknown, string][] = [
    [values.chartLibrary === 'chartjs', 'chart-library="chartjs"'],
    [values.mode === 'percent', 'mode="percent"'],
    [values.runningMean !== NO_RUNNING_MEAN, `:running-mean="${String(values.runningMean)}"`],
    [values.polarity, `polarity="${String(values.polarity)}"`],
    [values.now, 'now'],
    [values.toolbar, 'toolbar'],
    [values.zoom, 'zoom'],
    [values.legend !== 'bottom', `legend="${String(values.legend)}"`],
    [values.tooltip === 'time', 'tooltip="time"'],
    [values.tooltip === 'false', ':tooltip="false"'],
    [values.legendValues, 'legend-values'],
    [values.patterns, 'patterns'],
    [values.height !== ANOMALY_HEIGHT, `:height="${String(values.height)}"`],
    [values.theme, `theme="${String(values.theme)}"`],
  ]
  return flags.filter(([isOn]) => Boolean(isOn)).map(([, attribute]) => attribute)
}

export const anomalyEntry: RegistryEntry = {
  id: 'gb-anomaly-chart',
  name: 'GBAnomalyChart',
  category: 'charts',
  description: {
    es: 'Anomalías: cada periodo (mes o año) como una barra que sube o baja desde la normal, en rojo o azul según el signo y la variable (más calor, rojo; más lluvia, azul), con media móvil opcional. En la unidad de la variable o en % de la normal; la normal es un valor o 12 mensuales.',
    en: 'Anomalies: each period (month or year) as a bar that rises or falls from the normal, red or blue by its sign and the variable (warmer, red; wetter, blue), with an optional running mean. In the variable’s unit or as % of normal; the normal is one value or 12 monthly ones.',
  },
  propsSchema: ANOMALY_SCHEMA,
  events: CHART_EVENTS,
  examples: ANOMALY_EXAMPLES,
  toProps: (values) => {
    const isRain = values.example === 'precipitation'
    return {
      chartLibrary: values.chartLibrary,
      variable: isRain ? 'precipitation' : 'temperature',
      values: isRain ? DEMO_MONTHLY_RAIN : DEMO_ANNUAL_TEMPERATURE,
      normal: isRain ? DEMO_MONTHLY_NORMALS : DEMO_TEMPERATURE_NORMAL,
      mode: values.mode,
      runningMean: values.runningMean === NO_RUNNING_MEAN ? undefined : values.runningMean,
      polarity: values.polarity || undefined,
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
    }
  },
  toSnippet: anomalySnippet,
  guide: ANOMALY_GUIDE,
  notes: {
    es: 'Datos sintéticos de una estación inventada: la temperatura media de cada año desde 1961, con un calentamiento suave, y la precipitación de cada mes desde 2016 frente a sus normales mensuales. Prueba la precipitación en % de la normal con una media móvil de 12 meses.',
    en: 'Synthetic data from a made-up station: the mean temperature of each year since 1961, with mild warming, and the precipitation of each month since 2016 against its monthly normals. Try the precipitation as % of normal with a 12-month running mean.',
  },
  component: GBAnomalyChart,
  bindings: chartBindings,
}
