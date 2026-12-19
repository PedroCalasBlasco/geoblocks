import GBDetailHeader from '@/detail/components/GBDetailHeader.vue'
import GBCard from '@/detail/components/GBCard.vue'
import GBStatusBadge from '@/detail/components/GBStatusBadge.vue'
import GBAlertStatus from '@/detail/components/GBAlertStatus.vue'
import GBObservedSummary from '@/detail/components/GBObservedSummary.vue'
import GBThresholdSummary from '@/detail/components/GBThresholdSummary.vue'
import GBValueMatrix from '@/detail/components/GBValueMatrix.vue'
import GBThresholdLegend from '@/detail/components/GBThresholdLegend.vue'
import StationDetailDemo from './components/StationDetailDemo.vue'
import type { AlertThresholds } from '@/detail/types/hydro'
import type { PropField } from './propTypes'
import type { RegistryEntry } from './registry'
import { DATASET_LABELS, DATASETS, DEMO_TAGS, DEMO_THRESHOLDS } from './utils/detailExample'
import { formsToSnippet } from './utils/formsExample'

/**
 * Entradas de la categoría "Detalle" (dominio `detail`). Van aparte de
 * `registry.ts` por tamaño; `registry` las incluye al final.
 */

const THEME_FIELD: PropField = {
  key: 'theme',
  label: { es: 'Tema', en: 'Theme' },
  type: 'select',
  options: ['', 'dark', 'light'],
  default: '',
  description: {
    es: 'Vacío: hereda el tema global (provideTheme) o, sin él, el del contenedor.',
    en: "Empty: inherits the global theme (provideTheme) or, without one, the container's.",
  },
}

const LOADING_FIELD: PropField = {
  key: 'loading',
  label: { es: 'Cargando', en: 'Loading' },
  type: 'boolean',
  default: false,
}

const TITLE_FIELD: PropField = {
  key: 'title',
  label: { es: 'Título', en: 'Title' },
  type: 'string',
  default: '',
  description: {
    es: 'Vacío: el título por defecto del componente.',
    en: "Empty: the component's default title.",
  },
}

function datasetField(initial: string): PropField {
  return {
    key: 'dataset',
    label: { es: 'Datos de ejemplo', en: 'Sample data' },
    type: 'select',
    options: Object.keys(DATASETS),
    optionLabels: DATASET_LABELS,
    default: initial,
    playgroundOnly: true,
    description: {
      es: 'Series y umbrales sintéticos (los del hidrograma del playground).',
      en: 'Synthetic series and thresholds (those of the playground hydrograph).',
    },
  }
}

type Values = Record<string, unknown>

/** Valores del editor → props: `''` es "sin prop" y `dataset` se convierte en series y umbrales. */
function cardProps(values: Values): Values {
  const props: Values = {}
  for (const [key, value] of Object.entries(values)) {
    if (value !== '' && key !== 'dataset' && key !== 'thresholdSet') props[key] = value
  }
  const dataset = DATASETS[values.dataset as string]
  if (dataset) {
    props.series = dataset.series
    props.thresholds = dataset.thresholds
  }
  props.style = 'max-width: 420px'
  return props
}

const SERIES_SNIPPET = [':series="series"', ':thresholds="umbrales"']

const ALERT_SCHEMA: PropField[] = [
  datasetField('observado (con aviso)'),
  {
    key: 'mode',
    label: { es: 'Modo', en: 'Mode' },
    type: 'select',
    options: ['latest', 'max'],
    default: 'latest',
    description: {
      es: 'latest: último valor (observado). max: máximo (previsiones).',
      en: 'latest: last value (observed). max: maximum (forecasts).',
    },
  },
  {
    key: 'showValue',
    label: { es: 'Mostrar el valor', en: 'Show the value' },
    type: 'boolean',
    default: true,
  },
  TITLE_FIELD,
  LOADING_FIELD,
  THEME_FIELD,
]

const OBSERVED_SCHEMA: PropField[] = [
  datasetField('embalse (entrada, salida, volumen)'),
  TITLE_FIELD,
  LOADING_FIELD,
  THEME_FIELD,
]

const THRESHOLD_SUMMARY_SCHEMA: PropField[] = [
  datasetField('previsiones'),
  {
    key: 'mode',
    label: { es: 'Modo', en: 'Mode' },
    type: 'select',
    options: ['observed', 'forecast'],
    default: 'forecast',
    description: {
      es: 'Cambia los textos sin datos y sin superaciones.',
      en: 'Changes the no-data and no-exceedance texts.',
    },
  },
  TITLE_FIELD,
  LOADING_FIELD,
  THEME_FIELD,
]

const MATRIX_SCHEMA: PropField[] = [
  datasetField('previsiones + percentiles'),
  {
    key: 'aggregate',
    label: { es: 'Agregado (v-model)', en: 'Aggregate (v-model)' },
    type: 'select',
    options: ['min', 'mean', 'max'],
    default: 'mean',
  },
  {
    key: 'intervalHours',
    label: { es: 'Intervalo (h)', en: 'Interval (h)' },
    type: 'select',
    options: ['1', '3', '6', '12', '24'],
    default: '6',
    playgroundOnly: true,
    description: { es: 'Prop interval, en ms.', en: 'The interval prop, in ms.' },
  },
  { key: 'days', label: { es: 'Días', en: 'Days' }, type: 'number', default: 3, min: 1, max: 7 },
  TITLE_FIELD,
  LOADING_FIELD,
  THEME_FIELD,
]

const THRESHOLD_SETS: Record<string, AlertThresholds | undefined> = {
  completos: DEMO_THRESHOLDS,
  'solo amarillo': { amarillo: DEMO_THRESHOLDS.amarillo },
  ninguno: undefined,
}

const LEGEND_SCHEMA: PropField[] = [
  {
    key: 'thresholdSet',
    label: { es: 'Umbrales de ejemplo', en: 'Sample thresholds' },
    type: 'select',
    options: Object.keys(THRESHOLD_SETS),
    optionLabels: {
      completos: { es: 'completos', en: 'all of them' },
      'solo amarillo': { es: 'solo amarillo', en: 'yellow only' },
      ninguno: { es: 'ninguno', en: 'none' },
    },
    default: 'completos',
    playgroundOnly: true,
  },
  {
    key: 'selected',
    label: { es: 'Resaltado (v-model)', en: 'Highlighted (v-model)' },
    type: 'select',
    options: ['', 'amarillo', 'naranja', 'rojo'],
    default: '',
  },
  { key: 'unit', label: { es: 'Unidad', en: 'Unit' }, type: 'string', default: 'm³/s' },
  TITLE_FIELD,
  LOADING_FIELD,
  THEME_FIELD,
]

const HEADER_SCHEMA: PropField[] = [
  { key: 'title', label: { es: 'Título', en: 'Title' }, type: 'string', default: '3E01' },
  {
    key: 'subtitle',
    label: { es: 'Subtítulo', en: 'Subtitle' },
    type: 'string',
    default: 'Tajo en Aranjuez',
  },
  LOADING_FIELD,
  { key: 'sticky', label: { es: 'Fija arriba', en: 'Sticky' }, type: 'boolean', default: true },
  {
    key: 'closable',
    label: { es: 'Botón de cerrar', en: 'Close button' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'closeLabel',
    label: { es: 'Nombre del botón de cerrar', en: 'Close button name' },
    type: 'string',
    default: '',
  },
]

const CARD_SCHEMA: PropField[] = [
  {
    key: 'title',
    label: { es: 'Título', en: 'Title' },
    type: 'string',
    default: 'Resumen de la estación',
  },
  {
    key: 'headingLevel',
    label: { es: 'Nivel del título', en: 'Title level' },
    type: 'select',
    options: ['2', '3', '4', '5', '6'],
    default: '3',
  },
  LOADING_FIELD,
  {
    key: 'skeletonLines',
    label: { es: 'Líneas del esqueleto', en: 'Skeleton lines' },
    type: 'number',
    default: 3,
    min: 1,
    max: 8,
  },
  { key: 'empty', label: { es: 'Sin datos', en: 'No data' }, type: 'boolean', default: false },
  {
    key: 'emptyText',
    label: { es: 'Texto sin datos', en: 'No-data text' },
    type: 'string',
    default: '',
  },
  THEME_FIELD,
]

const BADGE_SCHEMA: PropField[] = [
  {
    key: 'level',
    label: { es: 'Nivel', en: 'Level' },
    type: 'select',
    options: ['normal', 'amarillo', 'naranja', 'rojo'],
    default: 'naranja',
  },
  {
    key: 'label',
    label: { es: 'Texto', en: 'Text' },
    type: 'string',
    default: '',
    description: {
      es: 'Vacío: el nombre del nivel. Con otro texto, el nivel se anuncia oculto.',
      en: "Empty: the level's name. With other text, the level is announced hidden.",
    },
  },
  {
    key: 'size',
    label: { es: 'Tamaño', en: 'Size' },
    type: 'select',
    options: ['sm', 'md', 'lg'],
    default: 'md',
  },
]

export const detailEntries: RegistryEntry[] = [
  {
    id: 'gb-station-detail-demo',
    name: 'Ficha de estación de ejemplo',
    title: { es: 'Ficha de estación de ejemplo', en: 'Example station detail' },
    category: 'detail',
    description: {
      es: 'La cabecera, las tarjetas del dominio detail y el hidrograma juntos. Pulsa un umbral para resaltarlo en el hidrograma.',
      en: 'The header, the detail domain cards and the hydrograph together. Click a threshold to highlight it in the hydrograph.',
    },
    propsSchema: [LOADING_FIELD, THEME_FIELD],
    events: [
      {
        name: 'close',
        description: { es: 'Botón de cerrar de la cabecera.', en: "The header's close button." },
      },
      {
        name: 'update:selectedThreshold',
        payload: "'amarillo' | 'naranja' | 'rojo' | null",
        description: {
          es: 'Umbral resaltado en la leyenda.',
          en: 'Threshold highlighted in the legend.',
        },
      },
    ],
    toProps: (values) => Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '')),
    toSnippet: () =>
      [
        '<GBDetailHeader :title="estacion.codigo" :subtitle="estacion.nombre" :tags="etiquetas" @close="cerrar" />',
        '<GBAlertStatus :series="[observado]" :thresholds="umbrales" />',
        '<GBAlertStatus :series="previsiones" :thresholds="umbrales" mode="max" />',
        '<GBObservedSummary :series="[observado]" :thresholds="umbrales" />',
        '<GBThresholdSummary :series="previsiones" :thresholds="umbrales" mode="forecast" />',
        '<GBThresholdLegend :thresholds="umbrales" unit="m³/s" v-model:selected="umbral" />',
        '<GBHydrographChart :discharge="caudal" :thresholds="umbralesDelGrafico(umbral)" />',
        '<GBValueMatrix :series="[observado, ...previsiones]" :thresholds="umbrales" />',
      ].join('\n'),
    notes: {
      es: 'Todas las tarjetas reciben MeasureSeries ({ id, label, unit, data: [fecha, valor][] }) y AlertThresholds ({ amarillo, naranja, rojo }): cada proyecto escribe un adaptador pequeño de su API a estos tipos (aquí, utils/detailExample.ts).',
      en: 'Every card takes MeasureSeries ({ id, label, unit, data: [date, value][] }) and AlertThresholds ({ amarillo, naranja, rojo }): each project writes a small adapter from its API to these types (here, utils/detailExample.ts).',
    },
    component: StationDetailDemo,
    bindings: (_values, log) => ({
      onClose: () => log('close'),
      'onUpdate:selectedThreshold': (level) => log('update:selectedThreshold', level),
    }),
  },
  {
    id: 'gb-detail-header',
    name: 'GBDetailHeader',
    category: 'detail',
    description: {
      es: 'Cabecera de una ficha: título, subtítulo, etiquetas y botón de cerrar, con el color corporativo y fija arriba al desplazar.',
      en: 'Header of a detail view: title, subtitle, tags and close button, in the corporate color and sticky when scrolling.',
    },
    propsSchema: HEADER_SCHEMA,
    events: [
      {
        name: 'close',
        description: { es: 'Se pulsó el botón de cerrar.', en: 'The close button was pressed.' },
      },
    ],
    staticProps: { tags: DEMO_TAGS },
    toProps: (values) => Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '')),
    toSnippet: formsToSnippet('GBDetailHeader', HEADER_SCHEMA, {
      extra: [':tags="etiquetas"', '@close="cerrar"'],
    }),
    component: GBDetailHeader,
    bindings: (_values, log) => ({ onClose: () => log('close') }),
  },
  {
    id: 'gb-card',
    name: 'GBCard',
    category: 'detail',
    description: {
      es: 'Tarjeta de una ficha: título (recortado con tooltip), acciones, y el cuerpo con contenido, esqueleto de carga o texto sin datos.',
      en: 'Card of a detail view: title (truncated with a tooltip), actions, and a body with content, a loading skeleton or a no-data text.',
    },
    propsSchema: CARD_SCHEMA,
    events: [],
    slotDefault: 'Contenido de la tarjeta',
    toProps: (values) => ({
      ...cardProps(values),
      headingLevel: Number(values.headingLevel),
    }),
    toSnippet: formsToSnippet('GBCard', CARD_SCHEMA, { slot: () => 'Contenido de la tarjeta' }),
    component: GBCard,
  },
  {
    id: 'gb-status-badge',
    name: 'GBStatusBadge',
    category: 'detail',
    description: {
      es: 'Píldora de un nivel de aviso con los colores reservados (--gb-alert-*). Siempre con texto: el nivel nunca depende solo del color.',
      en: 'Pill for an alert level in the reserved colors (--gb-alert-*). Always with text: the level never relies on color alone.',
    },
    propsSchema: BADGE_SCHEMA,
    events: [],
    toProps: (values) => Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '')),
    toSnippet: formsToSnippet('GBStatusBadge', BADGE_SCHEMA),
    component: GBStatusBadge,
  },
  {
    id: 'gb-alert-status',
    name: 'GBAlertStatus',
    category: 'detail',
    description: {
      es: 'Nivel de aviso de una estación: el último valor observado o el máximo de las previsiones, comparado con los umbrales.',
      en: "A station's alert level: the last observed value or the forecasts' maximum, compared with the thresholds.",
    },
    propsSchema: ALERT_SCHEMA,
    events: [],
    toProps: cardProps,
    toSnippet: formsToSnippet('GBAlertStatus', ALERT_SCHEMA, { extra: SERIES_SNIPPET }),
    notes: {
      es: 'Con varias series manda la más grave, y entre paréntesis se ve cuál lo decide. Una serie puede traer sus propios umbrales (p. ej. el volumen de un embalse).',
      en: "With several series the most severe one wins, and the deciding series shows in brackets. A series can bring its own thresholds (e.g. a reservoir's volume).",
    },
    component: GBAlertStatus,
  },
  {
    id: 'gb-observed-summary',
    name: 'GBObservedSummary',
    category: 'detail',
    description: {
      es: 'Último valor y máximo observados, con su fecha y su nivel. Con varias series (entrada, salida, volumen), un selector elige cuál se ve.',
      en: 'Last and maximum observed values, with their date and level. With several series (inflow, outflow, volume), a picker chooses which one shows.',
    },
    propsSchema: OBSERVED_SCHEMA,
    events: [
      {
        name: 'update:active',
        payload: 'string',
        description: {
          es: 'Serie elegida (v-model:active).',
          en: 'Chosen series (v-model:active).',
        },
      },
    ],
    staticProps: { active: undefined },
    toProps: cardProps,
    toSnippet: formsToSnippet('GBObservedSummary', OBSERVED_SCHEMA, {
      extra: [...SERIES_SNIPPET, 'v-model:active="vista"'],
    }),
    component: GBObservedSummary,
    bindings: (values, log) => ({
      'onUpdate:active': (id) => {
        values.active = id
        log('update:active', id)
      },
    }),
  },
  {
    id: 'gb-threshold-summary',
    name: 'GBThresholdSummary',
    category: 'detail',
    description: {
      es: 'Cuántas veces supera cada serie cada umbral y cuándo fue la última, o que no hay superaciones.',
      en: 'How many times each series exceeds each threshold and when the last time was, or that there are no exceedances.',
    },
    propsSchema: THRESHOLD_SUMMARY_SCHEMA,
    events: [],
    toProps: cardProps,
    toSnippet: formsToSnippet('GBThresholdSummary', THRESHOLD_SUMMARY_SCHEMA, {
      extra: SERIES_SNIPPET,
    }),
    component: GBThresholdSummary,
  },
  {
    id: 'gb-value-matrix',
    name: 'GBValueMatrix',
    category: 'detail',
    description: {
      es: 'Tabla de valores por intervalo y serie (mínimo, media o máximo), con las celdas teñidas por nivel de aviso.',
      en: 'Table of values by interval and series (minimum, mean or maximum), with cells tinted by alert level.',
    },
    propsSchema: MATRIX_SCHEMA,
    events: [
      {
        name: 'update:aggregate',
        payload: "'min' | 'mean' | 'max'",
        description: {
          es: 'Agregado elegido en el selector (v-model:aggregate).',
          en: 'Aggregate chosen in the picker (v-model:aggregate).',
        },
      },
    ],
    toProps: (values) => {
      const props = cardProps(values)
      props.interval = Number(values.intervalHours) * 3_600_000
      delete props.intervalHours
      props.style = 'max-width: 100%'
      return props
    },
    toSnippet: (values) =>
      formsToSnippet('GBValueMatrix', MATRIX_SCHEMA, {
        extra: [
          ...SERIES_SNIPPET,
          'v-model:aggregate="agregado"',
          ...(values.intervalHours === '6'
            ? []
            : [`:interval="${values.intervalHours} * 3600000"`]),
        ],
      })(values),
    notes: {
      es: 'La primera columna queda fija al desplazar. Enfoca la tabla (Tab) y usa las flechas para desplazarla. Cada celda anuncia su nivel a los lectores de pantalla.',
      en: 'The first column stays fixed when scrolling. Focus the table (Tab) and use the arrows to scroll it. Each cell announces its level to screen readers.',
    },
    component: GBValueMatrix,
    bindings: (values, log) => ({
      'onUpdate:aggregate': (kind) => {
        values.aggregate = kind
        log('update:aggregate', kind)
      },
    }),
  },
  {
    id: 'gb-threshold-legend',
    name: 'GBThresholdLegend',
    category: 'detail',
    description: {
      es: 'Umbrales de aviso con su valor. Pulsar uno lo resalta (v-model:selected), p. ej. para destacarlo en el hidrograma.',
      en: 'Alert thresholds with their value. Clicking one highlights it (v-model:selected), e.g. to emphasise it in the hydrograph.',
    },
    propsSchema: LEGEND_SCHEMA,
    events: [
      {
        name: 'update:selected',
        payload: "'amarillo' | 'naranja' | 'rojo' | null",
        description: {
          es: 'Umbral pulsado, o null si ya estaba resaltado.',
          en: 'Threshold clicked, or null if it was already highlighted.',
        },
      },
    ],
    toProps: (values) => ({
      ...cardProps(values),
      thresholds: THRESHOLD_SETS[values.thresholdSet as string],
      selected: values.selected || null,
    }),
    toSnippet: formsToSnippet(
      'GBThresholdLegend',
      LEGEND_SCHEMA.filter((f) => f.key !== 'selected'),
      {
        extra: [':thresholds="umbrales"', 'v-model:selected="umbral"'],
      },
    ),
    component: GBThresholdLegend,
    bindings: (values, log) => ({
      'onUpdate:selected': (level) => {
        values.selected = level ?? ''
        log('update:selected', level)
      },
    }),
  },
]
