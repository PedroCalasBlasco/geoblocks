import GBWindRoseChart from '@/charts/components/GBWindRoseChart.vue'
import {
  CHART_EVENTS,
  CHART_INTERACTION_FIELDS,
  CHART_LIBRARY_FIELD,
  CHART_THEME_FIELD,
  chartBindings,
} from './chartFields'
import type { PropField } from './propTypes'
import type { CodeExample, RegistryEntry } from './registry'
import { DEMO_WIND, DEMO_WIND_KMH } from './utils/windRoseExample'
import { docField } from './yearChartFields'

/** Entrada de `GBWindRoseChart` en el playground (la incluye `registryCharts.ts`). */

type Values = Record<string, unknown>

/** Alto por defecto de `GBWindRoseChart`. */
const WIND_ROSE_HEIGHT = 400
/** Clases de velocidad de cada opción del selector, por unidad (`default` = las del componente). */
const CLASS_PRESETS: Record<string, Record<string, number[] | undefined>> = {
  default: { 'm/s': undefined, 'km/h': undefined },
  coarse: { 'm/s': [0, 3, 6, 9], 'km/h': [0, 10, 20, 40] },
}

const WIND_ROSE_SCHEMA: PropField[] = [
  CHART_LIBRARY_FIELD,
  {
    key: 'sectors',
    label: { es: 'Rumbos (sectors)', en: 'Directions (sectors)' },
    type: 'select',
    options: ['16', '8'],
    default: '16',
    docType: '8 | 16',
    description: {
      es: 'Rumbos en que se reparte el círculo: 16 (N, NNE, NE…) o 8 (N, NE, E…).',
      en: 'Directions the circle is split into: 16 (N, NNE, NE…) or 8 (N, NE, E…).',
    },
  },
  {
    key: 'unit',
    label: { es: 'Unidad (unit)', en: 'Unit (unit)' },
    type: 'select',
    options: ['m/s', 'km/h'],
    default: 'm/s',
    docType: "'m/s' | 'km/h'",
    description: {
      es: 'Unidad de las velocidades: de las observaciones, de las clases y del umbral de calma, que cambian sus valores por defecto con ella.',
      en: 'Unit of the speeds: of the observations, the classes and the calm threshold, whose defaults change with it.',
    },
  },
  {
    key: 'speedClasses',
    label: { es: 'Clases de velocidad (speedClasses)', en: 'Speed classes (speedClasses)' },
    type: 'select',
    options: ['default', 'coarse'],
    optionLabels: {
      default: {
        es: 'Por defecto (0, 2, 4… 10 m/s; 0, 10… 50 km/h)',
        en: 'Default (0, 2, 4… 10 m/s; 0, 10… 50 km/h)',
      },
      coarse: { es: 'Cuatro (0, 3, 6, 9 m/s)', en: 'Four (0, 3, 6, 9 m/s)' },
    },
    default: 'default',
    docType: 'number[]',
    description: {
      es: 'Límite inferior de cada clase, de menor a mayor; la última no tiene tope ("10 m/s o más"). Cada clase toma un paso de la paleta secuencial: más oscura, más velocidad.',
      en: 'Lower bound of each class, ascending; the last one has no top ("10 m/s or more"). Each class takes a step of the sequential palette: darker, faster.',
    },
  },
  {
    key: 'calm',
    label: { es: 'Umbral de calma (calm)', en: 'Calm threshold (calm)' },
    type: 'number',
    default: 0.5,
    min: 0,
    max: 3,
    step: 0.1,
    description: {
      es: 'Por debajo de esta velocidad, calma: no cuenta en ningún rumbo y su % sale en el centro, la tabla de datos y la descripción. Por defecto, 0,5 m/s (2 km/h).',
      en: 'Below this speed, calm: it counts in no direction and its % shows in the centre, the data table and the description. By default, 0.5 m/s (2 km/h).',
    },
  },
  ...CHART_INTERACTION_FIELDS.filter(({ key }) => key !== 'zoom').map((field) =>
    field.key === 'legend' ? { ...field, default: 'bottom' } : field,
  ),
  {
    key: 'height',
    label: { es: 'Alto (px)', en: 'Height (px)' },
    type: 'number',
    default: WIND_ROSE_HEIGHT,
    min: 240,
    max: 720,
    step: 20,
  },
  CHART_THEME_FIELD,
  docField('observations', 'WindObservation[]', '—', {
    es: 'Observaciones { direction, speed }: dirección de procedencia en grados desde el norte y velocidad en unit. Cada una pesa lo mismo: conviene una serie regular (diezminutal u horaria).',
    en: 'Observations { direction, speed }: direction the wind comes from, in degrees from north, and speed in unit. Each one weighs the same: a regular series (10-minute or hourly) works best.',
  }),
  docField('table', 'WindRoseTable', '—', {
    es: 'La rosa ya calculada { frequencies, calm? }: % de cada clase (filas) en cada rumbo (columnas, desde el norte en sentido horario). Manda sobre observations.',
    en: 'The rose already computed { frequencies, calm? }: % of each class (rows) in each direction (columns, from north clockwise). It wins over observations.',
  }),
]

const WIND_ROSE_EXAMPLES: CodeExample[] = [
  {
    title: { es: 'Con una tabla publicada', en: 'With a published table' },
    description: {
      es: 'Si la rosa ya está calculada (un anuario, una API), table la dibuja tal cual: sus columnas fijan los rumbos.',
      en: 'If the rose is already computed (a yearbook, an API), table draws it as it is: its columns set the directions.',
    },
    code: `<GBWindRoseChart
  :sectors="8"
  :speed-classes="[0, 3, 6]"
  :table="{
    // % por clase (filas) y rumbo (columnas): N, NE, E, SE, S, SO, O, NO
    frequencies: [
      [4, 6, 3, 2, 3, 5, 9, 4],
      [2, 4, 1, 1, 1, 3, 10, 3],
      [0, 1, 0, 0, 0, 1, 6, 1],
    ],
    calm: 25,
  }"
/>`,
  },
  {
    title: { es: 'Varias rosas con la misma escala', en: 'Several roses on the same scale' },
    description: {
      es: 'Para comparar estaciones o estaciones del año, fija el máximo del radio con yAxisOverrides.',
      en: 'To compare stations or seasons, fix the radius maximum with yAxisOverrides.',
    },
    code: `<GBWindRoseChart :observations="invierno" :y-axis-overrides="{ frequency: { max: 20 } }" />
<GBWindRoseChart :observations="verano" :y-axis-overrides="{ frequency: { max: 20 } }" />`,
  },
  {
    title: { es: 'Calcular aparte', en: 'Computing apart' },
    description: {
      es: 'windRoseTable() es la función pura que usa la gráfica: sirve para una tabla o una ficha con las mismas cifras.',
      en: 'windRoseTable() is the pure function the chart uses: it serves a table or a card with the same figures.',
    },
    code: `import { windRoseTable } from '@pedrocalasblasco/geoblocks/charts'

const { frequencies, calm, count } = windRoseTable(viento, { sectors: 8 })`,
  },
]

function windRoseSnippet(values: Values): string {
  const unit = String(values.unit)
  const classes = CLASS_PRESETS[String(values.speedClasses)]?.[unit]
  const flags: [unknown, string][] = [
    [values.chartLibrary === 'chartjs', 'chart-library="chartjs"'],
    [values.sectors === '8', ':sectors="8"'],
    [unit !== 'm/s', `unit="${unit}"`],
    [classes, `:speed-classes="[${classes?.join(', ') ?? ''}]"`],
    [values.calm !== 0.5, `:calm="${String(values.calm)}"`],
    [values.toolbar, 'toolbar'],
    [values.legend !== 'bottom', `legend="${String(values.legend)}"`],
    [values.tooltip === 'time', 'tooltip="time"'],
    [values.tooltip === 'false', ':tooltip="false"'],
    [values.legendValues, 'legend-values'],
    [values.patterns, 'patterns'],
    [values.height !== WIND_ROSE_HEIGHT, `:height="${String(values.height)}"`],
    [values.theme, `theme="${String(values.theme)}"`],
  ]
  const attributes = [
    ':observations="viento"',
    ...flags.filter(([isOn]) => Boolean(isOn)).map(([, attribute]) => attribute),
  ]
  return `<script setup lang="ts">
import { GBWindRoseChart } from '@pedrocalasblasco/geoblocks/charts'
import type { WindObservation } from '@pedrocalasblasco/geoblocks/charts'

// Observaciones horarias: dirección de procedencia (°) y velocidad (${unit}).
const viento: WindObservation[] = await cargarViento()
</script>

<template>
  <GBWindRoseChart
    ${attributes.join('\n    ')}
  />
</template>`
}

export const windRoseEntry: RegistryEntry = {
  id: 'gb-wind-rose-chart',
  name: 'GBWindRoseChart',
  category: 'charts',
  description: {
    es: 'Rosa de vientos: en cada rumbo, el % del tiempo en que el viento viene de ahí, repartido en clases de velocidad apiladas (más oscura, más velocidad), con el % de calmas en el centro. Calcula la rosa desde las observaciones o dibuja una ya calculada.',
    en: 'Wind rose: for each direction, the % of the time the wind comes from there, split into stacked speed classes (darker, faster), with the % of calms in the centre. It computes the rose from the observations or draws one already computed.',
  },
  propsSchema: WIND_ROSE_SCHEMA,
  events: CHART_EVENTS,
  examples: WIND_ROSE_EXAMPLES,
  toProps: (values) => {
    const unit = values.unit === 'km/h' ? 'km/h' : 'm/s'
    return {
      chartLibrary: values.chartLibrary,
      observations: unit === 'km/h' ? DEMO_WIND_KMH : DEMO_WIND,
      sectors: values.sectors === '8' ? 8 : 16,
      unit,
      speedClasses: CLASS_PRESETS[String(values.speedClasses)]?.[unit],
      calm: values.calm,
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
    }
  },
  toSnippet: windRoseSnippet,
  notes: {
    es: 'Datos sintéticos: un año de observaciones horarias en una estación inventada, con un viento dominante del oeste, otro más flojo del nordeste y calmas por la noche. En km/h, el umbral de calma del campo se aplica tal cual: súbelo a 2 para el mismo resultado.',
    en: 'Synthetic data: a year of hourly observations at a made-up station, with a prevailing westerly, a weaker north-easterly and calms at night. In km/h, the calm threshold of the field applies as it is: raise it to 2 for the same result.',
  },
  component: GBWindRoseChart,
  bindings: chartBindings,
}
