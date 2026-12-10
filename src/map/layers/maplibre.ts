import type {
  DataDrivenPropertyValueSpecification,
  GeoJSONSource,
  GetResourceResponse,
  MapLayerMouseEvent,
  MapLibreMap,
  RasterSourceSpecification,
  RequestParameters,
} from 'maplibre-gl'
import { resolveNamespace } from '@/core/utils/resolveNamespace'
import type {
  COGOptions,
  FeatureSelectedEvent,
  FramesOptions,
  GeoJSONOptions,
  GeoJsonFeature,
  KMLOptions,
  LayerCapabilities,
  LayerConfig,
  LayerType,
  MVTOptions,
  TilesOptions,
  TopoJSONOptions,
  VectorFieldOptions,
  WFSOptions,
  WMSOptions,
  WMTSOptions,
} from '@/map/types/layers'
import {
  detectFramesCapabilities,
  detectGeoJSONCapabilities,
  detectTilesCapabilities,
  detectWFSCapabilities,
  detectWMSCapabilities,
} from './capabilities'
import { fetchWfsFeatures } from './wfs'
import { resolveTopoJsonData } from './topojson'
import { resolveKmlData } from './kml'
import { buildWmtsTileUrl } from './wmts'
import { createColorScale } from './cog'
import { withLayerClipRegistry } from './clip'
import { createMaplibreLayerClip } from './maplibreClip'
import { hasLineGradient } from './style/line'
import { resolveAnimation, resolveLayerStyle, type ResolvedLayerAnimation } from './style/resolve'
import { createMaplibreVectorField } from './maplibreVectorField'
import {
  assertEffectBands,
  createEffectPainter,
  resolveVectorFieldEffect,
} from './vectorFieldEffect'
import { loadFieldTimeline } from './vectorFieldData'
import { createTimedPainter, createVectorFieldUpdate, type TimedPainter } from './vectorFieldTime'
import { resolveFieldTime } from './style/fieldTime'
import { resolveFramesStyle } from './style/frames'
import { checkCurrentFrame, createFramesUpdate, parseFrames, type ResolvedFrame } from './frames'
import { createMaplibreFrames } from './maplibreFrames'
import { maplibreRasterPaint, resolveRasterStyle } from './style/raster'
import {
  applyMaplibrePaint,
  toMaplibreLayers,
  type MaplibreFlowLayer,
  type CycleProperty,
  type MaplibreCycleLayer,
  type MaplibreStyleLayers,
} from './style/maplibre'
import { flowDashArray } from './style/maplibreLines'
import { registerMarkerIcons } from './style/maplibreMarkers'
import { HOVER_STATE, SELECTED_STATE } from './style/maplibreStates'
import { clusterPoints, clusterSourceOptions } from './style/maplibreCluster'
import { prefersReducedMotion } from '@/map/utils/motion'
import type { AnimationClock } from '@/map/utils/animationClock'
import { cycleFramePhase } from '@/map/utils/animationPhase'
import {
  toErrorInstance,
  type LayerRenderer,
  type LayerRenderHooks,
  type RenderedLayer,
} from './types'

/**
 * Registro de renderers de capas dinámicas para MapLibre GL JS.
 *
 * MapLibre no tiene clases de capa equivalentes a `L.GeoJSON`/`L.TileLayer.WMS`:
 * todo se modela como `source` + `layer` declarativos dentro de su style. Las
 * capas vectoriales se pintan con el `LayerStyle` de la capa, traducido a
 * expresiones (`style/maplibre.ts`). El `style`/`pointToLayer`/`onEachFeature`
 * por feature de {@link GeoJSONOptions} (funciones que Leaflet invoca al
 * vuelo, ya obsoletas) no tienen equivalente aquí.
 */

/** Solo lo que se necesita de `maplibre-gl` aquí: registrar el protocolo `cog://` (ver `MaplibreNamespace` en `GBMap.vue` para el mismo patrón). */
interface MaplibreGlNamespace {
  addProtocol: (
    name: string,
    handler: (params: RequestParameters) => Promise<GetResourceResponse<unknown>>,
  ) => void
}

async function loadMaplibreGl(): Promise<MaplibreGlNamespace> {
  const mod = await import('maplibre-gl')
  return resolveNamespace<MaplibreGlNamespace>(mod)
}

type MaplibreCogProtocolModule = typeof import('@geomatico/maplibre-cog-protocol')

async function loadMaplibreCogProtocol(): Promise<MaplibreCogProtocolModule> {
  const mod = await import('@geomatico/maplibre-cog-protocol')
  return resolveNamespace<MaplibreCogProtocolModule>(mod)
}

let cogProtocolRegistration: Promise<MaplibreCogProtocolModule> | undefined

/**
 * Registra el protocolo `cog://` en MapLibre la primera vez que se necesita
 * (registrarlo de nuevo es una operación segura, pero no hace falta
 * repetirla). Exportada porque no solo la usa `renderCOG` aquí: `GBMap.vue`
 * también la necesita para su prop `terrain` cuando el DEM es un GeoTIFF en
 * vez de una plantilla de teselas terrain-RGB corriente. No devuelve el módulo
 * para que su tipo no llegue a los `.d.ts` publicados: es una dependencia
 * opcional y un proyecto sin ella no podría resolverlo.
 */
export async function ensureCogProtocol(): Promise<void> {
  await loadRegisteredCogProtocol()
}

/** El módulo del protocolo, ya registrado en MapLibre (una sola vez). */
async function loadRegisteredCogProtocol(): Promise<MaplibreCogProtocolModule> {
  cogProtocolRegistration ??= registerCogProtocol()
  return cogProtocolRegistration
}

async function registerCogProtocol(): Promise<MaplibreCogProtocolModule> {
  const [maplibregl, cogProtocolModule] = await Promise.all([
    loadMaplibreGl(),
    loadMaplibreCogProtocol(),
  ])
  maplibregl.addProtocol('cog', cogProtocolModule.cogProtocol)
  return cogProtocolModule
}

/**
 * Espera a que el estilo esté cargado para poder añadir fuentes y capas.
 *
 * No sirve `isStyleLoaded()`: también da `false` mientras cargan teselas, y
 * esperar entonces a `load` (que solo se lanza una vez, al arrancar) dejaría
 * la capa sin pintar para siempre. `addSource` solo exige el estilo en sí,
 * que es lo que marca `style._loaded`; si aún no está, llega `style.load`.
 */
function waitForStyleLoaded(map: MapLibreMap): Promise<void> {
  if (map.style?._loaded) return Promise.resolve()
  return new Promise((resolve) => {
    map.once('style.load', () => resolve())
  })
}

/** Sin `resolveColor`, los colores del estilo pasan tal cual. */
function keepColor(color: string): string {
  return color
}

/** Las capas de estilo de una fuente vectorial y cómo volver a pintarlas. */
interface VectorStyleLayers {
  layerIds: string[]
  /** Las que reciben clics (no los brillos). */
  interactiveIds: string[]
  /** Las de los grupos de puntos que acercan el mapa al hacer clic (vacía si no lo hacen). */
  zoomingClusterIds: string[]
  restyle: () => void
  /**
   * Activa o quita el atenuado de los elementos no seleccionados. No es un
   * feature-state porque depende de que haya selección en toda la capa: se
   * repinta la capa con otro `paint`.
   */
  setDimming: (isDimming: boolean) => void
  /** Deja de mover las animaciones de la capa (al quitarla). */
  stopAnimations: () => void
}

/**
 * Añade las capas de estilo de una fuente ya añadida, traducidas del
 * `LayerStyle` de la capa (ver `style/maplibre.ts`). Con `sourceLayer`
 * (fuentes `vector`, MVT), cada capa lleva su `source-layer`.
 */
function addVectorStyleLayers(
  map: MapLibreMap,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
  sourceLayer?: string,
): VectorStyleLayers {
  let isDimming = false
  /** Si el estilo atenúa: si no, la selección no cambia el `paint` y no hace falta repintar. */
  let isDimmable = false
  /** Lo que mueve el reloj: se actualiza al repintar (otro color, otra velocidad). */
  const animated: AnimatedLayers = {
    flows: [],
    cycles: [],
    animation: { speed: 1, isPaused: false },
    version: 0,
  }
  function build(): MaplibreStyleLayers {
    const style = resolveLayerStyle(layer.style, hooks.resolveColor ?? keepColor, hooks.resolveIcon)
    isDimmable = style.states.dimmed !== null
    animated.animation = style.animation
    const built = toMaplibreLayers(style, {
      sourceId: layer.id,
      sourceLayer,
      opacity: layer.opacity ?? 1,
      locale: hooks.locale?.(),
      isDimming,
      // Solo las fuentes GeoJSON (sin sub-capa) guardan la longitud de las líneas.
      hasLineMetrics: sourceLayer === undefined,
    })
    registerMarkerIcons(map, built.icons)
    animated.flows = built.flows
    animated.cycles = built.cycles
    // `applyMaplibrePaint` deja el pintado quieto: el siguiente fotograma lo vuelve a mover.
    animated.version += 1
    return built
  }
  // Las reglas no cambian al repintar: salen las mismas capas, con otro `paint`.
  function restyle(): void {
    applyMaplibrePaint(map, build().layers)
  }
  const built = build()
  for (const styleLayer of built.layers) map.addLayer(styleLayer)
  const stopAnimations = animateLayers(map, animated, hooks.clock)
  const zoomOnClick =
    resolveLayerStyle(layer.style, keepColor, hooks.resolveIcon).cluster?.zoomOnClick ?? false
  return {
    layerIds: built.layers.map((styleLayer) => styleLayer.id),
    interactiveIds: built.interactiveIds,
    zoomingClusterIds: zoomOnClick ? built.clusterIds : [],
    restyle,
    setDimming: (next) => {
      if (next === isDimming) return
      isDimming = next
      if (isDimmable) restyle()
    },
    stopAnimations,
  }
}

/** Las propiedades de `paint` que cambian en cada fotograma. */
type AnimatedProperty = 'line-dasharray' | CycleProperty

/** Las capas animadas de una capa vectorial y su control de animación. */
interface AnimatedLayers {
  flows: MaplibreFlowLayer[]
  cycles: MaplibreCycleLayer[]
  animation: ResolvedLayerAnimation
  /** Cambia con cada repintado: lo pintado antes ya no vale. */
  version: number
}

/**
 * Mueve el flujo de las líneas y los efectos en ciclo (pulso y oleaje) con el
 * reloj del mapa: en cada fotograma cambia el `paint` de sus capas, solo si cambia
 * (cada cambio repinta el mapa entero).
 *
 * @returns Cómo dejar de moverlos.
 */
function animateLayers(
  map: MapLibreMap,
  animated: AnimatedLayers,
  clock: AnimationClock | undefined,
): () => void {
  if (!clock || (animated.flows.length === 0 && animated.cycles.length === 0)) return () => {}
  const painted = new Map<string, string>()
  /** Pinta una propiedad de una capa si no tiene ya ese valor. */
  function paint(layerId: string, property: AnimatedProperty, value: unknown): void {
    const key = `${animated.version}:${JSON.stringify(value)}`
    const id = `${layerId}|${property}`
    if (painted.get(id) === key || !map.getLayer(layerId)) return
    painted.set(id, key)
    map.setPaintProperty(layerId, property, value as DataDrivenPropertyValueSpecification<number>)
  }
  return clock.subscribe({
    frame: (frame) => {
      const { animation } = animated
      const shown = { time: frame.time, isStill: frame.isStill || animation.isPaused }
      for (const { layerId, flow } of animated.flows) {
        paint(layerId, 'line-dasharray', flowDashArray(flow, shown, animation.speed))
      }
      for (const cycle of animated.cycles) {
        const phase = cycleFramePhase(shown, cycle.period, animation.speed)
        const values = Object.entries(cycle.paint(phase)) as [CycleProperty, unknown][]
        for (const [property, value] of values) paint(cycle.layerId, property, value)
      }
    },
  })
}

/** Cómo marcar los elementos de una capa vectorial como seleccionado o señalado. */
interface FeatureStates {
  setSelected: (feature: GeoJsonFeature | null) => void
  setHovered: (feature: GeoJsonFeature | null) => void
}

/**
 * Marca los elementos de una fuente con los feature-state `selected` y
 * `hover`, que leen las capas de {@link addVectorStyleLayers}. Necesita el
 * `id` del elemento: las fuentes GeoJSON lo generan (`generateId`); en MVT,
 * solo si las teselas lo traen. Avisa con `onDimming` cuando la capa pasa a
 * tener selección o deja de tenerla, para atenuar el resto.
 */
function createFeatureStates(
  map: MapLibreMap,
  sourceId: string,
  sourceLayer: string | undefined,
  onDimming: (isDimming: boolean) => void,
): FeatureStates {
  function setState(id: string | number, state: Record<string, boolean>): void {
    // La fuente puede no existir ya (capa quitada o mapa recreado).
    if (!map.getSource(sourceId)) return
    map.setFeatureState({ source: sourceId, id, ...(sourceLayer ? { sourceLayer } : {}) }, state)
  }
  function tracker(key: string): (feature: GeoJsonFeature | null) => void {
    let currentId: string | number | undefined
    return (feature) => {
      if (feature?.id === currentId) return
      if (currentId !== undefined) setState(currentId, { [key]: false })
      currentId = feature?.id
      if (currentId !== undefined) setState(currentId, { [key]: true })
      if (key === SELECTED_STATE) onDimming(currentId !== undefined)
    }
  }
  return { setSelected: tracker(SELECTED_STATE), setHovered: tracker(HOVER_STATE) }
}

/**
 * Añade una fuente `geojson`. `generateId` numera los elementos: sin `id`
 * no hay feature-state, y la selección lo necesita.
 */
async function addGeoJsonSource(
  map: MapLibreMap,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
  data: GeoJSON.GeoJSON | string,
): Promise<void> {
  // Los grupos se calculan en la fuente: sus opciones no cambian al repintar.
  const style = resolveLayerStyle(layer.style, keepColor, hooks.resolveIcon)
  const cluster = style.cluster
  if (!cluster) {
    // El degradado de las líneas necesita la longitud de cada una (`line-progress`).
    const lineMetrics = hasLineGradient(style)
    map.addSource(layer.id, { type: 'geojson', data, generateId: true, lineMetrics })
    return
  }
  // Solo se agrupan los puntos: con una URL, hay que descargarla para quitar el resto.
  const resolved = typeof data === 'string' ? await fetchGeoJson(data) : data
  map.addSource(layer.id, {
    type: 'geojson',
    data: clusterPoints(resolved),
    generateId: true,
    ...clusterSourceOptions(cluster),
  })
}

async function fetchGeoJson(url: string): Promise<GeoJSON.GeoJSON> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`No se pudo descargar ${url} (${response.status})`)
  return (await response.json()) as GeoJSON.GeoJSON
}

/** Muestra u oculta una o más capas de estilo ya añadidas al mapa. */
function setLayersVisible(map: MapLibreMap, layerIds: string[], visible: boolean): void {
  for (const id of layerIds) {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none')
    }
  }
}

function removeGeoJsonLayers(map: MapLibreMap, sourceId: string, layerIds: string[]): void {
  for (const id of layerIds) {
    if (map.getLayer(id)) map.removeLayer(id)
  }
  if (map.getSource(sourceId)) map.removeSource(sourceId)
}

/** El elemento de un evento del puntero sobre una capa, como lo reciben los hooks. */
function toFeatureEvent(event: MapLayerMouseEvent, layerId: string): FeatureSelectedEvent | null {
  const feature = event.features?.[0]
  if (!feature) return null
  return {
    layerId,
    feature: feature as unknown as GeoJsonFeature,
    properties: (feature.properties ?? {}) as Record<string, unknown>,
    coordinates: [event.lngLat.lng, event.lngLat.lat],
  }
}

/** Reenvía el click sobre features de una capa (vía `hooks.onFeatureSelected`) y devuelve cómo desligarlo. */
function bindLayerClick(
  map: MapLibreMap,
  renderedLayerId: string,
  layerId: string,
  hooks: LayerRenderHooks,
): () => void {
  function handler(event: MapLayerMouseEvent): void {
    const featureEvent = toFeatureEvent(event, layerId)
    if (featureEvent) hooks.onFeatureSelected?.(featureEvent)
  }
  map.on('click', renderedLayerId, handler)
  return () => map.off('click', renderedLayerId, handler)
}

/** Identidad de un elemento para no repetir el evento mientras el puntero sigue sobre él. */
function featureKey(event: FeatureSelectedEvent): string {
  const { id } = event.feature
  return id !== undefined ? `id:${id}` : JSON.stringify(event.properties)
}

/**
 * Avisa (vía `hooks.onFeatureHovered`) de qué elemento de la capa está bajo
 * el puntero, solo cuando cambia, y `null` al salir. Las capas de estilo se
 * escuchan juntas: pasar de una regla a otra no cuenta como salir. Pone el
 * cursor de mano en el contenedor del lienzo, no en el lienzo, para que el
 * cursor de un widget (que va en el lienzo) tenga prioridad.
 */
function bindLayerHover(
  map: MapLibreMap,
  renderedLayerIds: string[],
  layerId: string,
  hooks: LayerRenderHooks,
): () => void {
  let currentKey: string | null = null
  function handleMove(event: MapLayerMouseEvent): void {
    const featureEvent = toFeatureEvent(event, layerId)
    if (!featureEvent) return
    const key = featureKey(featureEvent)
    if (key === currentKey) return
    currentKey = key
    map.getCanvasContainer().style.cursor = 'pointer'
    hooks.onFeatureHovered?.(featureEvent)
  }
  function handleLeave(): void {
    if (currentKey === null) return
    currentKey = null
    map.getCanvasContainer().style.cursor = ''
    hooks.onFeatureHovered?.(null)
  }
  map.on('mousemove', renderedLayerIds, handleMove)
  map.on('mouseleave', renderedLayerIds, handleLeave)
  return () => {
    map.off('mousemove', renderedLayerIds, handleMove)
    map.off('mouseleave', renderedLayerIds, handleLeave)
    handleLeave()
  }
}

/**
 * Al hacer clic en un grupo, acerca el mapa hasta el zoom en que se separa
 * (`getClusterExpansionZoom`), sin animación si el sistema pide reducir el
 * movimiento. Pone el cursor de mano sobre los grupos.
 */
function bindClusterZoom(map: MapLibreMap, sourceId: string, clusterIds: string[]): () => void {
  async function handleClick(event: MapLayerMouseEvent): Promise<void> {
    const feature = event.features?.[0]
    const clusterId = feature?.properties?.cluster_id
    const source = map.getSource(sourceId) as GeoJSONSource | undefined
    if (typeof clusterId !== 'number' || !source || feature?.geometry.type !== 'Point') return
    try {
      const zoom = await source.getClusterExpansionZoom(clusterId)
      const [lng = 0, lat = 0] = feature.geometry.coordinates
      map.easeTo({ center: [lng, lat], zoom, ...(prefersReducedMotion() ? { duration: 0 } : {}) })
    } catch {
      // El grupo ya no existe (los datos o el zoom cambiaron mientras tanto).
    }
  }
  function handleClickEvent(event: MapLayerMouseEvent): void {
    void handleClick(event)
  }
  function handleEnter(): void {
    map.getCanvasContainer().style.cursor = 'pointer'
  }
  function handleLeave(): void {
    map.getCanvasContainer().style.cursor = ''
  }
  map.on('click', clusterIds, handleClickEvent)
  map.on('mouseenter', clusterIds, handleEnter)
  map.on('mouseleave', clusterIds, handleLeave)
  return () => {
    map.off('click', clusterIds, handleClickEvent)
    map.off('mouseenter', clusterIds, handleEnter)
    map.off('mouseleave', clusterIds, handleLeave)
  }
}

/** Lo que una capa vectorial ya pintada aporta a su {@link RenderedLayer}. */
type VectorLayerParts = Pick<
  RenderedLayer,
  'remove' | 'setVisible' | 'setSelected' | 'setHovered' | 'restyle'
> & { layerIds: string[] }

/**
 * Pinta con su estilo una fuente vectorial ya añadida y la hace interactiva:
 * clic y puntero (si `isInteractive`), estados de los elementos y atenuado.
 * Común a GeoJSON (y lo que se convierte a GeoJSON), WFS y MVT.
 */
function addVectorLayer(
  map: MapLibreMap,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
  { sourceLayer, isInteractive = true }: { sourceLayer?: string; isInteractive?: boolean } = {},
): VectorLayerParts {
  const sourceId = layer.id
  const styleLayers = addVectorStyleLayers(map, layer, hooks, sourceLayer)
  const { layerIds, interactiveIds } = styleLayers
  const unbind: Array<() => void> = []
  if (isInteractive && hooks.onFeatureSelected) {
    unbind.push(...interactiveIds.map((id) => bindLayerClick(map, id, layer.id, hooks)))
  }
  if (isInteractive && hooks.onFeatureHovered && interactiveIds.length > 0) {
    unbind.push(bindLayerHover(map, interactiveIds, layer.id, hooks))
  }
  if (styleLayers.zoomingClusterIds.length > 0) {
    unbind.push(bindClusterZoom(map, sourceId, styleLayers.zoomingClusterIds))
  }
  const states = createFeatureStates(map, sourceId, sourceLayer, styleLayers.setDimming)
  return {
    layerIds,
    remove: () => {
      unbind.forEach((off) => off())
      styleLayers.stopAnimations()
      removeGeoJsonLayers(map, sourceId, layerIds)
    },
    setVisible: (visible) => setLayersVisible(map, layerIds, visible),
    setSelected: states.setSelected,
    setHovered: states.setHovered,
    restyle: styleLayers.restyle,
  }
}

/** Payload de error común a todos los `render*`: sin instancia, sin efecto al quitar/mostrar. */
function toErrorResult(
  layer: LayerConfig,
  capabilities: LayerCapabilities,
  error: unknown,
): RenderedLayer {
  return {
    event: { layerId: layer.id, type: layer.type, capabilities, error: toErrorInstance(error) },
    remove: () => {},
    setVisible: () => {},
  }
}

/**
 * Vuelca datos GeoJSON ya resueltos (venga directamente de una capa
 * `'geojson'`, o convertidos desde TopoJSON/KML) como fuente+capas de
 * MapLibre. Admite tanto una URL (MapLibre la resuelve él mismo) como un
 * objeto ya parseado — TopoJSON/KML siempre pasan el objeto, porque MapLibre
 * no entiende esos formatos de origen, solo GeoJSON.
 */
async function renderGeoJsonFeatureCollection(
  map: MapLibreMap,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
  data: GeoJSON.GeoJSON | string,
  capabilities: LayerCapabilities,
): Promise<RenderedLayer> {
  await waitForStyleLoaded(map)
  const sourceId = layer.id
  await addGeoJsonSource(map, layer, hooks, data)
  const { layerIds, ...parts } = addVectorLayer(map, layer, hooks)
  return {
    event: {
      layerId: layer.id,
      type: layer.type,
      capabilities,
      instance: { sourceId, layerIds },
    },
    ...parts,
  }
}

async function renderGeoJSON(
  map: MapLibreMap,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as GeoJSONOptions
  const capabilities = detectGeoJSONCapabilities(layer)
  try {
    const data =
      typeof options.data === 'string' ? options.data : (options.data as unknown as GeoJSON.GeoJSON)
    return await renderGeoJsonFeatureCollection(map, layer, hooks, data, capabilities)
  } catch (error) {
    return toErrorResult(layer, capabilities, error)
  }
}

async function renderTopoJSON(
  map: MapLibreMap,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as TopoJSONOptions
  const capabilities = detectGeoJSONCapabilities(layer)
  try {
    const data = await resolveTopoJsonData(options)
    return await renderGeoJsonFeatureCollection(
      map,
      layer,
      hooks,
      data as unknown as GeoJSON.GeoJSON,
      capabilities,
    )
  } catch (error) {
    return toErrorResult(layer, capabilities, error)
  }
}

async function renderKML(
  map: MapLibreMap,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as KMLOptions
  const capabilities = detectGeoJSONCapabilities(layer)
  try {
    const data = await resolveKmlData(options)
    return await renderGeoJsonFeatureCollection(
      map,
      layer,
      hooks,
      data as unknown as GeoJSON.GeoJSON,
      capabilities,
    )
  } catch (error) {
    return toErrorResult(layer, capabilities, error)
  }
}

/** Construye la URL de teselas WMS GetMap que espera una fuente `raster` de MapLibre. */
function buildWmsTileUrl(options: WMSOptions): string {
  const version = options.version ?? '1.3.0'
  const params: Record<string, string> = {
    service: 'WMS',
    request: 'GetMap',
    version,
    layers: options.layers,
    styles: options.style ?? '',
    format: options.format ?? 'image/png',
    transparent: String(options.transparent ?? true),
    width: '256',
    height: '256',
  }
  // La 1.3.0 usa el parámetro CRS; las versiones anteriores, SRS.
  params[version === '1.3.0' ? 'crs' : 'srs'] = 'EPSG:3857'
  if (options.time) params.time = options.time
  if (options.sldBody) params.sld_body = options.sldBody

  return `${options.url}?${new URLSearchParams(params).toString()}&bbox={bbox-epsg-3857}`
}

async function renderWMS(
  map: MapLibreMap,
  layer: LayerConfig,
  _hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as WMSOptions
  try {
    await waitForStyleLoaded(map)
    return addRasterLayer(map, layer, 'wms', detectWMSCapabilities(layer), {
      type: 'raster',
      tiles: [buildWmsTileUrl(options)],
      tileSize: 256,
    })
  } catch (error) {
    return toErrorResult(layer, detectWMSCapabilities(layer), error)
  }
}

async function renderWFS(
  map: MapLibreMap,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as WFSOptions
  try {
    await waitForStyleLoaded(map)
    const data = await fetchWfsFeatures(options)
    const sourceId = layer.id
    await addGeoJsonSource(map, layer, hooks, data as unknown as GeoJSON.GeoJSON)
    // Sin edición, una capa WFS solo se mira: ni clic ni puntero.
    const { layerIds, ...parts } = addVectorLayer(map, layer, hooks, {
      isInteractive: Boolean(options.editable),
    })
    return {
      event: {
        layerId: layer.id,
        type: 'wfs',
        capabilities: detectWFSCapabilities(layer),
        instance: { sourceId, layerIds },
      },
      ...parts,
    }
  } catch (error) {
    return toErrorResult(layer, detectWFSCapabilities(layer), error)
  }
}

async function renderTiles(
  map: MapLibreMap,
  layer: LayerConfig,
  _hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as TilesOptions
  try {
    await waitForStyleLoaded(map)
    return addRasterLayer(map, layer, 'tiles', detectTilesCapabilities(layer), {
      ...tileSourceOptions(options),
      tiles: [options.url],
    })
  } catch (error) {
    return toErrorResult(layer, detectTilesCapabilities(layer), error)
  }
}

async function renderWMTS(
  map: MapLibreMap,
  layer: LayerConfig,
  _hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as WMTSOptions
  try {
    await waitForStyleLoaded(map)
    return addRasterLayer(map, layer, 'wmts', detectTilesCapabilities(layer), {
      ...tileSourceOptions(options),
      tiles: [buildWmtsTileUrl(options)],
    })
  } catch (error) {
    return toErrorResult(layer, detectTilesCapabilities(layer), error)
  }
}

/** Fuente ráster de teselas con la atribución y los zooms de la capa, si los tiene. */
function tileSourceOptions(options: TilesOptions | WMTSOptions): RasterSourceSpecification {
  return {
    type: 'raster',
    tileSize: 256,
    ...(options.attribution ? { attribution: options.attribution } : {}),
    ...(options.maxZoom !== undefined ? { maxzoom: options.maxZoom } : {}),
    ...(options.minZoom !== undefined ? { minzoom: options.minZoom } : {}),
  }
}

/**
 * Añade la fuente de una capa ráster y la capa `raster` que la pinta, con la
 * opacidad y los ajustes de `LayerStyle.raster`. Los ajustes se comprueban
 * antes de tocar el mapa, para no dejar una fuente a medias si son erróneos.
 */
function addRasterLayer(
  map: MapLibreMap,
  layer: LayerConfig,
  type: LayerType,
  capabilities: LayerCapabilities,
  source: RasterSourceSpecification,
): RenderedLayer {
  const paint = maplibreRasterPaint(resolveRasterStyle(layer.style))
  const sourceId = layer.id
  const rasterLayerId = `${sourceId}-raster`
  map.addSource(sourceId, source)
  map.addLayer({
    id: rasterLayerId,
    type: 'raster',
    source: sourceId,
    paint: { ...paint, 'raster-opacity': layer.opacity ?? 1 },
  })
  return {
    event: {
      layerId: layer.id,
      type,
      capabilities,
      instance: { sourceId, layerId: rasterLayerId },
    },
    remove: () => {
      if (map.getLayer(rasterLayerId)) map.removeLayer(rasterLayerId)
      if (map.getSource(sourceId)) map.removeSource(sourceId)
    },
    setVisible: (visible) => setLayersVisible(map, [rasterLayerId], visible),
  }
}

async function renderCOG(
  map: MapLibreMap,
  layer: LayerConfig,
  _hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as COGOptions
  try {
    // Se comprueba antes de cargar nada, como los ajustes.
    const colorOf = options.colorScale ? createColorScale(options.colorScale) : null
    const cogProtocolModule = await loadRegisteredCogProtocol()
    await waitForStyleLoaded(map)

    if (colorOf) {
      cogProtocolModule.setColorFunction(options.url, (pixel, color, metadata) => {
        const value = pixel[0] ?? NaN
        if (value === metadata.noData || !Number.isFinite(value)) {
          color.set([0, 0, 0, 0])
          return
        }
        color.set(colorOf(value))
      })
    }

    return addRasterLayer(map, layer, 'cog', detectTilesCapabilities(layer), {
      type: 'raster',
      url: `cog://${options.url}`,
      tileSize: 256,
    })
  } catch (error) {
    return toErrorResult(layer, detectTilesCapabilities(layer), error)
  }
}

async function renderMVT(
  map: MapLibreMap,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as MVTOptions
  const capabilities = detectGeoJSONCapabilities(layer)
  try {
    await waitForStyleLoaded(map)
    const sourceId = layer.id

    map.addSource(sourceId, {
      type: 'vector',
      tiles: [options.url],
      minzoom: options.minZoom ?? 0,
      maxzoom: options.maxZoom ?? 14,
      ...(options.attribution ? { attribution: options.attribution } : {}),
    })
    const { layerIds, ...parts } = addVectorLayer(map, layer, hooks, {
      sourceLayer: options.sourceLayer,
    })
    return {
      event: {
        layerId: layer.id,
        type: 'mvt',
        capabilities,
        instance: { sourceId, layerIds },
      },
      ...parts,
    }
  } catch (error) {
    return toErrorResult(layer, capabilities, error)
  }
}

/**
 * Capa `'vectorfield'`: partículas que siguen un campo de vectores o crestas de oleaje, en una
 * fuente `canvas` con su capa `raster` (ver `maplibreVectorField.ts`). El
 * estilo se comprueba antes de descargar los datos, y la banda de la que
 * depende el color, al tenerlos. Cambiar `options.current` (un campo en el
 * tiempo) no la recarga: `update` lleva el campo al instante nuevo.
 */
async function renderVectorField(
  map: MapLibreMap,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as VectorFieldOptions
  const capabilities = detectTilesCapabilities(layer)
  try {
    const resolveColor = hooks.resolveColor ?? keepColor
    let effect = resolveVectorFieldEffect(layer.style, resolveColor)
    const animation = resolveAnimation(layer.style?.animation)
    const time = resolveFieldTime(layer.style?.time)
    const timeline = await loadFieldTimeline(options)
    const field = timeline.field
    assertEffectBands(effect, field)
    await waitForStyleLoaded(map)
    const sourceId = layer.id
    const rasterLayerId = `${sourceId}-raster`
    const timed: { current: TimedPainter | null } = { current: null }
    const handle = createMaplibreVectorField(map, {
      sourceId,
      layerId: rasterLayerId,
      createPainter: (canvas) => {
        timed.current = createTimedPainter({
          painter: createEffectPainter({
            canvas,
            field,
            effect: () => effect,
            animation: () => animation,
          }),
          timeline,
          transition: () => time.transition,
          animation: () => animation,
        })
        return timed.current.painter
      },
      animation: () => animation,
      clock: hooks.clock,
      opacity: layer.opacity ?? 1,
      attribution: options.attribution,
    })

    return {
      event: {
        layerId: layer.id,
        type: 'vectorfield',
        capabilities,
        instance: { sourceId, layerId: rasterLayerId },
      },
      remove: () => handle.remove(),
      setVisible: (visible) => setLayersVisible(map, [rasterLayerId], visible),
      restyle: () => {
        const next = resolveVectorFieldEffect(layer.style, resolveColor)
        assertEffectBands(next, field)
        effect = next
        handle.restyle()
      },
      update: createVectorFieldUpdate(layer, {
        setOpacity: handle.setOpacity,
        setCurrent: (index, isAnimated) => timed.current?.setCurrent(index, isAnimated),
        isStill: () => !hooks.clock || hooks.clock.isStill() || animation.isPaused,
        refresh: handle.refresh,
      }),
    }
  } catch (error) {
    return toErrorResult(layer, capabilities, error)
  }
}

/**
 * Capa `'frames'`: una secuencia de fotogramas ráster con una fuente y una
 * capa `raster` por hueco (ver `maplibreFrames.ts`). Cambiar
 * `options.current` no la recarga: `update` enseña el otro fotograma.
 */
async function renderFrames(
  map: MapLibreMap,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as FramesOptions
  const capabilities = detectFramesCapabilities(layer)
  try {
    const paint = maplibreRasterPaint(resolveRasterStyle(layer.style))
    const style = resolveFramesStyle(layer.style?.frames)
    const frames = parseFrames(options)
    checkCurrentFrame(options.current, frames.length)
    await waitForStyleLoaded(map)
    const handle = createMaplibreFrames(map, {
      id: layer.id,
      frames,
      preload: style.preload,
      opacity: layer.opacity ?? 1,
      paint,
      tileUrl: frameTileUrl,
      attribution: options.attribution,
      minZoom: options.minZoom,
      maxZoom: options.maxZoom,
    })
    handle.controller.show(options.current, 0)

    return {
      event: {
        layerId: layer.id,
        type: 'frames',
        capabilities,
        instance: { layerIds: handle.layerIds },
      },
      remove: handle.remove,
      setVisible: (visible) => setLayersVisible(map, handle.layerIds, visible),
      update: createFramesUpdate(layer, frames.length, style.fade, hooks.clock, {
        setOpacity: handle.setOpacity,
        show: handle.controller.show,
      }),
    }
  } catch (error) {
    return toErrorResult(layer, capabilities, error)
  }
}

/** Plantilla de teselas de un fotograma: la suya, o el GetMap de su WMS con su `TIME`. */
function frameTileUrl(frame: ResolvedFrame): string {
  if (frame.kind === 'wms') return buildWmsTileUrl({ ...frame.wms, time: frame.time })
  return frame.kind === 'tiles' ? frame.url : ''
}

const baseRegistry: Record<LayerType, LayerRenderer<MapLibreMap>> = {
  geojson: { render: renderGeoJSON, detectCapabilities: detectGeoJSONCapabilities },
  topojson: { render: renderTopoJSON, detectCapabilities: detectGeoJSONCapabilities },
  kml: { render: renderKML, detectCapabilities: detectGeoJSONCapabilities },
  wms: { render: renderWMS, detectCapabilities: detectWMSCapabilities },
  wfs: { render: renderWFS, detectCapabilities: detectWFSCapabilities },
  tiles: { render: renderTiles, detectCapabilities: detectTilesCapabilities },
  wmts: { render: renderWMTS, detectCapabilities: detectTilesCapabilities },
  cog: { render: renderCOG, detectCapabilities: detectTilesCapabilities },
  mvt: { render: renderMVT, detectCapabilities: detectGeoJSONCapabilities },
  vectorfield: { render: renderVectorField, detectCapabilities: detectTilesCapabilities },
  frames: { render: renderFrames, detectCapabilities: detectFramesCapabilities },
}

/** Las capas de estilo que pintan una capa, según el `instance` de su evento de carga. */
function styleLayerIdsOf(instance: unknown): string[] {
  if (typeof instance !== 'object' || instance === null) return []
  if ('layerIds' in instance && Array.isArray(instance.layerIds))
    return instance.layerIds as string[]
  if ('layerId' in instance && typeof instance.layerId === 'string') return [instance.layerId]
  return []
}

export const maplibreLayerRegistry = withLayerClipRegistry(baseRegistry, {
  createClip: (map, layer, rendered) =>
    createMaplibreLayerClip(map, layer.id, styleLayerIdsOf(rendered.event.instance)),
  project: (map, [lng, lat]) => map.project([lng, lat]),
})
