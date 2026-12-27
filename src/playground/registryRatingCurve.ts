import GBRatingCurveChart from '@/charts/components/GBRatingCurveChart.vue'
import {
  CHART_EVENTS,
  CHART_INTERACTION_FIELDS,
  CHART_LIBRARY_FIELD,
  CHART_THEME_FIELD,
  chartBindings,
} from './chartFields'
import type { PropField } from './propTypes'
import type { CodeExample, RegistryEntry } from './registry'
import { DEMO_CURRENT_LEVEL, DEMO_GAUGINGS, DEMO_RATING_CURVES } from './utils/ratingCurveExample'
import { docField } from './yearChartFields'

/** Entrada de `GBRatingCurveChart` en el playground (la incluye `registryCharts.ts`). */

type Values = Record<string, unknown>

/** Alto por defecto de `GBRatingCurveChart`. */
const RATING_HEIGHT = 400
/** Valor de los campos numéricos que equivale a no pasar la prop. */
const OFF = 0

/** Del selector de tooltip, solo las opciones que tienen sentido aquí (la fecha no). */
const TOOLTIP_FIELDS = CHART_INTERACTION_FIELDS.filter(
  ({ key }) => key !== 'tooltip' && key !== 'legendValues',
).map((field) => (field.key === 'legend' ? { ...field, default: 'bottom' } : field))

const RATING_SCHEMA: PropField[] = [
  CHART_LIBRARY_FIELD,
  {
    key: 'oldCurve',
    label: { es: 'Curva anterior', en: 'Previous curve' },
    type: 'boolean',
    default: true,
    playgroundOnly: true,
    description: {
      es: 'Del playground: incluye en curves la curva vigente hasta la avenida de marzo de 2021 (sus aforos toman su color).',
      en: 'Playground only: includes in curves the curve in force until the March 2021 flood (its gaugings take its color).',
    },
  },
  {
    key: 'activeCurve',
    label: { es: 'Curva resaltada (active-curve)', en: 'Highlighted curve (active-curve)' },
    type: 'select',
    options: ['', 'antigua'],
    optionLabels: {
      '': { es: 'La más reciente', en: 'The latest' },
      antigua: { es: 'La anterior (antigua)', en: 'The previous one (antigua)' },
    },
    default: '',
    docType: 'string',
    description: {
      es: 'Id de la curva continua y más gruesa; la banda de tolerancia y el nivel actual van sobre ella. Por defecto, la de vigencia más reciente.',
      en: 'Id of the solid, thicker curve; the tolerance band and the current level go on it. By default, the one with the latest validity.',
    },
  },
  {
    key: 'tolerance',
    label: { es: 'Tolerancia (± %)', en: 'Tolerance (± %)' },
    type: 'number',
    default: 10,
    min: 0,
    max: 30,
    step: 1,
    description: {
      es: 'Banda ±N % del caudal alrededor de la curva resaltada, para ver qué aforos se salen. Con 0, sin banda (en el componente, sin la prop).',
      en: 'Band of ±N % of the flow around the highlighted curve, to see which gaugings fall outside. With 0, no band (in the component, without the prop).',
    },
  },
  {
    key: 'current',
    label: { es: 'Nivel actual (m)', en: 'Current stage (m)' },
    type: 'number',
    default: DEMO_CURRENT_LEVEL,
    min: 0,
    max: 3,
    step: 0.05,
    description: {
      es: 'Se marca sobre la curva resaltada, con una línea que da su caudal. Con 0, sin marca (en el componente, sin la prop).',
      en: 'Marked on the highlighted curve, with a line giving its flow. With 0, no mark (in the component, without the prop).',
    },
  },
  {
    key: 'logScale',
    label: { es: 'Ejes logarítmicos (log-scale)', en: 'Log axes (log-scale)' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Los dos ejes en logarítmica: cada tramo a·(h − h0)^b se acerca a una recta. Los valores ≤ 0 no se dibujan.',
      en: 'Both axes on a log scale: each a·(h − h0)^b segment gets close to a straight line. Values ≤ 0 are not drawn.',
    },
  },
  ...TOOLTIP_FIELDS,
  {
    key: 'height',
    label: { es: 'Alto (px)', en: 'Height (px)' },
    type: 'number',
    default: RATING_HEIGHT,
    min: 240,
    max: 720,
    step: 20,
  },
  CHART_THEME_FIELD,
  docField('curves', 'RatingCurve[]', '—', {
    es: 'Curvas con sus tramos ({ a, h0, b, from?, to? }: Q = a·(h − h0)^b) y su vigencia (validFrom, validTo). Sin name, se llaman por su vigencia.',
    en: 'Curves with their segments ({ a, h0, b, from?, to? }: Q = a·(h − h0)^b) and their validity (validFrom, validTo). Without name, they are named after their validity.',
  }),
  docField('gaugings', 'Gauging[]', '—', {
    es: 'Aforos { date, level, discharge }: cada uno toma el color de la curva vigente en su fecha, y el tooltip da su desvío respecto a ella. Los de fuera de toda vigencia, en gris.',
    en: 'Gaugings { date, level, discharge }: each takes the color of the curve in force on its date, and the tooltip gives its deviation from it. Those outside every validity, in grey.',
  }),
  docField('tooltip', 'boolean | ChartTooltipConfig', "{ mode: 'item' }", {
    es: 'Por defecto, el punto señalado: un aforo con su desvío, o la curva bajo el cursor.',
    en: 'By default, the pointed item: a gauging with its deviation, or the curve under the cursor.',
  }),
  docField('dischargeUnit / levelUnit', 'string', "'m³/s' / 'm'", {
    es: 'Unidades de los ejes; dischargeLabel y levelLabel, sus títulos.',
    en: 'Units of the axes; dischargeLabel and levelLabel, their titles.',
  }),
]

const RATING_EXAMPLES: CodeExample[] = [
  {
    title: { es: 'Ajustar una curva a los aforos', en: 'Fitting a curve to the gaugings' },
    description: {
      es: 'fitRatingCurve() ajusta un tramo Q = a·(h − h0)^b por mínimos cuadrados en logaritmos; si se conoce h0, se pasa.',
      en: 'fitRatingCurve() fits a Q = a·(h − h0)^b segment by least squares on logarithms; if h0 is known, it is passed.',
    },
    code: `import { fitRatingCurve } from '@pedrocalasblasco/geoblocks/charts'

const tramo = fitRatingCurve(aforosDesde2021) // { a, h0, b } o null
const curvas = tramo ? [{ id: 'ajustada', name: 'Ajuste 2021', segments: [tramo] }] : []`,
  },
  {
    title: { es: 'Calcular aparte', en: 'Computing apart' },
    description: {
      es: 'Las mismas funciones que usa la gráfica sirven para pasar niveles a caudales en una tabla o una ficha.',
      en: 'The same functions the chart uses serve to turn stages into flows in a table or a card.',
    },
    code: `import { curveAt, gaugingDeviation, ratingDischarge } from '@pedrocalasblasco/geoblocks/charts'

const curva = curveAt(curvas, new Date()) // la vigente hoy
const caudal = curva && ratingDischarge(curva.segments, nivelActual)
const desvio = curva && gaugingDeviation(aforo, curva.segments) // en %`,
  },
]

function curvesOf(values: Values): typeof DEMO_RATING_CURVES {
  return values.oldCurve
    ? DEMO_RATING_CURVES
    : DEMO_RATING_CURVES.filter(({ id }) => id !== 'antigua')
}

function ratingSnippet(values: Values): string {
  const script = `<script setup lang="ts">
import { GBRatingCurveChart } from '@pedrocalasblasco/geoblocks/charts'
import type { Gauging, RatingCurve } from '@pedrocalasblasco/geoblocks/charts'

const curvas: RatingCurve[] = [${
    values.oldCurve
      ? `
  {
    id: 'antigua',
    validTo: new Date(2021, 2, 1),
    segments: [
      { a: 9, h0: 0.15, b: 1.9, to: 1.4 },
      { a: 15.04, h0: 0.45, b: 1.75, from: 1.4 },
    ],
  },`
      : ''
  }
  {
    id: 'vigente',
    validFrom: new Date(2021, 2, 1),
    segments: [
      { a: 10.5, h0: 0.05, b: 1.85, to: 1.5 },
      { a: 17.75, h0: 0.4, b: 1.7, from: 1.5 },
    ],
  },
]
const aforos: Gauging[] = await cargarAforos() // [{ date, level, discharge }, ...]
</script>`
  const attributes = [':curves="curvas"', ':gaugings="aforos"', ...ratingAttributes(values)]
  const tag = `<GBRatingCurveChart\n    ${attributes.join('\n    ')}\n  />`
  return `${script}\n\n<template>\n  ${tag}\n</template>`
}

/** Los atributos del snippet que cambian algo respecto a los valores por defecto del componente. */
function ratingAttributes(values: Values): string[] {
  const flags: [unknown, string][] = [
    [values.chartLibrary === 'chartjs', 'chart-library="chartjs"'],
    [values.activeCurve, `active-curve="${String(values.activeCurve)}"`],
    [values.tolerance !== OFF, `:tolerance="${String(values.tolerance)}"`],
    [values.current !== OFF, `:current="${String(values.current)}"`],
    [values.logScale, 'log-scale'],
    [values.toolbar, 'toolbar'],
    [values.zoom, 'zoom'],
    [values.legend !== 'bottom', `legend="${String(values.legend)}"`],
    [values.patterns, 'patterns'],
    [values.height !== RATING_HEIGHT, `:height="${String(values.height)}"`],
    [values.theme, `theme="${String(values.theme)}"`],
  ]
  return flags.filter(([isOn]) => Boolean(isOn)).map(([, attribute]) => attribute)
}

export const ratingCurveEntry: RegistryEntry = {
  id: 'gb-rating-curve-chart',
  name: 'GBRatingCurveChart',
  category: 'charts',
  description: {
    es: 'Curva de gasto: el caudal en X y el nivel en Y, con las curvas en tramos a·(h − h0)^b y su vigencia (la resaltada, continua), los aforos del color de la curva vigente en su fecha y con su desvío en el tooltip, una banda de tolerancia y el nivel actual.',
    en: 'Rating curve: discharge on X and stage on Y, with the curves as a·(h − h0)^b segments and their validity (the highlighted one, solid), the gaugings in the color of the curve in force on their date and with their deviation in the tooltip, a tolerance band and the current stage.',
  },
  propsSchema: RATING_SCHEMA,
  events: CHART_EVENTS,
  examples: RATING_EXAMPLES,
  toProps: (values) => ({
    chartLibrary: values.chartLibrary,
    curves: curvesOf(values),
    gaugings: DEMO_GAUGINGS,
    activeCurve: values.activeCurve || undefined,
    tolerance: values.tolerance === OFF ? undefined : values.tolerance,
    current: values.current === OFF ? undefined : values.current,
    logScale: values.logScale,
    legend: values.legend,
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
  toSnippet: ratingSnippet,
  notes: {
    es: 'Datos sintéticos de una estación inventada: la avenida de marzo de 2021 rebajó el lecho y desde entonces el mismo nivel lleva más caudal, así que hay una curva antigua y una vigente, con tres aforos al año desde 2014. Pasa el cursor por un aforo para ver su desvío, y quita la curva anterior para ver los aforos antiguos fuera de vigencia, en gris.',
    en: 'Synthetic data from a made-up station: the March 2021 flood lowered the riverbed and since then the same stage carries more flow, so there is an old curve and a current one, with three gaugings a year since 2014. Hover a gauging to see its deviation, and remove the previous curve to see the old gaugings outside any validity, in grey.',
  },
  component: GBRatingCurveChart,
  bindings: chartBindings,
}
