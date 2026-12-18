<template>
  <div class="gb-map-container">
    <div ref="containerEl" class="gb-map-container__surface" />
    <div v-if="loadError" class="gb-map-container__error">{{ loadError }}</div>
    <div class="gb-map-container__overlay">
      <slot />
      <GBMapFeatureTooltip v-if="hasTooltips" :layers="layers" />
      <GBMapFeaturePopup v-if="$slots.popup" :layers="layers" :trigger="popupTrigger">
        <template #default="popup">
          <slot name="popup" v-bind="popup" />
        </template>
      </GBMapFeaturePopup>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import { useIconResolver } from '@/core/composables/useIcons'
import type * as L from 'leaflet'
import type {
  MapLibreMap,
  MapMouseEvent as MapLibreMouseEvent,
  MapOptions as MapLibreMapOptions,
  NavigationControl as MapLibreNavigationControl,
} from 'maplibre-gl'
import { resolveNamespace } from '@/core/utils/resolveNamespace'
import GBMapFeatureTooltip from './GBMapFeatureTooltip.vue'
import GBMapFeaturePopup from './GBMapFeaturePopup.vue'
import { provideMapAdapter } from '@/map/composables/useMapAdapter'
import { useLayerManager } from '@/map/composables/useLayerManager'
import { useMapColors } from '@/map/composables/useMapColors'
import { useAnimationClock } from '@/map/composables/useAnimationClock'
import { useMaplibreWorker, warnMissingMaplibreWorker } from '@/map/composables/useMaplibreWorker'
import type { FeatureSelectedEvent, LayerConfig, LayerLoadedEvent } from '@/map/types/layers'
import type { MapAnimations } from '@/map/types/map'
import type { MapPopupSlotProps, MapPopupTrigger } from '@/map/types/GBMapFeaturePopupProps'
import { readTokenColor } from '@/core/utils/readTokens'
import { createMapAdapterHub } from '@/map/adapters/hub'
import { buildRasterStyle, type ResolvedBaseLayer } from '@/map/adapters/basemap'
import { TILE_CROSS_ORIGIN } from '@/map/adapters/capture'
import { createLeafletEngine } from '@/map/adapters/leaflet'
import { createMaplibreEngine } from '@/map/adapters/maplibre'
import { ensureCogProtocol } from '@/map/layers'
import { createIconPathResolver } from '@/map/utils/markerSymbol'
import { warnIfEngineCssMissing } from '@/map/utils/engineCss'

/**
 * Contenedor de mapa agnóstico de la librería de mapas subyacente.
 *
 * Instancia Leaflet o MapLibre GL JS según `mapLibrary`, cargados de forma
 * perezosa vía `import()` dinámico — así ninguno de los dos es una
 * dependencia obligatoria del paquete (son `peerDependencies` opcionales):
 * solo se resuelven en tiempo de ejecución si el proyecto consumidor los
 * tiene instalados y usa `GBMap`. Por defecto muestra un mapa base de
 * OpenStreetMap (teselas ráster) para cualquiera de los dos motores.
 *
 * El resto de widgets de la librería nunca dependen de este componente ni
 * importan Leaflet/MapLibre directamente: se comunican con el mapa a través
 * de un `MapAdapter` (ver `src/map/types/map.ts`).
 *
 * El slot por defecto se renderiza en una capa superpuesta al mapa (mismo
 * tamaño, posicionada en absoluto), pensada para alojar los widgets de esta
 * librería posicionados sobre el mapa. A esos widgets les provee un
 * `MapAdapter` (`provideMapAdapter`) con el que mueven la vista (`flyTo`),
 * pintan sus gráficos y piden un modo de interacción, en los dos motores. El
 * mismo adaptador se expone como `adapter`, para widgets fuera del mapa.
 *
 * @example Widgets superpuestos, en modo controlado
 * ```vue
 * <GBMap ref="mapRef" map-library="leaflet" :center="[40.4168, -3.7038]" :zoom="6">
 *   <GBMapTimeControls :timeline="timeline" v-model:current-time-index="index" v-model:is-playing="playing" />
 * </GBMap>
 * ```
 *
 * @example Popup propio por capa (cualquier componente, igual en los dos motores)
 * ```vue
 * <GBMap :center="[41.65, -0.88]" :zoom="8" :layers="layers">
 *   <template #popup="{ layer, properties, close }">
 *     <StationCard v-if="layer.id === 'stations'" :station="properties" @done="close" />
 *   </template>
 * </GBMap>
 * ```
 *
 * @example Capas dinámicas declarativas
 * ```vue
 * <GBMap
 *   :center="[40.4168, -3.7038]"
 *   :zoom="6"
 *   :layers="myLayers"
 *   @capability-detected="({ capability }) => (showTimeControls = capability === 'temporal')"
 * />
 * ```
 */
export interface GBMapProps {
  /** Motor de mapas a instanciar. @default 'leaflet' */
  mapLibrary?: 'leaflet' | 'maplibre'
  /** Centro del mapa, en `[lat, lng]`. */
  center: [number, number]
  /** Nivel de zoom. */
  zoom: number
  /**
   * Capas dinámicas a cargar sobre el mapa (GeoJSON, TopoJSON, KML, WMS, WFS,
   * Tiles, WMTS, COG, MVT; para GeoServer usa el helper `geoServerLayer()`, que no es un tipo
   * aparte), gestionadas internamente con `useLayerManager`. Se cargan al
   * montar (y al recrear el mapa, si cambia `mapLibrary`) y se sincronizan
   * reactivamente con este array: añadir, quitar o cambiar un elemento
   * añade, quita o recarga esa capa concreta.
   * @default []
   */
  layers?: LayerConfig[]
  /**
   * Límites máximos de navegación (el usuario no puede hacer pan fuera de
   * ellos): `[[latSur, lngOeste], [latNorte, lngEste]]`.
   */
  maxBounds?: [[number, number], [number, number]]
  /** Nivel de zoom mínimo permitido. */
  minZoom?: number
  /** Nivel de zoom máximo permitido. */
  maxZoom?: number
  /**
   * Si se indica (o cambia), encuadra el mapa a este bbox con `fitBounds`:
   * `[[latSur, lngOeste], [latNorte, lngEste]]`. Útil tras cargar una capa de
   * extensión desconocida. Para encuadrar de forma imperativa sin depender
   * de esta prop, usa el método `fitBounds` expuesto por el componente.
   */
  bounds?: [[number, number], [number, number]]
  /**
   * Si es `false`, desactiva el pan/zoom/click del usuario (mapa de solo
   * lectura, p. ej. para miniaturas o informes). @default true
   */
  interactive?: boolean
  /** Muestra los controles nativos de zoom (+/-). @default true */
  zoomControl?: boolean
  /** Muestra el control nativo de atribución. @default true */
  attributionControl?: boolean
  /**
   * Animaciones de las capas (`line.flow`, `point.pulse`). `'auto'` las mueve,
   * salvo con `prefers-reduced-motion`; `'off'` las deja en su versión quieta.
   * Se pausan solas con la pestaña oculta o el mapa fuera de la vista.
   *
   * @default 'auto'
   */
  animations?: MapAnimations
  /**
   * Inclinación 3D del mapa, en grados (0 = vista cenital). Solo tiene
   * efecto con `mapLibrary="maplibre"`; Leaflet es estrictamente 2D y la
   * ignora. Úsalo con `v-model:pitch`. @default 0
   */
  pitch?: number
  /**
   * Rotación del mapa, en grados. Solo tiene efecto con
   * `mapLibrary="maplibre"`. Úsalo con `v-model:bearing`. @default 0
   */
  bearing?: number
  /**
   * Terreno 3D (relieve real, vía `map.setTerrain`) a partir de un DEM. Solo
   * tiene efecto con `mapLibrary="maplibre"`; Leaflet es estrictamente 2D y
   * la ignora. Combínalo con `pitch` para verlo en perspectiva: sin
   * inclinación, el relieve 3D no se aprecia (es solo una vista cenital del
   * mismo terreno). @default undefined (sin terreno)
   */
  terrain?: TerrainConfig
  /**
   * Basemaps disponibles. El caso simple (un único basemap fijo) es una
   * lista de un elemento; el caso con varios intercambiables es una lista
   * de 2+. GBMap no incluye ningún selector: es un componente controlado,
   * pensado para pilotarse desde un widget aparte (o tu propia UI) que lea
   * `basemaps` y escriba en `v-model:basemap`. Cambiar de basemap recrea el
   * mapa (igual que cambiar `mapLibrary`), recargando también `layers`.
   * @default Un único basemap de OpenStreetMap.
   */
  basemaps?: BasemapOption[]
  /**
   * Id del basemap activo (de `basemaps`). Componente controlado: usa
   * `v-model:basemap`. @default El primer elemento de `basemaps`.
   */
  basemap?: string
  /**
   * URL del Web Worker de MapLibre, ya preparada por el bundler del proyecto
   * (con Vite: `import url from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'`).
   * Mejor una vez para toda la app con `provideMaplibreWorker`. Solo se usa
   * con `map-library="maplibre"`.
   * @default La de `provideMaplibreWorker`. Sin ninguna, MapLibre busca el worker
   * junto a su propio archivo, lo que falla cuando un bundler lo empaqueta.
   */
  maplibreWorkerUrl?: string
  /**
   * Cuándo se abre el popup de las capas (el slot `#popup`): `'click'` al
   * hacer clic en un elemento, y se queda abierto hasta cerrarlo; `'hover'`
   * al pasar el puntero, y solo informa. Sin slot `#popup` no hay popup.
   * @default 'click'
   */
  popupTrigger?: MapPopupTrigger
}

/** Un basemap seleccionable vía la prop `basemaps` de {@link GBMapProps}. */
export interface BasemapOption {
  id: string
  /** Etiqueta identificativa (útil para tu propia UI de selección). */
  name: string
  /**
   * URL de teselas (plantilla `{z}/{x}/{y}`), usada como capa base en
   * Leaflet y como fuente ráster del estilo por defecto en MapLibre.
   */
  tileLayer?: string
  /** Estilo de MapLibre GL JS. Si se indica, tiene prioridad sobre `tileLayer` en ese motor. */
  style?: string | Record<string, unknown>
  /** Atribución de este basemap. @default Atribución de OpenStreetMap. */
  attribution?: string
  /**
   * URL de una imagen de miniatura para mostrar en selectores de basemap (p.
   * ej. `GBMapBasemapsSelector`). Si se omite, esos widgets muestran un
   * marcador de posición con la inicial de `name`.
   */
  thumbnail?: string
}

/**
 * Configuración de terreno 3D vía la prop `terrain` de {@link GBMapProps}.
 * Solo tiene efecto con `mapLibrary="maplibre"`.
 */
export interface TerrainConfig {
  /**
   * URL del DEM: una plantilla de teselas terrain-RGB corriente (con
   * `{z}/{x}/{y}`), o la URL de un GeoTIFF de elevación (idealmente un COG,
   * en EPSG:3857) — se resuelve vía el protocolo `cog://#dem` de
   * `@geomatico/maplibre-cog-protocol`, la misma dependencia opcional que ya
   * usan las capas de tipo `'cog'` (ver `src/map/layers/maplibre.ts`).
   */
  url: string
  /** Multiplicador de la exageración vertical del relieve. @default 1 */
  exaggeration?: number
  /**
   * Codificación de las teselas terrain-RGB (`'mapbox'` o `'terrarium'`). No
   * aplica si `url` es un GeoTIFF: el protocolo `cog://#dem` ya lo codifica
   * él mismo. @default 'mapbox'
   */
  encoding?: 'mapbox' | 'terrarium'
  /** Tamaño de tesela esperado por la fuente `raster-dem`. @default 256 */
  tileSize?: number
}

/** Capacidad de una capa relevante para decidir qué widget mostrar (ver evento `capability-detected`). */
export type LayerCapabilityName = 'temporal' | 'editable' | 'filterable' | 'searchable'

/** Atribución obligatoria de OpenStreetMap. */
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

/** Color de los gráficos de los widgets si el tema no define `--gb-color-primary`. */
const FALLBACK_GRAPHIC_COLOR = '#2563eb'

/** Id fijo de la fuente `raster-dem` que respalda la prop `terrain`. */
const TERRAIN_SOURCE_ID = 'gb-map-terrain-dem'

/**
 * El mapa se está moviendo porque cambiaron las props (`v-model:center` o
 * `zoom`), no el usuario. Ese movimiento no se vuelve a emitir: Leaflet
 * ajusta el centro a la rejilla de píxeles, y emitirlo pisaría el valor que
 * acaba de poner el proyecto con otro ligeramente distinto. Solo vale `true`
 * durante el `setView`/`jumpTo` síncrono del watcher de `center`/`zoom`.
 */
let movingFromProps = false

interface MaplibreNamespace {
  Map: new (options: MapLibreMapOptions) => MapLibreMap
  NavigationControl: new () => MapLibreNavigationControl
  setWorkerUrl: (url: string) => void
}

/**
 * Leaflet y MapLibre solo se reajustan al cambiar la ventana. Si cambia el
 * contenedor (un panel lateral que se abre y empuja el mapa, una rejilla...),
 * hay que avisarles; si no, el mapa queda descuadrado con teselas grises.
 */
let resizeObserver: ResizeObserver | undefined
/**
 * Motor del mapa vivo (`mapInstance`), o `null` si no hay. No sirve
 * `props.mapLibrary`: al cambiarla, la prop ya dice el motor nuevo mientras
 * el mapa viejo sigue vivo, y un watcher que se dispare en la misma
 * actualización (p. ej. el de `center`) llamaría a la API equivocada.
 */
let liveLibrary: GBMapProps['mapLibrary'] | null = null
let resizeFrame = 0

/**
 * Color primario resuelto para los gráficos de los widgets, con la clave
 * (color-scheme y valor del token) con que se resolvió: solo se vuelve a
 * resolver si cambia el tema, no en cada repintado (al medir, uno por
 * movimiento del ratón).
 */
let graphicColorCache: { key: string; color: string } | null = null

const props = withDefaults(defineProps<GBMapProps>(), {
  mapLibrary: 'leaflet',
  layers: () => [],
  maxBounds: undefined,
  minZoom: undefined,
  maxZoom: undefined,
  bounds: undefined,
  interactive: true,
  zoomControl: true,
  attributionControl: true,
  animations: 'auto',
  pitch: 0,
  bearing: 0,
  terrain: undefined,
  basemaps: () => [],
  basemap: undefined,
  maplibreWorkerUrl: undefined,
  popupTrigger: 'click',
})

const emit = defineEmits<{
  /** El mapa terminó de inicializarse (o se reinicializó, p. ej. tras cambiar `mapLibrary`). */
  'map-ready': [map: L.Map | MapLibreMap]
  /** El usuario cambió el centro del mapa (pan). Úsalo con `v-model:center`. */
  'update:center': [center: [number, number]]
  /** El usuario cambió el zoom del mapa. Úsalo con `v-model:zoom`. */
  'update:zoom': [zoom: number]
  /** El usuario cambió la inclinación 3D (solo MapLibre). Úsalo con `v-model:pitch`. */
  'update:pitch': [pitch: number]
  /** El usuario rotó el mapa (solo MapLibre). Úsalo con `v-model:bearing`. */
  'update:bearing': [bearing: number]
  /** El basemap activo cambió. Úsalo con `v-model:basemap`. */
  'update:basemap': [id: string]
  /** Click en el mapa que no ha encontrado ningún feature (para eso está `feature-selected`). */
  'map-click': [event: { coordinates: [number, number] }]
  'layer-loaded': [event: LayerLoadedEvent]
  'layer-error': [event: { layerId: string; error: Error }]
  'layer-unloaded': [event: { layerId: string }]
  'layer-visibility-changed': [event: { layerId: string; visible: boolean }]
  'feature-selected': [event: FeatureSelectedEvent]
  /** El puntero entró en un elemento de una capa, o salió de todos (`null`). Solo cuando cambia. */
  'feature-hovered': [event: FeatureSelectedEvent | null]
  'capability-detected': [event: { layerId: string; capability: LayerCapabilityName }]
}>()

defineSlots<{
  /** Widgets sobre el mapa: reciben el `MapAdapter` con `useMapAdapter()`. */
  default?: () => unknown
  /**
   * Popup de las capas, con el contenido que quiera el proyecto. Recibe el
   * elemento, sus atributos, su capa y `close`. Si no pinta nada para un
   * elemento (p. ej. un `v-if` por capa), no sale. Se abre según `popupTrigger`.
   */
  popup?: (props: MapPopupSlotProps) => unknown
}>()

/** Textos en el idioma de `provideLocale` (español por defecto). */
const { t, intlLocale } = useLocale()

const containerEl = ref<HTMLDivElement | null>(null)
const mapInstance = shallowRef<L.Map | MapLibreMap | null>(null)

// Los motores no entienden `var(--gb-*)`: los colores del estilo se resuelven
// con el tema del mapa, y las capas se repintan cuando cambia.
const { resolveColor } = useMapColors(containerEl, () => layerManager.restyleLayers())
// Los iconos de los marcadores, también por nombre con el resolvedor de `provideIcons`.
const resolveIcon = createIconPathResolver(useIconResolver())
const maplibreWorkerUrl = useMaplibreWorker(() => props.maplibreWorkerUrl)
// Un solo reloj para las animaciones de todas las capas del mapa.
const animationClock = useAnimationClock(containerEl, () => props.animations)
const layerManager = useLayerManager(
  mapInstance,
  computed(() => props.mapLibrary),
  { resolveColor, resolveIcon, locale: () => intlLocale.value, clock: animationClock },
)
const mapAdapterHub = createMapAdapterHub({
  fallbackView: () => ({
    center: { lat: props.center[0], lng: props.center[1] },
    zoom: props.zoom,
  }),
  defaultColor: resolveGraphicColor,
  layerName: (layerId) => props.layers.find((layer) => layer.id === layerId)?.name,
  selectFeature: (selection) =>
    layerManager.selectFeature(
      selection ? { layerId: selection.layerId, feature: selection.feature } : null,
    ),
  hoverFeature: (selection) =>
    layerManager.hoverFeature(
      selection ? { layerId: selection.layerId, feature: selection.feature } : null,
    ),
  holdAnimations: (isHeld) => animationClock.hold('capture', isHeld),
  clipLayer: (layerId, rect) => layerManager.setLayerClip(layerId, rect),
})
provideMapAdapter(mapAdapterHub.adapter)

layerManager.on('layer-loaded', (event) => {
  // Una capa nueva queda encima de todo en MapLibre: los gráficos vuelven arriba.
  mapAdapterHub.raiseGraphics()
  emit('layer-loaded', event)
})
layerManager.on('layer-error', (event) => emit('layer-error', event))
layerManager.on('layer-unloaded', (event) => emit('layer-unloaded', event))
layerManager.on('layer-visibility-changed', (event) => emit('layer-visibility-changed', event))
layerManager.on('feature-selected', (event) => {
  if (mapAdapterHub.isCapturingClicks()) return
  emit('feature-selected', event)
  mapAdapterHub.select(event)
})
layerManager.on('feature-hovered', (event) => {
  emit('feature-hovered', event)
  mapAdapterHub.hover(event)
})
layerManager.on('capability-detected', (event) => emit('capability-detected', event))

/** Mensaje de error legible cuando la librería de mapas elegida no está instalada. */
const loadError = ref<string | null>(null)

/** Si alguna capa saca un texto junto al puntero (`LayerStyle.tooltip`). */
const hasTooltips = computed(() => props.layers.some((layer) => Boolean(layer.style?.tooltip)))

watch(() => props.mapLibrary, createMap)
watch(() => props.layers, syncLayers, { deep: true })
// Los números de las etiquetas se escriben en el idioma activo.
watch(intlLocale, () => layerManager.restyleLayers())
watch(
  () => props.bounds,
  (next) => {
    if (next) fitBounds(next)
  },
)

/** Refleja un `center`/`zoom` cambiado externamente (p. ej. desde `v-model`) en el mapa ya creado. */
watch([() => props.center, () => props.zoom], ([nextCenter, nextZoom]) => {
  const map = mapInstance.value
  if (!map) return
  const current = map.getCenter()
  if (isSameCenter([current.lat, current.lng], nextCenter) && map.getZoom() === nextZoom) return

  // Sin animación, el movimiento (y sus moveend/zoomend) termina dentro de esta llamada.
  movingFromProps = true
  try {
    if (liveLibrary === 'leaflet') {
      ;(map as L.Map).setView(nextCenter, nextZoom, { animate: false })
    } else {
      ;(map as MapLibreMap).jumpTo({ center: [nextCenter[1], nextCenter[0]], zoom: nextZoom })
    }
  } finally {
    movingFromProps = false
  }
})

/** Refleja `pitch`/`bearing` cambiados externamente. No tiene efecto en Leaflet (es 2D). */
watch([() => props.pitch, () => props.bearing], ([nextPitch, nextBearing]) => {
  const map = mapInstance.value
  if (!map || liveLibrary !== 'maplibre') return
  const maplibreMap = map as MapLibreMap
  if (maplibreMap.getPitch() === nextPitch && maplibreMap.getBearing() === nextBearing) return
  maplibreMap.jumpTo({ pitch: nextPitch, bearing: nextBearing })
})

/** Activa/reemplaza/quita el terreno 3D cuando cambia `terrain`. No tiene efecto en Leaflet (es 2D). */
watch(
  () => props.terrain,
  (next) => {
    const map = mapInstance.value
    if (!map || liveLibrary !== 'maplibre') return
    const maplibreMap = map as MapLibreMap
    if (next) void applyTerrain(maplibreMap, next)
    else clearTerrain(maplibreMap)
  },
  { deep: true },
)

/** Cambiar de basemap recrea el mapa entero (misma vía que cambiar `mapLibrary`). */
watch(() => props.basemap, createMap)

onMounted(() => {
  observeResize()
  void createMap()
})
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  cancelAnimationFrame(resizeFrame)
  destroyMap()
})

defineExpose({
  getMapInstance,
  mapInstanceRef: mapInstance,
  /** Capas dinámicas actualmente cargadas (reactivo, de solo lectura). */
  layers: layerManager.layers,
  loadingLayers: layerManager.loadingLayers,
  layerErrors: layerManager.errors,
  /** Carga/quita/alterna una capa de forma imperativa, además de por la prop `layers`. */
  loadLayer: layerManager.loadLayer,
  unloadLayer: layerManager.unloadLayer,
  toggleLayerVisibility: layerManager.toggleLayerVisibility,
  getLayersWithCapability: layerManager.getLayersWithCapability,
  /** Encuadra el mapa a un bbox `[[latSur, lngOeste], [latNorte, lngEste]]`, sin depender de la prop `bounds`. */
  fitBounds,
  /** Lleva la vista a un punto o a una extensión, con vuelo animado salvo `prefers-reduced-motion`. */
  flyTo: mapAdapterHub.adapter.flyTo,
  /** El `MapAdapter` del mapa, para widgets colocados fuera de él (prop `map-adapter`). */
  adapter: mapAdapterHub.adapter,
})

/** Basemap usado cuando no se indica `basemaps` (o se indica vacío). */
function createDefaultBasemap(): BasemapOption & { tileLayer: string } {
  return {
    id: 'default',
    name: 'OpenStreetMap',
    tileLayer: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: OSM_ATTRIBUTION,
  }
}

/** Convierte nuestro formato de bbox `[[latSur, lngOeste], [latNorte, lngEste]]` al de MapLibre (`[[lng, lat], [lng, lat]]`). */
function toMaplibreBounds(
  bounds: [[number, number], [number, number]],
): [[number, number], [number, number]] {
  const [[southLat, westLng], [northLat, eastLng]] = bounds
  return [
    [westLng, southLat],
    [eastLng, northLat],
  ]
}

/** Compara dos centros con una tolerancia pequeña, para no reaccionar a redondeos de la propia librería de mapas. */
function isSameCenter(a: [number, number], b: [number, number]): boolean {
  const epsilon = 1e-6
  return Math.abs(a[0] - b[0]) < epsilon && Math.abs(a[1] - b[1]) < epsilon
}

/** Desactiva todas las interacciones del usuario en un mapa Leaflet (no existe una única opción como en MapLibre). */
function disableLeafletInteractions(map: L.Map): void {
  map.dragging.disable()
  map.touchZoom.disable()
  map.doubleClickZoom.disable()
  map.scrollWheelZoom.disable()
  map.boxZoom.disable()
  map.keyboard.disable()
  // `tap` (soporte táctil) no está tipado en @types/leaflet pero existe en runtime.
  ;(map as unknown as { tap?: { disable: () => void } }).tap?.disable()
}

function waitForMaplibreStyleLoaded(map: MapLibreMap): Promise<void> {
  if (map.isStyleLoaded()) return Promise.resolve()
  return new Promise((resolve) => {
    map.once('load', () => resolve())
  })
}

/**
 * Activa (o reemplaza) el terreno 3D sobre una fuente `raster-dem` propia.
 * Si `terrain.url` no es una plantilla de teselas (no contiene `{z}`), se
 * trata como un GeoTIFF de elevación y se resuelve vía `cog://...#dem`
 * (registrando antes el protocolo `cog://` si hiciera falta — ver
 * `ensureCogProtocol` en `src/map/layers/maplibre.ts`).
 */
async function applyTerrain(map: MapLibreMap, terrain: TerrainConfig): Promise<void> {
  const isTileTemplate = terrain.url.includes('{z}')
  if (!isTileTemplate) await ensureCogProtocol()
  await waitForMaplibreStyleLoaded(map)

  if (map.getSource(TERRAIN_SOURCE_ID)) {
    map.setTerrain(null)
    map.removeSource(TERRAIN_SOURCE_ID)
  }

  const source: Record<string, unknown> = {
    type: 'raster-dem',
    tileSize: terrain.tileSize ?? 256,
    ...(isTileTemplate
      ? { tiles: [terrain.url], encoding: terrain.encoding ?? 'mapbox' }
      : { url: `cog://${terrain.url}#dem` }),
  }
  map.addSource(TERRAIN_SOURCE_ID, source as Parameters<MapLibreMap['addSource']>[1])
  map.setTerrain({ source: TERRAIN_SOURCE_ID, exaggeration: terrain.exaggeration ?? 1 })
}

/** Desactiva el terreno 3D y libera su fuente. No hace nada si no había ninguno activo. */
function clearTerrain(map: MapLibreMap): void {
  map.setTerrain(null)
  if (map.getSource(TERRAIN_SOURCE_ID)) map.removeSource(TERRAIN_SOURCE_ID)
}

/** El basemap activo entre `basemaps`: el que coincide con `basemap`, o el primero si no se indica. */
function resolveBasemap(): BasemapOption {
  const first = props.basemaps[0]
  if (!first) return createDefaultBasemap()
  const id = props.basemap ?? first.id
  return props.basemaps.find((option) => option.id === id) ?? first
}

/** Resuelve la capa base final a partir del basemap activo. */
function resolveBaseLayer(): ResolvedBaseLayer {
  const active = resolveBasemap()
  return {
    tileLayer: active.tileLayer ?? createDefaultBasemap().tileLayer,
    style: active.style,
    attribution: active.attribution ?? OSM_ATTRIBUTION,
  }
}

async function createLeafletMap(el: HTMLDivElement): Promise<L.Map> {
  const Leaflet = resolveNamespace<typeof L>(await import('leaflet'))
  warnIfEngineCssMissing(el, 'leaflet')
  const base = resolveBaseLayer()
  const map = Leaflet.map(el, {
    center: props.center,
    zoom: props.zoom,
    minZoom: props.minZoom,
    maxZoom: props.maxZoom,
    maxBounds: props.maxBounds,
    zoomControl: props.zoomControl,
    attributionControl: props.attributionControl,
  })
  Leaflet.tileLayer(base.tileLayer, {
    attribution: base.attribution,
    maxZoom: 19,
    crossOrigin: TILE_CROSS_ORIGIN,
  }).addTo(map)

  if (!props.interactive) disableLeafletInteractions(map)

  map.on('zoomend', () => {
    const zoom = map.getZoom()
    if (zoom !== props.zoom && !movingFromProps) emit('update:zoom', zoom)
  })
  map.on('moveend', () => {
    if (movingFromProps) return
    const center = map.getCenter()
    const next: [number, number] = [center.lat, center.lng]
    if (!isSameCenter(next, props.center)) emit('update:center', next)
  })
  map.on('click', (event: L.LeafletMouseEvent) => {
    // Los clicks sobre un feature cortan su propagación en `bindFeatureClick`
    // (src/map/layers/leaflet.ts): si este handler se dispara, no encontró ninguno.
    if (mapAdapterHub.isCapturingClicks()) return
    emit('map-click', { coordinates: [event.latlng.lng, event.latlng.lat] })
    mapAdapterHub.select(null)
  })

  mapAdapterHub.attach(
    createLeafletEngine(map, Leaflet, { interactive: props.interactive, baseLayer: base }),
  )
  return map
}

async function createMaplibreMap(el: HTMLDivElement): Promise<MapLibreMap> {
  const maplibregl = resolveNamespace<MaplibreNamespace>(await import('maplibre-gl'))
  // El CSS y el worker los aporta el proyecto (ver engineCss y useMaplibreWorker):
  // importarlos aquí rompería el preempaquetado de Vite en los proyectos.
  warnIfEngineCssMissing(el, 'maplibre')
  if (maplibreWorkerUrl.value) maplibregl.setWorkerUrl(maplibreWorkerUrl.value)
  else warnMissingMaplibreWorker()
  const base = resolveBaseLayer()
  const map = new maplibregl.Map({
    container: el,
    center: [props.center[1], props.center[0]], // maplibre usa [lng, lat]
    zoom: props.zoom,
    style: base.style ?? buildRasterStyle(base.tileLayer, base.attribution),
    minZoom: props.minZoom,
    maxZoom: props.maxZoom,
    maxBounds: props.maxBounds ? toMaplibreBounds(props.maxBounds) : undefined,
    interactive: props.interactive,
    // `{}` y no `undefined`: MapLibre mezcla sus opciones por defecto con estas, y un
    // `undefined` explícito pisaba la suya y dejaba el mapa sin atribución.
    attributionControl: props.attributionControl ? {} : false,
    pitch: props.pitch,
    bearing: props.bearing,
  } as MapLibreMapOptions)

  if (props.zoomControl) {
    map.addControl(new maplibregl.NavigationControl())
  }

  map.on('zoomend', () => {
    const zoom = map.getZoom()
    if (zoom !== props.zoom && !movingFromProps) emit('update:zoom', zoom)
  })
  map.on('moveend', () => {
    if (movingFromProps) return
    const center = map.getCenter()
    const next: [number, number] = [center.lat, center.lng]
    if (!isSameCenter(next, props.center)) emit('update:center', next)
  })
  map.on('pitchend', () => {
    const pitch = map.getPitch()
    if (pitch !== props.pitch) emit('update:pitch', pitch)
  })
  map.on('rotateend', () => {
    const bearing = map.getBearing()
    if (bearing !== props.bearing) emit('update:bearing', bearing)
  })
  map.on('click', (event: MapLibreMouseEvent) => {
    // A diferencia de Leaflet, un click sobre un feature de nuestras capas
    // (fill/line/circle) SÍ llega también a este handler genérico (MapLibre
    // no propaga entre listeners como el DOM): hay que comprobar a mano si
    // el punto tiene algún feature renderizado antes de emitir `map-click`.
    if (mapAdapterHub.isCapturingClicks()) return
    const features = map.queryRenderedFeatures(event.point)
    if (features.length === 0) {
      emit('map-click', { coordinates: [event.lngLat.lng, event.lngLat.lat] })
      mapAdapterHub.select(null)
    }
  })

  // No se espera (fire-and-forget): igual que `syncLayers`, no debe bloquear
  // `map-ready` a que termine de resolverse un DEM remoto.
  if (props.terrain) void applyTerrain(map, props.terrain)

  mapAdapterHub.attach(
    createMaplibreEngine(map, {
      interactive: props.interactive,
      baseLayer: base,
      MapClass: maplibregl.Map,
    }),
  )
  return map
}

function destroyMap(): void {
  // `map.remove()` ya desmonta paneles/capas/renderers de forma atómica: no
  // hay que desmontar cada capa a mano antes (`unloadAll()` es para "quitar
  // todas las capas pero dejar el mapa vivo"; hacerlo aquí deja el renderer
  // SVG/Canvas de Leaflet en un estado que `map.remove()` no espera y lanza
  // al intentar limpiarlo por segunda vez). Solo hay que limpiar nuestro
  // propio estado interno.
  layerManager.reset()
  // Antes de `remove()`: el motor quita sus gráficos y listeners del mapa aún vivo.
  mapAdapterHub.attach(null)
  mapInstance.value?.remove()
  mapInstance.value = null
  liveLibrary = null
}

/** Compara dos `LayerConfig` ignorando `capabilities` (que solo existe una vez cargada la capa). */
function isSameLayerConfig(a: LayerConfig, b: LayerConfig): boolean {
  function strip(layer: LayerConfig): string {
    return JSON.stringify({ ...layer, capabilities: undefined })
  }
  return strip(a) === strip(b)
}

/** Sincroniza las capas cargadas con `nextLayers`: carga las nuevas, quita las que ya no están y actualiza o recarga las que cambiaron. */
function syncLayers(nextLayers: LayerConfig[]): void {
  if (!mapInstance.value) return
  const nextIds = new Set(nextLayers.map((layer) => layer.id))

  for (const id of Array.from(layerManager.layers.value.keys())) {
    if (!nextIds.has(id)) layerManager.unloadLayer(id)
  }

  for (const layer of nextLayers) {
    const current = layerManager.layers.value.get(layer.id)
    if (!current) {
      void layerManager.loadLayer(layer)
    } else if (!isSameLayerConfig(current as LayerConfig, layer)) {
      // Algunas capas aplican el cambio en el sitio (p. ej. otro fotograma); el resto se recarga.
      if (layerManager.updateLayer(layer)) continue
      layerManager.unloadLayer(layer.id)
      void layerManager.loadLayer(layer)
    }
  }
}

/** Encuadra el mapa a un bbox `[[latSur, lngOeste], [latNorte, lngEste]]`. No hace nada si el mapa aún no existe. */
function fitBounds(bounds: [[number, number], [number, number]]): void {
  const map = mapInstance.value
  if (!map) return
  if (liveLibrary === 'leaflet') (map as L.Map).fitBounds(bounds)
  else (map as MapLibreMap).fitBounds(toMaplibreBounds(bounds))
}

async function createMap(): Promise<void> {
  destroyMap()
  loadError.value = null
  const el = containerEl.value
  if (!el) return

  try {
    const library = props.mapLibrary
    mapInstance.value =
      library === 'leaflet' ? await createLeafletMap(el) : await createMaplibreMap(el)
    liveLibrary = library
    emit('map-ready', mapInstance.value)
    if (props.bounds) fitBounds(props.bounds)
    syncLayers(props.layers)
  } catch (error) {
    loadError.value =
      props.mapLibrary === 'leaflet' ? t('map.loadErrorLeaflet') : t('map.loadErrorMaplibre')
    console.error('[GeoBlocks] GBMap:', error)
  }
}
function observeResize(): void {
  if (!containerEl.value || typeof ResizeObserver === 'undefined') return
  resizeObserver = new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(() => {
      const map = mapInstance.value
      if (!map) return
      // Con pan, Leaflet conserva el centro, como MapLibre (p. ej. al pasar a pantalla completa).
      if (liveLibrary === 'leaflet') (map as L.Map).invalidateSize({ pan: true, animate: false })
      else (map as MapLibreMap).resize()
    })
  })
  resizeObserver.observe(containerEl.value)
}

/** Color primario del tema del mapa, para los gráficos de los widgets sin color propio. */
function resolveGraphicColor(): string {
  const el = containerEl.value
  if (!el) return FALLBACK_GRAPHIC_COLOR
  const style = getComputedStyle(el)
  const key = `${style.colorScheme}|${style.getPropertyValue('--gb-color-primary')}`
  if (graphicColorCache?.key !== key) {
    const color = readTokenColor(el, 'color-primary') || FALLBACK_GRAPHIC_COLOR
    graphicColorCache = { key, color }
  }
  return graphicColorCache.color
}

/**
 * Devuelve la instancia real del mapa (`L.Map` o `maplibregl.Map`), o `null`
 * si aún no se inicializó (o si la librería correspondiente no está instalada).
 * Para reaccionar cuando el mapa pasa a estar disponible (p. ej. desde
 * `useLayerManager`), usa el propio `mapInstanceRef` expuesto en vez de
 * sondear este método.
 */
function getMapInstance(): L.Map | MapLibreMap | null {
  return mapInstance.value
}
</script>

<style scoped lang="scss">
.gb-map-container {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: var(--gb-color-surface-muted, #f1f5f9);

  &__surface {
    position: absolute;
    inset: 0;
    /*
     * Leaflet asigna z-index explícitos a sus panes internos (teselas,
     * marcadores, popups, controles nativos: 200-800). Sin un z-index propio
     * aquí, este contenedor no crea su propio contexto de apilamiento y esos
     * valores "se escapan", compitiendo directamente con `.gb-map-container__overlay`
     * (nuestros widgets) y pintando por encima. Fijar z-index:0 contiene a
     * Leaflet dentro de este contexto; MapLibre (un único <canvas>, sin panes
     * con z-index) no lo necesita, pero no le afecta.
     */
    z-index: 0;

    /*
     * Elemento seleccionado de una capa en Leaflet sin `LayerStyle` (con las
     * funciones obsoletas de `options`): la clase la pone `setSelected`
     * (src/map/layers/leaflet.ts) en el icono del marcador o en el <path>.
     * Brilla, con un borde blanco que lo separa del fondo, y las líneas y
     * polígonos engordan. Las capas con `LayerStyle` (`gb-feature--styled` y
     * `gb-feature-marker`) pintan sus estados desde el estilo, como en MapLibre.
     */
    :deep(.gb-feature--selected:not(.gb-feature--styled):not(.gb-feature-marker)) {
      filter: drop-shadow(0 0 1px #ffffff) drop-shadow(0 0 6px var(--gb-color-primary, #2563eb));
    }

    :deep(path.gb-feature--selected:not(.gb-feature--styled)) {
      stroke-width: 5px;
      fill-opacity: 0.4;
    }

    // Brillo de un estado de `LayerStyle` en un trazado: Leaflet no tiene
    // sombras, así que la capa pone la clase y el color en `--gb-feature-glow`.
    // Los marcadores lo llevan dibujado en su icono.
    :deep(path.gb-feature--glow) {
      filter: drop-shadow(0 0 4px var(--gb-feature-glow, transparent));
    }
  }

  &__error {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    text-align: center;
    font-family: var(--gb-font-family, system-ui, sans-serif);
    font-size: 0.85rem;
    color: var(--gb-color-text-muted, #64748b);
    background-color: var(--gb-color-surface, #fff);
  }

  &__overlay {
    position: absolute;
    inset: 0;
    /* Debe pintarse siempre por encima del contexto de apilamiento del mapa. */
    z-index: 1;
    pointer-events: none;

    & :deep(> *) {
      pointer-events: auto;
    }

    // El tooltip y el popup de las capas cubren el mapa entero para colocarse: no pueden
    // quedarse el puntero (el popup lo recupera en su marco).
    & :deep(> .gb-map-tooltip-layer),
    & :deep(> .gb-map-popup-layer) {
      pointer-events: none;
    }
  }
}
</style>
