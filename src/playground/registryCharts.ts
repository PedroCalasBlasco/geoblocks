import GBSparkline from '@/charts/components/GBSparkline.vue'
import type { PropField } from './propTypes'
import type { RegistryEntry } from './registry'
import { formsToSnippet } from './utils/formsExample'

/**
 * Entradas de gráficas sin motor (de momento, `GBSparkline`). Van aparte de
 * `registry.ts` por tamaño; `registry` las incluye al final.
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
