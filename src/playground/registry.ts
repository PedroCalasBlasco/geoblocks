import { markRaw, type Component } from 'vue'
import { defined } from '@/core/utils/defined'
import GBMap from '@/map/components/GBMap.vue'
import GBMapTimeControls from '@/map/components/GBMapTimeControls.vue'
import GBMapTimeRangeControls from '@/map/components/GBMapTimeRangeControls.vue'
import GBMapDayIntervalControls from '@/map/components/GBMapDayIntervalControls.vue'
import GBMapBasemapsSelector from '@/map/components/GBMapBasemapsSelector.vue'
import GBMapScale from '@/map/components/GBMapScale.vue'
import GBMapLocateButton from '@/map/components/GBMapLocateButton.vue'
import LocateButtonDemo from './components/LocateButtonDemo.vue'
import GBMapGoToCoordinates from '@/map/components/GBMapGoToCoordinates.vue'
import GoToCoordinatesDemo from './components/GoToCoordinatesDemo.vue'
import GBMapReverseGeocode from '@/map/components/GBMapReverseGeocode.vue'
import ReverseGeocodeDemo from './components/ReverseGeocodeDemo.vue'
import GBMapAddressSearch from '@/map/components/GBMapAddressSearch.vue'
import AddressSearchDemo from './components/AddressSearchDemo.vue'
import GBMapMeasure from '@/map/components/GBMapMeasure.vue'
import MeasureDemo from './components/MeasureDemo.vue'
import GBMapZoomControls from '@/map/components/GBMapZoomControls.vue'
import GBMapCoordinates from '@/map/components/GBMapCoordinates.vue'
import GBMapFullscreenButton from '@/map/components/GBMapFullscreenButton.vue'
import MapWidgetDemo from './components/MapWidgetDemo.vue'
import { featureInfoLayerConfig } from './utils/featureInfoExample'
import { SWIPE_LEFT_LAYERS, SWIPE_RIGHT_LAYERS } from './utils/swipeExample'
import { ELEVATION_SAMPLE_LINE, createDemoElevation } from './utils/elevationExample'
import GBMapFeatureInfo from '@/map/components/GBMapFeatureInfo.vue'
import GBMapSwipe from '@/map/components/GBMapSwipe.vue'
import GBMapExport from '@/map/components/GBMapExport.vue'
import GBMapMinimap from '@/map/components/GBMapMinimap.vue'
import GBMapElevationProfile from '@/map/components/GBMapElevationProfile.vue'
import FeatureInfoDemo from './components/FeatureInfoDemo.vue'
import FeaturePopupDemo from './components/FeaturePopupDemo.vue'
import SwipeDemo from './components/SwipeDemo.vue'
import FramesLayerDemo from './components/FramesLayerDemo.vue'
import ExportDemo from './components/ExportDemo.vue'
import ElevationProfileDemo from './components/ElevationProfileDemo.vue'
import { LOCATE_SIMULATIONS } from './utils/locateSimulation'
import GBMapLegend from '@/map/components/GBMapLegend.vue'
import GBMapButtonToggle from '@/map/components/GBMapButtonToggle.vue'
import { buildSnippet } from './propTypes'
import type { LocalizedText } from './types'
import type { ComponentDoc, EventDoc, LayerOptionField, PropField } from './propTypes'
import type { DayIntervalAlert } from '@/map/types/DayIntervalProps'
import type {
  FeatureSelectedEvent,
  LayerCapabilities,
  LayerConfig,
  LayerKind,
  LayerLoadedEvent,
} from '@/map/types/layers'
import type { LayerStyle } from '@/map/types/style'
import type { LayerCapabilityName } from '@/map/components/GBMap.vue'
import type { MapLibraryOption } from '@/map/types/map'
import { detectCapabilities, LAYER_KIND } from '@/map/layers'
import { getLayerExample, layerExamples } from './utils/layerExamples'
import { basemapExamples } from './utils/basemapExamples'
import GBChart from '@/charts/components/GBChart.vue'
import GBHydrographChart from '@/charts/components/GBHydrographChart.vue'
import GBPrecipitationChart from '@/charts/components/GBPrecipitationChart.vue'
import { EXAMPLE_NOW } from './utils/chartExamples'
import AppShellDemo from './components/AppShellDemo.vue'
import HydrographToolbarDemo from './components/HydrographToolbarDemo.vue'
import { hydrographToolbarExample } from './utils/chartToolbarExample'
import {
  appShellToProps,
  appShellToSnippet,
  sectionOptions,
  SECTIONS_FIELD,
} from './utils/appShellExample'
import {
  APP_SECTION_DOC,
  CHART_GRADIENT_DOC,
  HYDRO_BAND_STYLE_DOC,
  PRECIPITATION_CUMULATIVE_DOC,
  PRECIPITATION_SERIES_DOC,
  PRECIPITATION_THRESHOLD_DOC,
  PRECIPITATION_TOOLBAR_DOC,
  HYDRO_FORECAST_DOC,
  HYDRO_LINE_STYLE_DOC,
  HYDRO_OBSERVED_DOC,
  HYDRO_THRESHOLD_DOC,
  HYDRO_VARIABLE_DOC,
  HYDROGRAPH_TOOLBAR_DOC,
  ICON_VALUE_DOC,
} from './typeDocs'
import { formsEntries } from './registryForms'
import { mapCodeExamples } from './utils/mapCodeExamples'
import { detailEntries } from './registryDetail'
import { layoutEntries } from './registryLayout'
import { manualLayoutExample, sectionsExample } from './utils/layoutExample'
import {
  CHART_SERIES_FIELDS,
  HYDROGRAPH_DOC_FIELDS,
  HYDROGRAPH_SERIES_FIELDS,
  HYDROGRAPH_VARIABLE_FIELDS,
  chartToProps,
  chartToSnippet,
  hydrographToProps,
  hydrographToSnippet,
} from './utils/chartPlayground'
import {
  DEMO_PRECIPITATION_THRESHOLDS,
  applyForecastSelection,
  PRECIPITATION_FIELDS,
  precipitationExamples,
  precipitationSeries,
  precipitationSnippet,
  providerToolbar,
} from './utils/precipitationExample'
import { DEMO_GEOCODER_SOURCES, simulatedGeocoder } from './utils/demoGeocoder'

/** Handlers de eventos que sincronizan el estado del preview y registran el evento en el log. */
export type LiveBindings = Record<string, (...args: unknown[]) => void>

export interface RegistryEntry extends ComponentDoc {
  component: Component
  /** Props estáticas no editables desde el formulario (p. ej. arrays complejos). */
  staticProps?: Record<string, unknown>
  /**
   * Alto de la vista previa en px, para los widgets que no caben en los 320 px
   * de siempre (p. ej. un panel que se abre sobre el mapa). Solo en las
   * categorías con `preview: 'map'`.
   */
  stageHeight?: number
  /** Genera los listeners a aplicar en la preview en vivo, con acceso a los valores editables y al logger de eventos. */
  bindings?: (
    values: Record<string, unknown>,
    log: (name: string, payload?: unknown) => void,
  ) => LiveBindings
  /**
   * Código a mostrar en el panel "Código" en vez del snippet Vue generado
   * automáticamente a partir de `propsSchema`. Lo usan las entradas de
   * categoría `'layers'`: lo relevante ahí es el objeto `LayerConfig` en sí,
   * no las props de `GBMap` (que solo lo recibe tal cual en su prop `layers`).
   */
  codeOverride?: string
  /** Documentación de `options` para entradas de categoría `'layers'` (ver `src/map/types/layers.ts`). */
  layerOptionsSchema?: LayerOptionField[]
  /** Capacidades detectadas para el ejemplo de esta capa (ver `detectCapabilities`), solo categoría `'layers'`. */
  layerCapabilities?: LayerCapabilities
  /** Si el cliente ve datos vectoriales o solo una imagen ya renderizada (ver `LAYER_KIND`), solo categoría `'layers'`. */
  layerKind?: LayerKind
  /**
   * Convierte los valores del formulario en los props reales del
   * componente, cuando estos no son primitivos (p. ej. un control "número
   * de ejes" que genera el array `yAxes`). Sin él, los valores se pasan tal cual.
   */
  toProps?: (values: Record<string, unknown>) => Record<string, unknown>
  /**
   * Ejemplos de uso completos, bajo el snippet de las props (que no enseña
   * cómo pasar datos complejos ni cómo combinar el componente con otros).
   */
  examples?: CodeExample[]
  /** Código de ejemplo para los valores actuales, cuando `toProps` hace que el snippet automático no valga. */
  toSnippet?: (values: Record<string, unknown>) => string
  /**
   * Si se define, el widget también se puede colocar en el compositor sobre
   * mapa (`utils/widgetRegistry.ts` deriva su lista de aquí).
   */
  composer?: ComposerConfig
}

/** Ejemplo de uso de un componente, con su explicación. */
export interface CodeExample {
  title: LocalizedText
  /** Qué enseña y lo que hay que saber para adaptarlo. */
  description?: LocalizedText
  code: string
}

/** Cómo aparece una entrada de la galería en el compositor sobre mapa. */
export interface ComposerConfig {
  /** Texto del selector de widgets del compositor. */
  label: LocalizedText
  /**
   * Claves de `propsSchema` que no se editan en el compositor, porque ya las
   * decide él (la esquina la fija la colocación del widget).
   * @default ['position', 'offset']
   */
  omitProps?: string[]
  /** Datos de ejemplo de cada instancia colocada. Si se omite, se copia `staticProps`. */
  staticProps?: () => Record<string, unknown>
  /**
   * Componente a colocar, si no es el de la entrada: cuando la galería usa
   * una demo que ya trae su propio `GBMap`, aquí va el widget suelto.
   */
  component?: Component
}

/** Campo `theme` común: vacío = sin prop, el widget hereda el tema global del playground. */
const THEME_FIELD: PropField = {
  key: 'theme',
  label: { es: 'Tema', en: 'Theme' },
  type: 'select',
  options: ['', 'dark', 'light'],
  default: '',
  description: {
    es: 'Vacío: hereda el tema global (provideTheme). Si no hay ninguno, "dark".',
    en: 'Empty: inherits the global theme (provideTheme). If there is none, "dark".',
  },
}

/** Campo `size`, común a los widgets del mapa que son botones. */
const MAP_BUTTON_SIZE_FIELD: PropField = {
  key: 'size',
  label: 'Tamaño del botón',
  type: 'select',
  options: ['sm', 'md', 'lg'],
  default: 'md',
}

/** Estilo de partida de los ejemplos GeoJSON y KML: color por regla, punto con borde y línea discontinua. */
const MADRID_STYLE: LayerStyle = {
  color: 'var(--gb-data-cat-1)',
  point: { radius: 8, stroke: { color: '#ffffff', width: 2 } },
  line: { width: 4, dash: [2, 1] },
  polygon: { fillOpacity: 0.25 },
  rules: [
    { label: 'Áreas', filter: ['==', 'kind', 'área'], style: { color: 'var(--gb-data-cat-3)' } },
  ],
}

/** Estilo de partida de las masas de tierra (TopoJSON): relleno suave y borde fino. */
const LAND_STYLE: LayerStyle = {
  polygon: {
    fill: 'var(--gb-data-seq-300)',
    fillOpacity: 0.5,
    stroke: { color: 'var(--gb-data-seq-600)', width: 1 },
  },
}

/** Estilo de partida de los estados de EE. UU. (WFS): clases de población, como una coropleta. */
const STATES_STYLE: LayerStyle = {
  polygon: {
    fill: {
      property: 'PERSONS',
      steps: [
        [2_000_000, 'var(--gb-data-seq-300)'],
        [5_000_000, 'var(--gb-data-seq-500)'],
        [10_000_000, 'var(--gb-data-seq-700)'],
      ],
      default: 'var(--gb-data-seq-100)',
      legend: { title: 'Población' },
    },
    fillOpacity: 0.7,
    stroke: { color: '#ffffff', width: 1 },
  },
}

/** Estilo de partida de los países (MVT): bordes discontinuos que se engrosan con el zoom. */
const COUNTRIES_STYLE: LayerStyle = {
  color: 'var(--gb-data-cat-2)',
  polygon: {
    fillOpacity: 0.2,
    stroke: {
      width: {
        zoom: [
          [1, 0.5],
          [6, 2],
        ],
      },
      dash: [3, 2],
    },
  },
}

/**
 * Construye una entrada de documentación de categoría `'layers'`: usa `GBMap`
 * como vista previa en vivo con un único ejemplo de `layerExamples.ts`
 * cargado, y muestra el propio `LayerConfig` (no un snippet de props de
 * `GBMap`) en el panel de código.
 */
/**
 * Ajustes de partida de las capas ráster (`LayerStyle.raster`), con todas sus
 * claves para que se vean en el JSON editable: una imagen algo desaturada.
 */
const RASTER_ADJUSTMENTS: LayerStyle = {
  raster: { brightness: 0, contrast: 0, saturation: -0.5, hueRotate: 0, resampling: 'linear' },
}

function buildLayerEntry(params: {
  id: string
  name: string
  description: string
  layerOptionsSchema: LayerOptionField[]
  events: EventDoc[]
  center: [number, number]
  zoom: number
  exampleId: string
  notes: string
  /**
   * Estilo de partida: se edita en vivo como JSON (`LayerConfig.style`). En las
   * capas ráster, sus ajustes (`raster`).
   */
  style?: LayerStyle
  /** Una opción de la capa (`LayerConfig.options`) que se edita en vivo como JSON. */
  jsonOption?: { key: string; label: string; docType: string; description: string }
  /**
   * Vista previa: un componente con las props de `GBMap` (p. ej. uno que le
   * añade controles). @default GBMap
   */
  component?: Component
}): RegistryEntry {
  const example = getLayerExample(params.exampleId)
  if (!example) throw new Error(`No existe el ejemplo de capa "${params.exampleId}"`)
  const styleField: PropField[] = params.style
    ? [
        {
          key: 'style',
          label: 'Estilo (JSON)',
          type: 'json',
          default: params.style,
          docType: 'LayerStyle',
          description:
            'LayerConfig.style: igual en Leaflet y en MapLibre. Los colores admiten tokens del tema (var(--gb-data-cat-3)).',
        },
      ]
    : []
  const exampleConfig = example.config
  const jsonOption = params.jsonOption
  const optionField: PropField[] = jsonOption
    ? [
        {
          key: jsonOption.key,
          label: jsonOption.label,
          type: 'json',
          default:
            (exampleConfig.options as unknown as Record<string, object>)[jsonOption.key] ?? {},
          docType: jsonOption.docType,
          description: jsonOption.description,
        },
      ]
    : []
  const isEditable = Boolean(params.style || jsonOption)
  /** El ejemplo, con el estilo y la opción del formulario si la capa los admite. */
  function configFor(values: Record<string, unknown>): LayerConfig {
    const options = jsonOption
      ? { ...exampleConfig.options, [jsonOption.key]: values[jsonOption.key] }
      : exampleConfig.options
    const style = params.style ? { style: values.style as LayerStyle } : {}
    return { ...exampleConfig, options, ...style } as LayerConfig
  }

  return {
    id: params.id,
    name: params.name,
    category: 'layers',
    description: params.description,
    propsSchema: [
      {
        key: 'mapLibrary',
        label: 'Motor de mapas',
        type: 'select',
        options: ['leaflet', 'maplibre'],
        default: 'leaflet',
        description: 'El sistema de capas es el mismo para los dos motores.',
      },
      ...styleField,
      ...optionField,
    ],
    events: params.events,
    layerOptionsSchema: params.layerOptionsSchema,
    layerCapabilities: detectCapabilities(example.config),
    layerKind: LAYER_KIND[example.config.type],
    staticProps: { center: params.center, zoom: params.zoom, layers: [example.config] },
    notes: params.notes,
    component: params.component ?? GBMap,
    codeOverride: JSON.stringify(example.config, null, 2),
    ...(isEditable
      ? {
          toProps: (values: Record<string, unknown>) => {
            const props = { ...values }
            delete props.style
            if (jsonOption) delete props[jsonOption.key]
            return { ...props, layers: [configFor(values)] }
          },
          toSnippet: (values) => JSON.stringify(configFor(values), null, 2),
        }
      : {}),
    bindings: (_values, log) =>
      ({
        onLayerLoaded: (event: LayerLoadedEvent) =>
          log('layer-loaded', {
            layerId: event.layerId,
            type: event.type,
            capabilities: event.capabilities,
            error: event.error?.message,
          }),
        onLayerError: (event: { layerId: string; error: Error }) =>
          log('layer-error', { layerId: event.layerId, error: event.error.message }),
        onCapabilityDetected: (event: { layerId: string; capability: LayerCapabilityName }) =>
          log('capability-detected', event),
        onFeatureSelected: (event: FeatureSelectedEvent) => log('feature-selected', event),
      }) as LiveBindings,
  }
}

/** Color de la barra y formatos de fecha: comunes a los dos controles de tiempo. */
function timeControlFields(track: string): PropField[] {
  return [
    {
      key: 'trackColor',
      label: 'Color de la barra',
      type: 'color',
      default: '',
      description: `${track} Vacío: el color de borde del tema.`,
    },
    {
      key: 'dateFormat',
      label: 'Formato de la fecha',
      type: 'select',
      options: ['dateMedium', 'date', 'dayMonth', 'weekday', 'monthYear'],
      default: 'dateMedium',
      docType: 'DateFormat',
      description:
        "Un preset, opciones de Intl.DateTimeFormat o un patrón de date-fns: { pattern: 'EEE d MMM' }.",
    },
    {
      key: 'timeFormat',
      label: 'Formato de la hora',
      type: 'select',
      options: ['time', 'datetime', 'datetimeShort'],
      default: 'time',
      docType: 'DateFormat | false',
      description: 'Como el de la fecha. Para ocultar la hora, :time-format="false".',
    },
    {
      key: 'limitsFormat',
      label: 'Formato de los límites',
      type: 'select',
      options: ['datetimeShort', 'datetime', 'dateMedium', 'date', 'dayMonth', 'time'],
      default: 'datetimeShort',
      docType: 'DateFormat',
      description: 'El primer y el último instante, bajo la barra.',
    },
  ]
}

function buildDemoTimeline(hours = 12): Date[] {
  const start = new Date()
  start.setMinutes(0, 0, 0)
  return Array.from({ length: hours }, (_, index) => new Date(start.getTime() + index * 3600_000))
}

function buildDemoAlerts(): DayIntervalAlert[] {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  function at(dayOffset: number, hour: number): Date {
    return new Date(today.getTime() + dayOffset * 86_400_000 + hour * 3_600_000)
  }

  return [
    { start: at(0, 6), end: at(0, 18), level: 'amarillo' },
    { start: at(1, 12), end: at(1, 24), level: 'naranja' },
    { start: at(2, 0), end: at(2, 12), level: 'rojo' },
  ]
}

/** Estilos con los que se muestran en la leyenda de ejemplo las capas vectoriales. */
const LEGEND_DEMO_STYLES: Record<string, LayerStyle> = {
  'demo-geojson-madrid': MADRID_STYLE,
  'demo-wfs-states': STATES_STYLE,
}

/**
 * Capas de ejemplo (`layerExamples.ts`) elegidas para que `GBMapLegend`
 * muestre todos sus tipos de leyenda a la vez: imagen (WMS), degradado (COG),
 * reglas (GeoJSON) y clases (WFS, desde su `LayerStyle`), más una capa Tiles
 * que a propósito no genera leyenda, para mostrar también ese caso.
 */
function buildLegendDemoLayers(): LayerConfig[] {
  return [
    'demo-wms-osm',
    'demo-cog-kriging',
    'demo-geojson-madrid',
    'demo-wfs-states',
    'demo-tiles-opentopo',
  ]
    .map((id) => {
      const config = getLayerExample(id)?.config
      const style = LEGEND_DEMO_STYLES[id]
      return config && style ? { ...config, style } : config
    })
    .filter((config): config is LayerConfig => Boolean(config))
}

/** Campos comunes a las gráficas: motor, tema y opciones de interacción. */
const CHART_LIBRARY_FIELD: PropField = {
  key: 'chartLibrary',
  label: 'Motor de gráficas',
  type: 'select',
  options: ['echarts', 'chartjs'],
  default: 'echarts',
  description: 'Mismos props con cualquier motor.',
}
const CHART_THEME_FIELD: PropField = {
  ...THEME_FIELD,
  description: 'Vacío: hereda el tema global (provideTheme) o el de la página.',
}
const CHART_INTERACTION_FIELDS: PropField[] = [
  {
    key: 'tooltip',
    label: 'Tooltip',
    type: 'select',
    options: ['true', 'time', 'false'],
    default: 'true',
    docType: "boolean | 'time' | ChartTooltipConfig",
    description:
      "true: fecha y valores; 'time': solo la fecha (p. ej. con los valores en la leyenda); false: sin tooltip.",
  },
  {
    key: 'legend',
    label: 'Posición de la leyenda',
    type: 'select',
    options: ['top', 'bottom', 'left', 'right'],
    default: 'top',
    description: 'Para ocultarla, :legend="false".',
  },
  {
    key: 'legendValues',
    label: 'Valores en la leyenda',
    type: 'boolean',
    default: false,
    description:
      'Muestra en la leyenda el valor de cada serie bajo el cursor. Desactiva el tooltip para verlos solo ahí.',
  },
  {
    key: 'zoom',
    label: 'Zoom',
    type: 'boolean',
    default: false,
    description: 'Rueda/pellizco para acercar; barra de zoom en ECharts.',
  },
  {
    key: 'toolbar',
    label: 'Barra de herramientas',
    type: 'boolean',
    default: true,
    description:
      'Iconos para restablecer zoom (con zoom) y pantalla completa, y un menú "Descargar" con PNG, SVG y CSV. Admite elementos propios (toolbar.items): ver "GBHydrographChart: barra a medida". Sin ella, solo aparece "Restablecer zoom" si hay zoom. También desde fuera: exportImage(), exportData() y toggleFullscreen().',
  },
  {
    key: 'fileName',
    label: 'Nombre de los archivos',
    type: 'string',
    default: '',
    description: 'Sin extensión. Vacío: "grafica".',
  },
  {
    key: 'patterns',
    label: 'Tramas (daltonismo)',
    type: 'boolean',
    default: false,
    description:
      'Una trama distinta en cada relleno (barras, áreas, bandas), además del color, también en la leyenda y en las imágenes exportadas.',
  },
  {
    key: 'dataTable',
    label: 'Tabla para lectores de pantalla',
    type: 'boolean',
    default: true,
    description:
      'Tabla oculta con todos los datos. Con el foco en la gráfica, las flechas recorren los valores (prueba con Tab y →).',
  },
  {
    key: 'ariaLabel',
    label: 'Nombre accesible',
    type: 'string',
    default: '',
    description: 'Vacío: se genera ("Gráfica de líneas y barras: Caudal, Nivel, Lluvia").',
  },
  {
    key: 'description',
    label: 'Descripción accesible',
    type: 'string',
    default: '',
    description: 'Vacío: se genera con el rango del eje X, mínimos y máximos y umbrales.',
  },
  { key: 'animation', label: 'Animación', type: 'boolean', default: true },
]
const CHART_EVENTS: EventDoc[] = [
  {
    name: 'point-click',
    payload: '{ seriesId, x, y }',
    description: 'Click sobre un punto, barra o banda.',
  },
  {
    name: 'x-click',
    payload: '{ x }',
    description:
      'Click sobre el área de la gráfica: el instante bajo el cursor (p. ej. para enlazar con GBMapTimeControls).',
  },
  {
    name: 'time-select',
    payload: '{ time }',
    description:
      'Click en un eje temporal: el instante elegido. También emite update:currentTime (v-model:current-time); aquí mueve la línea del instante actual.',
  },
  {
    name: 'range-change',
    payload: '{ start, end }',
    description: 'El rango visible cambió por zoom.',
  },
  { name: 'ready', payload: '{ library, instance }', description: 'El motor terminó de dibujar.' },
]
/** Los de GBChart más los propios del hidrograma (sus acciones de la barra y sus v-model). */
const HYDROGRAPH_EVENTS: EventDoc[] = [
  ...CHART_EVENTS,
  {
    name: 'update:currentTime',
    payload: 'Date',
    description: 'Instante elegido en el eje de tiempo (v-model:current-time).',
  },
  {
    name: 'update:visibleForecasts',
    payload: 'string[]',
    description: 'El selector de previsiones cambió las visibles (v-model:visible-forecasts).',
  },
  {
    name: 'update:bands',
    payload: 'HydroBand[]',
    description: 'El botón de percentiles los mostró u ocultó (v-model:bands).',
  },
  {
    name: 'threshold-focus',
    payload: 'HydroThreshold | null',
    description: '"Enfocar umbral": el umbral enfocado, o null al volver a todos.',
  },
  {
    name: 'toolbar-action / toolbar-change',
    payload: '{ id, value? }',
    description: 'Elementos propios del proyecto en la barra (toolbar.items), como en GBChart.',
  },
]
/** Props de GBPrecipitationChart que no se editan en el formulario: solo se documentan. */
const PRECIPITATION_DOC_FIELDS: PropField[] = (
  [
    [
      'series',
      'PrecipitationSeries[]',
      '',
      'Series observadas y previstas, cada una con su input, estilo y acumulado.',
    ],
    ['thresholds', 'PrecipitationThreshold[]', '', 'Umbrales de intensidad o de acumulado.'],
    ['now', 'Date | boolean', 'true', 'Línea "ahora" entre lo observado y lo previsto.'],
    ['xAxis', "Omit<ChartXAxisConfig, 'type'>", '', 'Eje de tiempo: título, formato y límites.'],
    [
      'annotations',
      'ChartAnnotations',
      '',
      'Anotaciones extra (las de Y, en el eje de intensidad).',
    ],
    [
      'seriesOverrides',
      'Record<string, Partial<ChartSeries>>',
      '',
      "Retoques por id: 'precipitation-<id>' y 'cumulative-<id>'.",
    ],
    [
      'yAxisOverrides',
      'Record<string, Partial<ChartYAxis>>',
      '',
      "Retoques de los ejes 'rate' y 'cumulative'.",
    ],
    ['currentTime', 'Date | null', '', 'Instante seleccionado (v-model:current-time).'],
    [
      'syncGroup',
      'string',
      '',
      'Sincroniza cursor y zoom con otras gráficas (p. ej. el hidrograma).',
    ],
    ['fileName', 'string', '', 'Nombre de las descargas.'],
    ['patterns', 'boolean', 'false', 'Tramas en los rellenos (con ellas, sin degradado).'],
    ['dataTable', 'boolean', 'true', 'Tabla de datos accesible.'],
    ['ariaLabel / description', 'string', '', 'Nombre y descripción accesibles.'],
    ['animation', 'boolean', 'true', 'Animación al dibujar.'],
    ['loading', 'boolean', 'false', 'Estado de carga.'],
    ['emptyText / error', 'string', '', 'Texto sin datos y mensaje de error.'],
    [
      'nativeOptions',
      '(options, library) => unknown',
      '',
      'Vía de escape: opciones nativas del motor.',
    ],
  ] as const
).map(([key, docType, defaultText, description]) => ({
  key,
  label: key,
  type: 'string' as const,
  default: defaultText,
  docType,
  description,
  docOnly: true,
}))

const PRECIPITATION_SCHEMA: PropField[] = [
  CHART_LIBRARY_FIELD,
  {
    key: 'rate',
    label: 'Eje izquierdo (rate)',
    type: 'select',
    options: ['intensity', 'depth'],
    default: 'intensity',
    description: 'Intensidad en mm/h o mm por intervalo: cada serie se convierte desde su input.',
  },
  {
    key: 'interval',
    label: 'Intervalo común (interval, min)',
    type: 'select',
    options: ['', '10', '60', '180', '1440'],
    default: '',
    docType: 'number',
    description:
      'Δt del hietograma: las series más finas suman sus mm a él y todas sus columnas miden igual. Vacío: cada serie con su intervalo.',
  },
  {
    key: 'showCumulative',
    label: 'Acumulados (v-model:show-cumulative)',
    type: 'boolean',
    default: true,
    description: 'También desde el botón de la barra.',
  },
  {
    key: 'tooltip',
    label: 'Tooltip',
    type: 'select',
    options: ['time', 'true', 'false'],
    default: 'time',
    docType: "boolean | 'time' | ChartTooltipConfig",
    description: 'Por defecto solo la fecha: los valores van en la leyenda.',
  },
  {
    key: 'legend',
    label: 'Leyenda',
    type: 'select',
    options: ['bottom', 'top', 'left', 'right'],
    default: 'bottom',
    docType: 'boolean | ChartLegendPosition | ChartLegendConfig',
  },
  { key: 'legendValues', label: 'Valores en la leyenda', type: 'boolean', default: true },
  { key: 'zoom', label: 'Zoom', type: 'boolean', default: false },
  {
    key: 'toolbar',
    label: 'Barra de herramientas',
    type: 'boolean',
    default: true,
    docType: 'boolean | PrecipitationToolbarConfig',
    description:
      'Descargas, pantalla completa, botón de acumulados y, en el ejemplo, el selector de modelo.',
  },
  { key: 'height', label: 'Alto (px)', type: 'number', default: 440, min: 260, max: 800, step: 20 },
  CHART_THEME_FIELD,
  ...PRECIPITATION_FIELDS,
  ...PRECIPITATION_DOC_FIELDS,
]

function chartBindings(
  values: Record<string, unknown>,
  log: (name: string, payload?: unknown) => void,
): LiveBindings {
  return {
    onPointClick: (event: unknown) => log('point-click', event),
    onXClick: (event: unknown) => log('x-click', event),
    onTimeSelect: (event: unknown) => log('time-select', event),
    // v-model:current-time: el clic mueve la línea del instante actual.
    'onUpdate:currentTime': (time: unknown) => {
      values.currentTime = time
      log('update:currentTime', time)
    },
    onRangeChange: (event: unknown) => log('range-change', event),
    // La instancia nativa del motor es enorme y circular: solo se registra el motor.
    onReady: (event: unknown) => log('ready', { library: (event as { library: string }).library }),
  } as LiveBindings
}

/** Props editables de GBMap en el playground. */
/** Cuándo se abre el popup de las capas (slot #popup de GBMap). */
const POPUP_TRIGGER_FIELD: PropField = {
  key: 'popupTrigger',
  label: 'Abrir el popup con',
  type: 'select',
  options: ['click', 'hover'],
  default: 'click',
  description:
    'Solo con el slot #popup (ver la demo «Popup de las capas»): click lo deja abierto para usar lo que tenga dentro; hover solo informa.',
}

const MAP_SCHEMA: PropField[] = [
  {
    key: 'mapLibrary',
    label: 'Motor de mapas',
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: 'leaflet',
    description: 'Leaflet y MapLibre GL JS son opcionales: el proyecto instala solo el que use.',
  },
  {
    key: 'center',
    label: 'Centro (lat, lng)',
    type: 'string',
    default: '40.4168, -3.7038',
    docType: '[number, number]',
    description:
      'Obligatoria. Centro inicial en [latitud, longitud] (WGS84). Con v-model:center se actualiza al hacer pan. Aquí se escribe "lat, lng".',
  },
  {
    key: 'zoom',
    label: 'Zoom',
    type: 'number',
    default: 6,
    min: 0,
    max: 18,
    step: 1,
    description: 'Obligatoria. Nivel de zoom inicial; con v-model:zoom se actualiza.',
  },
  {
    key: 'minZoom',
    label: 'Zoom mínimo',
    type: 'number',
    default: 0,
    min: 0,
    max: 18,
    step: 1,
  },
  {
    key: 'maxZoom',
    label: 'Zoom máximo',
    type: 'number',
    default: 19,
    min: 1,
    max: 22,
    step: 1,
  },
  {
    key: 'interactive',
    label: 'Interactivo',
    type: 'boolean',
    default: true,
    description:
      'Si se desactiva, el usuario no puede hacer pan/zoom/click (mapa de solo lectura).',
  },
  { key: 'zoomControl', label: 'Control de zoom', type: 'boolean', default: true },
  { key: 'attributionControl', label: 'Control de atribución', type: 'boolean', default: true },
  {
    key: 'animations',
    label: 'Animaciones de las capas',
    type: 'select',
    options: ['auto', 'off'],
    default: 'auto',
    docType: "'auto' | 'off'",
    description:
      "Efectos animados de las capas (flujo de las líneas, pulso de los puntos). 'auto' los mueve salvo con movimiento reducido; 'off' los deja quietos. También se paran con la pestaña oculta o el mapa fuera de la vista.",
  },
  {
    key: 'pitch',
    label: 'Inclinación 3D (pitch)',
    type: 'number',
    default: 0,
    min: 0,
    max: 60,
    step: 5,
    description: 'Solo con motor MapLibre; Leaflet es 2D y la ignora.',
  },
  {
    key: 'bearing',
    label: 'Rotación (bearing)',
    type: 'number',
    default: 0,
    min: 0,
    max: 360,
    step: 15,
    description: 'Solo con motor MapLibre.',
  },
  {
    key: 'basemap',
    label: 'Basemap activo (v-model)',
    type: 'select',
    options: basemapExamples.map((basemap) => basemap.id),
    default: 'osm',
    description:
      'Id de uno de los `basemaps` (los de este ejemplo). Sin él, el primero. Para un selector visual, GBMapBasemapsSelector en el "Compositor sobre mapa".',
  },
  {
    key: 'maplibreWorkerUrl',
    label: 'URL del worker de MapLibre',
    type: 'string',
    default: '',
    description:
      "Solo con motor MapLibre. Sin ella, la de provideMaplibreWorker (este playground la provee en App.vue, como haría un proyecto con Vite: import url from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url').",
  },
  POPUP_TRIGGER_FIELD,
]

const MAP_SCHEMA_FOR_SNIPPET = MAP_SCHEMA.filter((field) => field.key !== 'center')

/** Centro por defecto de los ejemplos de GBMap: Madrid. */
const DEFAULT_CENTER: [number, number] = [40.4168, -3.7038]

/** "lat, lng" del editor → `[lat, lng]`. Un texto mal escrito vuelve al centro por defecto. */
function parseCenter(value: unknown): [number, number] {
  if (Array.isArray(value)) return value as [number, number]
  const [lat, lng] = String(value)
    .split(',')
    .map((part) => Number(part.trim()))
  function valid(n: number | undefined, limit: number): n is number {
    return n !== undefined && Number.isFinite(n) && Math.abs(n) <= limit
  }
  return valid(lat, 90) && valid(lng, 180) ? [lat, lng] : DEFAULT_CENTER
}

/** `[lat, lng]` → "lat, lng" con 4 decimales (~10 m), para el editor y el snippet. */
function formatCenter([lat, lng]: [number, number]): string {
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`
}

/** Props editables de GBMapGoToCoordinates, más el motor de la demo. */
const GOTO_COORDINATES_SCHEMA: PropField[] = [
  {
    key: 'mapLibrary',
    label: 'Motor de mapas (de la demo)',
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: 'leaflet',
    description: 'No es una prop del botón: es el motor del GBMap de esta demo.',
  },
  { key: 'zoom', label: 'Zoom', type: 'number', default: 15, min: 1, max: 20, step: 1 },
  {
    key: 'order',
    label: 'Orden',
    type: 'select',
    options: ['lat-lng', 'lng-lat'],
    default: 'lat-lng',
    description: 'Qué campo va primero: la latitud ("lat-lng") o la longitud ("lng-lat").',
  },
  {
    key: 'navigation',
    label: 'Navegación',
    type: 'select',
    options: ['flyTo', 'goTo'],
    default: 'flyTo',
    description: '"flyTo" vuela con animación; "goTo" salta sin animar.',
  },
  {
    key: 'flyDuration',
    label: 'Duración del vuelo (ms)',
    type: 'number',
    default: 1500,
    min: 300,
    max: 6000,
    step: 100,
    description: 'Solo con "flyTo".',
  },
  { key: 'showMarker', label: 'Dejar marcador', type: 'boolean', default: true },
  {
    key: 'popup',
    label: 'Popup del punto',
    type: 'select',
    options: ['none', 'coordinates', 'address', 'both'],
    default: 'none',
    description:
      'Al pasar el ratón por encima del punto (o tocarlo): sus coordenadas, su dirección o las dos.',
  },
  {
    key: 'geocoderSource',
    label: 'Dirección (de la demo)',
    type: 'select',
    options: DEMO_GEOCODER_SOURCES,
    default: 'simulado',
    description:
      'No es una prop del widget: es el geocodificador que recibe en `geocoder`. "simulado" responde sin red con el lugar conocido más cercano (Madrid, Toledo, Barcelona...) o sin dirección; "nominatim", el servidor público de verdad.',
  },
  { key: 'open', label: 'Panel abierto (v-model:open)', type: 'boolean', default: false },
  {
    key: 'accentColor',
    label: 'Color de acento',
    type: 'string',
    default: '',
    description: 'Color concreto (no `var()`). Vacío: el color primario del tema.',
  },
  {
    key: 'iconColor',
    label: 'Color del icono',
    type: 'string',
    default: '',
    description: 'Cualquier color CSS, también `var()`. Vacío: el del texto. Activo, el de acento.',
  },
  MAP_BUTTON_SIZE_FIELD,
  {
    key: 'position',
    label: 'Posición',
    type: 'select',
    options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    default: 'top-right',
  },
  { key: 'offset', label: 'Offset (px)', type: 'number', default: 20, min: 0, max: 80, step: 4 },
  THEME_FIELD,
]

/** Props editables de GBMapReverseGeocode, más el motor y el geocodificador de la demo. */
const REVERSE_GEOCODE_SCHEMA: PropField[] = [
  {
    key: 'mapLibrary',
    label: 'Motor de mapas (de la demo)',
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: 'leaflet',
    description: 'No es una prop del botón: es el motor del GBMap de esta demo.',
  },
  {
    key: 'zoom',
    label: 'Zoom al ir al punto',
    type: 'number',
    default: 17,
    min: 1,
    max: 20,
    step: 1,
    description: 'Mínimo: si ya estás más cerca, se conserva.',
  },
  {
    key: 'navigation',
    label: 'Navegación',
    type: 'select',
    options: ['flyTo', 'goTo'],
    default: 'flyTo',
    description: '"flyTo" vuela con animación; "goTo" salta sin animar.',
  },
  {
    key: 'flyDuration',
    label: 'Duración del vuelo (ms)',
    type: 'number',
    default: 1500,
    min: 300,
    max: 6000,
    step: 100,
    description: 'Solo con "flyTo".',
  },
  { key: 'showMarker', label: 'Dejar marcador', type: 'boolean', default: true },
  {
    key: 'popup',
    label: 'Popup del punto',
    type: 'select',
    options: ['none', 'coordinates', 'address', 'both'],
    default: 'none',
    description:
      'Al pasar el ratón por encima del punto (o tocarlo): sus coordenadas, su dirección o las dos.',
  },
  {
    key: 'geocoderSource',
    label: 'Dirección (de la demo)',
    type: 'select',
    options: DEMO_GEOCODER_SOURCES,
    default: 'simulado',
    description:
      'No es una prop del widget: es el geocodificador que recibe en `geocoder`, para la tarjeta y el popup. "simulado" responde sin red con el lugar conocido más cercano (Madrid, Toledo, Barcelona...) o sin dirección; "nominatim", el servidor público de verdad.',
  },
  { key: 'active', label: 'Modo activo (v-model:active)', type: 'boolean', default: false },
  {
    key: 'accentColor',
    label: 'Color de acento',
    type: 'string',
    default: '',
    description: 'Color concreto (no `var()`). Vacío: el color primario del tema.',
  },
  {
    key: 'iconColor',
    label: 'Color del icono',
    type: 'string',
    default: '',
    description: 'Cualquier color CSS, también `var()`. Vacío: el del texto. Activo, el de acento.',
  },
  MAP_BUTTON_SIZE_FIELD,
  {
    key: 'position',
    label: 'Posición',
    type: 'select',
    options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    default: 'top-right',
  },
  { key: 'offset', label: 'Offset (px)', type: 'number', default: 20, min: 0, max: 80, step: 4 },
  THEME_FIELD,
]

/** Props editables de GBMapAddressSearch, más el motor y el geocodificador de la demo. */
const ADDRESS_SEARCH_SCHEMA: PropField[] = [
  {
    key: 'mapLibrary',
    label: 'Motor de mapas (de la demo)',
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: 'leaflet',
    description: 'No es una prop del buscador: es el motor del GBMap de esta demo.',
  },
  {
    key: 'geocoderSource',
    label: 'Geocodificador (de la demo)',
    type: 'select',
    options: DEMO_GEOCODER_SOURCES,
    default: 'simulado',
    description:
      'No es una prop del widget: es el geocodificador que recibe en `geocoder`. "simulado" responde sin red con unos lugares de ejemplo (Madrid, Toledo, Aranjuez, Puerta del Sol, Museo del Prado, Río Tajo...) y permite autocompletar; "nominatim", el servidor público de verdad, que lo prohíbe.',
  },
  {
    key: 'autocomplete',
    label: 'Autocompletar',
    type: 'boolean',
    default: false,
    description:
      'Buscar mientras se escribe. Con un geocodificador que lo prohíbe (Nominatim público) se ignora y se busca solo al enviar.',
  },
  {
    key: 'maxResults',
    label: 'Máximo de resultados',
    type: 'number',
    default: 5,
    min: 1,
    max: 10,
    step: 1,
  },
  {
    key: 'countryCodes',
    label: 'Países (sesgo)',
    type: 'string',
    default: '',
    description: 'Códigos ISO separados por comas (p. ej. "es,pt"). Vacío: todos.',
  },
  {
    key: 'zoom',
    label: 'Zoom',
    type: 'number',
    default: 17,
    min: 1,
    max: 20,
    step: 1,
    description: 'Al ir a un lugar sin extensión, y máximo al encuadrar uno que la tiene.',
  },
  {
    key: 'navigation',
    label: 'Navegación',
    type: 'select',
    options: ['flyTo', 'goTo'],
    default: 'flyTo',
    description: '"flyTo" vuela con animación; "goTo" salta sin animar.',
  },
  {
    key: 'flyDuration',
    label: 'Duración del vuelo (ms)',
    type: 'number',
    default: 1500,
    min: 300,
    max: 6000,
    step: 100,
    description: 'Solo con "flyTo".',
  },
  { key: 'showMarker', label: 'Dejar marcador', type: 'boolean', default: true },
  {
    key: 'popup',
    label: 'Popup del punto',
    type: 'select',
    options: ['none', 'coordinates', 'address', 'both'],
    default: 'none',
    description:
      'Al pasar el ratón por encima del marcador (o tocarlo): coordenadas, dirección o las dos.',
  },
  { key: 'open', label: 'Panel abierto (v-model:open)', type: 'boolean', default: false },
  {
    key: 'accentColor',
    label: 'Color de acento',
    type: 'string',
    default: '',
    description: 'Color concreto (no `var()`). Vacío: el color primario del tema.',
  },
  {
    key: 'iconColor',
    label: 'Color del icono',
    type: 'string',
    default: '',
    description: 'Cualquier color CSS, también `var()`. Vacío: el del texto. Activo, el de acento.',
  },
  MAP_BUTTON_SIZE_FIELD,
  {
    key: 'position',
    label: 'Posición',
    type: 'select',
    options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    default: 'top-left',
  },
  { key: 'offset', label: 'Offset (px)', type: 'number', default: 20, min: 0, max: 80, step: 4 },
  THEME_FIELD,
]

/** Todas las herramientas de GBMapMeasure, en su orden por defecto. */
const MEASURE_TOOLS = ['line', 'polygon', 'rectangle', 'circle']

/** Props editables de GBMapMeasure, más el motor de la demo. */
const MEASURE_SCHEMA: PropField[] = [
  {
    key: 'mapLibrary',
    label: 'Motor de mapas (de la demo)',
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: 'leaflet',
    description: 'No es una prop de la barra: es el motor del GBMap de esta demo.',
  },
  {
    key: 'tool',
    label: 'Herramienta (v-model:tool)',
    type: 'select',
    options: ['', ...MEASURE_TOOLS],
    default: '',
    description: 'Vacío: no se está midiendo.',
  },
  {
    key: 'tools',
    label: 'Herramientas visibles',
    type: 'string',
    default: MEASURE_TOOLS.join(','),
    description: 'Separadas por comas, en el orden en que se muestran.',
  },
  {
    key: 'units',
    label: 'Unidades',
    type: 'select',
    options: ['metric', 'imperial'],
    default: 'metric',
    description: 'metric: m, km, m², ha, km². imperial: ft, mi, ft², ac, mi².',
  },
  {
    key: 'multiple',
    label: 'Conservar varias medidas',
    type: 'boolean',
    default: false,
    description: 'Sin él, empezar una medida nueva borra la anterior.',
  },
  {
    key: 'accentColor',
    label: 'Color de acento',
    type: 'string',
    default: '',
    description: 'Color concreto (no `var()`) de las figuras y la herramienta activa.',
  },
  {
    key: 'iconColor',
    label: 'Color del icono',
    type: 'string',
    default: '',
    description: 'Cualquier color CSS, también `var()`. Vacío: el del texto. Activa, el de acento.',
  },
  MAP_BUTTON_SIZE_FIELD,
  {
    key: 'position',
    label: 'Posición',
    type: 'select',
    options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    default: 'top-right',
  },
  { key: 'offset', label: 'Offset (px)', type: 'number', default: 20, min: 0, max: 80, step: 4 },
  THEME_FIELD,
]

/** Campo del motor de mapas de las demos con `MapWidgetDemo`. */
function mapLibraryField(defaultLibrary: MapLibraryOption = 'leaflet'): PropField {
  return {
    key: 'mapLibrary',
    label: 'Motor de mapas (de la demo)',
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: defaultLibrary,
    description: 'No es una prop del widget: es el motor del GBMap de esta demo.',
  }
}

/** Color del icono, posición, offset y tema: comunes a los widgets sobre el mapa. */
function overlayFields(position: string): PropField[] {
  return [
    {
      key: 'iconColor',
      label: 'Color del icono',
      type: 'string',
      default: '',
      description: 'Cualquier color CSS, también `var()`. Vacío: el del texto.',
    },
    {
      key: 'position',
      label: 'Posición',
      type: 'select',
      options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
      default: position,
    },
    { key: 'offset', label: 'Offset (px)', type: 'number', default: 20, min: 0, max: 80, step: 4 },
    THEME_FIELD,
  ]
}

/** Snippet de un widget de `MapWidgetDemo`: sus props, sin el motor de la demo. */
function mapWidgetSnippet(
  name: string,
  schema: PropField[],
): (values: Record<string, unknown>) => string {
  return (values) =>
    buildSnippet(
      name,
      schema.filter((field) => field.key !== 'mapLibrary'),
      values,
    )
}

/** Props editables de GBMapZoomControls, más el motor de la demo. */
const ZOOM_CONTROLS_SCHEMA: PropField[] = [
  mapLibraryField(),
  { key: 'showZoom', label: 'Botones + y −', type: 'boolean', default: true },
  { key: 'showHome', label: 'Vista inicial', type: 'boolean', default: true },
  {
    key: 'compass',
    label: 'Brújula',
    type: 'select',
    options: ['auto', 'always', 'never'],
    default: 'auto',
    description:
      'auto: solo si el mapa gira (MapLibre). always: también en Leaflet, siempre al norte.',
  },
  {
    key: 'zoomStep',
    label: 'Paso de zoom',
    type: 'number',
    default: 1,
    min: 0.5,
    max: 3,
    step: 0.5,
  },
  {
    key: 'orientation',
    label: 'Orientación',
    type: 'select',
    options: ['vertical', 'horizontal'],
    default: 'vertical',
  },
  {
    key: 'navigation',
    label: 'Navegación',
    type: 'select',
    options: ['flyTo', 'goTo'],
    default: 'flyTo',
    description: 'flyTo: anima (salvo con movimiento reducido). goTo: salta.',
  },
  {
    key: 'flyDuration',
    label: 'Duración del vuelo a la vista inicial (ms)',
    type: 'number',
    default: 1000,
    min: 0,
    max: 4000,
    step: 250,
  },
  MAP_BUTTON_SIZE_FIELD,
  ...overlayFields('top-left'),
]

/** Props editables de GBMapCoordinates, más el motor de la demo. */
const COORDINATES_SCHEMA: PropField[] = [
  mapLibraryField(),
  {
    key: 'format',
    label: 'Formato',
    type: 'select',
    options: ['dms', 'decimal', 'signed'],
    default: 'dms',
    description: 'dms: 40° 25′ 0″ N. decimal: 40,41680° N. signed: 40,41680.',
  },
  { key: 'showZoom', label: 'Enseñar el zoom', type: 'boolean', default: true },
  { key: 'pinOnClick', label: 'Fijar con un clic', type: 'boolean', default: true },
  { key: 'showMarker', label: 'Marcador en lo fijado', type: 'boolean', default: true },
  {
    key: 'accentColor',
    label: 'Color del marcador',
    type: 'string',
    default: '',
    description: 'Color concreto (no `var()`): lo pinta el motor de mapas.',
  },
  ...overlayFields('bottom-left'),
]

/** Props editables de GBMapFullscreenButton, más el motor de la demo. */
const FULLSCREEN_BUTTON_SCHEMA: PropField[] = [
  mapLibraryField(),
  {
    key: 'windowFallback',
    label: 'Ocupar la ventana si no hay pantalla completa',
    type: 'boolean',
    default: true,
    description: 'Para Safari en iPhone, que no pone elementos a pantalla completa.',
  },
  MAP_BUTTON_SIZE_FIELD,
  ...overlayFields('top-right'),
]

/** Campos de la demo de GBMapFeatureInfo que no son props de la tarjeta (no salen en el código). */
const FEATURE_INFO_DEMO_KEYS = ['mapLibrary']

/** Props de la demo del popup de las capas: el motor y cuándo se abre. */
const FEATURE_POPUP_SCHEMA: PropField[] = [mapLibraryField(), POPUP_TRIGGER_FIELD]

/** Uso del slot #popup, con la prop popupTrigger si no es la de por defecto. */
function featurePopupSnippet(trigger: unknown): string {
  return [
    `<GBMap :center="center" :zoom="10" :layers="layers"${trigger === 'hover' ? ' popup-trigger="hover"' : ''}>`,
    '  <template #popup="{ layer, properties, coordinates, close }">',
    '    <ReservoirCard',
    '      v-if="layer.id === \'reservoirs\'"',
    '      :reservoir="properties"',
    '      @center="flyTo(coordinates)"',
    '      @done="close"',
    '    />',
    '    <p v-else-if="layer.id === \'rivers\'">{{ properties.name }}</p>',
    '  </template>',
    '</GBMap>',
  ].join('\n')
}

/** Props editables de GBMapFeatureInfo, más el motor y las opciones de la demo. */
const FEATURE_INFO_SCHEMA: PropField[] = [
  mapLibraryField(),
  {
    key: 'layers',
    label: 'Capas (JSON)',
    type: 'json',
    default: featureInfoLayerConfig,
    docType: 'FeatureInfoLayer[]',
    snippetVar: 'layers',
    description:
      'Las que abren la tarjeta, cada una con `title` (atributos entre llaves) y `fields`. La cuenca ("basins") no está: añádela, o pon null para que abran todas con todo automático.',
  },
  { key: 'showLayerName', label: 'Nombre de la capa', type: 'boolean', default: true },
  {
    key: 'showFooter',
    label: 'Pie (slot actions)',
    type: 'boolean',
    default: true,
    description: 'En la demo, el slot `actions` lleva un botón «Centrar aquí».',
  },
  { key: 'highlight', label: 'Marcar como seleccionado', type: 'boolean', default: true },
  { key: 'closeOnMapClick', label: 'Cerrar con un clic en vacío', type: 'boolean', default: true },
  { key: 'width', label: 'Ancho (px)', type: 'number', default: 300, min: 220, max: 480, step: 20 },
  ...overlayFields('top-right'),
]

/** Props editables de GBMapMinimap, más el motor de la demo. */
const MINIMAP_SCHEMA: PropField[] = [
  mapLibraryField(),
  {
    key: 'zoomOffset',
    label: 'Niveles por debajo del mapa',
    type: 'number',
    default: 5,
    min: 1,
    max: 8,
    step: 1,
  },
  { key: 'width', label: 'Ancho (px)', type: 'number', default: 200, min: 120, max: 360, step: 20 },
  { key: 'height', label: 'Alto (px)', type: 'number', default: 150, min: 90, max: 300, step: 10 },
  { key: 'collapsed', label: 'Plegado', type: 'boolean', default: false },
  { key: 'collapsible', label: 'Botón para plegarlo', type: 'boolean', default: true },
  {
    key: 'basemap',
    label: 'Capa base propia (JSON)',
    type: 'json',
    default: {},
    docType: 'MapBaseLayer',
    description:
      '{}: la del mapa. P. ej. { "tileLayer": "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png" }.',
  },
  {
    key: 'accentColor',
    label: 'Color del recuadro',
    type: 'string',
    default: '',
    description: 'Color concreto (no `var()`): lo pinta el motor. Vacío: el primario del tema.',
  },
  MAP_BUTTON_SIZE_FIELD,
  ...overlayFields('bottom-right'),
]

/** Props editables de GBMapExport, más el motor de la demo. */
const EXPORT_SCHEMA: PropField[] = [
  mapLibraryField(),
  {
    key: 'title',
    label: 'Título de la imagen',
    type: 'string',
    default: 'Crecida del Tajo en Aranjuez',
    description: 'Vacío: la imagen empieza en el mapa.',
  },
  {
    key: 'fileName',
    label: 'Nombre del archivo',
    type: 'string',
    default: '',
    description: 'Sin «.png». Vacío: «mapa» (o «map» en inglés).',
  },
  { key: 'showLegend', label: 'Leyenda', type: 'boolean', default: true },
  { key: 'showScale', label: 'Escala', type: 'boolean', default: true },
  { key: 'showAttribution', label: 'Atribución', type: 'boolean', default: true },
  {
    key: 'units',
    label: 'Unidades de la escala',
    type: 'select',
    options: ['metric', 'imperial'],
    default: 'metric',
  },
  MAP_BUTTON_SIZE_FIELD,
  ...overlayFields('top-right'),
]

/** Campos de la demo de GBMapSwipe que no son props de la cortinilla (no salen en el código). */
const SWIPE_DEMO_KEYS = ['mapLibrary']

/** Props editables de GBMapSwipe, más el motor de la demo. */
const SWIPE_SCHEMA: PropField[] = [
  mapLibraryField(),
  {
    key: 'leftLayers',
    label: 'Capas a la izquierda (arriba)',
    type: 'json',
    default: SWIPE_LEFT_LAYERS,
    docType: 'string[]',
    description:
      'Ids de las capas del lado izquierdo (arriba, en horizontal). En la demo: "channel" (cauce ordinario).',
  },
  {
    key: 'rightLayers',
    label: 'Capas a la derecha (abajo)',
    type: 'json',
    default: SWIPE_RIGHT_LAYERS,
    docType: 'string[]',
    description:
      'Ids del otro lado. En la demo: "flood-imagery" (ortofoto) y "flood" (mancha de inundación).',
  },
  {
    key: 'modelValue',
    label: 'Posición (v-model)',
    type: 'number',
    default: 0.5,
    min: 0,
    max: 1,
    step: 0.05,
  },
  {
    key: 'orientation',
    label: 'Orientación',
    type: 'select',
    default: 'vertical',
    options: ['vertical', 'horizontal'],
  },
  { key: 'leftLabel', label: 'Etiqueta izquierda', type: 'string', default: 'Antes' },
  { key: 'rightLabel', label: 'Etiqueta derecha', type: 'string', default: 'Después' },
  { key: 'iconColor', label: 'Color del icono', type: 'string', default: '' },
  THEME_FIELD,
]

/** Campos de la demo de GBMapElevationProfile que no son props del widget (no salen en el código). */
const ELEVATION_DEMO_KEYS = ['mapLibrary', 'withChartSlot', 'failRequests']

/** Props editables de GBMapElevationProfile, más el motor y las opciones de la demo. */
const ELEVATION_SCHEMA: PropField[] = [
  mapLibraryField(),
  {
    key: 'withChartSlot',
    label: 'Slot chart con GBChart (de la demo)',
    type: 'boolean',
    default: false,
    description:
      'Sustituye la gráfica propia por un `GBChart` en el slot `chart` (clic en la gráfica para marcar un punto).',
  },
  {
    key: 'failRequests',
    label: 'Que falle la función de alturas (de la demo)',
    type: 'boolean',
    default: false,
  },
  {
    key: 'elevation',
    label: 'elevation',
    type: 'string',
    default: '',
    docType: 'ElevationProvider',
    description:
      'La función de alturas del proyecto: (points: [lng, lat][], signal) => Promise<(number | null)[]>. En la demo, un modelo sintético de la sierra.',
    docOnly: true,
  },
  {
    key: 'line',
    label: 'Línea (v-model:line)',
    type: 'json',
    default: ELEVATION_SAMPLE_LINE,
    docType: '[number, number][] | null',
    snippetVar: 'line',
    description: '[lng, lat] de cada vértice, o null sin perfil. Dibuja otra con el botón.',
  },
  {
    key: 'samples',
    label: 'Puntos del perfil',
    type: 'number',
    default: 100,
    min: 10,
    max: 400,
    step: 10,
  },
  {
    key: 'units',
    label: 'Unidades',
    type: 'select',
    default: 'metric',
    options: ['metric', 'imperial'],
  },
  {
    key: 'chartHeight',
    label: 'Alto de la gráfica (px)',
    type: 'number',
    default: 120,
    min: 80,
    max: 240,
    step: 10,
  },
  {
    key: 'accentColor',
    label: 'Color de la línea y del perfil',
    type: 'string',
    default: '',
    description: 'Color concreto (no `var()`): lo pinta el motor de mapas.',
  },
  MAP_BUTTON_SIZE_FIELD,
  ...overlayFields('top-right'),
]

/** Convierte los valores del panel de GBMapMeasure en props (tools es texto; tool vacío es null). */
function measureToProps(values: Record<string, unknown>): Record<string, unknown> {
  const tools = String(values.tools ?? '')
    .split(',')
    .map((tool) => tool.trim())
    .filter((tool) => MEASURE_TOOLS.includes(tool))
  return { ...values, tools: tools.length ? tools : undefined, tool: values.tool || null }
}

/** Campos de la demo de `GBMapLocateButton` que no son props del botón (no salen en el código). */
const LOCATE_DEMO_KEYS = ['mapLibrary', 'simulation', 'geocoderSource']

/** Props editables de GBMapLocateButton, más el motor y la simulación de la demo. */
const LOCATE_BUTTON_SCHEMA: PropField[] = [
  {
    key: 'mapLibrary',
    label: 'Motor de mapas (de la demo)',
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: 'leaflet',
    description: 'No es una prop del botón: es el motor del GBMap de esta demo.',
  },
  {
    key: 'simulation',
    label: 'Ubicación (de la demo)',
    type: 'select',
    options: LOCATE_SIMULATIONS,
    default: 'browser',
    description:
      'No es una prop del botón. "browser" usa la Geolocation API real; el resto pasan una función `locate` simulada: una posición fija ("madrid"), un paseo para probar el seguimiento ("moving"), una posición por wifi de 2,5 km de precisión ("wifi") o un error.',
  },
  {
    key: 'zoom',
    label: 'Zoom',
    type: 'number',
    default: 16,
    min: 1,
    max: 20,
    step: 1,
    description:
      'Zoom al que volar. Si el círculo de precisión no cabe, se aleja lo justo para encuadrarlo.',
  },
  {
    key: 'navigation',
    label: 'Navegación',
    type: 'select',
    options: ['flyTo', 'goTo'],
    default: 'flyTo',
    description: '"flyTo" vuela con animación; "goTo" salta sin animar.',
  },
  {
    key: 'flyDuration',
    label: 'Duración del vuelo (ms)',
    type: 'number',
    default: 1500,
    min: 300,
    max: 6000,
    step: 100,
    description: 'Solo con "flyTo". Sin ella, los motores tardan 4-5 s en bajar al zoom de calle.',
  },
  {
    key: 'follow',
    label: 'Seguir la posición',
    type: 'boolean',
    default: true,
    description:
      'Con él, el punto sigue tu posición mientras el botón está activo. Sin él, se queda donde se localizó.',
  },
  {
    key: 'following',
    label: 'Siguiendo (v-model:following)',
    type: 'boolean',
    default: false,
  },
  { key: 'showAccuracy', label: 'Mostrar precisión', type: 'boolean', default: true },
  {
    key: 'popup',
    label: 'Popup del punto',
    type: 'select',
    options: ['none', 'coordinates', 'address', 'both'],
    default: 'none',
    description:
      'Al pasar el ratón por encima del punto (o tocarlo): sus coordenadas, su dirección o las dos.',
  },
  {
    key: 'geocoderSource',
    label: 'Dirección (de la demo)',
    type: 'select',
    options: DEMO_GEOCODER_SOURCES,
    default: 'simulado',
    description:
      'No es una prop del widget: es el geocodificador que recibe en `geocoder`. "simulado" responde sin red con el lugar conocido más cercano (Madrid, Toledo, Barcelona...) o sin dirección; "nominatim", el servidor público de verdad.',
  },
  {
    key: 'followInterval',
    label: 'Intervalo de seguimiento (ms)',
    type: 'number',
    default: 5000,
    min: 1000,
    max: 30000,
    step: 1000,
    description: 'Solo con una función `locate` propia (aquí, las simulaciones).',
  },
  {
    key: 'timeout',
    label: 'Tiempo máximo (ms)',
    type: 'number',
    default: 10000,
    min: 1000,
    max: 60000,
    step: 1000,
  },
  {
    key: 'highAccuracy',
    label: 'Alta precisión (GPS)',
    type: 'boolean',
    default: true,
    description:
      'La primera posición es siempre la rápida del navegador; con esto se afina después en segundo plano.',
  },
  {
    key: 'accentColor',
    label: 'Color de acento',
    type: 'string',
    default: '',
    description: 'Color concreto (no `var()`). Vacío: el color primario del tema.',
  },
  {
    key: 'iconColor',
    label: 'Color del icono',
    type: 'string',
    default: '',
    description: 'Cualquier color CSS, también `var()`. Vacío: el del texto. Activo, el de acento.',
  },
  MAP_BUTTON_SIZE_FIELD,
  {
    key: 'position',
    label: 'Posición',
    type: 'select',
    options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    default: 'bottom-right',
  },
  {
    key: 'offset',
    label: 'Offset (px)',
    type: 'number',
    default: 20,
    min: 0,
    max: 80,
    step: 4,
  },
  THEME_FIELD,
]

export const registry: RegistryEntry[] = [
  {
    id: 'gb-map',
    name: 'GBMap',
    category: 'mapping',
    description:
      'Contenedor de mapa agnóstico del motor subyacente (Leaflet o MapLibre GL JS), con un basemap de OpenStreetMap por defecto (prop `basemaps`). Su slot por defecto aloja los widgets posicionados sobre el mapa; su prop `layers` carga capas dinámicas (GeoJSON, TopoJSON, KML, WMS, WFS, Tiles, WMTS, COG, MVT — ver la categoría "Layers" para el detalle de cada una, incluido el helper `geoServerLayer()` para servidores GeoServer).',
    propsSchema: MAP_SCHEMA,
    events: [
      {
        name: 'map-ready',
        payload: 'L.Map | MapLibreMap',
        description: 'El mapa terminó de inicializarse.',
      },
      {
        name: 'update:center',
        payload: '[number, number]',
        description: 'El usuario hizo pan. Úsalo con v-model:center.',
      },
      {
        name: 'update:zoom',
        payload: 'number',
        description: 'El usuario cambió el zoom. Úsalo con v-model:zoom.',
      },
      {
        name: 'update:pitch',
        payload: 'number',
        description:
          'El usuario cambió la inclinación 3D (solo MapLibre). Úsalo con v-model:pitch.',
      },
      {
        name: 'update:bearing',
        payload: 'number',
        description: 'El usuario rotó el mapa (solo MapLibre). Úsalo con v-model:bearing.',
      },
      {
        name: 'update:basemap',
        payload: 'string',
        description: 'El basemap activo cambió. Úsalo con v-model:basemap.',
      },
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: 'Una capa de `layers` terminó de cargar (con éxito o con error).',
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: 'Fallo al cargar una capa de `layers`.',
      },
      {
        name: 'capability-detected',
        payload: "{ layerId, capability: 'temporal' | 'editable' | 'filterable' | 'searchable' }",
        description:
          'Una capa cargada tiene una capacidad relevante para mostrar un widget específico.',
      },
      {
        name: 'feature-selected',
        payload: 'FeatureSelectedEvent',
        description: 'El usuario hizo click en un feature de una capa.',
      },
      {
        name: 'feature-hovered',
        payload: 'FeatureSelectedEvent | null',
        description:
          'El puntero entró en un feature de una capa, o salió de todos (null). Solo cuando cambia.',
      },
      {
        name: 'map-click',
        payload: '{ coordinates: [number, number] }',
        description:
          'Click en el mapa que no encontró ningún feature (si lo encuentra, se emite feature-selected en su lugar).',
      },
    ],
    staticProps: {
      layers: [defined(layerExamples[0]).config],
      basemaps: basemapExamples,
    },
    examples: mapCodeExamples,
    toProps: (values) => ({ ...values, center: parseCenter(values.center) }),
    toSnippet: (values) =>
      buildSnippet('GBMap', MAP_SCHEMA_FOR_SNIPPET, { ...values, center: undefined }).replace(
        '<GBMap',
        `<GBMap\n  :center="[${formatCenter(parseCenter(values.center))}]"`,
      ),
    notes:
      'Si la librería de mapas elegida no está instalada en el proyecto, GBMap muestra un mensaje de error en su lugar en vez de fallar en silencio. Aquí se precarga el ejemplo de capa GeoJSON (sin red); para probar WMS/WFS/Tiles usa el modo "Compositor sobre mapa", o mira la categoría "Layers" para la documentación completa de cada tipo. `basemaps` (lista de `{id, name, tileLayer?, style?, attribution?}`) se fija aquí como prop estática con los 5 basemaps reales de `basemapExamples` (no editable por no ser un tipo primitivo); elige uno en "Basemap activo" para alternar entre ellos, o usa el widget `GBMapBasemapsSelector` para un selector visual real (ver el modo "Compositor sobre mapa"). `maxBounds`/`bounds` (bboxes `[[latSur,lngOeste],[latNorte,lngEste]]`) tampoco son editables aquí, pero se pueden probar aparte. Haz pan/zoom en la vista previa para ver `update:center`/`update:zoom`, o click en el mapa: sobre la capa GeoJSON precargada verás `feature-selected`, en cualquier otro punto verás `map-click`.',
    component: GBMap,
    bindings: (values, log) =>
      ({
        'onUpdate:center': (center) => {
          values.center = formatCenter(center as [number, number])
          log('update:center', center)
        },
        'onUpdate:zoom': (zoom) => {
          values.zoom = zoom
          log('update:zoom', zoom)
        },
        'onUpdate:pitch': (pitch) => {
          values.pitch = pitch
          log('update:pitch', pitch)
        },
        'onUpdate:bearing': (bearing) => {
          values.bearing = bearing
          log('update:bearing', bearing)
        },
        'onUpdate:basemap': (id) => {
          values.basemap = id
          log('update:basemap', id)
        },
        onFeatureSelected: (event: FeatureSelectedEvent) => log('feature-selected', event),
        onFeatureHovered: (event: FeatureSelectedEvent | null) => log('feature-hovered', event),
        onMapClick: (event: { coordinates: [number, number] }) => log('map-click', event),
        onLayerLoaded: (event: LayerLoadedEvent) =>
          log('layer-loaded', {
            layerId: event.layerId,
            type: event.type,
            capabilities: event.capabilities,
            error: event.error?.message,
          }),
        onLayerError: (event: { layerId: string; error: Error }) =>
          log('layer-error', { layerId: event.layerId, error: event.error.message }),
        onCapabilityDetected: (event: { layerId: string; capability: LayerCapabilityName }) =>
          log('capability-detected', event),
      }) as LiveBindings,
  },
  {
    id: 'gb-map-terrain',
    name: 'GBMap: terreno 3D',
    category: 'mapping',
    description:
      'Terreno 3D (relieve real, vía `map.setTerrain`) a partir de un DEM, con la prop `terrain` de `GBMap`. Solo tiene efecto con `mapLibrary="maplibre"` (Leaflet es 2D y la ignora); combínalo con `pitch` para verlo en perspectiva.',
    propsSchema: [
      {
        key: 'mapLibrary',
        label: 'Motor de mapas',
        type: 'select',
        options: ['leaflet', 'maplibre'],
        default: 'maplibre',
        description:
          'Con "leaflet" no se ve ningún relieve: `terrain` no tiene efecto en ese motor.',
      },
      { key: 'zoom', label: 'Zoom', type: 'number', default: 11, min: 8, max: 14, step: 1 },
      {
        key: 'pitch',
        label: 'Inclinación 3D (pitch)',
        type: 'number',
        default: 60,
        min: 0,
        max: 60,
        step: 5,
        description: 'Con pitch=0 el relieve 3D no se aprecia: es solo una vista cenital.',
      },
      {
        key: 'bearing',
        label: 'Rotación (bearing)',
        type: 'number',
        default: 30,
        min: 0,
        max: 360,
        step: 15,
      },
    ],
    events: [
      {
        name: 'map-ready',
        payload: 'L.Map | MapLibreMap',
        description: 'El mapa terminó de inicializarse.',
      },
      {
        name: 'update:pitch',
        payload: 'number',
        description: 'El usuario cambió la inclinación 3D. Úsalo con v-model:pitch.',
      },
      {
        name: 'update:bearing',
        payload: 'number',
        description: 'El usuario rotó el mapa. Úsalo con v-model:bearing.',
      },
    ],
    staticProps: {
      center: [42.500454, 0.999756],
      terrain: {
        url: 'https://cdn.geomatico.es/pirineo_dem_cog_256.tif',
        exaggeration: 1.5,
      },
    },
    notes:
      "DEM público (el mismo que usa la documentación oficial de `@geomatico/maplibre-cog-protocol` para su ejemplo de hillshading/terreno): un GeoTIFF de 333 MB, pero Cloud Optimized de verdad — el navegador solo pide, vía HTTP Range, las teselas que hacen falta para la vista actual, nunca el archivo completo. `url` no es una plantilla de teselas ({z}/{x}/{y}), así que GBMap la resuelve como GeoTIFF vía `cog://...#dem` (mismo protocolo que las capas de tipo `'cog'`). Centrado en el Pirineo (frontera España-Andorra-Francia) para que el relieve se note.",
    component: GBMap,
    bindings: (values, log) =>
      ({
        'onUpdate:pitch': (pitch) => {
          values.pitch = pitch
          log('update:pitch', pitch)
        },
        'onUpdate:bearing': (bearing) => {
          values.bearing = bearing
          log('update:bearing', bearing)
        },
      }) as LiveBindings,
  },
  {
    id: 'time-controls',
    name: 'GBMapTimeControls',
    category: 'controls',
    description:
      'Control de reproducción de una línea de tiempo: play/pause, paso a paso y slider. Componente controlado y agnóstico de cualquier store: currentTimeIndex/isPlaying son v-model.',
    propsSchema: [
      {
        key: 'currentTimeIndex',
        label: 'Índice actual',
        type: 'number',
        default: 0,
        min: 0,
        max: 11,
        step: 1,
      },
      { key: 'isPlaying', label: 'Reproduciendo', type: 'boolean', default: false },
      {
        key: 'stepMs',
        label: 'Intervalo (ms)',
        type: 'number',
        default: 2000,
        min: 250,
        max: 10000,
        step: 250,
      },
      THEME_FIELD,
      { key: 'accentColor', label: 'Color de acento', type: 'color', default: '#22c55e' },
      ...timeControlFields('La parte sin recorrer.'),
      { key: 'width', label: 'Ancho (CSS, ej. 720px / 90%)', type: 'string', default: '' },
    ],
    events: [
      {
        name: 'update:currentTimeIndex',
        payload: 'number',
        description: 'Nuevo índice propuesto (slider, paso manual o avance automático).',
      },
      {
        name: 'update:isPlaying',
        payload: 'boolean',
        description: 'Nuevo estado de reproducción.',
      },
      {
        name: 'time-changed',
        payload: 'Date',
        description: 'El instante resuelto (timeline[currentTimeIndex]) cambió.',
      },
    ],
    staticProps: { timeline: buildDemoTimeline() },
    composer: { label: 'Controles de tiempo (GBMapTimeControls)' },
    component: GBMapTimeControls,
    bindings: (values, log) => ({
      'onUpdate:currentTimeIndex': (value) => {
        values.currentTimeIndex = value
        log('update:currentTimeIndex', value)
      },
      'onUpdate:isPlaying': (value) => {
        values.isPlaying = value
        log('update:isPlaying', value)
      },
      onTimeChanged: (date) => log('time-changed', date),
    }),
  },
  {
    id: 'time-range-controls',
    name: 'GBMapTimeRangeControls',
    category: 'controls',
    description:
      'Selección de un rango de tiempo dentro de una línea temporal: dos manejadores sobre un slider doble y botones de ajuste fino ±1 para cada extremo. Sin reproducción automática.',
    propsSchema: [
      THEME_FIELD,
      { key: 'accentColor', label: 'Color de acento', type: 'color', default: '#f97316' },
      ...timeControlFields('La parte fuera del rango.'),
      { key: 'width', label: 'Ancho (CSS, ej. 720px / 90%)', type: 'string', default: '' },
    ],
    events: [
      {
        name: 'update:currentRange',
        payload: '[number, number]',
        description: 'Nuevo rango [inicio, fin] propuesto.',
      },
      {
        name: 'range-changed',
        payload: '{ start: Date, end: Date }',
        description: 'El par de instantes resuelto cambió.',
      },
    ],
    staticProps: { timeline: buildDemoTimeline(), currentRange: [2, 9] },
    composer: { label: 'Controles de rango de tiempo (GBMapTimeRangeControls)' },
    component: GBMapTimeRangeControls,
    bindings: (values, log) => ({
      'onUpdate:currentRange': (value) => {
        values.currentRange = value
        log('update:currentRange', value)
      },
      onRangeChanged: (range) => log('range-changed', range),
    }),
  },
  {
    id: 'day-interval-controls',
    name: 'GBMapDayIntervalControls',
    category: 'controls',
    description:
      'Selector de intervalos horarios agrupados por día (por defecto: 3 días × bloques de 6h), coloreados según el nivel de severidad más alto entre los avisos que solapen con cada intervalo.',
    propsSchema: [
      { key: 'title', label: 'Título', type: 'string', default: 'Avisos AEMET' },
      { key: 'subtitle', label: 'Subtítulo', type: 'string', default: 'Viento y lluvia' },
      { key: 'days', label: 'Días', type: 'number', default: 3, min: 1, max: 5, step: 1 },
      THEME_FIELD,
      { key: 'accentColor', label: 'Color de acento', type: 'color', default: '#2563eb' },
      { key: 'width', label: 'Ancho (CSS, ej. 760px / 90%)', type: 'string', default: '' },
    ],
    events: [
      {
        name: 'update:selectedIntervalStart',
        payload: 'Date',
        description: 'Nuevo inicio de intervalo seleccionado.',
      },
      {
        name: 'interval-changed',
        payload: '{ start: Date, end: Date, level: string | null }',
        description: 'Se emite junto a update:selectedIntervalStart, con el intervalo resuelto.',
      },
    ],
    staticProps: { alerts: buildDemoAlerts(), selectedIntervalStart: null },
    notes: 'La prop "alerts" no es editable en este playground; se usa un set de ejemplo fijo.',
    composer: { label: 'Intervalos por día (GBMapDayIntervalControls)' },
    component: GBMapDayIntervalControls,
    bindings: (values, log) => ({
      'onUpdate:selectedIntervalStart': (value) => {
        values.selectedIntervalStart = value
        log('update:selectedIntervalStart', value)
      },
      onIntervalChanged: (interval) => log('interval-changed', interval),
    }),
  },
  {
    id: 'basemaps-selector',
    name: 'GBMapBasemapsSelector',
    category: 'controls',
    description:
      'Selector de basemap: un recuadro con la miniatura del basemap activo que, al hacer click, despliega un menú con un recuadro por cada uno de los demás `basemaps`. Elegir uno cambia el basemap y cierra el menú. Pensado para usarse junto a las props `basemaps`/`basemap` de GBMap (mismo formato).',
    propsSchema: [
      {
        key: 'basemap',
        label: 'Basemap activo (id)',
        type: 'string',
        default: 'osm',
        description: 'Id de `basemaps`: "osm", "topo", "positron", "dark-matter" o "satellite".',
      },
      {
        key: 'position',
        label: 'Posición',
        type: 'select',
        options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
        default: 'bottom-right',
      },
      {
        key: 'offset',
        label: 'Offset (px)',
        type: 'number',
        default: 20,
        min: 0,
        max: 80,
        step: 4,
      },
      THEME_FIELD,
    ],
    events: [
      {
        name: 'update:basemap',
        payload: 'string',
        description: 'El usuario eligió un basemap del menú. Úsalo con v-model:basemap.',
      },
    ],
    staticProps: { basemaps: basemapExamples },
    notes:
      'La prop "basemaps" no es editable en este playground (no es un tipo primitivo); se usan los 5 basemaps reales de `basemapExamples` (OpenStreetMap, OpenTopoMap, CARTO Positron/Dark Matter y Esri World Imagery), con su miniatura real. Haz click en el recuadro para ver el menú con los otros cuatro. Para ver que además cambia el mapa base de verdad, usa el modo "Compositor sobre mapa".',
    composer: {
      label: 'Selector de basemap (GBMapBasemapsSelector)',
      // `position` sí se edita: en este widget es la esquina hacia la que abre el menú.
      omitProps: ['offset'],
    },
    component: GBMapBasemapsSelector,
    bindings: (values, log) => ({
      'onUpdate:basemap': (id) => {
        values.basemap = id
        log('update:basemap', id)
      },
    }),
  },
  {
    id: 'scale',
    name: 'GBMapScale',
    category: 'controls',
    description:
      'Indicador de escala del mapa: una regla graduada (segmentos alternos con una marca cada 25%) o una razón numérica tipo "1 : 50 000". Componente controlado (recibe `center`/`zoom`, los mismos valores que `v-model:center`/`v-model:zoom` de GBMap) y agnóstico del motor de mapas: el cálculo es el mismo para Leaflet y MapLibre.',
    propsSchema: [
      { key: 'zoom', label: 'Zoom', type: 'number', default: 6, min: 0, max: 18, step: 1 },
      {
        key: 'mode',
        label: 'Modo',
        type: 'select',
        options: ['bar', 'numeric'],
        default: 'bar',
      },
      {
        key: 'units',
        label: 'Unidades (solo modo "bar")',
        type: 'select',
        options: ['metric', 'imperial'],
        default: 'metric',
      },
      {
        key: 'width',
        label: 'Ancho (px, solo modo "bar")',
        type: 'number',
        default: 100,
        min: 40,
        max: 200,
        step: 10,
      },
      {
        key: 'position',
        label: 'Posición',
        type: 'select',
        options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
        default: 'bottom-left',
      },
      {
        key: 'offset',
        label: 'Offset (px)',
        type: 'number',
        default: 20,
        min: 0,
        max: 80,
        step: 4,
      },
      THEME_FIELD,
    ],
    events: [],
    staticProps: { center: [40.4168, -3.7038] },
    notes:
      'No emite eventos: es un simple indicador de lectura. Sube/baja el zoom para ver cómo cambia la regla/razón — se recalcula automáticamente porque `bar`/`ratioLabel` son `computed()` sobre `zoom`/`center`. El ancho real de la regla puede ser algo menor que `width`, para que la distancia total mostrada sea un número redondo.',
    composer: {
      label: 'Escala (GBMapScale)',
      omitProps: ['zoom', 'position', 'offset'],
      // Solo el valor inicial: MapCanvas.vue sustituye center/zoom por los
      // reales del GBMap del compositor (liveCenter/liveZoom), así que la
      // regla/razón sí cambia de verdad al hacer scroll/zoom en el mapa.
      staticProps: () => ({ center: [40.4168, -3.7038], zoom: 6 }),
    },
    component: GBMapScale,
  },
  {
    id: 'legend',
    name: 'GBMapLegend',
    category: 'controls',
    description:
      'Leyenda de las capas dinámicas del mapa: genera la leyenda de cada capa de `layers` con su adapter correspondiente (`src/map/legend/`) y la muestra como símbolos, una imagen del servidor (WMS `GetLegendGraphic`) o un degradado continuo (p. ej. un COG con `colorScale`). Las capas vectoriales la sacan de su `LayerConfig.style` (`legendFromStyle`): una fila por regla, y un grupo por cada valor que dependa de los datos (categorías, clases, rampa o tamaños proporcionales). Componente controlado y agnóstico del motor de mapas: no lee el mapa ni sus capas ya renderizadas.',
    propsSchema: [
      { key: 'title', label: 'Título', type: 'string', default: 'Leyenda' },
      { key: 'collapsible', label: 'Colapsable', type: 'boolean', default: true },
      {
        key: 'position',
        label: 'Posición',
        type: 'select',
        options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
        default: 'bottom-right',
      },
      {
        key: 'offset',
        label: 'Offset (px)',
        type: 'number',
        default: 20,
        min: 0,
        max: 80,
        step: 4,
      },
      THEME_FIELD,
    ],
    events: [],
    staticProps: { layers: buildLegendDemoLayers() },
    notes:
      'Se precargan 5 capas de ejemplo para ver todos los tipos de leyenda a la vez: imagen (WMS, vía `GetLegendGraphic`), degradado (COG con `colorScale`), reglas (GeoJSON con `LayerStyle`) y clases con su título (WFS con un `steps` de población) — más una capa Tiles que a propósito NO aparece en la leyenda (su `canGenerateLegend` es `false`: no hay nada fiable que mostrar, así que no se rellena con un símbolo inventado). Para probar cualquier estilo con su leyenda, la vista «Estilos». No emite eventos: es un simple indicador de lectura.',
    composer: {
      label: 'Leyenda (GBMapLegend)',
      // Solo el valor inicial: MapCanvas.vue sustituye `layers` por las capas
      // reales activas en el compositor, así que la leyenda muestra de verdad
      // lo que hay activado en "Capas de ejemplo".
      staticProps: () => ({ layers: [] }),
    },
    component: GBMapLegend,
  },
  {
    id: 'button-toggle',
    name: 'GBMapButtonToggle',
    category: 'controls',
    description:
      'Grupo de botones de selección única, genérico (tú decides `options`) — el equivalente de esta librería a un `v-btn-toggle` de Vuetify, pero sin depender de Vuetify (ningún widget de esta librería exige un framework de UI en el proyecto consumidor). Componente controlado: `modelValue` con `v-model`, selección obligatoria (siempre hay un botón activo).',
    propsSchema: [
      {
        key: 'modelValue',
        label: 'Valor activo',
        type: 'string',
        default: 'lluvia',
        description: 'Si no coincide con ningún `value` de `options`, se activa el primero.',
      },
      { key: 'accentColor', label: 'Color de acento', type: 'color', default: '#2563eb' },
      MAP_BUTTON_SIZE_FIELD,
      {
        key: 'position',
        label: 'Posición',
        type: 'select',
        options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
        default: 'top-left',
      },
      {
        key: 'offset',
        label: 'Offset (px)',
        type: 'number',
        default: 20,
        min: 0,
        max: 80,
        step: 4,
      },
      THEME_FIELD,
    ],
    events: [
      {
        name: 'update:modelValue',
        payload: 'string',
        description: 'El usuario eligió otro botón. Úsalo con v-model.',
      },
    ],
    staticProps: {
      options: [
        { value: 'lluvia', label: 'Lluvia' },
        { value: 'viento', label: 'Viento' },
        { value: 'temperatura', label: 'Temperatura' },
      ],
    },
    notes:
      'La prop "options" no es editable aquí (no es un tipo primitivo): son fijas, tres variables meteorológicas de ejemplo. Haz click en un botón para ver `update:modelValue` en el log, y cómo se refleja en "Valor activo".',
    composer: { label: 'Grupo de botones (GBMapButtonToggle)' },
    component: GBMapButtonToggle,
    bindings: (values, log) => ({
      'onUpdate:modelValue': (value) => {
        values.modelValue = value
        log('update:modelValue', value)
      },
    }),
  },
  {
    id: 'locate-button',
    name: 'GBMapLocateButton',
    category: 'controls',
    description:
      'Botón "mi ubicación", de encendido y apagado: al activarlo pide la posición al navegador (Geolocation API), lleva el mapa hasta ella (volando con `flyTo` o saltando con `goTo`) y la pinta con un punto y su círculo de precisión; con `follow`, la sigue mientras esté activo. Otro clic lo apaga y quita el punto y el círculo. Vuela con la primera posición, la rápida, y la afina después. Habla con el mapa a través de su `MapAdapter`: funciona igual con Leaflet y con MapLibre.',
    propsSchema: LOCATE_BUTTON_SCHEMA,
    toSnippet: (values) =>
      buildSnippet(
        'GBMapLocateButton',
        LOCATE_BUTTON_SCHEMA.filter((field) => !LOCATE_DEMO_KEYS.includes(field.key)),
        values,
      ),
    events: [
      {
        name: 'located',
        payload: '{ coordinates: LatLng, accuracy: number }',
        description:
          'Se obtuvo una posición: la primera, cada una más precisa al afinar y cada una nueva al seguir. `accuracy` en metros.',
      },
      {
        name: 'locate-error',
        payload: "{ code: 'denied' | 'unavailable' | 'timeout' | 'insecure' | 'unsupported' }",
        description: 'No se pudo obtener la posición.',
      },
      {
        name: 'update:following',
        payload: 'boolean',
        description:
          'Empezó o terminó el seguimiento (al activar o apagar el botón). Úsalo con v-model:following.',
      },
    ],
    notes:
      'La Geolocation API solo funciona en contextos seguros (HTTPS o localhost): fuera de ellos el botón sale deshabilitado y explica por qué, salvo que reciba una función `locate` propia. Con "moving", el punto sigue un paseo por la calle de Alcalá mientras el botón está activo. Con "wifi", el zoom se aleja para que quepa el círculo de 2,5 km.',
    composer: {
      label: 'Mi ubicación (GBMapLocateButton)',
      component: GBMapLocateButton,
      omitProps: ['position', 'offset', 'mapLibrary', 'simulation', 'geocoderSource'],
      staticProps: () => ({ geocoder: simulatedGeocoder }),
    },
    component: LocateButtonDemo,
    bindings: (values, log) => ({
      onLocated: (position) => log('located', position),
      'onLocate-error': (error) => log('locate-error', error),
      'onUpdate:following': (following) => {
        values.following = following
        log('update:following', following)
      },
    }),
  },
  {
    id: 'goto-coordinates',
    name: 'GBMapGoToCoordinates',
    category: 'controls',
    description:
      'Botón "ir a unas coordenadas": abre un panel compacto con un campo para la latitud y otro para la longitud. Cada uno acepta, con punto o coma decimal, un decimal con signo ("-40.4") o con hemisferio ("40.4S") y unos grados con signo ("-30°20′") o con hemisferio ("30°20′S"). Los valida al vuelo y enseña dónde caen. Al ir, lleva el mapa hasta ellas (volando con `flyTo` o saltando con `goTo`), deja un marcador y cierra el panel.',
    propsSchema: GOTO_COORDINATES_SCHEMA,
    // El panel abierto, con sus dos campos y los errores, no cabe en 320 px.
    stageHeight: 440,
    toSnippet: (values) =>
      buildSnippet(
        'GBMapGoToCoordinates',
        GOTO_COORDINATES_SCHEMA.filter(
          (field) => !['mapLibrary', 'geocoderSource'].includes(field.key),
        ),
        values,
      ),
    events: [
      {
        name: 'go-to',
        payload: '{ coordinates: LatLng }',
        description: 'Se fue a unas coordenadas válidas (EPSG:4326).',
      },
      {
        name: 'invalid',
        payload:
          "{ latitude: string, longitude: string, errors: { latitude?, longitude?: 'empty' | 'format' | 'hemisphere' | 'range' } }",
        description:
          'Se intentó ir con algún campo vacío o que no es una coordenada válida. En errors solo están los campos que fallan.',
      },
      {
        name: 'update:open',
        payload: 'boolean',
        description: 'El panel se abrió o se cerró. Úsalo con v-model:open.',
      },
    ],
    notes:
      'Prueba "40.4168, -3.7038", "40,4168 -3,7038" o "40°25′0.5″N 3°42′13.7″W": bajo el campo verás dónde caen antes de ir. El error no sale mientras escribes la primera vez, solo al salir del campo o al pulsar "Ir"; desde ahí se actualiza con cada tecla. Escape o un clic fuera cierran el panel.',
    composer: {
      label: 'Ir a coordenadas (GBMapGoToCoordinates)',
      component: GBMapGoToCoordinates,
      omitProps: ['position', 'offset', 'mapLibrary', 'geocoderSource'],
      staticProps: () => ({ geocoder: simulatedGeocoder }),
    },
    component: GoToCoordinatesDemo,
    bindings: (values, log) => ({
      'onGo-to': (event) => log('go-to', event),
      onInvalid: (event) => log('invalid', event),
      'onUpdate:open': (open) => {
        values.open = open
        log('update:open', open)
      },
    }),
  },
  {
    id: 'reverse-geocode',
    name: 'GBMapReverseGeocode',
    category: 'controls',
    description:
      'Botón "¿qué hay aquí?": activa un modo en el que el cursor pasa a cruz y un clic en el mapa pide la dirección de ese punto. La enseña en una tarjeta con sus coordenadas, un botón para copiarlas y otro para ir al punto (volando con `flyTo` o saltando con `goTo`). Esc o el botón salen del modo. Con `popup`, el marcador enseña también sus coordenadas o su dirección.',
    propsSchema: REVERSE_GEOCODE_SCHEMA,
    // La tarjeta con dirección, coordenadas, acciones y atribución no cabe en 320 px.
    stageHeight: 440,
    toSnippet: (values) =>
      buildSnippet(
        'GBMapReverseGeocode',
        REVERSE_GEOCODE_SCHEMA.filter(
          (field) => !['mapLibrary', 'geocoderSource'].includes(field.key),
        ),
        values,
      ),
    events: [
      {
        name: 'address-found',
        payload: '{ coordinates: LatLng, result: GeocodeResult }',
        description: 'Se encontró la dirección del punto consultado.',
      },
      {
        name: 'geocode-error',
        payload: "{ coordinates: LatLng, reason: 'not-found' | 'failed', error?: unknown }",
        description: 'No hay dirección en el punto ("not-found") o la consulta falló ("failed").',
      },
      {
        name: 'update:active',
        payload: 'boolean',
        description:
          'El modo se activó o se apagó (con el botón o con Esc). Úsalo con v-model:active.',
      },
    ],
    notes:
      'Con "simulado", los clics cerca de Madrid, Toledo, Barcelona, Zaragoza o Sevilla dan una dirección; lejos de ellos, "No hay ninguna dirección en este punto". Con "nominatim", la tarjeta enseña la atribución de OpenStreetMap. "Consultar el centro del mapa" es la alternativa al clic para usarlo con teclado.',
    composer: {
      label: '¿Qué hay aquí? (GBMapReverseGeocode)',
      component: GBMapReverseGeocode,
      omitProps: ['position', 'offset', 'mapLibrary', 'geocoderSource'],
      staticProps: () => ({ geocoder: simulatedGeocoder }),
    },
    component: ReverseGeocodeDemo,
    bindings: (values, log) => ({
      'onAddress-found': (event) => log('address-found', event),
      'onGeocode-error': (event) => log('geocode-error', event),
      'onUpdate:active': (active) => {
        values.active = active
        log('update:active', active)
      },
    }),
  },
  {
    id: 'address-search',
    name: 'GBMapAddressSearch',
    category: 'controls',
    description:
      'Buscador de direcciones flotante: al enviar (Intro o "Buscar") lista los resultados con su nombre y su tipo; al elegir uno vuela a su extensión o a su punto (con `flyTo` o `goTo`), deja un marcador y enseña sus coordenadas con botones para copiarlas y volver. Teclado completo: ↑/↓, Intro y Esc. Con `autocomplete`, busca mientras se escribe si el geocodificador lo permite.',
    propsSchema: ADDRESS_SEARCH_SCHEMA,
    // El panel con la lista de resultados y la tarjeta del lugar no cabe en 320 px.
    stageHeight: 480,
    toProps: (values) => {
      const props: Record<string, unknown> = { ...values }
      const codes = String(values.countryCodes ?? '')
        .split(',')
        .map((code) => code.trim())
        .filter(Boolean)
      props.countryCodes = codes.length ? codes : undefined
      return props
    },
    toSnippet: (values) =>
      buildSnippet(
        'GBMapAddressSearch',
        // countryCodes se escribe como texto en el panel: en el código sería un array.
        ADDRESS_SEARCH_SCHEMA.filter(
          (field) => !['mapLibrary', 'geocoderSource', 'countryCodes'].includes(field.key),
        ),
        values,
      ),
    events: [
      { name: 'search', payload: '{ query: string }', description: 'Se lanzó una búsqueda.' },
      {
        name: 'result-selected',
        payload: '{ result: GeocodeResult }',
        description: 'Se eligió un resultado: el mapa va hacia él.',
      },
      {
        name: 'geocode-error',
        payload: "{ query: string, reason: 'not-found' | 'failed', error?: unknown }",
        description: 'La búsqueda no dio resultados ("not-found") o falló ("failed").',
      },
      {
        name: 'cleared',
        payload: '—',
        description: 'Se vació el buscador: se quitan el marcador y el resultado.',
      },
      {
        name: 'update:open',
        payload: 'boolean',
        description: 'El panel se abrió o se cerró. Úsalo con v-model:open.',
      },
    ],
    notes:
      'Con "simulado", prueba "madrid", "toledo", "prado" o "tajo" (los municipios y el río encuadran su extensión; las calles van a su punto); "xyz" no da resultados. Con "nominatim", solo se busca al pulsar Intro o "Buscar", como piden sus condiciones de uso, y la tarjeta enseña la atribución de OpenStreetMap.',
    composer: {
      label: 'Buscar dirección (GBMapAddressSearch)',
      component: GBMapAddressSearch,
      omitProps: ['position', 'offset', 'mapLibrary', 'geocoderSource', 'countryCodes'],
      staticProps: () => ({ geocoder: simulatedGeocoder }),
    },
    component: AddressSearchDemo,
    bindings: (values, log) => ({
      onSearch: (event) => log('search', event),
      'onResult-selected': (event) => log('result-selected', event),
      'onGeocode-error': (event) => log('geocode-error', event),
      onCleared: () => log('cleared'),
      'onUpdate:open': (open) => {
        values.open = open
        log('update:open', open)
      },
    }),
  },
  {
    id: 'measure',
    name: 'GBMapMeasure',
    category: 'controls',
    description:
      'Barra de medida: línea, polígono, rectángulo y círculo. Cada clic pone un vértice y la medida se ve en vivo hasta el cursor (longitud; perímetro y superficie; radio), medida sobre la esfera. Doble clic, Intro o "Terminar" acaban la línea y el polígono; el rectángulo y el círculo, el segundo clic. Esc cancela y Retroceso quita el último vértice.',
    propsSchema: MEASURE_SCHEMA,
    // El panel con las medidas y las acciones necesita algo más de alto.
    stageHeight: 440,
    toProps: measureToProps,
    toSnippet: (values) =>
      buildSnippet(
        'GBMapMeasure',
        // tools se escribe como texto en el panel: en el código sería un array.
        MEASURE_SCHEMA.filter((field) => !['mapLibrary', 'tools'].includes(field.key)),
        values,
      ),
    events: [
      {
        name: 'measure-changed',
        payload: 'MeasureResult | null',
        description:
          'La medida en curso cambió: { tool, geometry (GeoJSON), length?, perimeter?, area?, radius?, center? }. null: ya no hay medida en curso.',
      },
      {
        name: 'measure-completed',
        payload: 'MeasureResult',
        description: 'Se terminó una medida.',
      },
      { name: 'cleared', payload: '—', description: 'Se borraron todas las medidas.' },
      {
        name: 'update:tool',
        payload: "'line' | 'polygon' | 'rectangle' | 'circle' | null",
        description: 'Se eligió otra herramienta o se dejó de medir. Úsalo con v-model:tool.',
      },
    ],
    notes:
      'Elige una herramienta y haz clic en el mapa. "measure-changed" se emite con cada movimiento del cursor: en el log verás muchos. Con teclado, "Añadir el centro del mapa" pone un vértice en el centro; mueve el mapa con las flechas y añade otro.',
    composer: {
      label: 'Medir (GBMapMeasure)',
      component: GBMapMeasure,
      omitProps: ['position', 'offset', 'mapLibrary', 'tools'],
    },
    component: MeasureDemo,
    bindings: (values, log) => ({
      'onMeasure-changed': (result) => log('measure-changed', result),
      'onMeasure-completed': (result) => log('measure-completed', result),
      onCleared: () => log('cleared'),
      'onUpdate:tool': (tool) => {
        values.tool = tool ?? ''
        log('update:tool', tool)
      },
    }),
  },
  {
    id: 'zoom-controls',
    name: 'GBMapZoomControls',
    category: 'controls',
    description:
      'Botones de acercar, alejar y vista inicial con el estilo de la librería, para sustituir a los nativos de Leaflet y MapLibre (`:zoom-control="false"` en GBMap). En MapLibre añade una brújula que gira con el mapa y lo devuelve al norte. Acercar y alejar se desactivan en los límites de zoom.',
    propsSchema: ZOOM_CONTROLS_SCHEMA,
    staticProps: { widget: markRaw(GBMapZoomControls), zoomControl: false },
    toSnippet: mapWidgetSnippet('GBMapZoomControls', ZOOM_CONTROLS_SCHEMA),
    events: [
      {
        name: 'zoom-in',
        payload: '{ zoom: number }',
        description: 'Se pulsó acercar: zoom de destino.',
      },
      {
        name: 'zoom-out',
        payload: '{ zoom: number }',
        description: 'Se pulsó alejar: zoom de destino.',
      },
      {
        name: 'home',
        payload: '{ target: MapTarget }',
        description: 'Se volvió a la vista inicial (homeView o la del montaje).',
      },
      { name: 'north-reset', payload: '—', description: 'La brújula devolvió el mapa al norte.' },
    ],
    notes:
      'La demo quita los botones nativos del motor. Para ver la brújula, cambia a MapLibre y gira el mapa con clic derecho y arrastrar (o Ctrl + arrastrar). "homeView" acepta un centro con zoom o unos límites: sin ella, se vuelve a la vista con la que se montó.',
    composer: {
      label: 'Zoom y vista (GBMapZoomControls)',
      component: GBMapZoomControls,
      omitProps: ['position', 'offset', 'mapLibrary'],
    },
    component: MapWidgetDemo,
    bindings: (_values, log) => ({
      'onZoom-in': (event) => log('zoom-in', event),
      'onZoom-out': (event) => log('zoom-out', event),
      onHome: (event) => log('home', event),
      'onNorth-reset': () => log('north-reset'),
    }),
  },
  {
    id: 'coordinates',
    name: 'GBMapCoordinates',
    category: 'controls',
    description:
      'Coordenadas del cursor en vivo (grados, minutos y segundos o decimales) y el zoom; con el cursor fuera del mapa, las del centro. Un clic en el mapa las fija con un marcador y deja copiarlas; el alfiler las fija o las suelta con teclado.',
    propsSchema: COORDINATES_SCHEMA,
    staticProps: { widget: markRaw(GBMapCoordinates) },
    toSnippet: mapWidgetSnippet('GBMapCoordinates', COORDINATES_SCHEMA),
    events: [
      {
        name: 'update:pinned',
        payload: 'LatLng | null',
        description: 'Se fijaron unas coordenadas o se soltaron (null). Úsalo con v-model:pinned.',
      },
    ],
    notes:
      'Mueve el cursor por el mapa y haz clic para fijar. Lo copiado son decimales con signo y punto ("40.416800, -3.703800"), en cualquier idioma, para pegarlo en otras herramientas. Mientras otro widget se queda los clics (midiendo, por ejemplo), un clic no fija.',
    composer: {
      label: 'Coordenadas (GBMapCoordinates)',
      component: GBMapCoordinates,
      omitProps: ['position', 'offset', 'mapLibrary'],
    },
    component: MapWidgetDemo,
    bindings: (_values, log) => ({
      'onUpdate:pinned': (value) => log('update:pinned', value),
    }),
  },
  {
    id: 'fullscreen-button',
    name: 'GBMapFullscreenButton',
    category: 'controls',
    description:
      'Pone el mapa a pantalla completa con todos sus widgets y lo devuelve. Con "target" amplía otro elemento (el mapa con su panel, la página). Sin pantalla completa para elementos (Safari en iPhone), ocupa la ventana.',
    propsSchema: FULLSCREEN_BUTTON_SCHEMA,
    staticProps: { widget: markRaw(GBMapFullscreenButton), zoomControl: false },
    toSnippet: mapWidgetSnippet('GBMapFullscreenButton', FULLSCREEN_BUTTON_SCHEMA),
    events: [
      {
        name: 'fullscreen-changed',
        payload: 'boolean',
        description: 'Entró (true) o salió (false), también si salió el navegador con Esc.',
      },
      {
        name: 'fullscreen-error',
        payload: 'unknown',
        description: 'El navegador rechazó la pantalla completa (p. ej. en un iframe sin permiso).',
      },
    ],
    notes:
      'Esc sale. Expone enter(), exit() y toggle() para manejarlo desde fuera (con una ref al componente).',
    composer: {
      label: 'Pantalla completa (GBMapFullscreenButton)',
      component: GBMapFullscreenButton,
      omitProps: ['position', 'offset', 'mapLibrary'],
    },
    component: MapWidgetDemo,
    bindings: (_values, log) => ({
      'onFullscreen-changed': (value) => log('fullscreen-changed', value),
      'onFullscreen-error': (error) => log('fullscreen-error', error),
    }),
  },
  {
    id: 'feature-info',
    name: 'GBMapFeatureInfo',
    category: 'controls',
    description:
      'Tarjeta con los atributos del elemento clicado en las capas que elijas, cada una con su título y sus atributos, escritos según su tipo (números con unidad, fechas, Sí/No, enlaces). Marca el elemento como seleccionado en su capa y se cierra con su botón, con Esc o con un clic en vacío. Slots default, value y actions para cambiar la plantilla.',
    propsSchema: FEATURE_INFO_SCHEMA,
    // La tarjeta con todos los atributos de un embalse necesita algo más de alto.
    stageHeight: 440,
    toSnippet: (values) =>
      buildSnippet(
        'GBMapFeatureInfo',
        FEATURE_INFO_SCHEMA.filter((field) => !FEATURE_INFO_DEMO_KEYS.includes(field.key)),
        values,
      ),
    events: [
      {
        name: 'update:feature',
        payload: 'FeatureSelectedEvent | null',
        description:
          'Se abrió con otro elemento ({ layerId, feature, properties, coordinates }) o se cerró (null). Úsalo con v-model:feature.',
      },
    ],
    notes:
      'Haz clic en un embalse o un tramo de río: cada capa tiene su título (`{name}`, `Río {name}`) y sus atributos. La cuenca no está en `layers` y no abre nada; añade `{ "id": "basins" }` para que la abra con todos sus atributos y el título en "nombre". La tarjeta no se sale del mapa: con muchos atributos, hace scroll.',
    composer: {
      label: 'Info del elemento (GBMapFeatureInfo)',
      component: GBMapFeatureInfo,
      omitProps: ['position', 'offset', ...FEATURE_INFO_DEMO_KEYS],
    },
    component: FeatureInfoDemo,
    bindings: (_values, log) => ({
      'onUpdate:feature': (value) => log('update:feature', value),
    }),
  },
  {
    id: 'map-popup',
    name: 'Popup de las capas (GBMap #popup)',
    category: 'mapping',
    description:
      'Popup con el contenido que quiera el proyecto sobre los elementos de cualquier capa: el slot #popup de GBMap recibe el elemento, sus atributos, su capa, el punto y close, y pinta lo que sea (componentes, gráficas, botones). Igual en Leaflet y MapLibre: lo pinta Vue, no el motor. Apunta al elemento con una flecha, lo sigue al mover el mapa y no se sale por los bordes.',
    propsSchema: FEATURE_POPUP_SCHEMA,
    stageHeight: 480,
    toSnippet: (values) => featurePopupSnippet(values.popupTrigger),
    events: [],
    notes:
      'Haz clic en un embalse: su popup es una ficha con el estado, una minigráfica del volumen (GBChart) y botones. Un río enseña dos datos. La cuenca no pinta nada en el slot, así que no abre popup. Se cierra con su botón, con Esc, con close() o con un clic en vacío. Con popup-trigger="hover", sale al pasar el puntero y no se puede usar lo de dentro.',
    component: FeaturePopupDemo,
  },
  {
    id: 'swipe',
    name: 'GBMapSwipe',
    category: 'controls',
    description:
      'Cortinilla para comparar capas (antes y después de una crecida): una barra que se arrastra, o se mueve con el teclado, deja ver unas capas a un lado y otras al otro. Cada capa se recorta en el propio motor de mapas, raster o vectorial; las que no están en ninguna lista, como el mapa base, se ven enteras.',
    propsSchema: SWIPE_SCHEMA,
    toSnippet: (values) =>
      buildSnippet(
        'GBMapSwipe',
        SWIPE_SCHEMA.filter((field) => !SWIPE_DEMO_KEYS.includes(field.key)),
        values,
      ),
    events: [
      {
        name: 'update:modelValue',
        payload: 'number',
        description:
          'La barra se movió: su posición, de 0 (izquierda o arriba) a 1. Úsalo con v-model.',
      },
    ],
    notes:
      'Arrastra la barra o enfócala con Tab y usa las flechas, RePág/AvPág, Inicio y Fin. A la izquierda se ve el cauce ordinario del Tajo; a la derecha, la ortofoto y la mancha de la crecida (con dos puntos, para ver el recorte de los marcadores). En el compositor, si no le pasas listas, compara todas las capas activas con el mapa base.',
    composer: {
      label: 'Cortinilla (GBMapSwipe)',
      component: GBMapSwipe,
      omitProps: ['leftLayers', 'rightLayers', ...SWIPE_DEMO_KEYS],
    },
    component: SwipeDemo,
    bindings: (values, log) => ({
      'onUpdate:modelValue': (value) => {
        values.modelValue = value
        log('update:modelValue', value)
      },
    }),
  },
  {
    id: 'minimap',
    name: 'GBMapMinimap',
    category: 'controls',
    description:
      'Mapa de situación: un mapa pequeño, con menos zoom, que sigue la vista y la enseña como un recuadro. Un clic centra ahí el mapa y arrastrar el recuadro lo mueve; enfocado, las flechas lo mueven y + y − cambian el zoom. Es una segunda instancia del mismo motor, con la capa base del mapa o una propia, y se puede plegar.',
    propsSchema: MINIMAP_SCHEMA,
    // Con el alto por defecto, el minimapa taparía media vista.
    stageHeight: 440,
    staticProps: { widget: markRaw(GBMapMinimap) },
    toSnippet: mapWidgetSnippet('GBMapMinimap', MINIMAP_SCHEMA),
    events: [
      {
        name: 'update:collapsed',
        payload: 'boolean',
        description:
          'Se plegó (true) o se desplegó (false) con su botón. Úsalo con v-model:collapsed.',
      },
    ],
    notes:
      'Arrastra el recuadro, haz clic fuera de él o enfoca el minimapa con Tab y usa las flechas y + / −. Cambia el motor de la demo: el minimapa se recrea con el nuevo. Con MapLibre girado (Ctrl + arrastre), el recuadro gira con la vista.',
    composer: {
      label: 'Mapa de situación (GBMapMinimap)',
      component: GBMapMinimap,
      omitProps: ['position', 'offset', 'mapLibrary'],
    },
    component: MapWidgetDemo,
    bindings: (values, log) => ({
      'onUpdate:collapsed': (value) => {
        values.collapsed = value
        log('update:collapsed', value)
      },
    }),
  },
  {
    id: 'export',
    name: 'GBMapExport',
    category: 'controls',
    description:
      'Botón que descarga la vista del mapa como PNG: las capas y los gráficos tal como se ven, con la leyenda de "layers", una escala gráfica, la atribución de las capas y un título opcional. Funciona con los dos motores; en Leaflet, que no pinta en un único canvas, recompone la vista a partir de sus teselas, sus SVG y sus marcadores.',
    propsSchema: EXPORT_SCHEMA,
    // Alto para ver la leyenda, el botón y la miniatura de la última imagen sin que se tapen.
    stageHeight: 460,
    toSnippet: mapWidgetSnippet('GBMapExport', EXPORT_SCHEMA),
    events: [
      {
        name: 'exported',
        payload: 'Blob',
        description: 'La imagen se generó y se descargó: llega el PNG.',
      },
      {
        name: 'export-error',
        payload: 'unknown',
        description:
          'No se pudo generar: sin mapa todavía, o una capa de otro origen sin CORS que el navegador no deja leer.',
      },
    ],
    notes:
      'La última imagen exportada sale en miniatura abajo a la izquierda (clic para abrirla). Expone exportImage() para obtener el PNG sin descargarlo. Las capas de otro origen tienen que servirse con CORS: en Leaflet, las que no lo tienen no salen en la imagen; en MapLibre ni siquiera se ven.',
    composer: {
      label: 'Exportar imagen (GBMapExport)',
      component: GBMapExport,
      omitProps: ['mapLibrary'],
    },
    component: ExportDemo,
    bindings: (_values, log) => ({
      onExported: (image) => log('exported', image),
      'onExport-error': (error) => log('export-error', error),
    }),
  },
  {
    id: 'elevation-profile',
    name: 'GBMapElevationProfile',
    category: 'controls',
    description:
      'Perfil de elevación a lo largo de una línea que se dibuja en el mapa (o que da el proyecto), con las alturas de una función del proyecto. Franja abajo con la longitud, las alturas mínima y máxima, los desniveles y una gráfica propia en SVG que, al recorrerla, marca el punto en el mapa. El slot chart la sustituye (p. ej. por GBChart).',
    propsSchema: ELEVATION_SCHEMA,
    stageHeight: 460,
    toSnippet: (values) =>
      buildSnippet(
        'GBMapElevationProfile',
        ELEVATION_SCHEMA.filter((field) => !ELEVATION_DEMO_KEYS.includes(field.key)),
        values,
      ),
    events: [
      {
        name: 'update:line',
        payload: '[number, number][] | null',
        description: 'Se dibujó otra línea o se cerró el perfil (null). Úsalo con v-model:line.',
      },
      {
        name: 'profile-changed',
        payload: 'ElevationProfile | null',
        description:
          'Llegó el perfil ({ points, stats }) o se quitó la línea (null). En el log, solo stats.',
      },
      {
        name: 'profile-error',
        payload: 'unknown',
        description: 'La función de alturas falló (o devolvió otro número de alturas).',
      },
    ],
    notes:
      'Sale con una línea de la meseta a Peñalara. Pulsa el botón de la montaña y haz clic en el mapa para dibujar otra (doble clic o Intro para terminar, Esc para cancelar, Retroceso para quitar el último vértice). Pasa el ratón por el perfil, o enfócalo con Tab y usa las flechas, para marcar el punto en el mapa. Las alturas son sintéticas y tardan un poco, como un servicio real.',
    composer: {
      label: 'Perfil de elevación (GBMapElevationProfile)',
      component: GBMapElevationProfile,
      omitProps: ['position', 'offset', 'line', ...ELEVATION_DEMO_KEYS],
      staticProps: () => ({ elevation: createDemoElevation(() => false) }),
    },
    component: ElevationProfileDemo,
    bindings: (values, log) => ({
      'onUpdate:line': (value) => {
        values.line = value
        log('update:line', value)
      },
      'onProfile-changed': (profile) =>
        log('profile-changed', (profile as { stats?: unknown } | null)?.stats ?? null),
      'onProfile-error': (error) => log('profile-error', String(error)),
    }),
  },
  {
    id: 'gb-chart',
    name: 'GBChart',
    category: 'charts',
    description:
      'Gráfica cartesiana genérica con el mismo API para ECharts y Chart.js: de 1 a 4 ejes Y, paneles apilados con el eje X compartido, umbrales e intervalos como anotaciones, línea "ahora", tooltip, leyenda y zoom. Colores, textos y formatos salen de los tokens y del idioma activo.',
    propsSchema: [
      CHART_LIBRARY_FIELD,
      { key: 'now', label: 'Línea "ahora"', type: 'boolean', default: true },
      ...CHART_INTERACTION_FIELDS,
      {
        key: 'height',
        label: 'Alto (px)',
        type: 'number',
        default: 360,
        min: 200,
        max: 700,
        step: 20,
      },
      CHART_THEME_FIELD,
      ...CHART_SERIES_FIELDS,
    ],
    events: CHART_EVENTS,
    toProps: chartToProps,
    toSnippet: chartToSnippet,
    notes:
      'Cambia el número de ejes Y (1–4) y el nombre, el color y el eje de cada serie: el código de ejemplo se actualiza con los `series` e `yAxes` resultantes. El intervalo sombreado y el umbral son `annotations`.',
    component: GBChart,
    bindings: chartBindings,
  },
  {
    id: 'gb-hydrograph-chart',
    name: 'GBHydrographChart',
    category: 'charts',
    description:
      'Hidrograma: precipitación arriba (barras, eje invertido) y caudal abajo, con el eje temporal compartido. En el panel del caudal admite caudal de entrada y de salida (mismo eje), volumen (hm³) y nivel (m o msnm), cada uno con su eje. Observado sólido, previsto discontinuo con una línea "ahora", varias fuentes de previsión (Harmonie, EPS) con bandas de percentiles, y umbrales de aviso por variable.',
    propsSchema: [
      CHART_LIBRARY_FIELD,
      {
        key: 'magnitude',
        label: 'Magnitud',
        type: 'select',
        options: ['flow', 'level'],
        default: 'flow',
        description: 'Unidad y título por defecto: caudal (m³/s) o nivel (m).',
      },
      {
        key: 'precipitationLayout',
        label: 'Precipitación',
        type: 'select',
        options: ['panel', 'overlay'],
        default: 'panel',
        description:
          '"panel": en su propio panel encima del caudal (alineados); "overlay": superpuesta al caudal, con su eje a la derecha.',
      },
      {
        key: 'precipitationInverted',
        label: 'Lluvia colgando desde arriba',
        type: 'boolean',
        default: true,
        description:
          'Eje de precipitación invertido. Desactívalo para que las barras crezcan desde abajo.',
      },
      {
        key: 'precipitationWeight',
        label: 'Alto del panel de lluvia',
        type: 'number',
        default: 0.35,
        min: 0.1,
        max: 0.9,
        step: 0.05,
      },
      ...CHART_INTERACTION_FIELDS,
      {
        key: 'height',
        label: 'Alto (px)',
        type: 'number',
        default: 440,
        min: 260,
        max: 800,
        step: 20,
      },
      CHART_THEME_FIELD,
      ...HYDROGRAPH_VARIABLE_FIELDS,
      ...HYDROGRAPH_SERIES_FIELDS,
      ...HYDROGRAPH_DOC_FIELDS,
    ],
    events: HYDROGRAPH_EVENTS,
    types: [
      HYDRO_VARIABLE_DOC,
      HYDRO_OBSERVED_DOC,
      HYDRO_FORECAST_DOC,
      HYDRO_LINE_STYLE_DOC,
      HYDRO_BAND_STYLE_DOC,
      HYDRO_THRESHOLD_DOC,
      HYDROGRAPH_TOOLBAR_DOC,
    ],
    toProps: hydrographToProps,
    toSnippet: hydrographToSnippet,
    notes:
      'Datos sintéticos de un episodio de crecida: 48 h observadas y 72 h de previsión (Harmonie determinista; EPS con mediana y percentiles). Desde el formulario se cambian el nombre y el estilo (color, grosor y trazo) de cada serie: `name`/`style` de cada observado y `name`/`style`/`bandStyle` de cada previsión. Cualquier otra serie o eje se retoca con `seriesOverrides` y `yAxisOverrides`.',
    component: GBHydrographChart,
    bindings: (values, log) => ({
      ...chartBindings(values, log),
      'onUpdate:visibleForecasts': (ids: unknown) => log('update:visibleForecasts', ids),
      'onUpdate:bands': (bands: unknown) => log('update:bands', bands),
      onThresholdFocus: (threshold: unknown) => log('threshold-focus', threshold),
    }),
  },
  {
    id: 'gb-precipitation-chart',
    name: 'GBPrecipitationChart',
    category: 'charts',
    description:
      'Precipitación observada y prevista en intensidad (mm/h) o mm por intervalo, con el acumulado de cada serie que lo pida en el eje derecho. Cada serie dice cómo llegan sus valores (input) y la gráfica los convierte; el acumulado de la previsión continúa el observado. Tooltip con solo la fecha y valores en la leyenda, con los acumulados en su propia línea.',
    propsSchema: PRECIPITATION_SCHEMA,
    events: [
      ...CHART_EVENTS,
      {
        name: 'update:showCumulative',
        payload: 'boolean',
        description:
          'El botón de la barra mostró u ocultó los acumulados (v-model:show-cumulative).',
      },
      {
        name: 'toolbar-change / toolbar-action',
        payload: '{ id, value? }',
        description: 'Elementos propios de la barra (aquí, el selector de modelo).',
      },
    ],
    types: [
      PRECIPITATION_SERIES_DOC,
      PRECIPITATION_CUMULATIVE_DOC,
      HYDRO_LINE_STYLE_DOC,
      CHART_GRADIENT_DOC,
      PRECIPITATION_THRESHOLD_DOC,
      PRECIPITATION_TOOLBAR_DOC,
    ],
    examples: precipitationExamples,
    toProps: (values) => ({
      chartLibrary: values.chartLibrary,
      rate: values.rate,
      interval: values.interval ? Number(values.interval) : undefined,
      showCumulative: values.showCumulative,
      tooltip: values.tooltip === 'time' ? 'time' : values.tooltip !== 'false',
      legend: values.legend,
      legendValues: values.legendValues,
      zoom: values.zoom,
      height: values.height,
      theme: values.theme || undefined,
      series: precipitationSeries(values),
      toolbar: providerToolbar(values),
      thresholds: values.withThresholds ? DEMO_PRECIPITATION_THRESHOLDS : undefined,
      now: EXAMPLE_NOW,
    }),
    toSnippet: precipitationSnippet,
    notes:
      'Datos sintéticos: dos observados (P. TR en mm/h cada 10 min y P. Areal en mm por hora) y dos previsiones a la vez (WRF horaria a 3 días y ECMWF cada 3 h a 7 días), en columnas. Elige las previsiones desde la barra, pasa el eje a mm por intervalo (rate) y activa o quita acumulados: cada previsión continúa el acumulado observado.',
    component: GBPrecipitationChart,
    bindings: (values, log) => ({
      ...chartBindings(values, log),
      'onUpdate:showCumulative': (show: unknown) => {
        values.showCumulative = show
        log('update:showCumulative', show)
      },
      onToolbarChange: (event: unknown) => {
        const { id, value } = event as { id: string; value: unknown }
        if (id === 'forecasts') applyForecastSelection(values, value as string[])
        log('toolbar-change', event)
      },
    }),
  },
  buildLayerEntry({
    id: 'layer-geojson',
    name: 'Capa GeoJSON',
    description:
      'Carga una colección de features GeoJSON ya resuelta (o una URL desde la que descargarla) como capa vectorial: puntos, líneas y polígonos con estilo por feature. Es la única capa cuyos datos pueden ser 100% locales (sin red).',
    layerOptionsSchema: [
      {
        key: 'data',
        type: 'GeoJsonFeatureCollection | string',
        required: true,
        description: 'Colección de features ya resuelta, o una URL desde la que cargarla.',
      },
      {
        key: 'style',
        type: '(feature) => Record<string, unknown>',
        description:
          'Obsoleto: usa `LayerConfig.style` (campo «Estilo» de arriba), que se aplica igual en los dos motores. Estilo por feature con las opciones de Leaflet; MapLibre lo ignora.',
      },
      {
        key: 'pointToLayer',
        type: '(feature, latlng) => unknown',
        description:
          'Obsoleto: usa `LayerConfig.style.point`. Fábrica de la capa de los puntos (solo Leaflet).',
      },
      {
        key: 'onEachFeature',
        type: '(feature, layer) => void',
        description: 'Hook por feature (p. ej. para enlazar popups o listeners), solo Leaflet.',
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: 'La capa terminó de cargar.',
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: 'Fallo al cargar la capa.',
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description:
          'GeoJSON nunca detecta capacidades especiales (siempre `isTemporal/isEditable/hasFilters/hasSearch: false`).',
      },
      {
        name: 'feature-selected',
        payload: 'FeatureSelectedEvent',
        description: 'El usuario hizo click en un feature. Siempre activo en capas GeoJSON.',
      },
    ],
    center: [40.4168, -3.7038],
    zoom: 13,
    exampleId: 'demo-geojson-madrid',
    style: MADRID_STYLE,
    notes:
      'Datos 100% locales (un punto, una línea y un polígono cerca de Madrid): funciona sin red, ideal para pruebas. Haz click en cualquiera de los tres features para ver `feature-selected`.',
  }),
  buildLayerEntry({
    id: 'layer-topojson',
    name: 'Capa TopoJSON',
    description:
      'Como GeoJSON, pero con la topología (arcos de frontera compartidos entre features vecinos) codificada de forma más compacta. Se convierte a GeoJSON en el cliente con la dependencia opcional `topojson-client` antes de renderizarse — por eso reutiliza exactamente el mismo pipeline que una capa GeoJSON normal.',
    layerOptionsSchema: [
      {
        key: 'data',
        type: 'TopoJSONTopology | string',
        required: true,
        description: 'Topología ya resuelta, o una URL desde la que cargarla.',
      },
      {
        key: 'object',
        type: 'string | string[]',
        description:
          "Qué objeto(s) de `topology.objects` convertir a features (p. ej. 'land'). Si se omite, se convierten todos.",
      },
      {
        key: 'style',
        type: '(feature) => Record<string, unknown>',
        description:
          'Obsoleto: usa `LayerConfig.style` (campo «Estilo» de arriba), que se aplica igual en los dos motores. Estilo por feature con las opciones de Leaflet; MapLibre lo ignora.',
      },
      {
        key: 'pointToLayer',
        type: '(feature, latlng) => unknown',
        description: 'Fábrica de la capa para features de tipo punto (solo Leaflet).',
      },
      {
        key: 'onEachFeature',
        type: '(feature, layer) => void',
        description: 'Hook por feature, solo Leaflet.',
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: 'La capa terminó de cargar (incluye la conversión a GeoJSON).',
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: 'Fallo al cargar la topología, o al convertirla (p. ej. `object` no existe).',
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: 'TopoJSON nunca detecta capacidades especiales (mismo motivo que GeoJSON).',
      },
      {
        name: 'feature-selected',
        payload: 'FeatureSelectedEvent',
        description: 'El usuario hizo click en un feature. Siempre activo, igual que en GeoJSON.',
      },
    ],
    center: [20, 0],
    zoom: 1,
    exampleId: 'demo-topojson-land',
    style: LAND_STYLE,
    notes:
      'Topología pública de `world-atlas` (vía CDN de jsdelivr): las masas de tierra del mundo (`object: "land"`), sin fronteras entre países. Depende de un CDN de terceros — si está caído, verás `layer-error`. Requiere las dependencias opcionales `topojson-client` (y, si tu proyecto usa esta librería como paquete, `@types/topojson-specification` solo si quieres tipar `TopoJSONTopology` con la especificación real).',
  }),
  buildLayerEntry({
    id: 'layer-kml',
    name: 'Capa KML',
    description:
      'Keyhole Markup Language (formato de Google Earth/Maps): igual que GeoJSON, pero en XML. Se convierte a GeoJSON en el cliente con la dependencia opcional `@tmcw/togeojson` (y `fflate` si es un `.kmz`, un `.kml` comprimido en zip) antes de renderizarse.',
    layerOptionsSchema: [
      {
        key: 'data',
        type: 'string',
        required: true,
        description: 'URL de un `.kml`/`.kmz`, o contenido KML/XML ya cargado como texto.',
      },
      {
        key: 'style',
        type: '(feature) => Record<string, unknown>',
        description:
          'Obsoleto: usa `LayerConfig.style` (campo «Estilo» de arriba), que se aplica igual en los dos motores. Estilo por feature con las opciones de Leaflet; MapLibre lo ignora.',
      },
      {
        key: 'pointToLayer',
        type: '(feature, latlng) => unknown',
        description: 'Fábrica de la capa para features de tipo punto (solo Leaflet).',
      },
      {
        key: 'onEachFeature',
        type: '(feature, layer) => void',
        description: 'Hook por feature, solo Leaflet.',
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: 'La capa terminó de cargar (incluye el parseo del XML y la conversión).',
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: 'Fallo al cargar/descomprimir/parsear el KML.',
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: 'KML nunca detecta capacidades especiales (mismo motivo que GeoJSON).',
      },
      {
        name: 'feature-selected',
        payload: 'FeatureSelectedEvent',
        description: 'El usuario hizo click en un feature. Siempre activo, igual que en GeoJSON.',
      },
    ],
    center: [40.4168, -3.7038],
    zoom: 13,
    exampleId: 'demo-kml-madrid',
    style: MADRID_STYLE,
    notes:
      'Datos 100% locales (contenido KML como texto, sin fetch): mismo punto y polígono que el ejemplo GeoJSON, para comparar. Para un `.kmz` (zip) se necesita además la dependencia opcional `fflate`.',
  }),
  buildLayerEntry({
    id: 'layer-mvt',
    name: 'Capa MVT',
    description:
      'Mapbox Vector Tiles: geometría vectorial real (clicable, como GeoJSON/WFS) pero servida por teselas protobuf según el viewport/zoom, en vez de todo de golpe — pensado para datasets grandes. En Leaflet se apoya en la dependencia opcional `leaflet.vectorgrid`; en MapLibre usa su soporte nativo de fuentes `vector` (es, literalmente, el formato para el que se diseñó MapLibre).',
    layerOptionsSchema: [
      {
        key: 'url',
        type: 'string',
        required: true,
        description: "Plantilla de URL de teselas, p. ej. 'https://.../{z}/{x}/{y}.pbf'.",
      },
      {
        key: 'sourceLayer',
        type: 'string',
        required: true,
        description:
          'Nombre de la sub-capa dentro de la tesela a renderizar (una tesela MVT suele empaquetar varias, p. ej. "water", "roads"...).',
      },
      { key: 'attribution', type: 'string', description: 'Atribución de este proveedor.' },
      {
        key: 'minZoom',
        type: 'number',
        description: 'Zoom mínimo al que el proveedor sirve teselas.',
      },
      {
        key: 'maxZoom',
        type: 'number',
        description: 'Zoom máximo al que el proveedor sirve teselas.',
      },
      {
        key: 'style',
        type: '(properties, zoom) => Record<string, unknown>',
        description:
          'Obsoleto: usa `LayerConfig.style` (campo «Estilo» de arriba). Estilo por feature con las opciones de Leaflet (`leaflet.vectorgrid`); MapLibre lo ignora.',
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: 'La capa terminó de cargar.',
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: 'Fallo al cargar la capa.',
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: 'MVT nunca detecta capacidades especiales (mismo motivo que GeoJSON).',
      },
      {
        name: 'feature-selected',
        payload: 'FeatureSelectedEvent',
        description:
          'El usuario hizo click en un feature. En Leaflet solo trae `properties` (sin geometría): `leaflet.vectorgrid` no la expone en el evento de click.',
      },
    ],
    center: [20, 0],
    zoom: 1,
    exampleId: 'demo-mvt-countries',
    style: COUNTRIES_STYLE,
    notes:
      'El propio dataset de demostración de MapLibre GL JS (países del mundo), servido como MVT en vez de como un único GeoJSON: mismo tipo de datos que el ejemplo TopoJSON, pero pedido por teselas. `sourceLayer: "countries"` es una de las tres sub-capas que trae ese dataset (las otras son "geolines" y "centroids"). Depende de un servidor de terceros — si está caído, verás `layer-error` en vez de que se rompa el playground.',
  }),
  buildLayerEntry({
    id: 'layer-tiles',
    name: 'Capa de teselas (Tiles)',
    description:
      'Superpone una capa ráster de teselas (XYZ) adicional sobre el basemap, con su propia opacidad — p. ej. una capa de relieve o de un servidor propio, distinta del basemap. Es la capa más simple: no tiene features individuales, solo imágenes.',
    layerOptionsSchema: [
      {
        key: 'url',
        type: 'string',
        required: true,
        description: "Plantilla de URL, p. ej. 'https://tile.opentopomap.org/{z}/{x}/{y}.png'.",
      },
      {
        key: 'attribution',
        type: 'string',
        description: 'Atribución de este proveedor de teselas.',
      },
      {
        key: 'maxZoom',
        type: 'number',
        description: 'Zoom máximo al que el proveedor sirve teselas.',
      },
      {
        key: 'minZoom',
        type: 'number',
        description: 'Zoom mínimo al que el proveedor sirve teselas.',
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: 'La capa terminó de cargar.',
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: 'Fallo al cargar la capa.',
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: 'Tiles nunca detecta capacidades especiales.',
      },
    ],
    center: [42.6, 1.0],
    zoom: 8,
    exampleId: 'demo-tiles-opentopo',
    style: RASTER_ADJUSTMENTS,
    notes:
      'OpenTopoMap (relieve/topográfico) superpuesto con opacidad 0.85 sobre el basemap de OpenStreetMap, centrado en los Pirineos para que se note el relieve. No admite click en features (es una imagen, no datos vectoriales): no emite `feature-selected`.',
  }),
  buildLayerEntry({
    id: 'layer-wmts',
    name: 'Capa WMTS',
    description:
      'Web Map Tile Service: como WMS, el servidor devuelve la capa ya renderizada (sin datos vectoriales), pero como teselas pre-generadas y fijas en vez de una imagen a medida por petición — más barato de servir para el proveedor. Admite tanto endpoints RESTful (una plantilla de teselas) como KVP (`layer`/`tileMatrixSet`/`format`, con los que se construye la petición `GetTile`); `buildWmtsTileUrl` detecta cuál es cuál a partir de `url`.',
    layerOptionsSchema: [
      {
        key: 'url',
        type: 'string',
        required: true,
        description:
          'Endpoint base del servicio WMTS (estilo KVP), o una plantilla de teselas ya resuelta (estilo RESTful, con {z}/{x}/{y} o {TileMatrix}/{TileRow}/{TileCol}).',
      },
      {
        key: 'layer',
        type: 'string',
        description: 'Nombre de la capa en el servidor. Solo aplica al estilo KVP.',
      },
      { key: 'style', type: 'string', description: "Nombre del estilo. @default 'default'" },
      {
        key: 'tileMatrixSet',
        type: 'string',
        description: "Identificador del TileMatrixSet. @default 'EPSG:3857'",
      },
      { key: 'format', type: 'string', description: "@default 'image/png'" },
      {
        key: 'version',
        type: 'string',
        description: "Versión del protocolo WMTS. @default '1.0.0'",
      },
      { key: 'attribution', type: 'string', description: 'Atribución de este proveedor.' },
      {
        key: 'maxZoom',
        type: 'number',
        description: 'Zoom máximo al que el proveedor sirve teselas.',
      },
      {
        key: 'minZoom',
        type: 'number',
        description: 'Zoom mínimo al que el proveedor sirve teselas.',
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: 'La capa terminó de cargar.',
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: 'Fallo al cargar la capa.',
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: 'WMTS nunca detecta capacidades especiales (comparte detección con Tiles).',
      },
    ],
    center: [40.2, -3.7],
    zoom: 6,
    exampleId: 'demo-wmts-ign-mtn',
    style: RASTER_ADJUSTMENTS,
    notes:
      'WMTS público del IGN español (Mapa Topográfico Nacional), estilo KVP: `url` es solo el endpoint base, y `buildWmtsTileUrl` construye la petición `GetTile` con `layer: "MTN"`, `tileMatrixSet: "GoogleMapsCompatible"` y `format: "image/jpeg"`. Como toda imagen ráster, no admite click en features: no emite `feature-selected`. Depende de un servidor de terceros — si está caído, verás `layer-error` en vez de que se rompa el playground.',
  }),
  buildLayerEntry({
    id: 'layer-cog',
    name: 'Capa COG',
    description:
      'Cloud Optimized GeoTIFF: un GeoTIFF teselado internamente (con overviews) para que el cliente pida solo los bytes que necesita por HTTP Range, sin servidor de teselas intermedio — solo un fichero en un storage cualquiera (S3, GCS, un servidor estático...). En Leaflet se apoya en `georaster` + `georaster-layer-for-leaflet`; en MapLibre, en el protocolo `cog://` de `@geomatico/maplibre-cog-protocol` (que exige que el COG esté en EPSG:3857: no reproyecta).',
    layerOptionsSchema: [
      {
        key: 'url',
        type: 'string',
        required: true,
        description: 'URL del GeoTIFF (idealmente Cloud Optimized, en EPSG:3857).',
      },
      {
        key: 'colorScale',
        type: 'string',
        description:
          "Para GeoTIFFs de una sola banda: `{ min, max, colors?, breaks? }`. `colors` es una lista de `#rrggbb` o el nombre de una rampa (`'seq'`, `'div'`, `'precipitacion'`, `'temperatura'`, `'elevacion'`); con `breaks`, clases de color fijo en vez de una rampa continua (ver `createColorScale` en `src/map/layers/cog.ts`).",
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: 'La capa terminó de cargar.',
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: 'Fallo al cargar la capa (p. ej. si el COG no está en EPSG:3857 en MapLibre).',
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: 'COG nunca detecta capacidades especiales (comparte detección con Tiles).',
      },
    ],
    center: [41.656278, 0.501394],
    zoom: 15,
    exampleId: 'demo-cog-kriging',
    style: RASTER_ADJUSTMENTS,
    jsonOption: {
      key: 'colorScale',
      label: 'colorScale (JSON)',
      docType: 'COGColorScale',
      description:
        "Rampa continua entre min y max, con colores #rrggbb o una rampa con nombre ('seq', 'div', 'precipitacion', 'temperatura', 'elevacion'); con breaks, una clase de color fijo por intervalo.",
    },
    notes:
      "El mismo COG de una sola banda (interpolación kriging) que usa la documentación oficial de `@geomatico/maplibre-cog-protocol` para su ejemplo de rampa de color, con `colorScale: { min: 1.7, max: 1.8, colors: 'temperatura' }` — los mismos límites que ese ejemplo. Prueba en el JSON otra rampa con nombre o clases discretas (`breaks: [1.73, 1.76]`): la leyenda sale de la misma escala, con los ajustes de `style.raster` aplicados. Como toda imagen ráster, no admite click en features: no emite `feature-selected`. Depende de un servidor de terceros — si está caído, verás `layer-error` en vez de que se rompa el playground.",
  }),
  buildLayerEntry({
    id: 'layer-vectorfield',
    name: 'Capa de campo de vectores',
    description:
      'Partículas que siguen un campo de vectores (viento, corrientes): cada una avanza con la velocidad del campo, deja una estela que se desvanece y vuelve a salir en otro sitio. Se calcula en el cliente con un canvas, igual en Leaflet y en MapLibre, sin dependencias.',
    layerOptionsSchema: [
      {
        key: 'data',
        type: 'string | VectorFieldGrid | VectorFieldRecord[] | VectorFieldImage',
        required: true,
        description:
          'URL de un JSON o los datos ya resueltos: una rejilla `{ bbox, width, height, u, v }` (filas desde el norte), los dos registros de grib2json (u y v) o un PNG codificado `{ image, bbox, u: [min, max], v: [min, max] }` (rojo = u, verde = v, transparente = sin dato).',
      },
      { key: 'attribution', type: 'string', description: 'Atribución de los datos.' },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: 'La capa terminó de cargar y las partículas empiezan a moverse.',
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description:
          'Fallo al cargar la capa: los datos no se pueden descargar o no son un campo de vectores, o `style.particles` no es válido.',
      },
    ],
    center: [41.4, -0.9],
    zoom: 7,
    exampleId: 'demo-vectorfield-wind',
    style: {
      particles: {
        color: {
          property: 'speed',
          interpolate: [
            [0, 'var(--gb-data-seq-200)'],
            [15, 'var(--gb-data-seq-700)'],
          ],
        },
        width: 1.5,
        density: 30,
        trail: 0.9,
        speed: 1,
      },
      animation: { speed: 1, paused: false },
    },
    notes:
      'Viento sintético (sin red): cierzo por el valle del Ebro y un remolino al sur. En `style.particles`, `color` puede depender de la velocidad (`property: "speed"`, en las unidades de los datos), `density` son partículas por cada 100 × 100 px, `trail` lo que queda de la estela en cada fotograma (de 0 a menos de 1) y `speed` multiplica el avance. Con movimiento reducido, `animations="off"` en GBMap, `animation.paused` o al exportar, se pintan unas estelas cortas quietas. La leyenda sale del color de las partículas.',
  }),
  buildLayerEntry({
    id: 'layer-frames',
    name: 'Capa de fotogramas',
    description:
      'Una secuencia de fotogramas ráster (radar, satélite) de la que se ve uno, con un fundido al pasar al siguiente. La capa es controlada: enseña `options.current`, y `GBMapTimeControls` lleva el índice, la reproducción y la velocidad con `v-model`. Cambiar de fotograma no recarga la capa: los cercanos ya están cargados.',
    layerOptionsSchema: [
      {
        key: 'frames',
        type: 'LayerFrame[]',
        required: true,
        description:
          'Los fotogramas, en orden: `{ time, url }` (teselas XYZ), `{ time, image, bbox }` (una imagen georreferenciada) o `{ time }` con `wms` (un WMS temporal, con `TIME` = `time`). Todos del mismo tipo.',
      },
      {
        key: 'current',
        type: 'number',
        required: true,
        description: 'Índice del fotograma que se ve. Cambiarlo no recarga la capa.',
      },
      {
        key: 'wms',
        type: "Omit<WMSOptions, 'time'>",
        description: 'El servicio de los fotogramas `{ time }`.',
      },
      { key: 'attribution', type: 'string', description: 'Atribución de los datos.' },
      { key: 'minZoom', type: 'number', description: '@default 0' },
      { key: 'maxZoom', type: 'number', description: '@default 19' },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: 'La capa terminó de cargar. No se repite al cambiar de fotograma.',
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description:
          'Fallo al cargar la capa: sin fotogramas, de tipos distintos, `current` fuera de la lista o `style.frames` no válido.',
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: "Siempre `'temporal'`, con el rango del primer al último fotograma.",
      },
    ],
    center: [41.75, -0.75],
    zoom: 7,
    exampleId: 'demo-frames-radar',
    component: FramesLayerDemo,
    style: {
      frames: { fade: 300, preload: 2 },
      raster: { brightness: 0, contrast: 0, saturation: 0, hueRotate: 0, resampling: 'linear' },
    },
    notes:
      'Radar sintético (sin red): una línea de tormentas que cruza el valle del Ebro en una hora, en 12 imágenes cada 10 minutos. Pulsa reproducir en los controles: cada paso cambia `options.current` y la capa funde el fotograma anterior con el siguiente (`style.frames.fade`, en ms), sin recargarse. `style.frames.preload` es cuántos fotogramas se tienen cargados a cada lado: la capa usa como mucho `2 × preload + 1` capas del motor y las reutiliza al avanzar. Con movimiento reducido, `animations="off"` en GBMap o al exportar, el cambio es inmediato. `style.raster` ajusta el color de todos los fotogramas.',
  }),
  buildLayerEntry({
    id: 'layer-wms',
    name: 'Capa WMS',
    description:
      'Web Map Service: el servidor devuelve la capa ya renderizada como imagen (el cliente no ve los datos vectoriales, solo píxeles). Útil para servir cartografía compleja sin que el navegador tenga que procesar los datos.',
    layerOptionsSchema: [
      { key: 'url', type: 'string', required: true, description: 'URL del servidor WMS.' },
      {
        key: 'layers',
        type: 'string',
        required: true,
        description: 'Nombre(s) de capa del servidor, separados por coma.',
      },
      { key: 'format', type: 'string', description: "@default 'image/png'" },
      { key: 'transparent', type: 'boolean', description: 'Fondo transparente en vez de opaco.' },
      {
        key: 'version',
        type: 'string',
        description: "Versión del protocolo WMS. @default '1.3.0'",
      },
      {
        key: 'time',
        type: 'string',
        description: "Instante para WMS temporales (p. ej. '2024-01-01' o un rango ISO).",
      },
      { key: 'style', type: 'string', description: 'Nombre del estilo SLD a aplicar.' },
      {
        key: 'sldBody',
        type: 'string',
        description:
          'Un SLD completo (XML) que se manda con cada GetMap y con la leyenda (`SLD_BODY`), en vez de un estilo guardado en el servidor.',
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: 'La capa terminó de cargar.',
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: 'Fallo al cargar la capa.',
      },
      {
        name: 'capability-detected',
        payload: "{ layerId, capability: 'temporal' }",
        description:
          "Se detecta 'temporal' si se indica `time`, o si `layers` contiene la palabra 'time'.",
      },
    ],
    center: [40.4168, -3.7038],
    zoom: 6,
    exampleId: 'demo-wms-osm',
    style: RASTER_ADJUSTMENTS,
    notes:
      "Servidor WMS público de demostración (terrestris.de) sirviendo el propio OpenStreetMap como imagen: visualmente parecido al basemap, pero servido como una capa WMS real independiente. Como toda imagen ráster, no admite click en features: no emite `feature-selected`. Depende de un servidor de terceros — si está caído, verás `layer-error` en vez de que se rompa el playground. ¿Servidor GeoServer? En vez de construir la URL/`layers` a mano, usa el helper `geoServerLayer({ url, workspace, layer, mode: 'wms' })` (ver categoría \"Capa WFS\" para el ejemplo con `mode: 'wfs'`).",
  }),
  buildLayerEntry({
    id: 'layer-wfs',
    name: 'Capa WFS',
    description:
      'Web Feature Service: al contrario que WMS, el servidor devuelve los datos vectoriales en bruto (GeoJSON), no una imagen — por eso admite edición, filtros y (si `editable`) selección de features, cosas que una imagen WMS no puede ofrecer.',
    layerOptionsSchema: [
      { key: 'url', type: 'string', required: true, description: 'URL del servidor WFS.' },
      { key: 'typeName', type: 'string', required: true, description: "'workspace:featuretype'." },
      { key: 'outputFormat', type: 'string', description: "@default 'application/json'" },
      { key: 'maxFeatures', type: 'number', description: 'Límite de features a pedir.' },
      {
        key: 'editable',
        type: 'boolean',
        description:
          'Si es `true`, la capa admite añadir/editar features (WFS-T) y activa el click en features (`feature-selected`).',
      },
      { key: 'cql_filter', type: 'string', description: 'Filtro CQL opcional.' },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: 'La capa terminó de cargar.',
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: 'Fallo al cargar la capa.',
      },
      {
        name: 'capability-detected',
        payload: "{ layerId, capability: 'editable' | 'filterable' | 'searchable' }",
        description:
          "'editable' si `options.editable`, 'filterable' si hay `cql_filter`, 'searchable' siempre (WFS admite búsqueda de features).",
      },
      {
        name: 'feature-selected',
        payload: 'FeatureSelectedEvent',
        description: 'Solo si `options.editable` es `true` (no es el caso de este ejemplo).',
      },
    ],
    center: [39.5, -98.35],
    zoom: 4,
    exampleId: 'demo-wfs-states',
    style: STATES_STYLE,
    notes:
      'Servidor GeoServer público de demostración (ahocevar.com): polígonos reales de los estados de EE. UU. (`topp:states`), limitado a 50 features. Este ejemplo concreto no pasa `editable: true`, así que no emite `feature-selected` (pruébalo en el "Compositor sobre mapa" añadiendo `editable: true` a la config si quieres verlo). Depende de un servidor de terceros — si está caído, verás `layer-error`. Si el servidor es GeoServer (como en este ejemplo), en vez de construir `url`/`typeName` a mano puedes usar el helper `geoServerLayer({ url, workspace, layer, mode: \'wfs\' })` — es justo como se construyó el ejemplo "GeoServer: topp:states" de las capas de ejemplo del compositor.',
  }),
  {
    id: 'gb-hydrograph-toolbar',
    name: 'GBHydrographChart: barra a medida',
    category: 'charts',
    description:
      'El hidrograma con la barra de un visor de embalses: simulación elegida, datos de la avenida, fuente de la lluvia, y sus acciones propias (previsiones, percentiles y enfocar umbral) más las descargas.',
    propsSchema: [
      {
        key: 'chartLibrary',
        label: 'Motor',
        type: 'select',
        options: ['echarts', 'chartjs'],
        default: 'echarts',
        description: 'La barra es la misma con los dos motores: es HTML de la librería.',
      },
      THEME_FIELD,
    ],
    events: [
      {
        name: 'toolbar-action',
        payload: '{ id, itemId? }',
        description: 'Botón propio pulsado u opción de un menú propio.',
      },
      {
        name: 'toolbar-change',
        payload: '{ id, value }',
        description: 'Valor nuevo de un selector propio (aquí, la lluvia).',
      },
      {
        name: 'update:visibleForecasts',
        payload: 'string[]',
        description: 'Selector de previsiones del hidrograma.',
      },
      { name: 'update:bands', payload: 'HydroBand[]', description: 'Botón de percentiles.' },
      {
        name: 'threshold-focus',
        payload: 'HydroThreshold | null',
        description: 'Enfocar umbral: el enfocado, o null al volver a todos.',
      },
    ],
    toProps: (values) =>
      Object.fromEntries(Object.entries(values).filter(([, value]) => value !== '')),
    toSnippet: () => hydrographToolbarExample.code,
    examples: [hydrographToolbarExample],
    notes:
      'Prueba: cambia de simulación (el chip), elige la lluvia (los datos de la avenida se recalculan), oculta una previsión (las demás no cambian de color), oculta los percentiles y pulsa "Enfocar umbral" varias veces. Todo se maneja con el teclado: Tab hasta un botón, ↓ abre los menús.',
    component: HydrographToolbarDemo,
    bindings: (_values, log) => ({
      onToolbarAction: (event) => log('toolbar-action', event),
      onToolbarChange: (event) => log('toolbar-change', event),
      'onUpdate:visibleForecasts': (ids) => log('update:visibleForecasts', ids),
      'onUpdate:bands': (bands) => log('update:bands', bands),
      onThresholdFocus: (threshold) => log('threshold-focus', threshold),
    }),
  },
  {
    id: 'gb-app-shell',
    name: 'GBAppShell',
    category: 'layout',
    description: {
      es: 'Layout de aplicación de mapa: barra corporativa, barra de iconos que abre el panel de cada sección (empuja el mapa) y panel de detalle que entra por la derecha. En móvil, la barra va abajo, las secciones salen de su menú y suben desde abajo. Usa los presets Móvil/Tableta/Escritorio para verlo.',
      en: "Map application layout: a corporate bar, an icon bar that opens each section's panel (pushing the map) and a detail panel that comes in from the right. On mobile, the bar goes to the bottom, and sections come from its menu and rise from the bottom. Use the Mobile/Tablet/Desktop presets to see it.",
    },
    propsSchema: [
      SECTIONS_FIELD,
      {
        key: 'activeSection',
        label: { es: 'Sección abierta (v-model)', en: 'Open section (v-model)' },
        type: 'select',
        options: [''],
        optionsFrom: sectionOptions,
        docType: 'string | null',
        default: '',
        description: {
          es: 'Vacío: panel cerrado. Pulsar otra sección cierra el panel y lo reabre con ella.',
          en: 'Empty: panel closed. Clicking another section closes the panel and reopens it with that one.',
        },
      },
      {
        key: 'detailOpen',
        label: { es: 'Detalle abierto (v-model)', en: 'Detail open (v-model)' },
        type: 'boolean',
        default: false,
        description: {
          es: 'También se abre al hacer clic en el mapa del ejemplo.',
          en: "It also opens when clicking the example's map.",
        },
      },
      {
        key: 'breakpoint',
        label: { es: 'Ancho para móvil (px)', en: 'Mobile width (px)' },
        type: 'number',
        default: 960,
        min: 320,
        max: 1600,
        step: 20,
        description: {
          es: 'Se mide sobre el propio layout, no sobre la ventana.',
          en: 'Measured on the layout itself, not on the window.',
        },
      },
      {
        key: 'railWidth',
        label: { es: 'Ancho de la barra de iconos', en: 'Icon bar width' },
        type: 'number',
        default: 56,
        min: 40,
        max: 120,
        step: 4,
      },
      {
        key: 'drawerWidth',
        label: { es: 'Ancho del panel lateral', en: 'Side panel width' },
        type: 'number',
        default: 320,
        min: 240,
        max: 480,
        step: 20,
      },
      {
        key: 'drawerMode',
        label: { es: 'Panel lateral', en: 'Side panel' },
        type: 'select',
        options: ['push', 'overlay'],
        docType: "'push' | 'overlay'",
        default: 'push',
        description: {
          es: 'push: empuja el mapa (se estrecha). overlay: entra encima y el mapa no se mueve.',
          en: 'push: pushes the map (it narrows). overlay: comes in on top and the map does not move.',
        },
      },
      {
        key: 'switchDelay',
        label: {
          es: 'Reapertura al cambiar de sección (ms)',
          en: 'Reopening when switching sections (ms)',
        },
        type: 'number',
        default: 280,
        min: 0,
        max: 1000,
        step: 20,
      },
      {
        key: 'detailCloseButton',
        label: { es: 'Botón de cerrar el detalle', en: 'Detail close button' },
        type: 'boolean',
        default: true,
      },
      {
        key: 'detailWidth',
        label: { es: 'Ancho del detalle (v-model)', en: 'Detail width (v-model)' },
        type: 'number',
        default: 0,
        min: 0,
        max: 1200,
        step: 20,
        docType: 'number | undefined',
        description: {
          es: '0 = sin prop: ocupa todo desde los menús. Con ancho, el mapa se ve a su izquierda.',
          en: '0 = no prop: fills everything from the menus. With a width, the map shows on its left.',
        },
      },
      {
        key: 'detailResizable',
        label: { es: 'Detalle redimensionable', en: 'Resizable detail' },
        type: 'boolean',
        default: false,
        description: {
          es: 'Asa en su borde izquierdo: arrastrar o flechas; doble clic o Inicio lo ocupa todo.',
          en: 'Handle on its left edge: drag or use the arrows; double-click or Home fills everything.',
        },
      },
      {
        key: 'detailMinWidth',
        label: { es: 'Ancho mínimo del detalle', en: 'Detail minimum width' },
        type: 'number',
        default: 320,
        min: 200,
        max: 600,
        step: 20,
      },
      {
        key: 'height',
        label: { es: 'Alto (CSS)', en: 'Height (CSS)' },
        type: 'string',
        default: '640px',
      },
      THEME_FIELD,
    ],
    events: [
      {
        name: 'update:activeSection',
        payload: 'string | null',
        description: {
          es: 'Se pulsó una sección (o se cerró el panel): para v-model:active-section.',
          en: 'A section was clicked (or the panel closed): for v-model:active-section.',
        },
      },
      {
        name: 'update:detailOpen',
        payload: 'boolean',
        description: {
          es: 'Se cerró el detalle (botón o Escape): para v-model:detail-open.',
          en: 'The detail closed (button or Escape): for v-model:detail-open.',
        },
      },
      {
        name: 'update:detailWidth',
        payload: 'number | undefined',
        description: {
          es: 'Se arrastró el asa del detalle (o undefined al ocuparlo todo): para v-model:detail-width.',
          en: 'The detail handle was dragged (or undefined when filling everything): for v-model:detail-width.',
        },
      },
    ],
    types: [APP_SECTION_DOC, ICON_VALUE_DOC],
    examples: [sectionsExample, manualLayoutExample],
    toProps: appShellToProps,
    toSnippet: appShellToSnippet,
    notes: {
      es: 'Las secciones, el buscador, el usuario y los paneles son contenidos de ejemplo (slots). Prueba: abrir una sección, pulsar otra (se cierra y se reabre), hacer clic en el mapa con el panel abierto, y cambiar al preset Móvil. Escape cierra lo que esté encima.',
      en: 'The sections, search box, user and panels are sample content (slots). Try: opening a section, clicking another one (it closes and reopens), clicking the map with the panel open, and switching to the Mobile preset. Escape closes whatever is on top.',
    },
    component: AppShellDemo,
    bindings: (values, log) => ({
      'onUpdate:activeSection': (section) => {
        values.activeSection = section ?? ''
        log('update:activeSection', section)
      },
      'onUpdate:detailOpen': (open) => {
        values.detailOpen = open
        log('update:detailOpen', open)
      },
      'onUpdate:detailWidth': (width) => {
        values.detailWidth = width ?? 0
        log('update:detailWidth', width)
      },
    }),
  },
  ...layoutEntries,
  ...formsEntries,
  ...detailEntries,
]

export function getEntry(id: string): RegistryEntry | undefined {
  return registry.find((entry) => entry.id === id)
}
