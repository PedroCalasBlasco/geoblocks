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
import { tableEntries } from './registryTable'
import { chartEntries } from './registryCharts'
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
  label: { es: 'Tamaño del botón', en: 'Button size' },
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
  /** Nombre que se muestra en la barra lateral y en la cabecera. */
  title: LocalizedText
  description: LocalizedText
  layerOptionsSchema: LayerOptionField[]
  events: EventDoc[]
  center: [number, number]
  zoom: number
  exampleId: string
  notes: LocalizedText
  /**
   * Estilo de partida: se edita en vivo como JSON (`LayerConfig.style`). En las
   * capas ráster, sus ajustes (`raster`).
   */
  style?: LayerStyle
  /** Una opción de la capa (`LayerConfig.options`) que se edita en vivo como JSON. */
  jsonOption?: {
    key: string
    label: LocalizedText
    docType: string
    description: LocalizedText
  }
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
          label: { es: 'Estilo (JSON)', en: 'Style (JSON)' },
          type: 'json',
          default: params.style,
          docType: 'LayerStyle',
          description: {
            es: 'LayerConfig.style: igual en Leaflet y en MapLibre. Los colores admiten tokens del tema (var(--gb-data-cat-3)).',
            en: 'LayerConfig.style: the same on Leaflet and MapLibre. Colors accept theme tokens (var(--gb-data-cat-3)).',
          },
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
    title: params.title,
    category: 'layers',
    description: params.description,
    propsSchema: [
      {
        key: 'mapLibrary',
        label: { es: 'Motor de mapas', en: 'Map engine' },
        type: 'select',
        options: ['leaflet', 'maplibre'],
        default: 'leaflet',
        description: {
          es: 'El sistema de capas es el mismo para los dos motores.',
          en: 'The layer system is the same for both engines.',
        },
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
function timeControlFields(track: LocalizedText): PropField[] {
  return [
    {
      key: 'trackColor',
      label: { es: 'Color de la barra', en: 'Track color' },
      type: 'color',
      default: '',
      description: track,
    },
    {
      key: 'dateFormat',
      label: { es: 'Formato de la fecha', en: 'Date format' },
      type: 'select',
      options: ['dateMedium', 'date', 'dayMonth', 'weekday', 'monthYear'],
      default: 'dateMedium',
      docType: 'DateFormat',
      description: {
        es: "Un preset, opciones de Intl.DateTimeFormat o un patrón de date-fns: { pattern: 'EEE d MMM' }.",
        en: "A preset, Intl.DateTimeFormat options or a date-fns pattern: { pattern: 'EEE d MMM' }.",
      },
    },
    {
      key: 'timeFormat',
      label: { es: 'Formato de la hora', en: 'Time format' },
      type: 'select',
      options: ['time', 'datetime', 'datetimeShort'],
      default: 'time',
      docType: 'DateFormat | false',
      description: {
        es: 'Como el de la fecha. Para ocultar la hora, :time-format="false".',
        en: 'Like the date format. To hide the time, :time-format="false".',
      },
    },
    {
      key: 'limitsFormat',
      label: { es: 'Formato de los límites', en: 'Bounds format' },
      type: 'select',
      options: ['datetimeShort', 'datetime', 'dateMedium', 'date', 'dayMonth', 'time'],
      default: 'datetimeShort',
      docType: 'DateFormat',
      description: {
        es: 'El primer y el último instante, bajo la barra.',
        en: 'The first and last instants, below the bar.',
      },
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
  label: { es: 'Motor de gráficas', en: 'Chart engine' },
  type: 'select',
  options: ['echarts', 'chartjs'],
  default: 'echarts',
  description: {
    es: 'Mismos props con cualquier motor.',
    en: 'The same props with either engine.',
  },
}
const CHART_THEME_FIELD: PropField = {
  ...THEME_FIELD,
  description: {
    es: 'Vacío: hereda el tema global (provideTheme) o el de la página.',
    en: "Empty: inherits the global theme (provideTheme) or the page's.",
  },
}
const CHART_INTERACTION_FIELDS: PropField[] = [
  {
    key: 'tooltip',
    label: { es: 'Tooltip', en: 'Tooltip' },
    type: 'select',
    options: ['true', 'time', 'false'],
    default: 'true',
    docType: "boolean | 'time' | ChartTooltipConfig",
    description: {
      es: "true: fecha y valores; 'time': solo la fecha (p. ej. con los valores en la leyenda); false: sin tooltip.",
      en: "true: date and values; 'time': only the date (e.g. with the values in the legend); false: no tooltip.",
    },
  },
  {
    key: 'legend',
    label: { es: 'Posición de la leyenda', en: 'Legend position' },
    type: 'select',
    options: ['top', 'bottom', 'left', 'right'],
    default: 'top',
    description: { es: 'Para ocultarla, :legend="false".', en: 'To hide it, :legend="false".' },
  },
  {
    key: 'legendValues',
    label: { es: 'Valores en la leyenda', en: 'Values in the legend' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Muestra en la leyenda el valor de cada serie bajo el cursor. Desactiva el tooltip para verlos solo ahí.',
      en: "Shows each series' value under the cursor in the legend. Turn off the tooltip to see them only there.",
    },
  },
  {
    key: 'zoom',
    label: { es: 'Zoom', en: 'Zoom' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Rueda/pellizco para acercar; barra de zoom en ECharts.',
      en: 'Wheel/pinch to zoom; zoom bar in ECharts.',
    },
  },
  {
    key: 'toolbar',
    label: { es: 'Barra de herramientas', en: 'Toolbar' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Iconos para restablecer zoom (con zoom) y pantalla completa, y un menú "Descargar" con PNG, SVG y CSV. Admite elementos propios (toolbar.items): ver "GBHydrographChart: barra a medida". Sin ella, solo aparece "Restablecer zoom" si hay zoom. También desde fuera: exportImage(), exportData() y toggleFullscreen().',
      en: 'Icons to reset the zoom (with zoom) and for fullscreen, and a "Download" menu with PNG, SVG and CSV. It accepts custom items (toolbar.items): see "GBHydrographChart: custom toolbar". Without it, only "Reset zoom" shows when zoomed. Also from outside: exportImage(), exportData() and toggleFullscreen().',
    },
  },
  {
    key: 'fileName',
    label: { es: 'Nombre de los archivos', en: 'File name' },
    type: 'string',
    default: '',
    description: {
      es: 'Sin extensión. Vacío: "grafica".',
      en: 'Without extension. Empty: "grafica" ("chart" in English).',
    },
  },
  {
    key: 'patterns',
    label: { es: 'Tramas (daltonismo)', en: 'Patterns (color blindness)' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Una trama distinta en cada relleno (barras, áreas, bandas), además del color, también en la leyenda y en las imágenes exportadas.',
      en: 'A different pattern in each fill (bars, areas, bands), on top of the color, also in the legend and in exported images.',
    },
  },
  {
    key: 'dataTable',
    label: { es: 'Tabla para lectores de pantalla', en: 'Table for screen readers' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Tabla oculta con todos los datos. Con el foco en la gráfica, las flechas recorren los valores (prueba con Tab y →).',
      en: 'Hidden table with all the data. With the focus on the chart, the arrow keys walk through the values (try Tab and →).',
    },
  },
  {
    key: 'ariaLabel',
    label: { es: 'Nombre accesible', en: 'Accessible name' },
    type: 'string',
    default: '',
    description: {
      es: 'Vacío: se genera ("Gráfica de líneas y barras: Caudal, Nivel, Lluvia").',
      en: 'Empty: it is generated ("Line and bar chart: Flow, Level, Rain").',
    },
  },
  {
    key: 'description',
    label: { es: 'Descripción accesible', en: 'Accessible description' },
    type: 'string',
    default: '',
    description: {
      es: 'Vacío: se genera con el rango del eje X, mínimos y máximos y umbrales.',
      en: 'Empty: it is generated with the X axis range, minimums and maximums and thresholds.',
    },
  },
  { key: 'animation', label: { es: 'Animación', en: 'Animation' }, type: 'boolean', default: true },
]
const CHART_EVENTS: EventDoc[] = [
  {
    name: 'point-click',
    payload: '{ seriesId, x, y }',
    description: {
      es: 'Click sobre un punto, barra o banda.',
      en: 'Click on a point, bar or band.',
    },
  },
  {
    name: 'x-click',
    payload: '{ x }',
    description: {
      es: 'Click sobre el área de la gráfica: el instante bajo el cursor (p. ej. para enlazar con GBMapTimeControls).',
      en: 'Click on the chart area: the instant under the cursor (e.g. to link with GBMapTimeControls).',
    },
  },
  {
    name: 'time-select',
    payload: '{ time }',
    description: {
      es: 'Click en un eje temporal: el instante elegido. También emite update:currentTime (v-model:current-time); aquí mueve la línea del instante actual.',
      en: 'Click on a time axis: the chosen instant. It also emits update:currentTime (v-model:current-time); here it moves the current instant line.',
    },
  },
  {
    name: 'range-change',
    payload: '{ start, end }',
    description: {
      es: 'El rango visible cambió por zoom.',
      en: 'The visible range changed by zooming.',
    },
  },
  {
    name: 'ready',
    payload: '{ library, instance }',
    description: { es: 'El motor terminó de dibujar.', en: 'The engine finished drawing.' },
  },
]
/** Los de GBChart más los propios del hidrograma (sus acciones de la barra y sus v-model). */
const HYDROGRAPH_EVENTS: EventDoc[] = [
  ...CHART_EVENTS,
  {
    name: 'update:currentTime',
    payload: 'Date',
    description: {
      es: 'Instante elegido en el eje de tiempo (v-model:current-time).',
      en: 'Instant chosen on the time axis (v-model:current-time).',
    },
  },
  {
    name: 'update:visibleForecasts',
    payload: 'string[]',
    description: {
      es: 'El selector de previsiones cambió las visibles (v-model:visible-forecasts).',
      en: 'The forecast selector changed the visible ones (v-model:visible-forecasts).',
    },
  },
  {
    name: 'update:bands',
    payload: 'HydroBand[]',
    description: {
      es: 'El botón de percentiles los mostró u ocultó (v-model:bands).',
      en: 'The percentiles button showed or hid them (v-model:bands).',
    },
  },
  {
    name: 'threshold-focus',
    payload: 'HydroThreshold | null',
    description: {
      es: '"Enfocar umbral": el umbral enfocado, o null al volver a todos.',
      en: '"Focus threshold": the focused threshold, or null when going back to all.',
    },
  },
  {
    name: 'toolbar-action / toolbar-change',
    payload: '{ id, value? }',
    description: {
      es: 'Elementos propios del proyecto en la barra (toolbar.items), como en GBChart.',
      en: "The project's own items in the toolbar (toolbar.items), as in GBChart.",
    },
  },
]
/** Props de GBPrecipitationChart que no se editan en el formulario: solo se documentan. */
const PRECIPITATION_DOC_FIELDS: PropField[] = (
  [
    [
      'series',
      'PrecipitationSeries[]',
      '',
      {
        es: 'Series observadas y previstas, cada una con su input, estilo y acumulado.',
        en: 'Observed and forecast series, each with its input, style and accumulation.',
      },
    ],
    [
      'thresholds',
      'PrecipitationThreshold[]',
      '',
      { es: 'Umbrales de intensidad o de acumulado.', en: 'Intensity or accumulation thresholds.' },
    ],
    [
      'now',
      'Date | boolean',
      'true',
      {
        es: 'Línea "ahora" entre lo observado y lo previsto.',
        en: '"Now" line between observed and forecast.',
      },
    ],
    [
      'xAxis',
      "Omit<ChartXAxisConfig, 'type'>",
      '',
      {
        es: 'Eje de tiempo: título, formato y límites.',
        en: 'Time axis: title, format and bounds.',
      },
    ],
    [
      'annotations',
      'ChartAnnotations',
      '',
      {
        es: 'Anotaciones extra (las de Y, en el eje de intensidad).',
        en: 'Extra annotations (the Y ones, on the intensity axis).',
      },
    ],
    [
      'seriesOverrides',
      'Record<string, Partial<ChartSeries>>',
      '',
      {
        es: "Retoques por id: 'precipitation-<id>' y 'cumulative-<id>'.",
        en: "Tweaks by id: 'precipitation-<id>' and 'cumulative-<id>'.",
      },
    ],
    [
      'yAxisOverrides',
      'Record<string, Partial<ChartYAxis>>',
      '',
      {
        es: "Retoques de los ejes 'rate' y 'cumulative'.",
        en: "Tweaks of the 'rate' and 'cumulative' axes.",
      },
    ],
    [
      'currentTime',
      'Date | null',
      '',
      {
        es: 'Instante seleccionado (v-model:current-time).',
        en: 'Selected instant (v-model:current-time).',
      },
    ],
    [
      'syncGroup',
      'string',
      '',
      {
        es: 'Sincroniza cursor y zoom con otras gráficas (p. ej. el hidrograma).',
        en: 'Syncs cursor and zoom with other charts (e.g. the hydrograph).',
      },
    ],
    ['fileName', 'string', '', { es: 'Nombre de las descargas.', en: 'Name of the downloads.' }],
    [
      'patterns',
      'boolean',
      'false',
      {
        es: 'Tramas en los rellenos (con ellas, sin degradado).',
        en: 'Patterns in the fills (with them, no gradient).',
      },
    ],
    [
      'dataTable',
      'boolean',
      'true',
      { es: 'Tabla de datos accesible.', en: 'Accessible data table.' },
    ],
    [
      'ariaLabel / description',
      'string',
      '',
      { es: 'Nombre y descripción accesibles.', en: 'Accessible name and description.' },
    ],
    [
      'animation',
      'boolean',
      'true',
      { es: 'Animación al dibujar.', en: 'Animation when drawing.' },
    ],
    ['loading', 'boolean', 'false', { es: 'Estado de carga.', en: 'Loading state.' }],
    [
      'emptyText / error',
      'string',
      '',
      {
        es: 'Texto sin datos y mensaje de error.',
        en: 'Text when there is no data, and error message.',
      },
    ],
    [
      'nativeOptions',
      '(options, library) => unknown',
      '',
      {
        es: 'Vía de escape: opciones nativas del motor.',
        en: "Escape hatch: the engine's native options.",
      },
    ],
  ] as const
).map(([key, docType, defaultText, description]) => ({
  key,
  label: { es: key, en: key },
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
    label: { es: 'Eje izquierdo (rate)', en: 'Left axis (rate)' },
    type: 'select',
    options: ['intensity', 'depth'],
    default: 'intensity',
    description: {
      es: 'Intensidad en mm/h o mm por intervalo: cada serie se convierte desde su input.',
      en: 'Intensity in mm/h or mm per interval: each series is converted from its input.',
    },
  },
  {
    key: 'interval',
    label: { es: 'Intervalo común (interval, min)', en: 'Common interval (interval, min)' },
    type: 'select',
    options: ['', '10', '60', '180', '1440'],
    default: '',
    docType: 'number',
    description: {
      es: 'Δt del hietograma: las series más finas suman sus mm a él y todas sus columnas miden igual. Vacío: cada serie con su intervalo.',
      en: 'Hyetograph Δt: finer series add up their mm to it and all their columns have the same width. Empty: each series with its own interval.',
    },
  },
  {
    key: 'showCumulative',
    label: {
      es: 'Acumulados (v-model:show-cumulative)',
      en: 'Accumulations (v-model:show-cumulative)',
    },
    type: 'boolean',
    default: true,
    description: { es: 'También desde el botón de la barra.', en: 'Also from the toolbar button.' },
  },
  {
    key: 'tooltip',
    label: { es: 'Tooltip', en: 'Tooltip' },
    type: 'select',
    options: ['time', 'true', 'false'],
    default: 'time',
    docType: "boolean | 'time' | ChartTooltipConfig",
    description: {
      es: 'Por defecto solo la fecha: los valores van en la leyenda.',
      en: 'Only the date by default: the values go in the legend.',
    },
  },
  {
    key: 'legend',
    label: { es: 'Leyenda', en: 'Legend' },
    type: 'select',
    options: ['bottom', 'top', 'left', 'right'],
    default: 'bottom',
    docType: 'boolean | ChartLegendPosition | ChartLegendConfig',
  },
  {
    key: 'legendValues',
    label: { es: 'Valores en la leyenda', en: 'Values in the legend' },
    type: 'boolean',
    default: true,
  },
  { key: 'zoom', label: { es: 'Zoom', en: 'Zoom' }, type: 'boolean', default: false },
  {
    key: 'toolbar',
    label: { es: 'Barra de herramientas', en: 'Toolbar' },
    type: 'boolean',
    default: true,
    docType: 'boolean | PrecipitationToolbarConfig',
    description: {
      es: 'Descargas, pantalla completa, botón de acumulados y, en el ejemplo, el selector de modelo.',
      en: 'Downloads, fullscreen, the accumulations button and, in the example, the model selector.',
    },
  },
  {
    key: 'height',
    label: { es: 'Alto (px)', en: 'Height (px)' },
    type: 'number',
    default: 440,
    min: 260,
    max: 800,
    step: 20,
  },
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
  label: { es: 'Abrir el popup con', en: 'Open the popup on' },
  type: 'select',
  options: ['click', 'hover'],
  default: 'click',
  description: {
    es: 'Solo con el slot #popup (ver la demo «Popup de las capas»): click lo deja abierto para usar lo que tenga dentro; hover solo informa.',
    en: 'Only with the #popup slot (see the "Layer popup" demo): click keeps it open so its content can be used; hover only shows information.',
  },
}

const MAP_SCHEMA: PropField[] = [
  {
    key: 'mapLibrary',
    label: { es: 'Motor de mapas', en: 'Map engine' },
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: 'leaflet',
    description: {
      es: 'Leaflet y MapLibre GL JS son opcionales: el proyecto instala solo el que use.',
      en: 'Leaflet and MapLibre GL JS are optional: the project installs only the one it uses.',
    },
  },
  {
    key: 'center',
    label: { es: 'Centro (lat, lng)', en: 'Center (lat, lng)' },
    type: 'string',
    default: '40.4168, -3.7038',
    docType: '[number, number]',
    description: {
      es: 'Obligatoria. Centro inicial en [latitud, longitud] (WGS84). Con v-model:center se actualiza al hacer pan. Aquí se escribe "lat, lng".',
      en: 'Required. Initial center as [latitude, longitude] (WGS84). With v-model:center it updates on pan. Here it is written as "lat, lng".',
    },
  },
  {
    key: 'zoom',
    label: { es: 'Zoom', en: 'Zoom' },
    type: 'number',
    default: 6,
    min: 0,
    max: 18,
    step: 1,
    description: {
      es: 'Obligatoria. Nivel de zoom inicial; con v-model:zoom se actualiza.',
      en: 'Required. Initial zoom level; it updates with v-model:zoom.',
    },
  },
  {
    key: 'minZoom',
    label: { es: 'Zoom mínimo', en: 'Minimum zoom' },
    type: 'number',
    default: 0,
    min: 0,
    max: 18,
    step: 1,
  },
  {
    key: 'maxZoom',
    label: { es: 'Zoom máximo', en: 'Maximum zoom' },
    type: 'number',
    default: 19,
    min: 1,
    max: 22,
    step: 1,
  },
  {
    key: 'interactive',
    label: { es: 'Interactivo', en: 'Interactive' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Si se desactiva, el usuario no puede hacer pan/zoom/click (mapa de solo lectura).',
      en: 'When off, the user cannot pan, zoom or click (read-only map).',
    },
  },
  {
    key: 'zoomControl',
    label: { es: 'Control de zoom', en: 'Zoom control' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'attributionControl',
    label: { es: 'Control de atribución', en: 'Attribution control' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'animations',
    label: { es: 'Animaciones de las capas', en: 'Layer animations' },
    type: 'select',
    options: ['auto', 'off'],
    default: 'auto',
    docType: "'auto' | 'off'",
    description: {
      es: "Efectos animados de las capas (flujo de las líneas, pulso de los puntos). 'auto' los mueve salvo con movimiento reducido; 'off' los deja quietos. También se paran con la pestaña oculta o el mapa fuera de la vista.",
      en: "Animated layer effects (line flow, point pulse). 'auto' runs them except with reduced motion; 'off' keeps them still. They also stop while the tab is hidden or the map is out of view.",
    },
  },
  {
    key: 'pitch',
    label: { es: 'Inclinación 3D (pitch)', en: '3D tilt (pitch)' },
    type: 'number',
    default: 0,
    min: 0,
    max: 60,
    step: 5,
    description: {
      es: 'Solo con motor MapLibre; Leaflet es 2D y la ignora.',
      en: 'MapLibre engine only; Leaflet is 2D and ignores it.',
    },
  },
  {
    key: 'bearing',
    label: { es: 'Rotación (bearing)', en: 'Rotation (bearing)' },
    type: 'number',
    default: 0,
    min: 0,
    max: 360,
    step: 15,
    description: { es: 'Solo con motor MapLibre.', en: 'MapLibre engine only.' },
  },
  {
    key: 'basemap',
    label: { es: 'Basemap activo (v-model)', en: 'Active basemap (v-model)' },
    type: 'select',
    options: basemapExamples.map((basemap) => basemap.id),
    default: 'osm',
    description: {
      es: 'Id de uno de los `basemaps` (los de este ejemplo). Sin él, el primero. Para un selector visual, GBMapBasemapsSelector en el "Compositor sobre mapa".',
      en: 'Id of one of the `basemaps` (those of this example). Without it, the first one. For a visual selector, GBMapBasemapsSelector in the "Map composer".',
    },
  },
  {
    key: 'maplibreWorkerUrl',
    label: { es: 'URL del worker de MapLibre', en: 'MapLibre worker URL' },
    type: 'string',
    default: '',
    description: {
      es: "Solo con motor MapLibre. Sin ella, la de provideMaplibreWorker (este playground la provee en App.vue, como haría un proyecto con Vite: import url from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url').",
      en: "MapLibre engine only. Without it, the one from provideMaplibreWorker (this playground provides it in App.vue, as a Vite project would: import url from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url').",
    },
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
    label: { es: 'Motor de mapas (de la demo)', en: 'Map engine (demo)' },
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: 'leaflet',
    description: {
      es: 'No es una prop del botón: es el motor del GBMap de esta demo.',
      en: "Not a prop of the button: it is the engine of this demo's GBMap.",
    },
  },
  {
    key: 'zoom',
    label: { es: 'Zoom', en: 'Zoom' },
    type: 'number',
    default: 15,
    min: 1,
    max: 20,
    step: 1,
  },
  {
    key: 'order',
    label: { es: 'Orden', en: 'Order' },
    type: 'select',
    options: ['lat-lng', 'lng-lat'],
    default: 'lat-lng',
    description: {
      es: 'Qué campo va primero: la latitud ("lat-lng") o la longitud ("lng-lat").',
      en: 'Which field comes first: the latitude ("lat-lng") or the longitude ("lng-lat").',
    },
  },
  {
    key: 'navigation',
    label: { es: 'Navegación', en: 'Navigation' },
    type: 'select',
    options: ['flyTo', 'goTo'],
    default: 'flyTo',
    description: {
      es: '"flyTo" vuela con animación; "goTo" salta sin animar.',
      en: '"flyTo" flies with an animation; "goTo" jumps without one.',
    },
  },
  {
    key: 'flyDuration',
    label: { es: 'Duración del vuelo (ms)', en: 'Flight duration (ms)' },
    type: 'number',
    default: 1500,
    min: 300,
    max: 6000,
    step: 100,
    description: { es: 'Solo con "flyTo".', en: 'Only with "flyTo".' },
  },
  {
    key: 'showMarker',
    label: { es: 'Dejar marcador', en: 'Leave a marker' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'popup',
    label: { es: 'Popup del punto', en: 'Dot popup' },
    type: 'select',
    options: ['none', 'coordinates', 'address', 'both'],
    default: 'none',
    description: {
      es: 'Al pasar el ratón por encima del punto (o tocarlo): sus coordenadas, su dirección o las dos.',
      en: 'When hovering over the dot (or tapping it): its coordinates, its address or both.',
    },
  },
  {
    key: 'geocoderSource',
    label: { es: 'Dirección (de la demo)', en: 'Address (demo)' },
    type: 'select',
    options: DEMO_GEOCODER_SOURCES,
    default: 'simulado',
    description: {
      es: 'No es una prop del widget: es el geocodificador que recibe en `geocoder`. "simulado" responde sin red con el lugar conocido más cercano (Madrid, Toledo, Barcelona...) o sin dirección; "nominatim", el servidor público de verdad.',
      en: 'Not a prop of the widget: it is the geocoder it receives in `geocoder`. "simulado" answers without network with the nearest known place (Madrid, Toledo, Barcelona...) or with no address; "nominatim", the real public server.',
    },
  },
  {
    key: 'open',
    label: { es: 'Panel abierto (v-model:open)', en: 'Panel open (v-model:open)' },
    type: 'boolean',
    default: false,
  },
  {
    key: 'accentColor',
    label: { es: 'Color de acento', en: 'Accent color' },
    type: 'string',
    default: '',
    description: {
      es: 'Color concreto (no `var()`). Vacío: el color primario del tema.',
      en: "A concrete color (not `var()`). Empty: the theme's primary color.",
    },
  },
  {
    key: 'iconColor',
    label: { es: 'Color del icono', en: 'Icon color' },
    type: 'string',
    default: '',
    description: {
      es: 'Cualquier color CSS, también `var()`. Vacío: el del texto. Activo, el de acento.',
      en: 'Any CSS color, `var()` included. Empty: the text color. When active, the accent color.',
    },
  },
  MAP_BUTTON_SIZE_FIELD,
  {
    key: 'position',
    label: { es: 'Posición', en: 'Position' },
    type: 'select',
    options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    default: 'top-right',
  },
  {
    key: 'offset',
    label: { es: 'Offset (px)', en: 'Offset (px)' },
    type: 'number',
    default: 20,
    min: 0,
    max: 80,
    step: 4,
  },
  THEME_FIELD,
]

/** Props editables de GBMapReverseGeocode, más el motor y el geocodificador de la demo. */
const REVERSE_GEOCODE_SCHEMA: PropField[] = [
  {
    key: 'mapLibrary',
    label: { es: 'Motor de mapas (de la demo)', en: 'Map engine (demo)' },
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: 'leaflet',
    description: {
      es: 'No es una prop del botón: es el motor del GBMap de esta demo.',
      en: "Not a prop of the button: it is the engine of this demo's GBMap.",
    },
  },
  {
    key: 'zoom',
    label: { es: 'Zoom al ir al punto', en: 'Zoom when going to the point' },
    type: 'number',
    default: 17,
    min: 1,
    max: 20,
    step: 1,
    description: {
      es: 'Mínimo: si ya estás más cerca, se conserva.',
      en: 'Minimum: if you are already closer, it is kept.',
    },
  },
  {
    key: 'navigation',
    label: { es: 'Navegación', en: 'Navigation' },
    type: 'select',
    options: ['flyTo', 'goTo'],
    default: 'flyTo',
    description: {
      es: '"flyTo" vuela con animación; "goTo" salta sin animar.',
      en: '"flyTo" flies with an animation; "goTo" jumps without one.',
    },
  },
  {
    key: 'flyDuration',
    label: { es: 'Duración del vuelo (ms)', en: 'Flight duration (ms)' },
    type: 'number',
    default: 1500,
    min: 300,
    max: 6000,
    step: 100,
    description: { es: 'Solo con "flyTo".', en: 'Only with "flyTo".' },
  },
  {
    key: 'showMarker',
    label: { es: 'Dejar marcador', en: 'Leave a marker' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'popup',
    label: { es: 'Popup del punto', en: 'Dot popup' },
    type: 'select',
    options: ['none', 'coordinates', 'address', 'both'],
    default: 'none',
    description: {
      es: 'Al pasar el ratón por encima del punto (o tocarlo): sus coordenadas, su dirección o las dos.',
      en: 'When hovering over the dot (or tapping it): its coordinates, its address or both.',
    },
  },
  {
    key: 'geocoderSource',
    label: { es: 'Dirección (de la demo)', en: 'Address (demo)' },
    type: 'select',
    options: DEMO_GEOCODER_SOURCES,
    default: 'simulado',
    description: {
      es: 'No es una prop del widget: es el geocodificador que recibe en `geocoder`, para la tarjeta y el popup. "simulado" responde sin red con el lugar conocido más cercano (Madrid, Toledo, Barcelona...) o sin dirección; "nominatim", el servidor público de verdad.',
      en: 'Not a prop of the widget: it is the geocoder it receives in `geocoder`, for the card and the popup. "simulado" answers without network with the nearest known place (Madrid, Toledo, Barcelona...) or with no address; "nominatim", the real public server.',
    },
  },
  {
    key: 'active',
    label: { es: 'Modo activo (v-model:active)', en: 'Mode active (v-model:active)' },
    type: 'boolean',
    default: false,
  },
  {
    key: 'accentColor',
    label: { es: 'Color de acento', en: 'Accent color' },
    type: 'string',
    default: '',
    description: {
      es: 'Color concreto (no `var()`). Vacío: el color primario del tema.',
      en: "A concrete color (not `var()`). Empty: the theme's primary color.",
    },
  },
  {
    key: 'iconColor',
    label: { es: 'Color del icono', en: 'Icon color' },
    type: 'string',
    default: '',
    description: {
      es: 'Cualquier color CSS, también `var()`. Vacío: el del texto. Activo, el de acento.',
      en: 'Any CSS color, `var()` included. Empty: the text color. When active, the accent color.',
    },
  },
  MAP_BUTTON_SIZE_FIELD,
  {
    key: 'position',
    label: { es: 'Posición', en: 'Position' },
    type: 'select',
    options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    default: 'top-right',
  },
  {
    key: 'offset',
    label: { es: 'Offset (px)', en: 'Offset (px)' },
    type: 'number',
    default: 20,
    min: 0,
    max: 80,
    step: 4,
  },
  THEME_FIELD,
]

/** Props editables de GBMapAddressSearch, más el motor y el geocodificador de la demo. */
const ADDRESS_SEARCH_SCHEMA: PropField[] = [
  {
    key: 'mapLibrary',
    label: { es: 'Motor de mapas (de la demo)', en: 'Map engine (demo)' },
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: 'leaflet',
    description: {
      es: 'No es una prop del buscador: es el motor del GBMap de esta demo.',
      en: "Not a prop of the search box: it is the engine of this demo's GBMap.",
    },
  },
  {
    key: 'geocoderSource',
    label: { es: 'Geocodificador (de la demo)', en: 'Geocoder (demo)' },
    type: 'select',
    options: DEMO_GEOCODER_SOURCES,
    default: 'simulado',
    description: {
      es: 'No es una prop del widget: es el geocodificador que recibe en `geocoder`. "simulado" responde sin red con unos lugares de ejemplo (Madrid, Toledo, Aranjuez, Puerta del Sol, Museo del Prado, Río Tajo...) y permite autocompletar; "nominatim", el servidor público de verdad, que lo prohíbe.',
      en: 'Not a prop of the widget: it is the geocoder it receives in `geocoder`. "simulado" answers without network with some sample places (Madrid, Toledo, Aranjuez, Puerta del Sol, Museo del Prado, Río Tajo...) and allows autocomplete; "nominatim", the real public server, which forbids it.',
    },
  },
  {
    key: 'autocomplete',
    label: { es: 'Autocompletar', en: 'Autocomplete' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Buscar mientras se escribe. Con un geocodificador que lo prohíbe (Nominatim público) se ignora y se busca solo al enviar.',
      en: 'Search as you type. With a geocoder that forbids it (public Nominatim) it is ignored and it only searches on submit.',
    },
  },
  {
    key: 'maxResults',
    label: { es: 'Máximo de resultados', en: 'Maximum results' },
    type: 'number',
    default: 5,
    min: 1,
    max: 10,
    step: 1,
  },
  {
    key: 'countryCodes',
    label: { es: 'Países (sesgo)', en: 'Countries (bias)' },
    type: 'string',
    default: '',
    description: {
      es: 'Códigos ISO separados por comas (p. ej. "es,pt"). Vacío: todos.',
      en: 'Comma-separated ISO codes (e.g. "es,pt"). Empty: all of them.',
    },
  },
  {
    key: 'zoom',
    label: { es: 'Zoom', en: 'Zoom' },
    type: 'number',
    default: 17,
    min: 1,
    max: 20,
    step: 1,
    description: {
      es: 'Al ir a un lugar sin extensión, y máximo al encuadrar uno que la tiene.',
      en: 'When going to a place with no extent, and the maximum when framing one that has it.',
    },
  },
  {
    key: 'navigation',
    label: { es: 'Navegación', en: 'Navigation' },
    type: 'select',
    options: ['flyTo', 'goTo'],
    default: 'flyTo',
    description: {
      es: '"flyTo" vuela con animación; "goTo" salta sin animar.',
      en: '"flyTo" flies with an animation; "goTo" jumps without one.',
    },
  },
  {
    key: 'flyDuration',
    label: { es: 'Duración del vuelo (ms)', en: 'Flight duration (ms)' },
    type: 'number',
    default: 1500,
    min: 300,
    max: 6000,
    step: 100,
    description: { es: 'Solo con "flyTo".', en: 'Only with "flyTo".' },
  },
  {
    key: 'showMarker',
    label: { es: 'Dejar marcador', en: 'Leave a marker' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'popup',
    label: { es: 'Popup del punto', en: 'Dot popup' },
    type: 'select',
    options: ['none', 'coordinates', 'address', 'both'],
    default: 'none',
    description: {
      es: 'Al pasar el ratón por encima del marcador (o tocarlo): coordenadas, dirección o las dos.',
      en: 'When hovering over the marker (or tapping it): coordinates, address or both.',
    },
  },
  {
    key: 'open',
    label: { es: 'Panel abierto (v-model:open)', en: 'Panel open (v-model:open)' },
    type: 'boolean',
    default: false,
  },
  {
    key: 'accentColor',
    label: { es: 'Color de acento', en: 'Accent color' },
    type: 'string',
    default: '',
    description: {
      es: 'Color concreto (no `var()`). Vacío: el color primario del tema.',
      en: "A concrete color (not `var()`). Empty: the theme's primary color.",
    },
  },
  {
    key: 'iconColor',
    label: { es: 'Color del icono', en: 'Icon color' },
    type: 'string',
    default: '',
    description: {
      es: 'Cualquier color CSS, también `var()`. Vacío: el del texto. Activo, el de acento.',
      en: 'Any CSS color, `var()` included. Empty: the text color. When active, the accent color.',
    },
  },
  MAP_BUTTON_SIZE_FIELD,
  {
    key: 'position',
    label: { es: 'Posición', en: 'Position' },
    type: 'select',
    options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    default: 'top-left',
  },
  {
    key: 'offset',
    label: { es: 'Offset (px)', en: 'Offset (px)' },
    type: 'number',
    default: 20,
    min: 0,
    max: 80,
    step: 4,
  },
  THEME_FIELD,
]

/** Todas las herramientas de GBMapMeasure, en su orden por defecto. */
const MEASURE_TOOLS = ['line', 'polygon', 'rectangle', 'circle']

/** Props editables de GBMapMeasure, más el motor de la demo. */
const MEASURE_SCHEMA: PropField[] = [
  {
    key: 'mapLibrary',
    label: { es: 'Motor de mapas (de la demo)', en: 'Map engine (demo)' },
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: 'leaflet',
    description: {
      es: 'No es una prop de la barra: es el motor del GBMap de esta demo.',
      en: "Not a prop of the bar: it is the engine of this demo's GBMap.",
    },
  },
  {
    key: 'tool',
    label: { es: 'Herramienta (v-model:tool)', en: 'Tool (v-model:tool)' },
    type: 'select',
    options: ['', ...MEASURE_TOOLS],
    default: '',
    description: { es: 'Vacío: no se está midiendo.', en: 'Empty: not measuring.' },
  },
  {
    key: 'tools',
    label: { es: 'Herramientas visibles', en: 'Visible tools' },
    type: 'string',
    default: MEASURE_TOOLS.join(','),
    description: {
      es: 'Separadas por comas, en el orden en que se muestran.',
      en: 'Comma-separated, in the order they are shown.',
    },
  },
  {
    key: 'units',
    label: { es: 'Unidades', en: 'Units' },
    type: 'select',
    options: ['metric', 'imperial'],
    default: 'metric',
    description: {
      es: 'metric: m, km, m², ha, km². imperial: ft, mi, ft², ac, mi².',
      en: 'metric: m, km, m², ha, km². imperial: ft, mi, ft², ac, mi².',
    },
  },
  {
    key: 'multiple',
    label: { es: 'Conservar varias medidas', en: 'Keep several measurements' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Sin él, empezar una medida nueva borra la anterior.',
      en: 'Without it, starting a new measurement clears the previous one.',
    },
  },
  {
    key: 'accentColor',
    label: { es: 'Color de acento', en: 'Accent color' },
    type: 'string',
    default: '',
    description: {
      es: 'Color concreto (no `var()`) de las figuras y la herramienta activa.',
      en: 'A concrete color (not `var()`) for the shapes and the active tool.',
    },
  },
  {
    key: 'iconColor',
    label: { es: 'Color del icono', en: 'Icon color' },
    type: 'string',
    default: '',
    description: {
      es: 'Cualquier color CSS, también `var()`. Vacío: el del texto. Activa, el de acento.',
      en: 'Any CSS color, `var()` included. Empty: the text color. When active, the accent color.',
    },
  },
  MAP_BUTTON_SIZE_FIELD,
  {
    key: 'position',
    label: { es: 'Posición', en: 'Position' },
    type: 'select',
    options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    default: 'top-right',
  },
  {
    key: 'offset',
    label: { es: 'Offset (px)', en: 'Offset (px)' },
    type: 'number',
    default: 20,
    min: 0,
    max: 80,
    step: 4,
  },
  THEME_FIELD,
]

/** Campo del motor de mapas de las demos con `MapWidgetDemo`. */
function mapLibraryField(defaultLibrary: MapLibraryOption = 'leaflet'): PropField {
  return {
    key: 'mapLibrary',
    label: { es: 'Motor de mapas (de la demo)', en: 'Map engine (demo)' },
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: defaultLibrary,
    description: {
      es: 'No es una prop del widget: es el motor del GBMap de esta demo.',
      en: "Not a prop of the widget: it is the engine of this demo's GBMap.",
    },
  }
}

/** Color del icono, posición, offset y tema: comunes a los widgets sobre el mapa. */
function overlayFields(position: string): PropField[] {
  return [
    {
      key: 'iconColor',
      label: { es: 'Color del icono', en: 'Icon color' },
      type: 'string',
      default: '',
      description: {
        es: 'Cualquier color CSS, también `var()`. Vacío: el del texto.',
        en: 'Any CSS color, `var()` included. Empty: the text color.',
      },
    },
    {
      key: 'position',
      label: { es: 'Posición', en: 'Position' },
      type: 'select',
      options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
      default: position,
    },
    {
      key: 'offset',
      label: { es: 'Offset (px)', en: 'Offset (px)' },
      type: 'number',
      default: 20,
      min: 0,
      max: 80,
      step: 4,
    },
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
  {
    key: 'showZoom',
    label: { es: 'Botones + y −', en: '+ and − buttons' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'showHome',
    label: { es: 'Vista inicial', en: 'Home view' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'compass',
    label: { es: 'Brújula', en: 'Compass' },
    type: 'select',
    options: ['auto', 'always', 'never'],
    default: 'auto',
    description: {
      es: 'auto: solo si el mapa gira (MapLibre). always: también en Leaflet, siempre al norte.',
      en: 'auto: only if the map rotates (MapLibre). always: on Leaflet too, always pointing north.',
    },
  },
  {
    key: 'zoomStep',
    label: { es: 'Paso de zoom', en: 'Zoom step' },
    type: 'number',
    default: 1,
    min: 0.5,
    max: 3,
    step: 0.5,
  },
  {
    key: 'orientation',
    label: { es: 'Orientación', en: 'Orientation' },
    type: 'select',
    options: ['vertical', 'horizontal'],
    default: 'vertical',
  },
  {
    key: 'navigation',
    label: { es: 'Navegación', en: 'Navigation' },
    type: 'select',
    options: ['flyTo', 'goTo'],
    default: 'flyTo',
    description: {
      es: 'flyTo: anima (salvo con movimiento reducido). goTo: salta.',
      en: 'flyTo: animates (except with reduced motion). goTo: jumps.',
    },
  },
  {
    key: 'flyDuration',
    label: {
      es: 'Duración del vuelo a la vista inicial (ms)',
      en: 'Flight duration to the home view (ms)',
    },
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
    label: { es: 'Formato', en: 'Format' },
    type: 'select',
    options: ['dms', 'decimal', 'signed'],
    default: 'dms',
    description: {
      es: 'dms: 40° 25′ 0″ N. decimal: 40,41680° N. signed: 40,41680.',
      en: 'dms: 40° 25′ 0″ N. decimal: 40.41680° N. signed: 40.41680.',
    },
  },
  {
    key: 'showZoom',
    label: { es: 'Enseñar el zoom', en: 'Show the zoom' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'pinOnClick',
    label: { es: 'Fijar con un clic', en: 'Pin on click' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'showMarker',
    label: { es: 'Marcador en lo fijado', en: 'Marker on the pinned point' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'accentColor',
    label: { es: 'Color del marcador', en: 'Marker color' },
    type: 'string',
    default: '',
    description: {
      es: 'Color concreto (no `var()`): lo pinta el motor de mapas.',
      en: 'A concrete color (not `var()`): the map engine draws it.',
    },
  },
  ...overlayFields('bottom-left'),
]

/** Props editables de GBMapFullscreenButton, más el motor de la demo. */
const FULLSCREEN_BUTTON_SCHEMA: PropField[] = [
  mapLibraryField(),
  {
    key: 'windowFallback',
    label: {
      es: 'Ocupar la ventana si no hay pantalla completa',
      en: 'Fill the window without fullscreen',
    },
    type: 'boolean',
    default: true,
    description: {
      es: 'Para Safari en iPhone, que no pone elementos a pantalla completa.',
      en: 'For Safari on iPhone, which does not put elements in fullscreen.',
    },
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
    label: { es: 'Capas (JSON)', en: 'Layers (JSON)' },
    type: 'json',
    default: featureInfoLayerConfig,
    docType: 'FeatureInfoLayer[]',
    snippetVar: 'layers',
    description: {
      es: 'Las que abren la tarjeta, cada una con `title` (atributos entre llaves) y `fields`. La cuenca ("basins") no está: añádela, o pon null para que abran todas con todo automático.',
      en: 'The layers that open the card, each with `title` (attributes in braces) and `fields`. The basin ("basins") is not there: add it, or set null so all of them open with everything automatic.',
    },
  },
  {
    key: 'showLayerName',
    label: { es: 'Nombre de la capa', en: 'Layer name' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'showFooter',
    label: { es: 'Pie (slot actions)', en: 'Footer (actions slot)' },
    type: 'boolean',
    default: true,
    description: {
      es: 'En la demo, el slot `actions` lleva un botón «Centrar aquí».',
      en: 'In the demo, the `actions` slot holds a "Center here" button.',
    },
  },
  {
    key: 'highlight',
    label: { es: 'Marcar como seleccionado', en: 'Mark as selected' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'closeOnMapClick',
    label: { es: 'Cerrar con un clic en vacío', en: 'Close on a click on empty space' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'width',
    label: { es: 'Ancho (px)', en: 'Width (px)' },
    type: 'number',
    default: 300,
    min: 220,
    max: 480,
    step: 20,
  },
  ...overlayFields('top-right'),
]

/** Props editables de GBMapMinimap, más el motor de la demo. */
const MINIMAP_SCHEMA: PropField[] = [
  mapLibraryField(),
  {
    key: 'zoomOffset',
    label: { es: 'Niveles por debajo del mapa', en: 'Levels below the map' },
    type: 'number',
    default: 5,
    min: 1,
    max: 8,
    step: 1,
  },
  {
    key: 'width',
    label: { es: 'Ancho (px)', en: 'Width (px)' },
    type: 'number',
    default: 200,
    min: 120,
    max: 360,
    step: 20,
  },
  {
    key: 'height',
    label: { es: 'Alto (px)', en: 'Height (px)' },
    type: 'number',
    default: 150,
    min: 90,
    max: 300,
    step: 10,
  },
  { key: 'collapsed', label: { es: 'Plegado', en: 'Collapsed' }, type: 'boolean', default: false },
  {
    key: 'collapsible',
    label: { es: 'Botón para plegarlo', en: 'Collapse button' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'basemap',
    label: { es: 'Capa base propia (JSON)', en: 'Own basemap (JSON)' },
    type: 'json',
    default: {},
    docType: 'MapBaseLayer',
    description: {
      es: '{}: la del mapa. P. ej. { "tileLayer": "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png" }.',
      en: '{}: the map\'s. E.g. { "tileLayer": "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png" }.',
    },
  },
  {
    key: 'accentColor',
    label: { es: 'Color del recuadro', en: 'Box color' },
    type: 'string',
    default: '',
    description: {
      es: 'Color concreto (no `var()`): lo pinta el motor. Vacío: el primario del tema.',
      en: "A concrete color (not `var()`): the engine draws it. Empty: the theme's primary color.",
    },
  },
  MAP_BUTTON_SIZE_FIELD,
  ...overlayFields('bottom-right'),
]

/** Props editables de GBMapExport, más el motor de la demo. */
const EXPORT_SCHEMA: PropField[] = [
  mapLibraryField(),
  {
    key: 'title',
    label: { es: 'Título de la imagen', en: 'Image title' },
    type: 'string',
    default: 'Crecida del Tajo en Aranjuez',
    description: {
      es: 'Vacío: la imagen empieza en el mapa.',
      en: 'Empty: the image starts at the map.',
    },
  },
  {
    key: 'fileName',
    label: { es: 'Nombre del archivo', en: 'File name' },
    type: 'string',
    default: '',
    description: {
      es: 'Sin «.png». Vacío: «mapa» (o «map» en inglés).',
      en: 'Without ".png". Empty: "mapa" (or "map" in English).',
    },
  },
  { key: 'showLegend', label: { es: 'Leyenda', en: 'Legend' }, type: 'boolean', default: true },
  { key: 'showScale', label: { es: 'Escala', en: 'Scale' }, type: 'boolean', default: true },
  {
    key: 'showAttribution',
    label: { es: 'Atribución', en: 'Attribution' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'units',
    label: { es: 'Unidades de la escala', en: 'Scale units' },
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
    label: { es: 'Capas a la izquierda (arriba)', en: 'Layers on the left (top)' },
    type: 'json',
    default: SWIPE_LEFT_LAYERS,
    docType: 'string[]',
    description: {
      es: 'Ids de las capas del lado izquierdo (arriba, en horizontal). En la demo: "channel" (cauce ordinario).',
      en: 'Ids of the layers on the left side (top, when horizontal). In the demo: "channel" (normal channel).',
    },
  },
  {
    key: 'rightLayers',
    label: { es: 'Capas a la derecha (abajo)', en: 'Layers on the right (bottom)' },
    type: 'json',
    default: SWIPE_RIGHT_LAYERS,
    docType: 'string[]',
    description: {
      es: 'Ids del otro lado. En la demo: "flood-imagery" (ortofoto) y "flood" (mancha de inundación).',
      en: 'Ids of the other side. In the demo: "flood-imagery" (orthophoto) and "flood" (flooded area).',
    },
  },
  {
    key: 'modelValue',
    label: { es: 'Posición (v-model)', en: 'Position (v-model)' },
    type: 'number',
    default: 0.5,
    min: 0,
    max: 1,
    step: 0.05,
  },
  {
    key: 'orientation',
    label: { es: 'Orientación', en: 'Orientation' },
    type: 'select',
    default: 'vertical',
    options: ['vertical', 'horizontal'],
  },
  {
    key: 'leftLabel',
    label: { es: 'Etiqueta izquierda', en: 'Left label' },
    type: 'string',
    default: 'Antes',
  },
  {
    key: 'rightLabel',
    label: { es: 'Etiqueta derecha', en: 'Right label' },
    type: 'string',
    default: 'Después',
  },
  {
    key: 'iconColor',
    label: { es: 'Color del icono', en: 'Icon color' },
    type: 'string',
    default: '',
  },
  THEME_FIELD,
]

/** Campos de la demo de GBMapElevationProfile que no son props del widget (no salen en el código). */
const ELEVATION_DEMO_KEYS = ['mapLibrary', 'withChartSlot', 'failRequests']

/** Props editables de GBMapElevationProfile, más el motor y las opciones de la demo. */
const ELEVATION_SCHEMA: PropField[] = [
  mapLibraryField(),
  {
    key: 'withChartSlot',
    label: { es: 'Slot chart con GBChart (de la demo)', en: 'Chart slot with GBChart (demo)' },
    type: 'boolean',
    default: false,
    description: {
      es: 'Sustituye la gráfica propia por un `GBChart` en el slot `chart` (clic en la gráfica para marcar un punto).',
      en: 'Replaces the built-in chart with a `GBChart` in the `chart` slot (click the chart to mark a point).',
    },
  },
  {
    key: 'failRequests',
    label: {
      es: 'Que falle la función de alturas (de la demo)',
      en: 'Make the height function fail (demo)',
    },
    type: 'boolean',
    default: false,
  },
  {
    key: 'elevation',
    label: { es: 'elevation', en: 'elevation' },
    type: 'string',
    default: '',
    docType: 'ElevationProvider',
    description: {
      es: 'La función de alturas del proyecto: (points: [lng, lat][], signal) => Promise<(number | null)[]>. En la demo, un modelo sintético de la sierra.',
      en: "The project's height function: (points: [lng, lat][], signal) => Promise<(number | null)[]>. In the demo, a synthetic model of the mountains.",
    },
    docOnly: true,
  },
  {
    key: 'line',
    label: { es: 'Línea (v-model:line)', en: 'Line (v-model:line)' },
    type: 'json',
    default: ELEVATION_SAMPLE_LINE,
    docType: '[number, number][] | null',
    snippetVar: 'line',
    description: {
      es: '[lng, lat] de cada vértice, o null sin perfil. Dibuja otra con el botón.',
      en: '[lng, lat] of each vertex, or null with no profile. Draw another with the button.',
    },
  },
  {
    key: 'samples',
    label: { es: 'Puntos del perfil', en: 'Profile points' },
    type: 'number',
    default: 100,
    min: 10,
    max: 400,
    step: 10,
  },
  {
    key: 'units',
    label: { es: 'Unidades', en: 'Units' },
    type: 'select',
    default: 'metric',
    options: ['metric', 'imperial'],
  },
  {
    key: 'chartHeight',
    label: { es: 'Alto de la gráfica (px)', en: 'Chart height (px)' },
    type: 'number',
    default: 120,
    min: 80,
    max: 240,
    step: 10,
  },
  {
    key: 'accentColor',
    label: { es: 'Color de la línea y del perfil', en: 'Line and profile color' },
    type: 'string',
    default: '',
    description: {
      es: 'Color concreto (no `var()`): lo pinta el motor de mapas.',
      en: 'A concrete color (not `var()`): the map engine draws it.',
    },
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
    label: { es: 'Motor de mapas (de la demo)', en: 'Map engine (demo)' },
    type: 'select',
    options: ['leaflet', 'maplibre'],
    default: 'leaflet',
    description: {
      es: 'No es una prop del botón: es el motor del GBMap de esta demo.',
      en: "Not a prop of the button: it is the engine of this demo's GBMap.",
    },
  },
  {
    key: 'simulation',
    label: { es: 'Ubicación (de la demo)', en: 'Location (demo)' },
    type: 'select',
    options: LOCATE_SIMULATIONS,
    default: 'browser',
    description: {
      es: 'No es una prop del botón. "browser" usa la Geolocation API real; el resto pasan una función `locate` simulada: una posición fija ("madrid"), un paseo para probar el seguimiento ("moving"), una posición por wifi de 2,5 km de precisión ("wifi") o un error.',
      en: 'Not a prop of the button. "browser" uses the real Geolocation API; the rest pass a simulated `locate` function: a fixed position ("madrid"), a walk to try tracking ("moving"), a wifi position with 2.5 km accuracy ("wifi") or an error.',
    },
  },
  {
    key: 'zoom',
    label: { es: 'Zoom', en: 'Zoom' },
    type: 'number',
    default: 16,
    min: 1,
    max: 20,
    step: 1,
    description: {
      es: 'Zoom al que volar. Si el círculo de precisión no cabe, se aleja lo justo para encuadrarlo.',
      en: 'Zoom to fly to. If the accuracy circle does not fit, it zooms out just enough to frame it.',
    },
  },
  {
    key: 'navigation',
    label: { es: 'Navegación', en: 'Navigation' },
    type: 'select',
    options: ['flyTo', 'goTo'],
    default: 'flyTo',
    description: {
      es: '"flyTo" vuela con animación; "goTo" salta sin animar.',
      en: '"flyTo" flies with an animation; "goTo" jumps without one.',
    },
  },
  {
    key: 'flyDuration',
    label: { es: 'Duración del vuelo (ms)', en: 'Flight duration (ms)' },
    type: 'number',
    default: 1500,
    min: 300,
    max: 6000,
    step: 100,
    description: {
      es: 'Solo con "flyTo". Sin ella, los motores tardan 4-5 s en bajar al zoom de calle.',
      en: 'Only with "flyTo". Without it, the engines take 4-5 s to reach street zoom.',
    },
  },
  {
    key: 'follow',
    label: { es: 'Seguir la posición', en: 'Follow the position' },
    type: 'boolean',
    default: true,
    description: {
      es: 'Con él, el punto sigue tu posición mientras el botón está activo. Sin él, se queda donde se localizó.',
      en: 'With it, the dot follows your position while the button is active. Without it, it stays where you were located.',
    },
  },
  {
    key: 'following',
    label: { es: 'Siguiendo (v-model:following)', en: 'Following (v-model:following)' },
    type: 'boolean',
    default: false,
  },
  {
    key: 'showAccuracy',
    label: { es: 'Mostrar precisión', en: 'Show accuracy' },
    type: 'boolean',
    default: true,
  },
  {
    key: 'popup',
    label: { es: 'Popup del punto', en: 'Dot popup' },
    type: 'select',
    options: ['none', 'coordinates', 'address', 'both'],
    default: 'none',
    description: {
      es: 'Al pasar el ratón por encima del punto (o tocarlo): sus coordenadas, su dirección o las dos.',
      en: 'When hovering over the dot (or tapping it): its coordinates, its address or both.',
    },
  },
  {
    key: 'geocoderSource',
    label: { es: 'Dirección (de la demo)', en: 'Address (demo)' },
    type: 'select',
    options: DEMO_GEOCODER_SOURCES,
    default: 'simulado',
    description: {
      es: 'No es una prop del widget: es el geocodificador que recibe en `geocoder`. "simulado" responde sin red con el lugar conocido más cercano (Madrid, Toledo, Barcelona...) o sin dirección; "nominatim", el servidor público de verdad.',
      en: 'Not a prop of the widget: it is the geocoder it receives in `geocoder`. "simulado" answers without network with the nearest known place (Madrid, Toledo, Barcelona...) or with no address; "nominatim", the real public server.',
    },
  },
  {
    key: 'followInterval',
    label: { es: 'Intervalo de seguimiento (ms)', en: 'Tracking interval (ms)' },
    type: 'number',
    default: 5000,
    min: 1000,
    max: 30000,
    step: 1000,
    description: {
      es: 'Solo con una función `locate` propia (aquí, las simulaciones).',
      en: 'Only with a custom `locate` function (here, the simulations).',
    },
  },
  {
    key: 'timeout',
    label: { es: 'Tiempo máximo (ms)', en: 'Timeout (ms)' },
    type: 'number',
    default: 10000,
    min: 1000,
    max: 60000,
    step: 1000,
  },
  {
    key: 'highAccuracy',
    label: { es: 'Alta precisión (GPS)', en: 'High accuracy (GPS)' },
    type: 'boolean',
    default: true,
    description: {
      es: 'La primera posición es siempre la rápida del navegador; con esto se afina después en segundo plano.',
      en: "The first position is always the browser's quick one; with this it is refined afterwards in the background.",
    },
  },
  {
    key: 'accentColor',
    label: { es: 'Color de acento', en: 'Accent color' },
    type: 'string',
    default: '',
    description: {
      es: 'Color concreto (no `var()`). Vacío: el color primario del tema.',
      en: "A concrete color (not `var()`). Empty: the theme's primary color.",
    },
  },
  {
    key: 'iconColor',
    label: { es: 'Color del icono', en: 'Icon color' },
    type: 'string',
    default: '',
    description: {
      es: 'Cualquier color CSS, también `var()`. Vacío: el del texto. Activo, el de acento.',
      en: 'Any CSS color, `var()` included. Empty: the text color. When active, the accent color.',
    },
  },
  MAP_BUTTON_SIZE_FIELD,
  {
    key: 'position',
    label: { es: 'Posición', en: 'Position' },
    type: 'select',
    options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    default: 'bottom-right',
  },
  {
    key: 'offset',
    label: { es: 'Offset (px)', en: 'Offset (px)' },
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
    description: {
      es: 'Contenedor de mapa agnóstico del motor subyacente (Leaflet o MapLibre GL JS), con un basemap de OpenStreetMap por defecto (prop `basemaps`). Su slot por defecto aloja los widgets posicionados sobre el mapa; su prop `layers` carga capas dinámicas (GeoJSON, TopoJSON, KML, WMS, WFS, Tiles, WMTS, COG, MVT — ver la categoría "Layers" para el detalle de cada una, incluido el helper `geoServerLayer()` para servidores GeoServer).',
      en: 'Map container that does not depend on the underlying engine (Leaflet or MapLibre GL JS), with an OpenStreetMap basemap by default (prop `basemaps`). Its default slot holds the widgets placed over the map; its `layers` prop loads dynamic layers (GeoJSON, TopoJSON, KML, WMS, WFS, Tiles, WMTS, COG, MVT — see the "Layers" category for each one, including the `geoServerLayer()` helper for GeoServer servers).',
    },
    propsSchema: MAP_SCHEMA,
    events: [
      {
        name: 'map-ready',
        payload: 'L.Map | MapLibreMap',
        description: {
          es: 'El mapa terminó de inicializarse.',
          en: 'The map finished initializing.',
        },
      },
      {
        name: 'update:center',
        payload: '[number, number]',
        description: {
          es: 'El usuario hizo pan. Úsalo con v-model:center.',
          en: 'The user panned. Use it with v-model:center.',
        },
      },
      {
        name: 'update:zoom',
        payload: 'number',
        description: {
          es: 'El usuario cambió el zoom. Úsalo con v-model:zoom.',
          en: 'The user changed the zoom. Use it with v-model:zoom.',
        },
      },
      {
        name: 'update:pitch',
        payload: 'number',
        description: {
          es: 'El usuario cambió la inclinación 3D (solo MapLibre). Úsalo con v-model:pitch.',
          en: 'The user changed the 3D tilt (MapLibre only). Use it with v-model:pitch.',
        },
      },
      {
        name: 'update:bearing',
        payload: 'number',
        description: {
          es: 'El usuario rotó el mapa (solo MapLibre). Úsalo con v-model:bearing.',
          en: 'The user rotated the map (MapLibre only). Use it with v-model:bearing.',
        },
      },
      {
        name: 'update:basemap',
        payload: 'string',
        description: {
          es: 'El basemap activo cambió. Úsalo con v-model:basemap.',
          en: 'The active basemap changed. Use it with v-model:basemap.',
        },
      },
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: {
          es: 'Una capa de `layers` terminó de cargar (con éxito o con error).',
          en: 'A layer from `layers` finished loading (successfully or with an error).',
        },
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: {
          es: 'Fallo al cargar una capa de `layers`.',
          en: 'A layer from `layers` failed to load.',
        },
      },
      {
        name: 'capability-detected',
        payload: "{ layerId, capability: 'temporal' | 'editable' | 'filterable' | 'searchable' }",
        description: {
          es: 'Una capa cargada tiene una capacidad relevante para mostrar un widget específico.',
          en: 'A loaded layer has a capability that is relevant to show a specific widget.',
        },
      },
      {
        name: 'feature-selected',
        payload: 'FeatureSelectedEvent',
        description: {
          es: 'El usuario hizo click en un feature de una capa.',
          en: 'The user clicked a feature of a layer.',
        },
      },
      {
        name: 'feature-hovered',
        payload: 'FeatureSelectedEvent | null',
        description: {
          es: 'El puntero entró en un feature de una capa, o salió de todos (null). Solo cuando cambia.',
          en: 'The pointer entered a feature of a layer, or left all of them (null). Only when it changes.',
        },
      },
      {
        name: 'map-click',
        payload: '{ coordinates: [number, number] }',
        description: {
          es: 'Click en el mapa que no encontró ningún feature (si lo encuentra, se emite feature-selected en su lugar).',
          en: 'A click on the map that found no feature (if it finds one, feature-selected is emitted instead).',
        },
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
    notes: {
      es: 'Si la librería de mapas elegida no está instalada en el proyecto, GBMap muestra un mensaje de error en su lugar en vez de fallar en silencio. Aquí se precarga el ejemplo de capa GeoJSON (sin red); para probar WMS/WFS/Tiles usa el modo "Compositor sobre mapa", o mira la categoría "Layers" para la documentación completa de cada tipo. `basemaps` (lista de `{id, name, tileLayer?, style?, attribution?}`) se fija aquí como prop estática con los 5 basemaps reales de `basemapExamples` (no editable por no ser un tipo primitivo); elige uno en "Basemap activo" para alternar entre ellos, o usa el widget `GBMapBasemapsSelector` para un selector visual real (ver el modo "Compositor sobre mapa"). `maxBounds`/`bounds` (bboxes `[[latSur,lngOeste],[latNorte,lngEste]]`) tampoco son editables aquí, pero se pueden probar aparte. Haz pan/zoom en la vista previa para ver `update:center`/`update:zoom`, o click en el mapa: sobre la capa GeoJSON precargada verás `feature-selected`, en cualquier otro punto verás `map-click`.',
      en: 'If the chosen map library is not installed in the project, GBMap shows an error message in its place instead of failing silently. The GeoJSON layer example is preloaded here (no network); to try WMS/WFS/Tiles use the "Map composer" mode, or see the "Layers" category for the full docs of each type. `basemaps` (a list of `{id, name, tileLayer?, style?, attribution?}`) is set here as a static prop with the 5 real basemaps from `basemapExamples` (not editable, as it is not a primitive type); pick one in "Active basemap" to switch between them, or use the `GBMapBasemapsSelector` widget for a real visual selector (see the "Map composer" mode). `maxBounds`/`bounds` (bboxes `[[latSouth,lngWest],[latNorth,lngEast]]`) are not editable here either, but can be tried separately. Pan or zoom the preview to see `update:center`/`update:zoom`, or click the map: on the preloaded GeoJSON layer you get `feature-selected`, anywhere else `map-click`.',
    },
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
    title: { es: 'GBMap: terreno 3D', en: 'GBMap: 3D terrain' },
    category: 'mapping',
    description: {
      es: 'Terreno 3D (relieve real, vía `map.setTerrain`) a partir de un DEM, con la prop `terrain` de `GBMap`. Solo tiene efecto con `mapLibrary="maplibre"` (Leaflet es 2D y la ignora); combínalo con `pitch` para verlo en perspectiva.',
      en: '3D terrain (real relief, via `map.setTerrain`) from a DEM, with the `terrain` prop of `GBMap`. It only has an effect with `mapLibrary="maplibre"` (Leaflet is 2D and ignores it); combine it with `pitch` to see it in perspective.',
    },
    propsSchema: [
      {
        key: 'mapLibrary',
        label: { es: 'Motor de mapas', en: 'Map engine' },
        type: 'select',
        options: ['leaflet', 'maplibre'],
        default: 'maplibre',
        description: {
          es: 'Con "leaflet" no se ve ningún relieve: `terrain` no tiene efecto en ese motor.',
          en: 'With "leaflet" no relief is shown: `terrain` has no effect on that engine.',
        },
      },
      {
        key: 'zoom',
        label: { es: 'Zoom', en: 'Zoom' },
        type: 'number',
        default: 11,
        min: 8,
        max: 14,
        step: 1,
      },
      {
        key: 'pitch',
        label: { es: 'Inclinación 3D (pitch)', en: '3D tilt (pitch)' },
        type: 'number',
        default: 60,
        min: 0,
        max: 60,
        step: 5,
        description: {
          es: 'Con pitch=0 el relieve 3D no se aprecia: es solo una vista cenital.',
          en: 'With pitch=0 the 3D relief cannot be seen: it is just a top-down view.',
        },
      },
      {
        key: 'bearing',
        label: { es: 'Rotación (bearing)', en: 'Rotation (bearing)' },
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
        description: {
          es: 'El mapa terminó de inicializarse.',
          en: 'The map finished initializing.',
        },
      },
      {
        name: 'update:pitch',
        payload: 'number',
        description: {
          es: 'El usuario cambió la inclinación 3D. Úsalo con v-model:pitch.',
          en: 'The user changed the 3D tilt. Use it with v-model:pitch.',
        },
      },
      {
        name: 'update:bearing',
        payload: 'number',
        description: {
          es: 'El usuario rotó el mapa. Úsalo con v-model:bearing.',
          en: 'The user rotated the map. Use it with v-model:bearing.',
        },
      },
    ],
    staticProps: {
      center: [42.500454, 0.999756],
      terrain: {
        url: 'https://cdn.geomatico.es/pirineo_dem_cog_256.tif',
        exaggeration: 1.5,
      },
    },
    notes: {
      es: "DEM público (el mismo que usa la documentación oficial de `@geomatico/maplibre-cog-protocol` para su ejemplo de hillshading/terreno): un GeoTIFF de 333 MB, pero Cloud Optimized de verdad — el navegador solo pide, vía HTTP Range, las teselas que hacen falta para la vista actual, nunca el archivo completo. `url` no es una plantilla de teselas ({z}/{x}/{y}), así que GBMap la resuelve como GeoTIFF vía `cog://...#dem` (mismo protocolo que las capas de tipo `'cog'`). Centrado en el Pirineo (frontera España-Andorra-Francia) para que el relieve se note.",
      en: "Public DEM (the same one the official `@geomatico/maplibre-cog-protocol` docs use for their hillshading/terrain example): a 333 MB GeoTIFF, but truly Cloud Optimized — the browser only requests, via HTTP Range, the tiles the current view needs, never the whole file. `url` is not a tile template ({z}/{x}/{y}), so GBMap resolves it as a GeoTIFF via `cog://...#dem` (the same protocol as `'cog'` layers). Centered on the Pyrenees (Spain-Andorra-France border) so the relief stands out.",
    },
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
    description: {
      es: 'Control de reproducción de una línea de tiempo: play/pause, paso a paso y slider. Componente controlado y agnóstico de cualquier store: currentTimeIndex/isPlaying son v-model.',
      en: 'Playback control for a timeline: play/pause, step by step and slider. Controlled component, independent of any store: currentTimeIndex/isPlaying are v-model.',
    },
    propsSchema: [
      {
        key: 'currentTimeIndex',
        label: { es: 'Índice actual', en: 'Current index' },
        type: 'number',
        default: 0,
        min: 0,
        max: 11,
        step: 1,
      },
      {
        key: 'isPlaying',
        label: { es: 'Reproduciendo', en: 'Playing' },
        type: 'boolean',
        default: false,
      },
      {
        key: 'stepMs',
        label: { es: 'Intervalo (ms)', en: 'Interval (ms)' },
        type: 'number',
        default: 2000,
        min: 250,
        max: 10000,
        step: 250,
      },
      THEME_FIELD,
      {
        key: 'accentColor',
        label: { es: 'Color de acento', en: 'Accent color' },
        type: 'color',
        default: '#22c55e',
      },
      ...timeControlFields({
        es: 'La parte sin recorrer. Vacío: el color de borde del tema.',
        en: "The part not yet covered. Empty: the theme's border color.",
      }),
      {
        key: 'width',
        label: { es: 'Ancho (CSS, ej. 720px / 90%)', en: 'Width (CSS, e.g. 720px / 90%)' },
        type: 'string',
        default: '',
      },
    ],
    events: [
      {
        name: 'update:currentTimeIndex',
        payload: 'number',
        description: {
          es: 'Nuevo índice propuesto (slider, paso manual o avance automático).',
          en: 'New proposed index (slider, manual step or automatic playback).',
        },
      },
      {
        name: 'update:isPlaying',
        payload: 'boolean',
        description: { es: 'Nuevo estado de reproducción.', en: 'New playback state.' },
      },
      {
        name: 'time-changed',
        payload: 'Date',
        description: {
          es: 'El instante resuelto (timeline[currentTimeIndex]) cambió.',
          en: 'The resolved instant (timeline[currentTimeIndex]) changed.',
        },
      },
    ],
    staticProps: { timeline: buildDemoTimeline() },
    composer: {
      label: {
        es: 'Controles de tiempo (GBMapTimeControls)',
        en: 'Time controls (GBMapTimeControls)',
      },
    },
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
    description: {
      es: 'Selección de un rango de tiempo dentro de una línea temporal: dos manejadores sobre un slider doble y botones de ajuste fino ±1 para cada extremo. Sin reproducción automática.',
      en: 'Selection of a time range within a timeline: two handles on a dual slider and ±1 fine-tuning buttons for each end. No automatic playback.',
    },
    propsSchema: [
      THEME_FIELD,
      {
        key: 'accentColor',
        label: { es: 'Color de acento', en: 'Accent color' },
        type: 'color',
        default: '#f97316',
      },
      ...timeControlFields({
        es: 'La parte fuera del rango. Vacío: el color de borde del tema.',
        en: "The part outside the range. Empty: the theme's border color.",
      }),
      {
        key: 'width',
        label: { es: 'Ancho (CSS, ej. 720px / 90%)', en: 'Width (CSS, e.g. 720px / 90%)' },
        type: 'string',
        default: '',
      },
    ],
    events: [
      {
        name: 'update:currentRange',
        payload: '[number, number]',
        description: {
          es: 'Nuevo rango [inicio, fin] propuesto.',
          en: 'New proposed [start, end] range.',
        },
      },
      {
        name: 'range-changed',
        payload: '{ start: Date, end: Date }',
        description: {
          es: 'El par de instantes resuelto cambió.',
          en: 'The resolved pair of instants changed.',
        },
      },
    ],
    staticProps: { timeline: buildDemoTimeline(), currentRange: [2, 9] },
    composer: {
      label: {
        es: 'Controles de rango de tiempo (GBMapTimeRangeControls)',
        en: 'Time range controls (GBMapTimeRangeControls)',
      },
    },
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
    description: {
      es: 'Selector de intervalos horarios agrupados por día (por defecto: 3 días × bloques de 6h), coloreados según el nivel de severidad más alto entre los avisos que solapen con cada intervalo.',
      en: 'Selector of time intervals grouped by day (by default: 3 days × 6 h blocks), colored by the highest severity level among the alerts that overlap each interval.',
    },
    propsSchema: [
      {
        key: 'title',
        label: { es: 'Título', en: 'Title' },
        type: 'string',
        default: 'Avisos AEMET',
      },
      {
        key: 'subtitle',
        label: { es: 'Subtítulo', en: 'Subtitle' },
        type: 'string',
        default: 'Viento y lluvia',
      },
      {
        key: 'days',
        label: { es: 'Días', en: 'Days' },
        type: 'number',
        default: 3,
        min: 1,
        max: 5,
        step: 1,
      },
      THEME_FIELD,
      {
        key: 'accentColor',
        label: { es: 'Color de acento', en: 'Accent color' },
        type: 'color',
        default: '#2563eb',
      },
      {
        key: 'width',
        label: { es: 'Ancho (CSS, ej. 760px / 90%)', en: 'Width (CSS, e.g. 760px / 90%)' },
        type: 'string',
        default: '',
      },
    ],
    events: [
      {
        name: 'update:selectedIntervalStart',
        payload: 'Date',
        description: {
          es: 'Nuevo inicio de intervalo seleccionado.',
          en: 'New selected interval start.',
        },
      },
      {
        name: 'interval-changed',
        payload: '{ start: Date, end: Date, level: string | null }',
        description: {
          es: 'Se emite junto a update:selectedIntervalStart, con el intervalo resuelto.',
          en: 'Emitted along with update:selectedIntervalStart, with the resolved interval.',
        },
      },
    ],
    staticProps: { alerts: buildDemoAlerts(), selectedIntervalStart: null },
    notes: {
      es: 'La prop "alerts" no es editable en este playground; se usa un set de ejemplo fijo.',
      en: 'The "alerts" prop is not editable in this playground; a fixed sample set is used.',
    },
    composer: {
      label: {
        es: 'Intervalos por día (GBMapDayIntervalControls)',
        en: 'Intervals by day (GBMapDayIntervalControls)',
      },
    },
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
    description: {
      es: 'Selector de basemap: un recuadro con la miniatura del basemap activo que, al hacer click, despliega un menú con un recuadro por cada uno de los demás `basemaps`. Elegir uno cambia el basemap y cierra el menú. Pensado para usarse junto a las props `basemaps`/`basemap` de GBMap (mismo formato).',
      en: "Basemap selector: a tile with the thumbnail of the active basemap that, when clicked, opens a menu with a tile for each of the other `basemaps`. Picking one changes the basemap and closes the menu. Meant to be used with GBMap's `basemaps`/`basemap` props (same format).",
    },
    propsSchema: [
      {
        key: 'basemap',
        label: { es: 'Basemap activo (id)', en: 'Active basemap (id)' },
        type: 'string',
        default: 'osm',
        description: {
          es: 'Id de `basemaps`: "osm", "topo", "positron", "dark-matter" o "satellite".',
          en: 'Id from `basemaps`: "osm", "topo", "positron", "dark-matter" or "satellite".',
        },
      },
      {
        key: 'position',
        label: { es: 'Posición', en: 'Position' },
        type: 'select',
        options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
        default: 'bottom-right',
      },
      {
        key: 'offset',
        label: { es: 'Offset (px)', en: 'Offset (px)' },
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
        description: {
          es: 'El usuario eligió un basemap del menú. Úsalo con v-model:basemap.',
          en: 'The user picked a basemap from the menu. Use it with v-model:basemap.',
        },
      },
    ],
    staticProps: { basemaps: basemapExamples },
    notes: {
      es: 'La prop "basemaps" no es editable en este playground (no es un tipo primitivo); se usan los 5 basemaps reales de `basemapExamples` (OpenStreetMap, OpenTopoMap, CARTO Positron/Dark Matter y Esri World Imagery), con su miniatura real. Haz click en el recuadro para ver el menú con los otros cuatro. Para ver que además cambia el mapa base de verdad, usa el modo "Compositor sobre mapa".',
      en: 'The "basemaps" prop is not editable in this playground (it is not a primitive type); the 5 real basemaps from `basemapExamples` are used (OpenStreetMap, OpenTopoMap, CARTO Positron/Dark Matter and Esri World Imagery), with their real thumbnails. Click the tile to see the menu with the other four. To see it actually change the basemap, use the "Map composer" mode.',
    },
    composer: {
      label: {
        es: 'Selector de basemap (GBMapBasemapsSelector)',
        en: 'Basemap selector (GBMapBasemapsSelector)',
      },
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
    description: {
      es: 'Indicador de escala del mapa: una regla graduada (segmentos alternos con una marca cada 25%) o una razón numérica tipo "1 : 50 000". Componente controlado (recibe `center`/`zoom`, los mismos valores que `v-model:center`/`v-model:zoom` de GBMap) y agnóstico del motor de mapas: el cálculo es el mismo para Leaflet y MapLibre.',
      en: 'Map scale indicator: a graduated bar (alternating segments with a tick every 25%) or a numeric ratio such as "1 : 50 000". Controlled component (it receives `center`/`zoom`, the same values as GBMap\'s `v-model:center`/`v-model:zoom`) that does not depend on the map engine: the computation is the same for Leaflet and MapLibre.',
    },
    propsSchema: [
      {
        key: 'zoom',
        label: { es: 'Zoom', en: 'Zoom' },
        type: 'number',
        default: 6,
        min: 0,
        max: 18,
        step: 1,
      },
      {
        key: 'mode',
        label: { es: 'Modo', en: 'Mode' },
        type: 'select',
        options: ['bar', 'numeric'],
        default: 'bar',
      },
      {
        key: 'units',
        label: { es: 'Unidades (solo modo "bar")', en: 'Units ("bar" mode only)' },
        type: 'select',
        options: ['metric', 'imperial'],
        default: 'metric',
      },
      {
        key: 'width',
        label: { es: 'Ancho (px, solo modo "bar")', en: 'Width (px, "bar" mode only)' },
        type: 'number',
        default: 100,
        min: 40,
        max: 200,
        step: 10,
      },
      {
        key: 'position',
        label: { es: 'Posición', en: 'Position' },
        type: 'select',
        options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
        default: 'bottom-left',
      },
      {
        key: 'offset',
        label: { es: 'Offset (px)', en: 'Offset (px)' },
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
    notes: {
      es: 'No emite eventos: es un simple indicador de lectura. Sube/baja el zoom para ver cómo cambia la regla/razón — se recalcula automáticamente porque `bar`/`ratioLabel` son `computed()` sobre `zoom`/`center`. El ancho real de la regla puede ser algo menor que `width`, para que la distancia total mostrada sea un número redondo.',
      en: 'It emits no events: it is just a read-only indicator. Zoom in or out to see the bar/ratio change — it is recomputed automatically because `bar`/`ratioLabel` are `computed()` over `zoom`/`center`. The actual bar width can be somewhat smaller than `width`, so that the total distance shown is a round number.',
    },
    composer: {
      label: { es: 'Escala (GBMapScale)', en: 'Scale (GBMapScale)' },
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
    description: {
      es: 'Leyenda de las capas dinámicas del mapa: genera la leyenda de cada capa de `layers` con su adapter correspondiente (`src/map/legend/`) y la muestra como símbolos, una imagen del servidor (WMS `GetLegendGraphic`) o un degradado continuo (p. ej. un COG con `colorScale`). Las capas vectoriales la sacan de su `LayerConfig.style` (`legendFromStyle`): una fila por regla, y un grupo por cada valor que dependa de los datos (categorías, clases, rampa o tamaños proporcionales). Componente controlado y agnóstico del motor de mapas: no lee el mapa ni sus capas ya renderizadas.',
      en: "Legend for the map's dynamic layers: it builds the legend of each layer in `layers` with its adapter (`src/map/legend/`) and shows it as symbols, an image from the server (WMS `GetLegendGraphic`) or a continuous gradient (e.g. a COG with `colorScale`). Vector layers take it from their `LayerConfig.style` (`legendFromStyle`): one row per rule, and one group for each value that depends on the data (categories, classes, ramp or proportional sizes). Controlled component that does not depend on the map engine: it does not read the map or its rendered layers.",
    },
    propsSchema: [
      { key: 'title', label: { es: 'Título', en: 'Title' }, type: 'string', default: 'Leyenda' },
      {
        key: 'collapsible',
        label: { es: 'Colapsable', en: 'Collapsible' },
        type: 'boolean',
        default: true,
      },
      {
        key: 'position',
        label: { es: 'Posición', en: 'Position' },
        type: 'select',
        options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
        default: 'bottom-right',
      },
      {
        key: 'offset',
        label: { es: 'Offset (px)', en: 'Offset (px)' },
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
    notes: {
      es: 'Se precargan 5 capas de ejemplo para ver todos los tipos de leyenda a la vez: imagen (WMS, vía `GetLegendGraphic`), degradado (COG con `colorScale`), reglas (GeoJSON con `LayerStyle`) y clases con su título (WFS con un `steps` de población) — más una capa Tiles que a propósito NO aparece en la leyenda (su `canGenerateLegend` es `false`: no hay nada fiable que mostrar, así que no se rellena con un símbolo inventado). Para probar cualquier estilo con su leyenda, la vista «Estilos». No emite eventos: es un simple indicador de lectura.',
      en: '5 sample layers are preloaded to show every kind of legend at once: image (WMS, via `GetLegendGraphic`), gradient (COG with `colorScale`), rules (GeoJSON with `LayerStyle`) and classes with their title (WFS with a population `steps`) — plus a Tiles layer that on purpose does NOT appear in the legend (its `canGenerateLegend` is `false`: there is nothing reliable to show, so it is not filled with a made-up symbol). To try any style with its legend, see the "Styles" view. It emits no events: it is just a read-only indicator.',
    },
    composer: {
      label: { es: 'Leyenda (GBMapLegend)', en: 'Legend (GBMapLegend)' },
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
    description: {
      es: 'Grupo de botones de selección única, genérico (tú decides `options`) — el equivalente de esta librería a un `v-btn-toggle` de Vuetify, pero sin depender de Vuetify (ningún widget de esta librería exige un framework de UI en el proyecto consumidor). Componente controlado: `modelValue` con `v-model`, selección obligatoria (siempre hay un botón activo).',
      en: "Generic single-choice button group (you decide `options`) — this library's equivalent of Vuetify's `v-btn-toggle`, without depending on Vuetify (no widget in this library requires a UI framework in the consuming project). Controlled component: `modelValue` with `v-model`, selection required (one button is always active).",
    },
    propsSchema: [
      {
        key: 'modelValue',
        label: { es: 'Valor activo', en: 'Active value' },
        type: 'string',
        default: 'lluvia',
        description: {
          es: 'Si no coincide con ningún `value` de `options`, se activa el primero.',
          en: 'If it matches no `value` in `options`, the first one is active.',
        },
      },
      {
        key: 'accentColor',
        label: { es: 'Color de acento', en: 'Accent color' },
        type: 'color',
        default: '#2563eb',
      },
      MAP_BUTTON_SIZE_FIELD,
      {
        key: 'position',
        label: { es: 'Posición', en: 'Position' },
        type: 'select',
        options: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
        default: 'top-left',
      },
      {
        key: 'offset',
        label: { es: 'Offset (px)', en: 'Offset (px)' },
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
        description: {
          es: 'El usuario eligió otro botón. Úsalo con v-model.',
          en: 'The user picked another button. Use it with v-model.',
        },
      },
    ],
    staticProps: {
      options: [
        { value: 'lluvia', label: 'Lluvia' },
        { value: 'viento', label: 'Viento' },
        { value: 'temperatura', label: 'Temperatura' },
      ],
    },
    notes: {
      es: 'La prop "options" no es editable aquí (no es un tipo primitivo): son fijas, tres variables meteorológicas de ejemplo. Haz click en un botón para ver `update:modelValue` en el log, y cómo se refleja en "Valor activo".',
      en: 'The "options" prop is not editable here (it is not a primitive type): they are fixed, three sample weather variables. Click a button to see `update:modelValue` in the log, and how it shows in "Active value".',
    },
    composer: {
      label: { es: 'Grupo de botones (GBMapButtonToggle)', en: 'Button group (GBMapButtonToggle)' },
    },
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
    description: {
      es: 'Botón "mi ubicación", de encendido y apagado: al activarlo pide la posición al navegador (Geolocation API), lleva el mapa hasta ella (volando con `flyTo` o saltando con `goTo`) y la pinta con un punto y su círculo de precisión; con `follow`, la sigue mientras esté activo. Otro clic lo apaga y quita el punto y el círculo. Vuela con la primera posición, la rápida, y la afina después. Habla con el mapa a través de su `MapAdapter`: funciona igual con Leaflet y con MapLibre.',
      en: 'On/off "my location" button: when turned on it asks the browser for the position (Geolocation API), takes the map there (flying with `flyTo` or jumping with `goTo`) and draws it with a dot and its accuracy circle; with `follow`, it tracks it while active. Another click turns it off and removes the dot and the circle. It flies with the first, quick position and refines it afterwards. It talks to the map through its `MapAdapter`: it works the same with Leaflet and MapLibre.',
    },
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
        description: {
          es: 'Se obtuvo una posición: la primera, cada una más precisa al afinar y cada una nueva al seguir. `accuracy` en metros.',
          en: 'A position was obtained: the first one, each more accurate one while refining and each new one while tracking. `accuracy` in meters.',
        },
      },
      {
        name: 'locate-error',
        payload: "{ code: 'denied' | 'unavailable' | 'timeout' | 'insecure' | 'unsupported' }",
        description: {
          es: 'No se pudo obtener la posición.',
          en: 'The position could not be obtained.',
        },
      },
      {
        name: 'update:following',
        payload: 'boolean',
        description: {
          es: 'Empezó o terminó el seguimiento (al activar o apagar el botón). Úsalo con v-model:following.',
          en: 'Tracking started or stopped (when turning the button on or off). Use it with v-model:following.',
        },
      },
    ],
    notes: {
      es: 'La Geolocation API solo funciona en contextos seguros (HTTPS o localhost): fuera de ellos el botón sale deshabilitado y explica por qué, salvo que reciba una función `locate` propia. Con "moving", el punto sigue un paseo por la calle de Alcalá mientras el botón está activo. Con "wifi", el zoom se aleja para que quepa el círculo de 2,5 km.',
      en: 'The Geolocation API only works in secure contexts (HTTPS or localhost): outside them the button is disabled and explains why, unless it receives its own `locate` function. With "moving", the dot follows a walk along Calle de Alcalá while the button is active. With "wifi", the map zooms out so the 2.5 km circle fits.',
    },
    composer: {
      label: { es: 'Mi ubicación (GBMapLocateButton)', en: 'My location (GBMapLocateButton)' },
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
    description: {
      es: 'Botón "ir a unas coordenadas": abre un panel compacto con un campo para la latitud y otro para la longitud. Cada uno acepta, con punto o coma decimal, un decimal con signo ("-40.4") o con hemisferio ("40.4S") y unos grados con signo ("-30°20′") o con hemisferio ("30°20′S"). Los valida al vuelo y enseña dónde caen. Al ir, lleva el mapa hasta ellas (volando con `flyTo` o saltando con `goTo`), deja un marcador y cierra el panel.',
      en: '"Go to coordinates" button: it opens a compact panel with one field for the latitude and another for the longitude. Each accepts, with a decimal point or comma, a signed decimal ("-40.4") or one with a hemisphere ("40.4S"), and signed degrees ("-30°20′") or degrees with a hemisphere ("30°20′S"). It validates them as you type and shows where they fall. On go, it takes the map there (flying with `flyTo` or jumping with `goTo`), leaves a marker and closes the panel.',
    },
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
        description: {
          es: 'Se fue a unas coordenadas válidas (EPSG:4326).',
          en: 'The map went to valid coordinates (EPSG:4326).',
        },
      },
      {
        name: 'invalid',
        payload:
          "{ latitude: string, longitude: string, errors: { latitude?, longitude?: 'empty' | 'format' | 'hemisphere' | 'range' } }",
        description: {
          es: 'Se intentó ir con algún campo vacío o que no es una coordenada válida. En errors solo están los campos que fallan.',
          en: 'Going was attempted with a field empty or not a valid coordinate. errors only holds the failing fields.',
        },
      },
      {
        name: 'update:open',
        payload: 'boolean',
        description: {
          es: 'El panel se abrió o se cerró. Úsalo con v-model:open.',
          en: 'The panel opened or closed. Use it with v-model:open.',
        },
      },
    ],
    notes: {
      es: 'Prueba "40.4168, -3.7038", "40,4168 -3,7038" o "40°25′0.5″N 3°42′13.7″W": bajo el campo verás dónde caen antes de ir. El error no sale mientras escribes la primera vez, solo al salir del campo o al pulsar "Ir"; desde ahí se actualiza con cada tecla. Escape o un clic fuera cierran el panel.',
      en: 'Try "40.4168, -3.7038", "40,4168 -3,7038" or "40°25′0.5″N 3°42′13.7″W": below the field you see where they fall before going. The error does not show while you type the first time, only when leaving the field or pressing "Go"; from then on it updates with each key. Escape or a click outside close the panel.',
    },
    composer: {
      label: {
        es: 'Ir a coordenadas (GBMapGoToCoordinates)',
        en: 'Go to coordinates (GBMapGoToCoordinates)',
      },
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
    description: {
      es: 'Botón "¿qué hay aquí?": activa un modo en el que el cursor pasa a cruz y un clic en el mapa pide la dirección de ese punto. La enseña en una tarjeta con sus coordenadas, un botón para copiarlas y otro para ir al punto (volando con `flyTo` o saltando con `goTo`). Esc o el botón salen del modo. Con `popup`, el marcador enseña también sus coordenadas o su dirección.',
      en: '"What\'s here?" button: it turns on a mode in which the cursor becomes a crosshair and a click on the map asks for that point\'s address. It shows it in a card with its coordinates, a button to copy them and another to go to the point (flying with `flyTo` or jumping with `goTo`). Esc or the button leave the mode. With `popup`, the marker also shows its coordinates or its address.',
    },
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
        description: {
          es: 'Se encontró la dirección del punto consultado.',
          en: 'The address of the queried point was found.',
        },
      },
      {
        name: 'geocode-error',
        payload: "{ coordinates: LatLng, reason: 'not-found' | 'failed', error?: unknown }",
        description: {
          es: 'No hay dirección en el punto ("not-found") o la consulta falló ("failed").',
          en: 'There is no address at the point ("not-found") or the query failed ("failed").',
        },
      },
      {
        name: 'update:active',
        payload: 'boolean',
        description: {
          es: 'El modo se activó o se apagó (con el botón o con Esc). Úsalo con v-model:active.',
          en: 'The mode was turned on or off (with the button or Esc). Use it with v-model:active.',
        },
      },
    ],
    notes: {
      es: 'Con "simulado", los clics cerca de Madrid, Toledo, Barcelona, Zaragoza o Sevilla dan una dirección; lejos de ellos, "No hay ninguna dirección en este punto". Con "nominatim", la tarjeta enseña la atribución de OpenStreetMap. "Consultar el centro del mapa" es la alternativa al clic para usarlo con teclado.',
      en: 'With "simulado", clicks near Madrid, Toledo, Barcelona, Zaragoza or Seville give an address; far from them, "There is no address at this point". With "nominatim", the card shows the OpenStreetMap attribution. "Look up the map center" is the alternative to clicking, for keyboard use.',
    },
    composer: {
      label: {
        es: '¿Qué hay aquí? (GBMapReverseGeocode)',
        en: "What's here? (GBMapReverseGeocode)",
      },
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
    description: {
      es: 'Buscador de direcciones flotante: al enviar (Intro o "Buscar") lista los resultados con su nombre y su tipo; al elegir uno vuela a su extensión o a su punto (con `flyTo` o `goTo`), deja un marcador y enseña sus coordenadas con botones para copiarlas y volver. Teclado completo: ↑/↓, Intro y Esc. Con `autocomplete`, busca mientras se escribe si el geocodificador lo permite.',
      en: 'Floating address search: on submit (Enter or "Search") it lists the results with their name and type; picking one flies to its extent or its point (with `flyTo` or `goTo`), leaves a marker and shows its coordinates with buttons to copy them and go back. Full keyboard support: ↑/↓, Enter and Esc. With `autocomplete`, it searches as you type if the geocoder allows it.',
    },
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
      {
        name: 'search',
        payload: '{ query: string }',
        description: { es: 'Se lanzó una búsqueda.', en: 'A search was started.' },
      },
      {
        name: 'result-selected',
        payload: '{ result: GeocodeResult }',
        description: {
          es: 'Se eligió un resultado: el mapa va hacia él.',
          en: 'A result was picked: the map goes to it.',
        },
      },
      {
        name: 'geocode-error',
        payload: "{ query: string, reason: 'not-found' | 'failed', error?: unknown }",
        description: {
          es: 'La búsqueda no dio resultados ("not-found") o falló ("failed").',
          en: 'The search gave no results ("not-found") or failed ("failed").',
        },
      },
      {
        name: 'cleared',
        payload: '—',
        description: {
          es: 'Se vació el buscador: se quitan el marcador y el resultado.',
          en: 'The search box was cleared: the marker and the result are removed.',
        },
      },
      {
        name: 'update:open',
        payload: 'boolean',
        description: {
          es: 'El panel se abrió o se cerró. Úsalo con v-model:open.',
          en: 'The panel opened or closed. Use it with v-model:open.',
        },
      },
    ],
    notes: {
      es: 'Con "simulado", prueba "madrid", "toledo", "prado" o "tajo" (los municipios y el río encuadran su extensión; las calles van a su punto); "xyz" no da resultados. Con "nominatim", solo se busca al pulsar Intro o "Buscar", como piden sus condiciones de uso, y la tarjeta enseña la atribución de OpenStreetMap.',
      en: 'With "simulado", try "madrid", "toledo", "prado" or "tajo" (the towns and the river frame their extent; the streets go to their point); "xyz" gives no results. With "nominatim", it only searches when pressing Enter or "Search", as its usage policy requires, and the card shows the OpenStreetMap attribution.',
    },
    composer: {
      label: {
        es: 'Buscar dirección (GBMapAddressSearch)',
        en: 'Address search (GBMapAddressSearch)',
      },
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
    description: {
      es: 'Barra de medida: línea, polígono, rectángulo y círculo. Cada clic pone un vértice y la medida se ve en vivo hasta el cursor (longitud; perímetro y superficie; radio), medida sobre la esfera. Doble clic, Intro o "Terminar" acaban la línea y el polígono; el rectángulo y el círculo, el segundo clic. Esc cancela y Retroceso quita el último vértice.',
      en: 'Measuring bar: line, polygon, rectangle and circle. Each click adds a vertex and the measurement is shown live up to the cursor (length; perimeter and area; radius), measured on the sphere. Double click, Enter or "Finish" end the line and the polygon; the second click ends the rectangle and the circle. Esc cancels and Backspace removes the last vertex.',
    },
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
        description: {
          es: 'La medida en curso cambió: { tool, geometry (GeoJSON), length?, perimeter?, area?, radius?, center? }. null: ya no hay medida en curso.',
          en: 'The current measurement changed: { tool, geometry (GeoJSON), length?, perimeter?, area?, radius?, center? }. null: there is no current measurement any more.',
        },
      },
      {
        name: 'measure-completed',
        payload: 'MeasureResult',
        description: { es: 'Se terminó una medida.', en: 'A measurement was finished.' },
      },
      {
        name: 'cleared',
        payload: '—',
        description: { es: 'Se borraron todas las medidas.', en: 'All measurements were cleared.' },
      },
      {
        name: 'update:tool',
        payload: "'line' | 'polygon' | 'rectangle' | 'circle' | null",
        description: {
          es: 'Se eligió otra herramienta o se dejó de medir. Úsalo con v-model:tool.',
          en: 'Another tool was picked or measuring stopped. Use it with v-model:tool.',
        },
      },
    ],
    notes: {
      es: 'Elige una herramienta y haz clic en el mapa. "measure-changed" se emite con cada movimiento del cursor: en el log verás muchos. Con teclado, "Añadir el centro del mapa" pone un vértice en el centro; mueve el mapa con las flechas y añade otro.',
      en: 'Pick a tool and click the map. "measure-changed" is emitted on every cursor move: you will see many in the log. With the keyboard, "Add the map center" adds a vertex at the center; move the map with the arrow keys and add another.',
    },
    composer: {
      label: { es: 'Medir (GBMapMeasure)', en: 'Measure (GBMapMeasure)' },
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
    description: {
      es: 'Botones de acercar, alejar y vista inicial con el estilo de la librería, para sustituir a los nativos de Leaflet y MapLibre (`:zoom-control="false"` en GBMap). En MapLibre añade una brújula que gira con el mapa y lo devuelve al norte. Acercar y alejar se desactivan en los límites de zoom.',
      en: 'Zoom in, zoom out and home view buttons in the library\'s style, to replace the native ones of Leaflet and MapLibre (`:zoom-control="false"` on GBMap). On MapLibre it adds a compass that turns with the map and points it back north. Zoom in and out are disabled at the zoom limits.',
    },
    propsSchema: ZOOM_CONTROLS_SCHEMA,
    staticProps: { widget: markRaw(GBMapZoomControls), zoomControl: false },
    toSnippet: mapWidgetSnippet('GBMapZoomControls', ZOOM_CONTROLS_SCHEMA),
    events: [
      {
        name: 'zoom-in',
        payload: '{ zoom: number }',
        description: {
          es: 'Se pulsó acercar: zoom de destino.',
          en: 'Zoom in was pressed: target zoom.',
        },
      },
      {
        name: 'zoom-out',
        payload: '{ zoom: number }',
        description: {
          es: 'Se pulsó alejar: zoom de destino.',
          en: 'Zoom out was pressed: target zoom.',
        },
      },
      {
        name: 'home',
        payload: '{ target: MapTarget }',
        description: {
          es: 'Se volvió a la vista inicial (homeView o la del montaje).',
          en: 'The map went back to the home view (homeView or the one it was mounted with).',
        },
      },
      {
        name: 'north-reset',
        payload: '—',
        description: {
          es: 'La brújula devolvió el mapa al norte.',
          en: 'The compass pointed the map back north.',
        },
      },
    ],
    notes: {
      es: 'La demo quita los botones nativos del motor. Para ver la brújula, cambia a MapLibre y gira el mapa con clic derecho y arrastrar (o Ctrl + arrastrar). "homeView" acepta un centro con zoom o unos límites: sin ella, se vuelve a la vista con la que se montó.',
      en: 'The demo removes the engine\'s native buttons. To see the compass, switch to MapLibre and rotate the map with right click and drag (or Ctrl + drag). "homeView" accepts a center with a zoom or some bounds: without it, it goes back to the view it was mounted with.',
    },
    composer: {
      label: { es: 'Zoom y vista (GBMapZoomControls)', en: 'Zoom and view (GBMapZoomControls)' },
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
    description: {
      es: 'Coordenadas del cursor en vivo (grados, minutos y segundos o decimales) y el zoom; con el cursor fuera del mapa, las del centro. Un clic en el mapa las fija con un marcador y deja copiarlas; el alfiler las fija o las suelta con teclado.',
      en: 'Live cursor coordinates (degrees, minutes and seconds, or decimals) and the zoom; with the cursor off the map, those of the center. A click on the map pins them with a marker and lets you copy them; the pin button pins or releases them with the keyboard.',
    },
    propsSchema: COORDINATES_SCHEMA,
    staticProps: { widget: markRaw(GBMapCoordinates) },
    toSnippet: mapWidgetSnippet('GBMapCoordinates', COORDINATES_SCHEMA),
    events: [
      {
        name: 'update:pinned',
        payload: 'LatLng | null',
        description: {
          es: 'Se fijaron unas coordenadas o se soltaron (null). Úsalo con v-model:pinned.',
          en: 'Coordinates were pinned or released (null). Use it with v-model:pinned.',
        },
      },
    ],
    notes: {
      es: 'Mueve el cursor por el mapa y haz clic para fijar. Lo copiado son decimales con signo y punto ("40.416800, -3.703800"), en cualquier idioma, para pegarlo en otras herramientas. Mientras otro widget se queda los clics (midiendo, por ejemplo), un clic no fija.',
      en: 'Move the cursor over the map and click to pin. What gets copied is signed decimals with a point ("40.416800, -3.703800"), in any language, to paste into other tools. While another widget takes the clicks (measuring, for example), a click does not pin.',
    },
    composer: {
      label: { es: 'Coordenadas (GBMapCoordinates)', en: 'Coordinates (GBMapCoordinates)' },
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
    description: {
      es: 'Pone el mapa a pantalla completa con todos sus widgets y lo devuelve. Con "target" amplía otro elemento (el mapa con su panel, la página). Sin pantalla completa para elementos (Safari en iPhone), ocupa la ventana.',
      en: 'Puts the map in fullscreen with all its widgets and brings it back. With "target" it enlarges another element (the map with its panel, the page). Without fullscreen for elements (Safari on iPhone), it fills the window.',
    },
    propsSchema: FULLSCREEN_BUTTON_SCHEMA,
    staticProps: { widget: markRaw(GBMapFullscreenButton), zoomControl: false },
    toSnippet: mapWidgetSnippet('GBMapFullscreenButton', FULLSCREEN_BUTTON_SCHEMA),
    events: [
      {
        name: 'fullscreen-changed',
        payload: 'boolean',
        description: {
          es: 'Entró (true) o salió (false), también si salió el navegador con Esc.',
          en: 'It entered (true) or exited (false), also when the browser exited with Esc.',
        },
      },
      {
        name: 'fullscreen-error',
        payload: 'unknown',
        description: {
          es: 'El navegador rechazó la pantalla completa (p. ej. en un iframe sin permiso).',
          en: 'The browser refused fullscreen (e.g. in an iframe without permission).',
        },
      },
    ],
    notes: {
      es: 'Esc sale. Expone enter(), exit() y toggle() para manejarlo desde fuera (con una ref al componente).',
      en: 'Esc exits. It exposes enter(), exit() and toggle() to control it from outside (with a ref to the component).',
    },
    composer: {
      label: {
        es: 'Pantalla completa (GBMapFullscreenButton)',
        en: 'Fullscreen (GBMapFullscreenButton)',
      },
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
    description: {
      es: 'Tarjeta con los atributos del elemento clicado en las capas que elijas, cada una con su título y sus atributos, escritos según su tipo (números con unidad, fechas, Sí/No, enlaces). Marca el elemento como seleccionado en su capa y se cierra con su botón, con Esc o con un clic en vacío. Slots default, value y actions para cambiar la plantilla.',
      en: 'Card with the attributes of the clicked feature in the layers you choose, each with its title and its attributes, written according to their type (numbers with units, dates, Yes/No, links). It marks the feature as selected in its layer and closes with its button, with Esc or with a click on empty space. Slots default, value and actions to change the template.',
    },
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
        description: {
          es: 'Se abrió con otro elemento ({ layerId, feature, properties, coordinates }) o se cerró (null). Úsalo con v-model:feature.',
          en: 'It opened with another feature ({ layerId, feature, properties, coordinates }) or closed (null). Use it with v-model:feature.',
        },
      },
    ],
    notes: {
      es: 'Haz clic en un embalse o un tramo de río: cada capa tiene su título (`{name}`, `Río {name}`) y sus atributos. La cuenca no está en `layers` y no abre nada; añade `{ "id": "basins" }` para que la abra con todos sus atributos y el título en "nombre". La tarjeta no se sale del mapa: con muchos atributos, hace scroll.',
      en: 'Click a reservoir or a river stretch: each layer has its title (`{name}`, `Río {name}`) and its attributes. The basin is not in `layers` and opens nothing; add `{ "id": "basins" }` so it opens with all its attributes and the title in "nombre". The card stays inside the map: with many attributes, it scrolls.',
    },
    composer: {
      label: { es: 'Info del elemento (GBMapFeatureInfo)', en: 'Feature info (GBMapFeatureInfo)' },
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
    title: { es: 'Popup de las capas (GBMap #popup)', en: 'Layer popup (GBMap #popup)' },
    category: 'mapping',
    description: {
      es: 'Popup con el contenido que quiera el proyecto sobre los elementos de cualquier capa: el slot #popup de GBMap recibe el elemento, sus atributos, su capa, el punto y close, y pinta lo que sea (componentes, gráficas, botones). Igual en Leaflet y MapLibre: lo pinta Vue, no el motor. Apunta al elemento con una flecha, lo sigue al mover el mapa y no se sale por los bordes.',
      en: "Popup with whatever content the project wants over the features of any layer: GBMap's #popup slot receives the feature, its attributes, its layer, the point and close, and renders anything (components, charts, buttons). The same on Leaflet and MapLibre: Vue renders it, not the engine. It points at the feature with an arrow, follows it when the map moves and does not overflow the edges.",
    },
    propsSchema: FEATURE_POPUP_SCHEMA,
    stageHeight: 480,
    toSnippet: (values) => featurePopupSnippet(values.popupTrigger),
    events: [],
    notes: {
      es: 'Haz clic en un embalse: su popup es una ficha con el estado, una minigráfica del volumen (GBChart) y botones. Un río enseña dos datos. La cuenca no pinta nada en el slot, así que no abre popup. Se cierra con su botón, con Esc, con close() o con un clic en vacío. Con popup-trigger="hover", sale al pasar el puntero y no se puede usar lo de dentro.',
      en: 'Click a reservoir: its popup is a card with the status, a small volume chart (GBChart) and buttons. A river shows two figures. The basin renders nothing in the slot, so it opens no popup. It closes with its button, with Esc, with close() or with a click on empty space. With popup-trigger="hover", it shows on pointer hover and its content cannot be used.',
    },
    component: FeaturePopupDemo,
  },
  {
    id: 'swipe',
    name: 'GBMapSwipe',
    category: 'controls',
    description: {
      es: 'Cortinilla para comparar capas (antes y después de una crecida): una barra que se arrastra, o se mueve con el teclado, deja ver unas capas a un lado y otras al otro. Cada capa se recorta en el propio motor de mapas, raster o vectorial; las que no están en ninguna lista, como el mapa base, se ven enteras.',
      en: 'Swipe to compare layers (before and after a flood): a bar you drag, or move with the keyboard, shows some layers on one side and others on the other. Each layer is clipped in the map engine itself, raster or vector; those in neither list, like the basemap, are shown whole.',
    },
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
        description: {
          es: 'La barra se movió: su posición, de 0 (izquierda o arriba) a 1. Úsalo con v-model.',
          en: 'The bar moved: its position, from 0 (left or top) to 1. Use it with v-model.',
        },
      },
    ],
    notes: {
      es: 'Arrastra la barra o enfócala con Tab y usa las flechas, RePág/AvPág, Inicio y Fin. A la izquierda se ve el cauce ordinario del Tajo; a la derecha, la ortofoto y la mancha de la crecida (con dos puntos, para ver el recorte de los marcadores). En el compositor, si no le pasas listas, compara todas las capas activas con el mapa base.',
      en: 'Drag the bar or focus it with Tab and use the arrow keys, PageUp/PageDown, Home and End. On the left you see the normal channel of the Tagus; on the right, the orthophoto and the flooded area (with two points, to see how markers are clipped). In the composer, if you pass no lists, it compares all active layers with the basemap.',
    },
    composer: {
      label: { es: 'Cortinilla (GBMapSwipe)', en: 'Swipe (GBMapSwipe)' },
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
    description: {
      es: 'Mapa de situación: un mapa pequeño, con menos zoom, que sigue la vista y la enseña como un recuadro. Un clic centra ahí el mapa y arrastrar el recuadro lo mueve; enfocado, las flechas lo mueven y + y − cambian el zoom. Es una segunda instancia del mismo motor, con la capa base del mapa o una propia, y se puede plegar.',
      en: "Overview map: a small, less zoomed-in map that follows the view and shows it as a box. A click centers the map there and dragging the box moves it; when focused, the arrow keys move it and + and − change the zoom. It is a second instance of the same engine, with the map's basemap or its own, and it can be collapsed.",
    },
    propsSchema: MINIMAP_SCHEMA,
    // Con el alto por defecto, el minimapa taparía media vista.
    stageHeight: 440,
    staticProps: { widget: markRaw(GBMapMinimap) },
    toSnippet: mapWidgetSnippet('GBMapMinimap', MINIMAP_SCHEMA),
    events: [
      {
        name: 'update:collapsed',
        payload: 'boolean',
        description: {
          es: 'Se plegó (true) o se desplegó (false) con su botón. Úsalo con v-model:collapsed.',
          en: 'It was collapsed (true) or expanded (false) with its button. Use it with v-model:collapsed.',
        },
      },
    ],
    notes: {
      es: 'Arrastra el recuadro, haz clic fuera de él o enfoca el minimapa con Tab y usa las flechas y + / −. Cambia el motor de la demo: el minimapa se recrea con el nuevo. Con MapLibre girado (Ctrl + arrastre), el recuadro gira con la vista.',
      en: "Drag the box, click outside it or focus the minimap with Tab and use the arrow keys and + / −. Change the demo's engine: the minimap is recreated with the new one. With MapLibre rotated (Ctrl + drag), the box rotates with the view.",
    },
    composer: {
      label: { es: 'Mapa de situación (GBMapMinimap)', en: 'Overview map (GBMapMinimap)' },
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
    description: {
      es: 'Botón que descarga la vista del mapa como PNG: las capas y los gráficos tal como se ven, con la leyenda de "layers", una escala gráfica, la atribución de las capas y un título opcional. Funciona con los dos motores; en Leaflet, que no pinta en un único canvas, recompone la vista a partir de sus teselas, sus SVG y sus marcadores.',
      en: 'Button that downloads the map view as a PNG: the layers and graphics as they are shown, with the legend of "layers", a scale bar, the layers\' attribution and an optional title. It works with both engines; on Leaflet, which does not draw on a single canvas, it rebuilds the view from its tiles, its SVGs and its markers.',
    },
    propsSchema: EXPORT_SCHEMA,
    // Alto para ver la leyenda, el botón y la miniatura de la última imagen sin que se tapen.
    stageHeight: 460,
    toSnippet: mapWidgetSnippet('GBMapExport', EXPORT_SCHEMA),
    events: [
      {
        name: 'exported',
        payload: 'Blob',
        description: {
          es: 'La imagen se generó y se descargó: llega el PNG.',
          en: 'The image was generated and downloaded: it carries the PNG.',
        },
      },
      {
        name: 'export-error',
        payload: 'unknown',
        description: {
          es: 'No se pudo generar: sin mapa todavía, o una capa de otro origen sin CORS que el navegador no deja leer.',
          en: 'It could not be generated: no map yet, or a layer from another origin without CORS that the browser does not let it read.',
        },
      },
    ],
    notes: {
      es: 'La última imagen exportada sale en miniatura abajo a la izquierda (clic para abrirla). Expone exportImage() para obtener el PNG sin descargarlo. Las capas de otro origen tienen que servirse con CORS: en Leaflet, las que no lo tienen no salen en la imagen; en MapLibre ni siquiera se ven.',
      en: 'The last exported image shows as a thumbnail at the bottom left (click to open it). It exposes exportImage() to get the PNG without downloading it. Layers from another origin must be served with CORS: on Leaflet, those without it are left out of the image; on MapLibre they are not even shown.',
    },
    composer: {
      label: { es: 'Exportar imagen (GBMapExport)', en: 'Export image (GBMapExport)' },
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
    description: {
      es: 'Perfil de elevación a lo largo de una línea que se dibuja en el mapa (o que da el proyecto), con las alturas de una función del proyecto. Franja abajo con la longitud, las alturas mínima y máxima, los desniveles y una gráfica propia en SVG que, al recorrerla, marca el punto en el mapa. El slot chart la sustituye (p. ej. por GBChart).',
      en: 'Elevation profile along a line drawn on the map (or given by the project), with the heights from a project function. A strip at the bottom with the length, the minimum and maximum heights, the elevation gain and loss, and a built-in SVG chart that marks the point on the map as you move along it. The chart slot replaces it (e.g. with GBChart).',
    },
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
        description: {
          es: 'Se dibujó otra línea o se cerró el perfil (null). Úsalo con v-model:line.',
          en: 'Another line was drawn or the profile was closed (null). Use it with v-model:line.',
        },
      },
      {
        name: 'profile-changed',
        payload: 'ElevationProfile | null',
        description: {
          es: 'Llegó el perfil ({ points, stats }) o se quitó la línea (null). En el log, solo stats.',
          en: 'The profile arrived ({ points, stats }) or the line was removed (null). In the log, only stats.',
        },
      },
      {
        name: 'profile-error',
        payload: 'unknown',
        description: {
          es: 'La función de alturas falló (o devolvió otro número de alturas).',
          en: 'The height function failed (or returned a different number of heights).',
        },
      },
    ],
    notes: {
      es: 'Sale con una línea de la meseta a Peñalara. Pulsa el botón de la montaña y haz clic en el mapa para dibujar otra (doble clic o Intro para terminar, Esc para cancelar, Retroceso para quitar el último vértice). Pasa el ratón por el perfil, o enfócalo con Tab y usa las flechas, para marcar el punto en el mapa. Las alturas son sintéticas y tardan un poco, como un servicio real.',
      en: 'It starts with a line from the plateau to Peñalara. Press the mountain button and click the map to draw another (double click or Enter to finish, Esc to cancel, Backspace to remove the last vertex). Hover over the profile, or focus it with Tab and use the arrow keys, to mark the point on the map. The heights are synthetic and take a moment, like a real service.',
    },
    composer: {
      label: {
        es: 'Perfil de elevación (GBMapElevationProfile)',
        en: 'Elevation profile (GBMapElevationProfile)',
      },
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
    description: {
      es: 'Gráfica cartesiana genérica con el mismo API para ECharts y Chart.js: de 1 a 4 ejes Y, paneles apilados con el eje X compartido, umbrales e intervalos como anotaciones, línea "ahora", tooltip, leyenda y zoom. Colores, textos y formatos salen de los tokens y del idioma activo.',
      en: 'Generic Cartesian chart with the same API for ECharts and Chart.js: 1 to 4 Y axes, stacked panels with a shared X axis, thresholds and intervals as annotations, a "now" line, tooltip, legend and zoom. Colors, texts and formats come from the tokens and the active language.',
    },
    propsSchema: [
      CHART_LIBRARY_FIELD,
      {
        key: 'now',
        label: { es: 'Línea "ahora"', en: '"Now" line' },
        type: 'boolean',
        default: true,
      },
      ...CHART_INTERACTION_FIELDS,
      {
        key: 'height',
        label: { es: 'Alto (px)', en: 'Height (px)' },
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
    notes: {
      es: 'Cambia el número de ejes Y (1–4) y el nombre, el color y el eje de cada serie: el código de ejemplo se actualiza con los `series` e `yAxes` resultantes. El intervalo sombreado y el umbral son `annotations`.',
      en: 'Change the number of Y axes (1–4) and the name, color and axis of each series: the sample code updates with the resulting `series` and `yAxes`. The shaded interval and the threshold are `annotations`.',
    },
    component: GBChart,
    bindings: chartBindings,
  },
  {
    id: 'gb-hydrograph-chart',
    name: 'GBHydrographChart',
    category: 'charts',
    description: {
      es: 'Hidrograma: precipitación arriba (barras, eje invertido) y caudal abajo, con el eje temporal compartido. En el panel del caudal admite caudal de entrada y de salida (mismo eje), volumen (hm³) y nivel (m o msnm), cada uno con su eje. Observado sólido, previsto discontinuo con una línea "ahora", varias fuentes de previsión (Harmonie, EPS) con bandas de percentiles, y umbrales de aviso por variable.',
      en: 'Hydrograph: precipitation on top (bars, inverted axis) and flow below, with a shared time axis. The flow panel accepts inflow and outflow (same axis), volume (hm³) and level (m or m a.s.l.), each with its own axis. Observed solid, forecast dashed with a "now" line, several forecast sources (Harmonie, EPS) with percentile bands, and alert thresholds per variable.',
    },
    propsSchema: [
      CHART_LIBRARY_FIELD,
      {
        key: 'magnitude',
        label: { es: 'Magnitud', en: 'Quantity' },
        type: 'select',
        options: ['flow', 'level'],
        default: 'flow',
        description: {
          es: 'Unidad y título por defecto: caudal (m³/s) o nivel (m).',
          en: 'Default unit and title: flow (m³/s) or level (m).',
        },
      },
      {
        key: 'precipitationLayout',
        label: { es: 'Precipitación', en: 'Precipitation' },
        type: 'select',
        options: ['panel', 'overlay'],
        default: 'panel',
        description: {
          es: '"panel": en su propio panel encima del caudal (alineados); "overlay": superpuesta al caudal, con su eje a la derecha.',
          en: '"panel": in its own panel above the flow (aligned); "overlay": over the flow, with its axis on the right.',
        },
      },
      {
        key: 'precipitationInverted',
        label: { es: 'Lluvia colgando desde arriba', en: 'Rain hanging from the top' },
        type: 'boolean',
        default: true,
        description: {
          es: 'Eje de precipitación invertido. Desactívalo para que las barras crezcan desde abajo.',
          en: 'Inverted precipitation axis. Turn it off for the bars to grow from the bottom.',
        },
      },
      {
        key: 'precipitationWeight',
        label: { es: 'Alto del panel de lluvia', en: 'Rain panel height' },
        type: 'number',
        default: 0.35,
        min: 0.1,
        max: 0.9,
        step: 0.05,
      },
      ...CHART_INTERACTION_FIELDS,
      {
        key: 'height',
        label: { es: 'Alto (px)', en: 'Height (px)' },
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
    notes: {
      es: 'Datos sintéticos de un episodio de crecida: 48 h observadas y 72 h de previsión (Harmonie determinista; EPS con mediana y percentiles). Desde el formulario se cambian el nombre y el estilo (color, grosor y trazo) de cada serie: `name`/`style` de cada observado y `name`/`style`/`bandStyle` de cada previsión. Cualquier otra serie o eje se retoca con `seriesOverrides` y `yAxisOverrides`.',
      en: 'Synthetic data of a flood event: 48 h observed and 72 h of forecast (deterministic Harmonie; EPS with median and percentiles). The form changes the name and style (color, width and dash) of each series: `name`/`style` of each observed one and `name`/`style`/`bandStyle` of each forecast. Any other series or axis is tweaked with `seriesOverrides` and `yAxisOverrides`.',
    },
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
    description: {
      es: 'Precipitación observada y prevista en intensidad (mm/h) o mm por intervalo, con el acumulado de cada serie que lo pida en el eje derecho. Cada serie dice cómo llegan sus valores (input) y la gráfica los convierte; el acumulado de la previsión continúa el observado. Tooltip con solo la fecha y valores en la leyenda, con los acumulados en su propia línea.',
      en: "Observed and forecast precipitation as intensity (mm/h) or mm per interval, with the accumulation of each series that asks for it on the right axis. Each series says how its values arrive (input) and the chart converts them; the forecast's accumulation continues the observed one. Tooltip with only the date, and values in the legend, with the accumulations on their own line.",
    },
    propsSchema: PRECIPITATION_SCHEMA,
    events: [
      ...CHART_EVENTS,
      {
        name: 'update:showCumulative',
        payload: 'boolean',
        description: {
          es: 'El botón de la barra mostró u ocultó los acumulados (v-model:show-cumulative).',
          en: 'The toolbar button showed or hid the accumulations (v-model:show-cumulative).',
        },
      },
      {
        name: 'toolbar-change / toolbar-action',
        payload: '{ id, value? }',
        description: {
          es: 'Elementos propios de la barra (aquí, el selector de modelo).',
          en: 'Custom toolbar items (here, the model selector).',
        },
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
    notes: {
      es: 'Datos sintéticos: dos observados (P. TR en mm/h cada 10 min y P. Areal en mm por hora) y dos previsiones a la vez (WRF horaria a 3 días y ECMWF cada 3 h a 7 días), en columnas. Elige las previsiones desde la barra, pasa el eje a mm por intervalo (rate) y activa o quita acumulados: cada previsión continúa el acumulado observado.',
      en: 'Synthetic data: two observed series (P. TR in mm/h every 10 min and P. Areal in mm per hour) and two forecasts at once (hourly WRF for 3 days and ECMWF every 3 h for 7 days), as columns. Pick the forecasts from the toolbar, switch the axis to mm per interval (rate) and turn accumulations on or off: each forecast continues the observed accumulation.',
    },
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
    title: { es: 'Capa GeoJSON', en: 'GeoJSON layer' },
    description: {
      es: 'Carga una colección de features GeoJSON ya resuelta (o una URL desde la que descargarla) como capa vectorial: puntos, líneas y polígonos con estilo por feature. Es la única capa cuyos datos pueden ser 100% locales (sin red).',
      en: 'Loads an already resolved GeoJSON feature collection (or a URL to download it from) as a vector layer: points, lines and polygons with per-feature styling. It is the only layer whose data can be 100% local (no network).',
    },
    layerOptionsSchema: [
      {
        key: 'data',
        type: 'GeoJsonFeatureCollection | string',
        required: true,
        description: {
          es: 'Colección de features ya resuelta, o una URL desde la que cargarla.',
          en: 'An already resolved feature collection, or a URL to load it from.',
        },
      },
      {
        key: 'style',
        type: '(feature) => Record<string, unknown>',
        description: {
          es: 'Obsoleto: usa `LayerConfig.style` (campo «Estilo» de arriba), que se aplica igual en los dos motores. Estilo por feature con las opciones de Leaflet; MapLibre lo ignora.',
          en: 'Deprecated: use `LayerConfig.style` (the "Style" field above), which applies the same on both engines. Per-feature style with Leaflet\'s options; MapLibre ignores it.',
        },
      },
      {
        key: 'pointToLayer',
        type: '(feature, latlng) => unknown',
        description: {
          es: 'Obsoleto: usa `LayerConfig.style.point`. Fábrica de la capa de los puntos (solo Leaflet).',
          en: 'Deprecated: use `LayerConfig.style.point`. Factory for the point layer (Leaflet only).',
        },
      },
      {
        key: 'onEachFeature',
        type: '(feature, layer) => void',
        description: {
          es: 'Hook por feature (p. ej. para enlazar popups o listeners), solo Leaflet.',
          en: 'Per-feature hook (e.g. to bind popups or listeners), Leaflet only.',
        },
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: { es: 'La capa terminó de cargar.', en: 'The layer finished loading.' },
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: { es: 'Fallo al cargar la capa.', en: 'The layer failed to load.' },
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: {
          es: 'GeoJSON nunca detecta capacidades especiales (siempre `isTemporal/isEditable/hasFilters/hasSearch: false`).',
          en: 'GeoJSON never detects special capabilities (always `isTemporal/isEditable/hasFilters/hasSearch: false`).',
        },
      },
      {
        name: 'feature-selected',
        payload: 'FeatureSelectedEvent',
        description: {
          es: 'El usuario hizo click en un feature. Siempre activo en capas GeoJSON.',
          en: 'The user clicked a feature. Always on for GeoJSON layers.',
        },
      },
    ],
    center: [40.4168, -3.7038],
    zoom: 13,
    exampleId: 'demo-geojson-madrid',
    style: MADRID_STYLE,
    notes: {
      es: 'Datos 100% locales (un punto, una línea y un polígono cerca de Madrid): funciona sin red, ideal para pruebas. Haz click en cualquiera de los tres features para ver `feature-selected`.',
      en: '100% local data (a point, a line and a polygon near Madrid): it works without network, ideal for testing. Click any of the three features to see `feature-selected`.',
    },
  }),
  buildLayerEntry({
    id: 'layer-topojson',
    name: 'Capa TopoJSON',
    title: { es: 'Capa TopoJSON', en: 'TopoJSON layer' },
    description: {
      es: 'Como GeoJSON, pero con la topología (arcos de frontera compartidos entre features vecinos) codificada de forma más compacta. Se convierte a GeoJSON en el cliente con la dependencia opcional `topojson-client` antes de renderizarse — por eso reutiliza exactamente el mismo pipeline que una capa GeoJSON normal.',
      en: 'Like GeoJSON, but with the topology (border arcs shared between neighboring features) encoded more compactly. It is converted to GeoJSON on the client with the optional `topojson-client` dependency before rendering — which is why it reuses exactly the same pipeline as a regular GeoJSON layer.',
    },
    layerOptionsSchema: [
      {
        key: 'data',
        type: 'TopoJSONTopology | string',
        required: true,
        description: {
          es: 'Topología ya resuelta, o una URL desde la que cargarla.',
          en: 'An already resolved topology, or a URL to load it from.',
        },
      },
      {
        key: 'object',
        type: 'string | string[]',
        description: {
          es: "Qué objeto(s) de `topology.objects` convertir a features (p. ej. 'land'). Si se omite, se convierten todos.",
          en: "Which object(s) of `topology.objects` to convert to features (e.g. 'land'). If omitted, all of them are converted.",
        },
      },
      {
        key: 'style',
        type: '(feature) => Record<string, unknown>',
        description: {
          es: 'Obsoleto: usa `LayerConfig.style` (campo «Estilo» de arriba), que se aplica igual en los dos motores. Estilo por feature con las opciones de Leaflet; MapLibre lo ignora.',
          en: 'Deprecated: use `LayerConfig.style` (the "Style" field above), which applies the same on both engines. Per-feature style with Leaflet\'s options; MapLibre ignores it.',
        },
      },
      {
        key: 'pointToLayer',
        type: '(feature, latlng) => unknown',
        description: {
          es: 'Fábrica de la capa para features de tipo punto (solo Leaflet).',
          en: 'Layer factory for point features (Leaflet only).',
        },
      },
      {
        key: 'onEachFeature',
        type: '(feature, layer) => void',
        description: {
          es: 'Hook por feature, solo Leaflet.',
          en: 'Per-feature hook, Leaflet only.',
        },
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: {
          es: 'La capa terminó de cargar (incluye la conversión a GeoJSON).',
          en: 'The layer finished loading (including the conversion to GeoJSON).',
        },
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: {
          es: 'Fallo al cargar la topología, o al convertirla (p. ej. `object` no existe).',
          en: 'Loading or converting the topology failed (e.g. `object` does not exist).',
        },
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: {
          es: 'TopoJSON nunca detecta capacidades especiales (mismo motivo que GeoJSON).',
          en: 'TopoJSON never detects special capabilities (same reason as GeoJSON).',
        },
      },
      {
        name: 'feature-selected',
        payload: 'FeatureSelectedEvent',
        description: {
          es: 'El usuario hizo click en un feature. Siempre activo, igual que en GeoJSON.',
          en: 'The user clicked a feature. Always on, as with GeoJSON.',
        },
      },
    ],
    center: [20, 0],
    zoom: 1,
    exampleId: 'demo-topojson-land',
    style: LAND_STYLE,
    notes: {
      es: 'Topología pública de `world-atlas` (vía CDN de jsdelivr): las masas de tierra del mundo (`object: "land"`), sin fronteras entre países. Depende de un CDN de terceros — si está caído, verás `layer-error`. Requiere las dependencias opcionales `topojson-client` (y, si tu proyecto usa esta librería como paquete, `@types/topojson-specification` solo si quieres tipar `TopoJSONTopology` con la especificación real).',
      en: 'Public topology from `world-atlas` (via the jsdelivr CDN): the world\'s land masses (`object: "land"`), with no borders between countries. It depends on a third-party CDN — if it is down, you get `layer-error`. It requires the optional `topojson-client` dependency (and, if your project uses this library as a package, `@types/topojson-specification` only if you want to type `TopoJSONTopology` with the real specification).',
    },
  }),
  buildLayerEntry({
    id: 'layer-kml',
    name: 'Capa KML',
    title: { es: 'Capa KML', en: 'KML layer' },
    description: {
      es: 'Keyhole Markup Language (formato de Google Earth/Maps): igual que GeoJSON, pero en XML. Se convierte a GeoJSON en el cliente con la dependencia opcional `@tmcw/togeojson` (y `fflate` si es un `.kmz`, un `.kml` comprimido en zip) antes de renderizarse.',
      en: 'Keyhole Markup Language (the Google Earth/Maps format): like GeoJSON, but in XML. It is converted to GeoJSON on the client with the optional `@tmcw/togeojson` dependency (and `fflate` for a `.kmz`, a zipped `.kml`) before rendering.',
    },
    layerOptionsSchema: [
      {
        key: 'data',
        type: 'string',
        required: true,
        description: {
          es: 'URL de un `.kml`/`.kmz`, o contenido KML/XML ya cargado como texto.',
          en: 'URL of a `.kml`/`.kmz`, or KML/XML content already loaded as text.',
        },
      },
      {
        key: 'style',
        type: '(feature) => Record<string, unknown>',
        description: {
          es: 'Obsoleto: usa `LayerConfig.style` (campo «Estilo» de arriba), que se aplica igual en los dos motores. Estilo por feature con las opciones de Leaflet; MapLibre lo ignora.',
          en: 'Deprecated: use `LayerConfig.style` (the "Style" field above), which applies the same on both engines. Per-feature style with Leaflet\'s options; MapLibre ignores it.',
        },
      },
      {
        key: 'pointToLayer',
        type: '(feature, latlng) => unknown',
        description: {
          es: 'Fábrica de la capa para features de tipo punto (solo Leaflet).',
          en: 'Layer factory for point features (Leaflet only).',
        },
      },
      {
        key: 'onEachFeature',
        type: '(feature, layer) => void',
        description: {
          es: 'Hook por feature, solo Leaflet.',
          en: 'Per-feature hook, Leaflet only.',
        },
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: {
          es: 'La capa terminó de cargar (incluye el parseo del XML y la conversión).',
          en: 'The layer finished loading (including parsing the XML and converting it).',
        },
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: {
          es: 'Fallo al cargar/descomprimir/parsear el KML.',
          en: 'Loading, unzipping or parsing the KML failed.',
        },
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: {
          es: 'KML nunca detecta capacidades especiales (mismo motivo que GeoJSON).',
          en: 'KML never detects special capabilities (same reason as GeoJSON).',
        },
      },
      {
        name: 'feature-selected',
        payload: 'FeatureSelectedEvent',
        description: {
          es: 'El usuario hizo click en un feature. Siempre activo, igual que en GeoJSON.',
          en: 'The user clicked a feature. Always on, as with GeoJSON.',
        },
      },
    ],
    center: [40.4168, -3.7038],
    zoom: 13,
    exampleId: 'demo-kml-madrid',
    style: MADRID_STYLE,
    notes: {
      es: 'Datos 100% locales (contenido KML como texto, sin fetch): mismo punto y polígono que el ejemplo GeoJSON, para comparar. Para un `.kmz` (zip) se necesita además la dependencia opcional `fflate`.',
      en: '100% local data (KML content as text, no fetch): the same point and polygon as the GeoJSON example, for comparison. A `.kmz` (zip) also needs the optional `fflate` dependency.',
    },
  }),
  buildLayerEntry({
    id: 'layer-mvt',
    name: 'Capa MVT',
    title: { es: 'Capa MVT', en: 'MVT layer' },
    description: {
      es: 'Mapbox Vector Tiles: geometría vectorial real (clicable, como GeoJSON/WFS) pero servida por teselas protobuf según el viewport/zoom, en vez de todo de golpe — pensado para datasets grandes. En Leaflet se apoya en la dependencia opcional `leaflet.vectorgrid`; en MapLibre usa su soporte nativo de fuentes `vector` (es, literalmente, el formato para el que se diseñó MapLibre).',
      en: 'Mapbox Vector Tiles: real vector geometry (clickable, like GeoJSON/WFS) but served as protobuf tiles according to the viewport/zoom, instead of all at once — meant for large datasets. On Leaflet it relies on the optional `leaflet.vectorgrid` dependency; on MapLibre it uses its native support for `vector` sources (it is, literally, the format MapLibre was designed for).',
    },
    layerOptionsSchema: [
      {
        key: 'url',
        type: 'string',
        required: true,
        description: {
          es: "Plantilla de URL de teselas, p. ej. 'https://.../{z}/{x}/{y}.pbf'.",
          en: "Tile URL template, e.g. 'https://.../{z}/{x}/{y}.pbf'.",
        },
      },
      {
        key: 'sourceLayer',
        type: 'string',
        required: true,
        description: {
          es: 'Nombre de la sub-capa dentro de la tesela a renderizar (una tesela MVT suele empaquetar varias, p. ej. "water", "roads"...).',
          en: 'Name of the sub-layer inside the tile to render (an MVT tile usually packs several, e.g. "water", "roads"...).',
        },
      },
      {
        key: 'attribution',
        type: 'string',
        description: { es: 'Atribución de este proveedor.', en: 'Attribution of this provider.' },
      },
      {
        key: 'minZoom',
        type: 'number',
        description: {
          es: 'Zoom mínimo al que el proveedor sirve teselas.',
          en: 'Minimum zoom at which the provider serves tiles.',
        },
      },
      {
        key: 'maxZoom',
        type: 'number',
        description: {
          es: 'Zoom máximo al que el proveedor sirve teselas.',
          en: 'Maximum zoom at which the provider serves tiles.',
        },
      },
      {
        key: 'style',
        type: '(properties, zoom) => Record<string, unknown>',
        description: {
          es: 'Obsoleto: usa `LayerConfig.style` (campo «Estilo» de arriba). Estilo por feature con las opciones de Leaflet (`leaflet.vectorgrid`); MapLibre lo ignora.',
          en: 'Deprecated: use `LayerConfig.style` (the "Style" field above). Per-feature style with Leaflet\'s options (`leaflet.vectorgrid`); MapLibre ignores it.',
        },
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: { es: 'La capa terminó de cargar.', en: 'The layer finished loading.' },
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: { es: 'Fallo al cargar la capa.', en: 'The layer failed to load.' },
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: {
          es: 'MVT nunca detecta capacidades especiales (mismo motivo que GeoJSON).',
          en: 'MVT never detects special capabilities (same reason as GeoJSON).',
        },
      },
      {
        name: 'feature-selected',
        payload: 'FeatureSelectedEvent',
        description: {
          es: 'El usuario hizo click en un feature. En Leaflet solo trae `properties` (sin geometría): `leaflet.vectorgrid` no la expone en el evento de click.',
          en: 'The user clicked a feature. On Leaflet it only carries `properties` (no geometry): `leaflet.vectorgrid` does not expose it in the click event.',
        },
      },
    ],
    center: [20, 0],
    zoom: 1,
    exampleId: 'demo-mvt-countries',
    style: COUNTRIES_STYLE,
    notes: {
      es: 'El propio dataset de demostración de MapLibre GL JS (países del mundo), servido como MVT en vez de como un único GeoJSON: mismo tipo de datos que el ejemplo TopoJSON, pero pedido por teselas. `sourceLayer: "countries"` es una de las tres sub-capas que trae ese dataset (las otras son "geolines" y "centroids"). Depende de un servidor de terceros — si está caído, verás `layer-error` en vez de que se rompa el playground.',
      en: 'MapLibre GL JS\'s own demo dataset (the world\'s countries), served as MVT instead of as a single GeoJSON: the same kind of data as the TopoJSON example, but requested by tiles. `sourceLayer: "countries"` is one of the three sub-layers of that dataset (the others are "geolines" and "centroids"). It depends on a third-party server — if it is down, you get `layer-error` instead of a broken playground.',
    },
  }),
  buildLayerEntry({
    id: 'layer-tiles',
    name: 'Capa de teselas (Tiles)',
    title: { es: 'Capa de teselas (Tiles)', en: 'Tile layer (Tiles)' },
    description: {
      es: 'Superpone una capa ráster de teselas (XYZ) adicional sobre el basemap, con su propia opacidad — p. ej. una capa de relieve o de un servidor propio, distinta del basemap. Es la capa más simple: no tiene features individuales, solo imágenes.',
      en: 'Overlays an additional raster tile layer (XYZ) on the basemap, with its own opacity — e.g. a relief layer or one from your own server, different from the basemap. It is the simplest layer: it has no individual features, only images.',
    },
    layerOptionsSchema: [
      {
        key: 'url',
        type: 'string',
        required: true,
        description: {
          es: "Plantilla de URL, p. ej. 'https://tile.opentopomap.org/{z}/{x}/{y}.png'.",
          en: "URL template, e.g. 'https://tile.opentopomap.org/{z}/{x}/{y}.png'.",
        },
      },
      {
        key: 'attribution',
        type: 'string',
        description: {
          es: 'Atribución de este proveedor de teselas.',
          en: 'Attribution of this tile provider.',
        },
      },
      {
        key: 'maxZoom',
        type: 'number',
        description: {
          es: 'Zoom máximo al que el proveedor sirve teselas.',
          en: 'Maximum zoom at which the provider serves tiles.',
        },
      },
      {
        key: 'minZoom',
        type: 'number',
        description: {
          es: 'Zoom mínimo al que el proveedor sirve teselas.',
          en: 'Minimum zoom at which the provider serves tiles.',
        },
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: { es: 'La capa terminó de cargar.', en: 'The layer finished loading.' },
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: { es: 'Fallo al cargar la capa.', en: 'The layer failed to load.' },
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: {
          es: 'Tiles nunca detecta capacidades especiales.',
          en: 'Tiles never detects special capabilities.',
        },
      },
    ],
    center: [42.6, 1.0],
    zoom: 8,
    exampleId: 'demo-tiles-opentopo',
    style: RASTER_ADJUSTMENTS,
    notes: {
      es: 'OpenTopoMap (relieve/topográfico) superpuesto con opacidad 0.85 sobre el basemap de OpenStreetMap, centrado en los Pirineos para que se note el relieve. No admite click en features (es una imagen, no datos vectoriales): no emite `feature-selected`.',
      en: 'OpenTopoMap (relief/topographic) overlaid with 0.85 opacity on the OpenStreetMap basemap, centered on the Pyrenees so the relief stands out. It does not support clicking features (it is an image, not vector data): it does not emit `feature-selected`.',
    },
  }),
  buildLayerEntry({
    id: 'layer-wmts',
    name: 'Capa WMTS',
    title: { es: 'Capa WMTS', en: 'WMTS layer' },
    description: {
      es: 'Web Map Tile Service: como WMS, el servidor devuelve la capa ya renderizada (sin datos vectoriales), pero como teselas pre-generadas y fijas en vez de una imagen a medida por petición — más barato de servir para el proveedor. Admite tanto endpoints RESTful (una plantilla de teselas) como KVP (`layer`/`tileMatrixSet`/`format`, con los que se construye la petición `GetTile`); `buildWmtsTileUrl` detecta cuál es cuál a partir de `url`.',
      en: 'Web Map Tile Service: like WMS, the server returns the layer already rendered (no vector data), but as fixed, pre-generated tiles instead of a custom image per request — cheaper to serve for the provider. It supports both RESTful endpoints (a tile template) and KVP ones (`layer`/`tileMatrixSet`/`format`, from which the `GetTile` request is built); `buildWmtsTileUrl` tells which is which from `url`.',
    },
    layerOptionsSchema: [
      {
        key: 'url',
        type: 'string',
        required: true,
        description: {
          es: 'Endpoint base del servicio WMTS (estilo KVP), o una plantilla de teselas ya resuelta (estilo RESTful, con {z}/{x}/{y} o {TileMatrix}/{TileRow}/{TileCol}).',
          en: 'Base endpoint of the WMTS service (KVP style), or an already resolved tile template (RESTful style, with {z}/{x}/{y} or {TileMatrix}/{TileRow}/{TileCol}).',
        },
      },
      {
        key: 'layer',
        type: 'string',
        description: {
          es: 'Nombre de la capa en el servidor. Solo aplica al estilo KVP.',
          en: 'Name of the layer on the server. KVP style only.',
        },
      },
      {
        key: 'style',
        type: 'string',
        description: {
          es: "Nombre del estilo. @default 'default'",
          en: "Style name. @default 'default'",
        },
      },
      {
        key: 'tileMatrixSet',
        type: 'string',
        description: {
          es: "Identificador del TileMatrixSet. @default 'EPSG:3857'",
          en: "TileMatrixSet identifier. @default 'EPSG:3857'",
        },
      },
      {
        key: 'format',
        type: 'string',
        description: { es: "@default 'image/png'", en: "@default 'image/png'" },
      },
      {
        key: 'version',
        type: 'string',
        description: {
          es: "Versión del protocolo WMTS. @default '1.0.0'",
          en: "WMTS protocol version. @default '1.0.0'",
        },
      },
      {
        key: 'attribution',
        type: 'string',
        description: { es: 'Atribución de este proveedor.', en: 'Attribution of this provider.' },
      },
      {
        key: 'maxZoom',
        type: 'number',
        description: {
          es: 'Zoom máximo al que el proveedor sirve teselas.',
          en: 'Maximum zoom at which the provider serves tiles.',
        },
      },
      {
        key: 'minZoom',
        type: 'number',
        description: {
          es: 'Zoom mínimo al que el proveedor sirve teselas.',
          en: 'Minimum zoom at which the provider serves tiles.',
        },
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: { es: 'La capa terminó de cargar.', en: 'The layer finished loading.' },
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: { es: 'Fallo al cargar la capa.', en: 'The layer failed to load.' },
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: {
          es: 'WMTS nunca detecta capacidades especiales (comparte detección con Tiles).',
          en: 'WMTS never detects special capabilities (it shares detection with Tiles).',
        },
      },
    ],
    center: [40.2, -3.7],
    zoom: 6,
    exampleId: 'demo-wmts-ign-mtn',
    style: RASTER_ADJUSTMENTS,
    notes: {
      es: 'WMTS público del IGN español (Mapa Topográfico Nacional), estilo KVP: `url` es solo el endpoint base, y `buildWmtsTileUrl` construye la petición `GetTile` con `layer: "MTN"`, `tileMatrixSet: "GoogleMapsCompatible"` y `format: "image/jpeg"`. Como toda imagen ráster, no admite click en features: no emite `feature-selected`. Depende de un servidor de terceros — si está caído, verás `layer-error` en vez de que se rompa el playground.',
      en: 'Public WMTS of Spain\'s IGN (Mapa Topográfico Nacional), KVP style: `url` is just the base endpoint, and `buildWmtsTileUrl` builds the `GetTile` request with `layer: "MTN"`, `tileMatrixSet: "GoogleMapsCompatible"` and `format: "image/jpeg"`. Like any raster image, it does not support clicking features: it does not emit `feature-selected`. It depends on a third-party server — if it is down, you get `layer-error` instead of a broken playground.',
    },
  }),
  buildLayerEntry({
    id: 'layer-cog',
    name: 'Capa COG',
    title: { es: 'Capa COG', en: 'COG layer' },
    description: {
      es: 'Cloud Optimized GeoTIFF: un GeoTIFF teselado internamente (con overviews) para que el cliente pida solo los bytes que necesita por HTTP Range, sin servidor de teselas intermedio — solo un fichero en un storage cualquiera (S3, GCS, un servidor estático...). En Leaflet se apoya en `georaster` + `georaster-layer-for-leaflet`; en MapLibre, en el protocolo `cog://` de `@geomatico/maplibre-cog-protocol` (que exige que el COG esté en EPSG:3857: no reproyecta).',
      en: 'Cloud Optimized GeoTIFF: an internally tiled GeoTIFF (with overviews) so the client requests only the bytes it needs via HTTP Range, with no tile server in between — just a file in any storage (S3, GCS, a static server...). On Leaflet it relies on `georaster` + `georaster-layer-for-leaflet`; on MapLibre, on the `cog://` protocol of `@geomatico/maplibre-cog-protocol` (which requires the COG to be in EPSG:3857: it does not reproject).',
    },
    layerOptionsSchema: [
      {
        key: 'url',
        type: 'string',
        required: true,
        description: {
          es: 'URL del GeoTIFF (idealmente Cloud Optimized, en EPSG:3857).',
          en: 'URL of the GeoTIFF (ideally Cloud Optimized, in EPSG:3857).',
        },
      },
      {
        key: 'colorScale',
        type: 'string',
        description: {
          es: "Para GeoTIFFs de una sola banda: `{ min, max, colors?, breaks? }`. `colors` es una lista de `#rrggbb` o el nombre de una rampa (`'seq'`, `'div'`, `'precipitacion'`, `'temperatura'`, `'elevacion'`); con `breaks`, clases de color fijo en vez de una rampa continua (ver `createColorScale` en `src/map/layers/cog.ts`).",
          en: "For single-band GeoTIFFs: `{ min, max, colors?, breaks? }`. `colors` is a list of `#rrggbb` or the name of a ramp (`'seq'`, `'div'`, `'precipitacion'`, `'temperatura'`, `'elevacion'`); with `breaks`, fixed-color classes instead of a continuous ramp (see `createColorScale` in `src/map/layers/cog.ts`).",
        },
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: { es: 'La capa terminó de cargar.', en: 'The layer finished loading.' },
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: {
          es: 'Fallo al cargar la capa (p. ej. si el COG no está en EPSG:3857 en MapLibre).',
          en: 'The layer failed to load (e.g. if the COG is not in EPSG:3857 on MapLibre).',
        },
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: {
          es: 'COG nunca detecta capacidades especiales (comparte detección con Tiles).',
          en: 'COG never detects special capabilities (it shares detection with Tiles).',
        },
      },
    ],
    center: [41.656278, 0.501394],
    zoom: 15,
    exampleId: 'demo-cog-kriging',
    style: RASTER_ADJUSTMENTS,
    jsonOption: {
      key: 'colorScale',
      label: { es: 'colorScale (JSON)', en: 'colorScale (JSON)' },
      docType: 'COGColorScale',
      description: {
        es: "Rampa continua entre min y max, con colores #rrggbb o una rampa con nombre ('seq', 'div', 'precipitacion', 'temperatura', 'elevacion'); con breaks, una clase de color fijo por intervalo.",
        en: "Continuous ramp between min and max, with #rrggbb colors or a named ramp ('seq', 'div', 'precipitacion', 'temperatura', 'elevacion'); with breaks, one fixed-color class per interval.",
      },
    },
    notes: {
      es: "El mismo COG de una sola banda (interpolación kriging) que usa la documentación oficial de `@geomatico/maplibre-cog-protocol` para su ejemplo de rampa de color, con `colorScale: { min: 1.7, max: 1.8, colors: 'temperatura' }` — los mismos límites que ese ejemplo. Prueba en el JSON otra rampa con nombre o clases discretas (`breaks: [1.73, 1.76]`): la leyenda sale de la misma escala, con los ajustes de `style.raster` aplicados. Como toda imagen ráster, no admite click en features: no emite `feature-selected`. Depende de un servidor de terceros — si está caído, verás `layer-error` en vez de que se rompa el playground.",
      en: "The same single-band COG (kriging interpolation) that the official `@geomatico/maplibre-cog-protocol` docs use for their color ramp example, with `colorScale: { min: 1.7, max: 1.8, colors: 'temperatura' }` — the same bounds as that example. Try another named ramp or discrete classes in the JSON (`breaks: [1.73, 1.76]`): the legend comes from the same scale, with the `style.raster` adjustments applied. Like any raster image, it does not support clicking features: it does not emit `feature-selected`. It depends on a third-party server — if it is down, you get `layer-error` instead of a broken playground.",
    },
  }),
  buildLayerEntry({
    id: 'layer-vectorfield',
    name: 'Capa de campo de vectores',
    title: { es: 'Capa de campo de vectores', en: 'Vector field layer' },
    description: {
      es: 'Partículas que siguen un campo de vectores (viento, corrientes): cada una avanza con la velocidad del campo, deja una estela que se desvanece y vuelve a salir en otro sitio. Se calcula en el cliente con un canvas, igual en Leaflet y en MapLibre, sin dependencias.',
      en: "Particles that follow a vector field (wind, currents): each one moves with the field's velocity, leaves a fading trail and reappears somewhere else. It is computed on the client with a canvas, the same on Leaflet and MapLibre, with no dependencies.",
    },
    layerOptionsSchema: [
      {
        key: 'data',
        type: 'string | VectorFieldGrid | VectorFieldRecord[] | VectorFieldImage',
        required: true,
        description: {
          es: 'URL de un JSON o los datos ya resueltos: una rejilla `{ bbox, width, height, u, v }` (filas desde el norte), los dos registros de grib2json (u y v) o un PNG codificado `{ image, bbox, u: [min, max], v: [min, max] }` (rojo = u, verde = v, transparente = sin dato).',
          en: 'URL of a JSON or the data already resolved: a grid `{ bbox, width, height, u, v }` (rows from the north), the two grib2json records (u and v) or an encoded PNG `{ image, bbox, u: [min, max], v: [min, max] }` (red = u, green = v, transparent = no data).',
        },
      },
      {
        key: 'attribution',
        type: 'string',
        description: { es: 'Atribución de los datos.', en: 'Attribution of the data.' },
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: {
          es: 'La capa terminó de cargar y las partículas empiezan a moverse.',
          en: 'The layer finished loading and the particles start moving.',
        },
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: {
          es: 'Fallo al cargar la capa: los datos no se pueden descargar o no son un campo de vectores, o `style.particles` no es válido.',
          en: 'The layer failed to load: the data cannot be downloaded or is not a vector field, or `style.particles` is not valid.',
        },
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
    notes: {
      es: 'Viento sintético (sin red): cierzo por el valle del Ebro y un remolino al sur. En `style.particles`, `color` puede depender de la velocidad (`property: "speed"`, en las unidades de los datos), `density` son partículas por cada 100 × 100 px, `trail` lo que queda de la estela en cada fotograma (de 0 a menos de 1) y `speed` multiplica el avance. Con movimiento reducido, `animations="off"` en GBMap, `animation.paused` o al exportar, se pintan unas estelas cortas quietas. La leyenda sale del color de las partículas.',
      en: 'Synthetic wind (no network): the cierzo down the Ebro valley and an eddy to the south. In `style.particles`, `color` can depend on the speed (`property: "speed"`, in the data\'s units), `density` is particles per 100 × 100 px, `trail` is how much of the trail is kept each frame (from 0 to less than 1) and `speed` multiplies the movement. With reduced motion, `animations="off"` on GBMap, `animation.paused` or when exporting, short still trails are drawn. The legend comes from the particles\' color.',
    },
  }),
  buildLayerEntry({
    id: 'layer-frames',
    name: 'Capa de fotogramas',
    title: { es: 'Capa de fotogramas', en: 'Frames layer' },
    description: {
      es: 'Una secuencia de fotogramas ráster (radar, satélite) de la que se ve uno, con un fundido al pasar al siguiente. La capa es controlada: enseña `options.current`, y `GBMapTimeControls` lleva el índice, la reproducción y la velocidad con `v-model`. Cambiar de fotograma no recarga la capa: los cercanos ya están cargados.',
      en: 'A sequence of raster frames (radar, satellite) of which one is shown, with a fade when moving to the next. The layer is controlled: it shows `options.current`, and `GBMapTimeControls` handles the index, playback and speed with `v-model`. Changing frames does not reload the layer: the nearby ones are already loaded.',
    },
    layerOptionsSchema: [
      {
        key: 'frames',
        type: 'LayerFrame[]',
        required: true,
        description: {
          es: 'Los fotogramas, en orden: `{ time, url }` (teselas XYZ), `{ time, image, bbox }` (una imagen georreferenciada) o `{ time }` con `wms` (un WMS temporal, con `TIME` = `time`). Todos del mismo tipo.',
          en: 'The frames, in order: `{ time, url }` (XYZ tiles), `{ time, image, bbox }` (a georeferenced image) or `{ time }` with `wms` (a temporal WMS, with `TIME` = `time`). All of the same type.',
        },
      },
      {
        key: 'current',
        type: 'number',
        required: true,
        description: {
          es: 'Índice del fotograma que se ve. Cambiarlo no recarga la capa.',
          en: 'Index of the frame shown. Changing it does not reload the layer.',
        },
      },
      {
        key: 'wms',
        type: "Omit<WMSOptions, 'time'>",
        description: {
          es: 'El servicio de los fotogramas `{ time }`.',
          en: 'The service for `{ time }` frames.',
        },
      },
      {
        key: 'attribution',
        type: 'string',
        description: { es: 'Atribución de los datos.', en: 'Attribution of the data.' },
      },
      { key: 'minZoom', type: 'number', description: { es: '@default 0', en: '@default 0' } },
      { key: 'maxZoom', type: 'number', description: { es: '@default 19', en: '@default 19' } },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: {
          es: 'La capa terminó de cargar. No se repite al cambiar de fotograma.',
          en: 'The layer finished loading. It is not repeated when the frame changes.',
        },
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: {
          es: 'Fallo al cargar la capa: sin fotogramas, de tipos distintos, `current` fuera de la lista o `style.frames` no válido.',
          en: 'The layer failed to load: no frames, frames of different types, `current` out of the list or an invalid `style.frames`.',
        },
      },
      {
        name: 'capability-detected',
        payload: '{ layerId, capability }',
        description: {
          es: "Siempre `'temporal'`, con el rango del primer al último fotograma.",
          en: "Always `'temporal'`, with the range from the first to the last frame.",
        },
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
    notes: {
      es: 'Radar sintético (sin red): una línea de tormentas que cruza el valle del Ebro en una hora, en 12 imágenes cada 10 minutos. Pulsa reproducir en los controles: cada paso cambia `options.current` y la capa funde el fotograma anterior con el siguiente (`style.frames.fade`, en ms), sin recargarse. `style.frames.preload` es cuántos fotogramas se tienen cargados a cada lado: la capa usa como mucho `2 × preload + 1` capas del motor y las reutiliza al avanzar. Con movimiento reducido, `animations="off"` en GBMap o al exportar, el cambio es inmediato. `style.raster` ajusta el color de todos los fotogramas.',
      en: 'Synthetic radar (no network): a line of storms crossing the Ebro valley in one hour, in 12 images every 10 minutes. Press play in the controls: each step changes `options.current` and the layer fades the previous frame into the next (`style.frames.fade`, in ms), without reloading. `style.frames.preload` is how many frames are kept loaded on each side: the layer uses at most `2 × preload + 1` engine layers and reuses them as it advances. With reduced motion, `animations="off"` on GBMap or when exporting, the change is immediate. `style.raster` adjusts the color of all frames.',
    },
  }),
  buildLayerEntry({
    id: 'layer-wms',
    name: 'Capa WMS',
    title: { es: 'Capa WMS', en: 'WMS layer' },
    description: {
      es: 'Web Map Service: el servidor devuelve la capa ya renderizada como imagen (el cliente no ve los datos vectoriales, solo píxeles). Útil para servir cartografía compleja sin que el navegador tenga que procesar los datos.',
      en: 'Web Map Service: the server returns the layer already rendered as an image (the client does not see the vector data, only pixels). Useful to serve complex cartography without the browser having to process the data.',
    },
    layerOptionsSchema: [
      {
        key: 'url',
        type: 'string',
        required: true,
        description: { es: 'URL del servidor WMS.', en: 'URL of the WMS server.' },
      },
      {
        key: 'layers',
        type: 'string',
        required: true,
        description: {
          es: 'Nombre(s) de capa del servidor, separados por coma.',
          en: 'Layer name(s) on the server, comma-separated.',
        },
      },
      {
        key: 'format',
        type: 'string',
        description: { es: "@default 'image/png'", en: "@default 'image/png'" },
      },
      {
        key: 'transparent',
        type: 'boolean',
        description: {
          es: 'Fondo transparente en vez de opaco.',
          en: 'Transparent background instead of opaque.',
        },
      },
      {
        key: 'version',
        type: 'string',
        description: {
          es: "Versión del protocolo WMS. @default '1.3.0'",
          en: "WMS protocol version. @default '1.3.0'",
        },
      },
      {
        key: 'time',
        type: 'string',
        description: {
          es: "Instante para WMS temporales (p. ej. '2024-01-01' o un rango ISO).",
          en: "Instant for temporal WMS (e.g. '2024-01-01' or an ISO range).",
        },
      },
      {
        key: 'style',
        type: 'string',
        description: {
          es: 'Nombre del estilo SLD a aplicar.',
          en: 'Name of the SLD style to apply.',
        },
      },
      {
        key: 'sldBody',
        type: 'string',
        description: {
          es: 'Un SLD completo (XML) que se manda con cada GetMap y con la leyenda (`SLD_BODY`), en vez de un estilo guardado en el servidor.',
          en: 'A full SLD (XML) sent with each GetMap and with the legend (`SLD_BODY`), instead of a style stored on the server.',
        },
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: { es: 'La capa terminó de cargar.', en: 'The layer finished loading.' },
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: { es: 'Fallo al cargar la capa.', en: 'The layer failed to load.' },
      },
      {
        name: 'capability-detected',
        payload: "{ layerId, capability: 'temporal' }",
        description: {
          es: "Se detecta 'temporal' si se indica `time`, o si `layers` contiene la palabra 'time'.",
          en: "'temporal' is detected if `time` is given, or if `layers` contains the word 'time'.",
        },
      },
    ],
    center: [40.4168, -3.7038],
    zoom: 6,
    exampleId: 'demo-wms-osm',
    style: RASTER_ADJUSTMENTS,
    notes: {
      es: "Servidor WMS público de demostración (terrestris.de) sirviendo el propio OpenStreetMap como imagen: visualmente parecido al basemap, pero servido como una capa WMS real independiente. Como toda imagen ráster, no admite click en features: no emite `feature-selected`. Depende de un servidor de terceros — si está caído, verás `layer-error` en vez de que se rompa el playground. ¿Servidor GeoServer? En vez de construir la URL/`layers` a mano, usa el helper `geoServerLayer({ url, workspace, layer, mode: 'wms' })` (ver categoría \"Capa WFS\" para el ejemplo con `mode: 'wfs'`).",
      en: "Public demo WMS server (terrestris.de) serving OpenStreetMap itself as an image: it looks like the basemap, but it is served as a real, separate WMS layer. Like any raster image, it does not support clicking features: it does not emit `feature-selected`. It depends on a third-party server — if it is down, you get `layer-error` instead of a broken playground. A GeoServer server? Instead of building the URL/`layers` by hand, use the `geoServerLayer({ url, workspace, layer, mode: 'wms' })` helper (see the \"WFS layer\" entry for the example with `mode: 'wfs'`).",
    },
  }),
  buildLayerEntry({
    id: 'layer-wfs',
    name: 'Capa WFS',
    title: { es: 'Capa WFS', en: 'WFS layer' },
    description: {
      es: 'Web Feature Service: al contrario que WMS, el servidor devuelve los datos vectoriales en bruto (GeoJSON), no una imagen — por eso admite edición, filtros y (si `editable`) selección de features, cosas que una imagen WMS no puede ofrecer.',
      en: 'Web Feature Service: unlike WMS, the server returns the raw vector data (GeoJSON), not an image — which is why it supports editing, filters and (if `editable`) feature selection, things a WMS image cannot offer.',
    },
    layerOptionsSchema: [
      {
        key: 'url',
        type: 'string',
        required: true,
        description: { es: 'URL del servidor WFS.', en: 'URL of the WFS server.' },
      },
      {
        key: 'typeName',
        type: 'string',
        required: true,
        description: { es: "'workspace:featuretype'.", en: "'workspace:featuretype'." },
      },
      {
        key: 'outputFormat',
        type: 'string',
        description: { es: "@default 'application/json'", en: "@default 'application/json'" },
      },
      {
        key: 'maxFeatures',
        type: 'number',
        description: {
          es: 'Límite de features a pedir.',
          en: 'Maximum number of features to request.',
        },
      },
      {
        key: 'editable',
        type: 'boolean',
        description: {
          es: 'Si es `true`, la capa admite añadir/editar features (WFS-T) y activa el click en features (`feature-selected`).',
          en: 'If `true`, the layer supports adding/editing features (WFS-T) and turns on feature clicks (`feature-selected`).',
        },
      },
      {
        key: 'cql_filter',
        type: 'string',
        description: { es: 'Filtro CQL opcional.', en: 'Optional CQL filter.' },
      },
    ],
    events: [
      {
        name: 'layer-loaded',
        payload: 'LayerLoadedEvent',
        description: { es: 'La capa terminó de cargar.', en: 'The layer finished loading.' },
      },
      {
        name: 'layer-error',
        payload: '{ layerId, error }',
        description: { es: 'Fallo al cargar la capa.', en: 'The layer failed to load.' },
      },
      {
        name: 'capability-detected',
        payload: "{ layerId, capability: 'editable' | 'filterable' | 'searchable' }",
        description: {
          es: "'editable' si `options.editable`, 'filterable' si hay `cql_filter`, 'searchable' siempre (WFS admite búsqueda de features).",
          en: "'editable' if `options.editable`, 'filterable' if there is a `cql_filter`, 'searchable' always (WFS supports feature search).",
        },
      },
      {
        name: 'feature-selected',
        payload: 'FeatureSelectedEvent',
        description: {
          es: 'Solo si `options.editable` es `true` (no es el caso de este ejemplo).',
          en: 'Only if `options.editable` is `true` (not the case in this example).',
        },
      },
    ],
    center: [39.5, -98.35],
    zoom: 4,
    exampleId: 'demo-wfs-states',
    style: STATES_STYLE,
    notes: {
      es: 'Servidor GeoServer público de demostración (ahocevar.com): polígonos reales de los estados de EE. UU. (`topp:states`), limitado a 50 features. Este ejemplo concreto no pasa `editable: true`, así que no emite `feature-selected` (pruébalo en el "Compositor sobre mapa" añadiendo `editable: true` a la config si quieres verlo). Depende de un servidor de terceros — si está caído, verás `layer-error`. Si el servidor es GeoServer (como en este ejemplo), en vez de construir `url`/`typeName` a mano puedes usar el helper `geoServerLayer({ url, workspace, layer, mode: \'wfs\' })` — es justo como se construyó el ejemplo "GeoServer: topp:states" de las capas de ejemplo del compositor.',
      en: 'Public demo GeoServer server (ahocevar.com): real polygons of the US states (`topp:states`), limited to 50 features. This example does not pass `editable: true`, so it does not emit `feature-selected` (try it in the "Map composer" by adding `editable: true` to the config if you want to see it). It depends on a third-party server — if it is down, you get `layer-error`. If the server is GeoServer (as in this example), instead of building `url`/`typeName` by hand you can use the `geoServerLayer({ url, workspace, layer, mode: \'wfs\' })` helper — that is exactly how the "GeoServer: topp:states" example among the composer\'s sample layers was built.',
    },
  }),
  {
    id: 'gb-hydrograph-toolbar',
    name: 'GBHydrographChart: barra a medida',
    title: {
      es: 'GBHydrographChart: barra a medida',
      en: 'GBHydrographChart: custom toolbar',
    },
    category: 'charts',
    description: {
      es: 'El hidrograma con la barra de un visor de embalses: simulación elegida, datos de la avenida, fuente de la lluvia, y sus acciones propias (previsiones, percentiles y enfocar umbral) más las descargas.',
      en: 'The hydrograph with the toolbar of a reservoir viewer: chosen simulation, flood data, rain source, and its own actions (forecasts, percentiles and focus threshold) plus the downloads.',
    },
    propsSchema: [
      {
        key: 'chartLibrary',
        label: { es: 'Motor', en: 'Engine' },
        type: 'select',
        options: ['echarts', 'chartjs'],
        default: 'echarts',
        description: {
          es: 'La barra es la misma con los dos motores: es HTML de la librería.',
          en: "The toolbar is the same with both engines: it is the library's HTML.",
        },
      },
      THEME_FIELD,
    ],
    events: [
      {
        name: 'toolbar-action',
        payload: '{ id, itemId? }',
        description: {
          es: 'Botón propio pulsado u opción de un menú propio.',
          en: 'A custom button was pressed or a custom menu option chosen.',
        },
      },
      {
        name: 'toolbar-change',
        payload: '{ id, value }',
        description: {
          es: 'Valor nuevo de un selector propio (aquí, la lluvia).',
          en: 'New value of a custom selector (here, the rain).',
        },
      },
      {
        name: 'update:visibleForecasts',
        payload: 'string[]',
        description: {
          es: 'Selector de previsiones del hidrograma.',
          en: "The hydrograph's forecast selector.",
        },
      },
      {
        name: 'update:bands',
        payload: 'HydroBand[]',
        description: { es: 'Botón de percentiles.', en: 'Percentiles button.' },
      },
      {
        name: 'threshold-focus',
        payload: 'HydroThreshold | null',
        description: {
          es: 'Enfocar umbral: el enfocado, o null al volver a todos.',
          en: 'Focus threshold: the focused one, or null when going back to all.',
        },
      },
    ],
    toProps: (values) =>
      Object.fromEntries(Object.entries(values).filter(([, value]) => value !== '')),
    toSnippet: () => hydrographToolbarExample.code,
    examples: [hydrographToolbarExample],
    notes: {
      es: 'Prueba: cambia de simulación (el chip), elige la lluvia (los datos de la avenida se recalculan), oculta una previsión (las demás no cambian de color), oculta los percentiles y pulsa "Enfocar umbral" varias veces. Todo se maneja con el teclado: Tab hasta un botón, ↓ abre los menús.',
      en: 'Try it: change the simulation (the chip), pick the rain (the flood data is recomputed), hide a forecast (the others keep their color), hide the percentiles and press "Focus threshold" several times. Everything works with the keyboard: Tab to a button, ↓ opens the menus.',
    },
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
      es: 'Layout de aplicación de mapa: barra corporativa, barra de iconos que abre el panel de cada sección (empuja el mapa), panel de detalle que entra por la derecha y panel inferior bajo el mapa. En móvil, la barra va abajo, las secciones salen de su menú y suben desde abajo, igual que el panel inferior. El ejemplo enlaza la tabla de estaciones del panel inferior con el mapa: al pasar por una fila se resalta su punto, y al elegir una estación (en la tabla o en el mapa) se abre su ficha. Usa los presets Móvil/Tableta/Escritorio para verlo.',
      en: "Map application layout: a corporate bar, an icon bar that opens each section's panel (pushing the map), a detail panel that comes in from the right and a bottom panel below the map. On mobile, the bar goes to the bottom, and sections come from its menu and rise from the bottom, like the bottom panel. The example links the stations table in the bottom panel with the map: hovering a row highlights its point, and picking a station (in the table or on the map) opens its card. Use the Mobile/Tablet/Desktop presets to see it.",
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
        default: 380,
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
        key: 'bottomOpen',
        label: { es: 'Panel inferior abierto (v-model)', en: 'Bottom panel open (v-model)' },
        type: 'boolean',
        default: false,
        description: {
          es: 'Sube desde abajo del mapa con el slot bottom (en el ejemplo, una tabla de estaciones; también se abre con el botón sobre el mapa). En móvil sube como las secciones: abrir uno cierra el otro.',
          en: 'Rises from the bottom of the map with the bottom slot (a table of stations in the example; the button over the map opens it too). On mobile it rises like the sections: opening one closes the other.',
        },
      },
      {
        key: 'bottomCollapsed',
        label: { es: 'Panel inferior plegado (v-model)', en: 'Bottom panel collapsed (v-model)' },
        type: 'boolean',
        default: false,
        description: {
          es: 'Solo la cabecera, como una pestaña en el borde. También con su botón.',
          en: 'Only the header, like a tab on the edge. Also with its button.',
        },
      },
      {
        key: 'bottomHeight',
        label: { es: 'Altura del panel inferior (v-model)', en: 'Bottom panel height (v-model)' },
        type: 'number',
        default: 0,
        min: 0,
        max: 800,
        step: 20,
        docType: 'number | undefined',
        description: {
          es: '0 = sin prop: el 40 % del contenido.',
          en: '0 = no prop: 40% of the content.',
        },
      },
      {
        key: 'bottomResizable',
        label: { es: 'Panel inferior redimensionable', en: 'Resizable bottom panel' },
        type: 'boolean',
        default: false,
        description: {
          es: 'Asa en su borde superior: arrastrar o flechas; doble clic o Inicio vuelve a la altura por defecto.',
          en: 'Handle on its top edge: drag or use the arrows; double-click or Home goes back to the default height.',
        },
      },
      {
        key: 'bottomMinHeight',
        label: { es: 'Altura mínima del panel inferior', en: 'Bottom panel minimum height' },
        type: 'number',
        default: 120,
        min: 48,
        max: 400,
        step: 20,
      },
      {
        key: 'bottomMaxHeight',
        label: { es: 'Altura máxima del panel inferior', en: 'Bottom panel maximum height' },
        type: 'string',
        default: '70%',
        docType: 'number | `${number}%`',
        description: {
          es: "En porcentaje ('70%') o en px (un número).",
          en: "As a percentage ('70%') or in px (a number).",
        },
      },
      {
        key: 'bottomMode',
        label: { es: 'Panel inferior', en: 'Bottom panel' },
        type: 'select',
        options: ['push', 'overlay'],
        docType: "'push' | 'overlay'",
        default: 'push',
        description: {
          es: 'push: encoge el mapa. overlay: lo tapa sin cambiarlo de tamaño.',
          en: 'push: shrinks the map. overlay: covers it without resizing it.',
        },
      },
      {
        key: 'bottomSpan',
        label: { es: 'Ancho del panel inferior', en: 'Bottom panel width' },
        type: 'select',
        options: ['main', 'full'],
        docType: "'main' | 'full'",
        default: 'main',
        description: {
          es: 'main: hasta el detalle, si tiene ancho. full: todo el ancho, y el detalle se acorta por encima.',
          en: 'main: up to the detail, if it has a width. full: the whole width, and the detail gets shorter above it.',
        },
      },
      {
        key: 'bottomLabel',
        label: { es: 'Título del panel inferior', en: 'Bottom panel title' },
        type: 'string',
        default: 'Estaciones',
      },
      {
        key: 'bottomCloseButton',
        label: { es: 'Botón de cerrar el panel inferior', en: 'Bottom panel close button' },
        type: 'boolean',
        default: true,
      },
      {
        key: 'bottomCollapsible',
        label: { es: 'Botón de plegar el panel inferior', en: 'Bottom panel collapse button' },
        type: 'boolean',
        default: true,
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
          es: 'Se pulsó una sección (o se cerró el panel, también al abrir el panel inferior en móvil): para v-model:active-section.',
          en: 'A section was clicked (or the panel closed, also when the bottom panel opens on mobile): for v-model:active-section.',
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
      {
        name: 'update:bottomOpen',
        payload: 'boolean',
        description: {
          es: 'Se cerró el panel inferior (botón, Escape o, en móvil, al abrir una sección): para v-model:bottom-open.',
          en: 'The bottom panel closed (button, Escape or, on mobile, when a section opens): for v-model:bottom-open.',
        },
      },
      {
        name: 'update:bottomCollapsed',
        payload: 'boolean',
        description: {
          es: 'Se plegó o desplegó el panel inferior: para v-model:bottom-collapsed.',
          en: 'The bottom panel was collapsed or expanded: for v-model:bottom-collapsed.',
        },
      },
      {
        name: 'update:bottomHeight',
        payload: 'number | undefined',
        description: {
          es: 'Se arrastró el asa del panel inferior (o undefined al volver a la altura por defecto): para v-model:bottom-height.',
          en: 'The bottom panel handle was dragged (or undefined when going back to the default height): for v-model:bottom-height.',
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
      'onUpdate:bottomOpen': (open) => {
        values.bottomOpen = open
        log('update:bottomOpen', open)
      },
      'onUpdate:bottomCollapsed': (collapsed) => {
        values.bottomCollapsed = collapsed
        log('update:bottomCollapsed', collapsed)
      },
      'onUpdate:bottomHeight': (height) => {
        values.bottomHeight = height ?? 0
        log('update:bottomHeight', height)
      },
    }),
  },
  ...layoutEntries,
  ...formsEntries,
  ...detailEntries,
  ...tableEntries,
  ...chartEntries,
]

export function getEntry(id: string): RegistryEntry | undefined {
  return registry.find((entry) => entry.id === id)
}
