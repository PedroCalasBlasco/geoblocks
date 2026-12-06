import type {
  ExpressionSpecification,
  FilterSpecification,
  GetResourceResponse,
  LayerSpecification,
  MapLayerMouseEvent,
  MapLibreMap,
  RequestParameters,
} from 'maplibre-gl'
import { resolveNamespace } from '@/core/utils/resolveNamespace'
import type {
  COGOptions,
  GeoJSONOptions,
  GeoJsonFeature,
  KMLOptions,
  LayerCapabilities,
  LayerConfig,
  LayerType,
  MVTOptions,
  TilesOptions,
  TopoJSONOptions,
  WFSOptions,
  WMSOptions,
  WMTSOptions,
} from '@/map/types/layers'
import {
  detectGeoJSONCapabilities,
  detectTilesCapabilities,
  detectWFSCapabilities,
  detectWMSCapabilities,
} from './capabilities'
import { fetchWfsFeatures } from './wfs'
import { resolveTopoJsonData } from './topojson'
import { resolveKmlData } from './kml'
import { buildWmtsTileUrl } from './wmts'
import { interpolateColorScale } from './cog'
import { withLayerClipRegistry } from './clip'
import { createMaplibreLayerClip } from './maplibreClip'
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
 * todo se modela como `source` + `layer` declarativos dentro de su style.
 * Por eso el `style`/`pointToLayer`/`onEachFeature` por feature de
 * {@link GeoJSONOptions} (funciones JS que Leaflet invoca al vuelo) son una
 * capacidad **exclusiva de Leaflet** aquí: MapLibre estiliza con expresiones
 * declarativas (`paint`), no con un callback por feature. Este registro
 * aplica un estilo por defecto razonable (mismo color/opacidad para toda la
 * capa); para estilos data-driven, usa expresiones de MapLibre basadas en
 * `properties` sobre el `instance.layerIds` devuelto.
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

/**
 * Registra el protocolo `cog://` en MapLibre la primera vez que se necesita
 * (registrarlo de nuevo es una operación segura, pero no hace falta
 * repetirla). Exportada porque no solo la usa `renderCOG` aquí: `GBMap.vue`
 * también la necesita para su prop `terrain` cuando el DEM es un GeoTIFF en
 * vez de una plantilla de teselas terrain-RGB corriente.
 */
let cogProtocolRegistration: Promise<MaplibreCogProtocolModule> | undefined

export async function ensureCogProtocol(): Promise<MaplibreCogProtocolModule> {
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

/** Color de las capas vectoriales mientras no haya estilos por capa. */
const VECTOR_COLOR = '#2563eb'
/** Si el elemento está seleccionado (feature-state que pone `setSelected`). */
const IS_SELECTED: ExpressionSpecification = ['boolean', ['feature-state', 'selected'], false]
/** Aspecto del elemento seleccionado: más grande o más grueso, con borde blanco y un brillo alrededor. */
const SELECTED_STYLE = {
  circleRadius: 7,
  circleStroke: 2,
  circleGlowRadius: 15,
  /** Con 1, el difuminado empieza en el centro y casi no asoma bajo el círculo. */
  circleGlowBlur: 0.5,
  lineWidth: 4,
  lineGlowWidth: 12,
  lineGlowBlur: 6,
  glowOpacity: 0.55,
  fillOpacity: 0.5,
}
const DEFAULT_STYLE = { circleRadius: 5, lineWidth: 2, fillOpacity: 0.35 }

/** Las capas de estilo de una fuente vectorial: todas, y las que reciben clics (no los brillos). */
interface VectorStyleLayers {
  layerIds: string[]
  interactiveIds: string[]
}

/**
 * Añade las capas de estilo `fill`/`line`/`circle` (filtradas por tipo de
 * geometría) de una fuente ya añadida, para representar cualquier mezcla de
 * puntos, líneas y polígonos, más un brillo bajo las líneas y los puntos que
 * solo se ve en el elemento seleccionado (grosor y radio 0 en el resto, para
 * que no reciba clics ni salga en `queryRenderedFeatures`). Con
 * `sourceLayer` (fuentes `vector`, MVT), cada capa lleva su `source-layer`.
 */
function addVectorStyleLayers(
  map: MapLibreMap,
  sourceId: string,
  opacity: number,
  sourceLayer?: string,
): VectorStyleLayers {
  const ids = {
    fill: `${sourceId}-fill`,
    lineGlow: `${sourceId}-line-glow`,
    line: `${sourceId}-line`,
    circleGlow: `${sourceId}-circle-glow`,
    circle: `${sourceId}-circle`,
  }
  const base = { source: sourceId, ...(sourceLayer ? { 'source-layer': sourceLayer } : {}) }
  const isPolygon: FilterSpecification = ['==', ['geometry-type'], 'Polygon']
  const isLine: FilterSpecification = [
    'in',
    ['geometry-type'],
    ['literal', ['LineString', 'Polygon']],
  ]
  const isPoint: FilterSpecification = ['==', ['geometry-type'], 'Point']
  const layers: LayerSpecification[] = [
    {
      ...base,
      id: ids.fill,
      type: 'fill',
      filter: isPolygon,
      paint: {
        'fill-color': VECTOR_COLOR,
        'fill-opacity': [
          'case',
          IS_SELECTED,
          SELECTED_STYLE.fillOpacity * opacity,
          DEFAULT_STYLE.fillOpacity * opacity,
        ],
      },
    },
    {
      ...base,
      id: ids.lineGlow,
      type: 'line',
      filter: isLine,
      paint: {
        'line-color': VECTOR_COLOR,
        'line-width': ['case', IS_SELECTED, SELECTED_STYLE.lineGlowWidth, 0],
        'line-blur': SELECTED_STYLE.lineGlowBlur,
        'line-opacity': SELECTED_STYLE.glowOpacity * opacity,
      },
    },
    {
      ...base,
      id: ids.line,
      type: 'line',
      filter: isLine,
      paint: {
        'line-color': VECTOR_COLOR,
        'line-width': ['case', IS_SELECTED, SELECTED_STYLE.lineWidth, DEFAULT_STYLE.lineWidth],
        'line-opacity': opacity,
      },
    },
    {
      ...base,
      id: ids.circleGlow,
      type: 'circle',
      filter: isPoint,
      paint: {
        'circle-color': VECTOR_COLOR,
        'circle-radius': ['case', IS_SELECTED, SELECTED_STYLE.circleGlowRadius, 0],
        'circle-blur': SELECTED_STYLE.circleGlowBlur,
        'circle-opacity': SELECTED_STYLE.glowOpacity * opacity,
      },
    },
    {
      ...base,
      id: ids.circle,
      type: 'circle',
      filter: isPoint,
      paint: {
        'circle-color': VECTOR_COLOR,
        'circle-radius': [
          'case',
          IS_SELECTED,
          SELECTED_STYLE.circleRadius,
          DEFAULT_STYLE.circleRadius,
        ],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': ['case', IS_SELECTED, SELECTED_STYLE.circleStroke, 0],
        'circle-opacity': opacity,
        'circle-stroke-opacity': opacity,
      },
    },
  ]
  for (const layer of layers) map.addLayer(layer)
  return {
    layerIds: layers.map((layer) => layer.id),
    interactiveIds: [ids.fill, ids.line, ids.circle],
  }
}

/**
 * Marca como seleccionado un elemento de una fuente con el feature-state
 * `selected`, que leen las capas de {@link addVectorStyleLayers}. Necesita el
 * `id` del elemento: las fuentes GeoJSON lo generan (`generateId`); en MVT,
 * solo si las teselas lo traen.
 *
 * @returns La función `setSelected` de la capa.
 */
function createFeatureSelection(
  map: MapLibreMap,
  sourceId: string,
  sourceLayer?: string,
): (feature: GeoJsonFeature | null) => void {
  let selectedId: string | number | undefined
  function setState(id: string | number, selected: boolean): void {
    // La fuente puede no existir ya (capa quitada o mapa recreado).
    if (!map.getSource(sourceId)) return
    map.setFeatureState(
      { source: sourceId, id, ...(sourceLayer ? { sourceLayer } : {}) },
      { selected },
    )
  }
  return (feature) => {
    if (selectedId !== undefined) setState(selectedId, false)
    selectedId = feature?.id
    if (selectedId !== undefined) setState(selectedId, true)
  }
}

/**
 * Añade una fuente `geojson`. `generateId` numera los elementos: sin `id`
 * no hay feature-state, y la selección lo necesita.
 */
function addGeoJsonSource(
  map: MapLibreMap,
  sourceId: string,
  data: GeoJSON.GeoJSON | string,
): void {
  map.addSource(sourceId, { type: 'geojson', data, generateId: true })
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

/** Reenvía el click sobre features de una capa (vía `hooks.onFeatureSelected`) y devuelve cómo desligarlo. */
function bindLayerClick(
  map: MapLibreMap,
  renderedLayerId: string,
  layerId: string,
  hooks: LayerRenderHooks,
): () => void {
  function handler(event: MapLayerMouseEvent): void {
    const feature = event.features?.[0]
    if (!feature) return
    hooks.onFeatureSelected?.({
      layerId,
      feature: feature as unknown as GeoJsonFeature,
      properties: (feature.properties ?? {}) as Record<string, unknown>,
      coordinates: [event.lngLat.lng, event.lngLat.lat],
    })
  }
  map.on('click', renderedLayerId, handler)
  return () => map.off('click', renderedLayerId, handler)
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
  addGeoJsonSource(map, sourceId, data)
  const { layerIds, interactiveIds } = addVectorStyleLayers(map, sourceId, layer.opacity ?? 1)
  const unbind = hooks.onFeatureSelected
    ? interactiveIds.map((id) => bindLayerClick(map, id, layer.id, hooks))
    : []

  return {
    event: {
      layerId: layer.id,
      type: layer.type,
      capabilities,
      instance: { sourceId, layerIds },
    },
    remove: () => {
      unbind.forEach((off) => off())
      removeGeoJsonLayers(map, sourceId, layerIds)
    },
    setVisible: (visible) => setLayersVisible(map, layerIds, visible),
    setSelected: createFeatureSelection(map, sourceId),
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
    const sourceId = layer.id
    const rasterLayerId = `${sourceId}-raster`

    map.addSource(sourceId, { type: 'raster', tiles: [buildWmsTileUrl(options)], tileSize: 256 })
    map.addLayer({
      id: rasterLayerId,
      type: 'raster',
      source: sourceId,
      paint: { 'raster-opacity': layer.opacity ?? 1 },
    })

    return {
      event: {
        layerId: layer.id,
        type: 'wms',
        capabilities: detectWMSCapabilities(layer),
        instance: { sourceId, layerId: rasterLayerId },
      },
      remove: () => {
        if (map.getLayer(rasterLayerId)) map.removeLayer(rasterLayerId)
        if (map.getSource(sourceId)) map.removeSource(sourceId)
      },
      setVisible: (visible) => setLayersVisible(map, [rasterLayerId], visible),
    }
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
    addGeoJsonSource(map, sourceId, data as unknown as GeoJSON.GeoJSON)
    const { layerIds, interactiveIds } = addVectorStyleLayers(map, sourceId, layer.opacity ?? 1)
    const unbind =
      options.editable && hooks.onFeatureSelected
        ? interactiveIds.map((id) => bindLayerClick(map, id, layer.id, hooks))
        : []

    return {
      event: {
        layerId: layer.id,
        type: 'wfs',
        capabilities: detectWFSCapabilities(layer),
        instance: { sourceId, layerIds },
      },
      remove: () => {
        unbind.forEach((off) => off())
        removeGeoJsonLayers(map, sourceId, layerIds)
      },
      setVisible: (visible) => setLayersVisible(map, layerIds, visible),
      setSelected: createFeatureSelection(map, sourceId),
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
    const sourceId = layer.id
    const rasterLayerId = `${sourceId}-raster`

    map.addSource(sourceId, {
      type: 'raster',
      tiles: [options.url],
      tileSize: 256,
      ...(options.attribution ? { attribution: options.attribution } : {}),
      ...(options.maxZoom !== undefined ? { maxzoom: options.maxZoom } : {}),
      ...(options.minZoom !== undefined ? { minzoom: options.minZoom } : {}),
    })
    map.addLayer({
      id: rasterLayerId,
      type: 'raster',
      source: sourceId,
      paint: { 'raster-opacity': layer.opacity ?? 1 },
    })

    return {
      event: {
        layerId: layer.id,
        type: 'tiles',
        capabilities: detectTilesCapabilities(layer),
        instance: { sourceId, layerId: rasterLayerId },
      },
      remove: () => {
        if (map.getLayer(rasterLayerId)) map.removeLayer(rasterLayerId)
        if (map.getSource(sourceId)) map.removeSource(sourceId)
      },
      setVisible: (visible) => setLayersVisible(map, [rasterLayerId], visible),
    }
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
    const sourceId = layer.id
    const rasterLayerId = `${sourceId}-raster`

    map.addSource(sourceId, {
      type: 'raster',
      tiles: [buildWmtsTileUrl(options)],
      tileSize: 256,
      ...(options.attribution ? { attribution: options.attribution } : {}),
      ...(options.maxZoom !== undefined ? { maxzoom: options.maxZoom } : {}),
      ...(options.minZoom !== undefined ? { minzoom: options.minZoom } : {}),
    })
    map.addLayer({
      id: rasterLayerId,
      type: 'raster',
      source: sourceId,
      paint: { 'raster-opacity': layer.opacity ?? 1 },
    })

    return {
      event: {
        layerId: layer.id,
        type: 'wmts',
        capabilities: detectTilesCapabilities(layer),
        instance: { sourceId, layerId: rasterLayerId },
      },
      remove: () => {
        if (map.getLayer(rasterLayerId)) map.removeLayer(rasterLayerId)
        if (map.getSource(sourceId)) map.removeSource(sourceId)
      },
      setVisible: (visible) => setLayersVisible(map, [rasterLayerId], visible),
    }
  } catch (error) {
    return toErrorResult(layer, detectTilesCapabilities(layer), error)
  }
}

async function renderCOG(
  map: MapLibreMap,
  layer: LayerConfig,
  _hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as COGOptions
  try {
    const cogProtocolModule = await ensureCogProtocol()
    await waitForStyleLoaded(map)
    const sourceId = layer.id
    const rasterLayerId = `${sourceId}-raster`

    const colorScale = options.colorScale
    if (colorScale) {
      cogProtocolModule.setColorFunction(options.url, (pixel, color, metadata) => {
        const value = pixel[0] ?? NaN
        if (value === metadata.noData || !Number.isFinite(value)) {
          color.set([0, 0, 0, 0])
          return
        }
        color.set(interpolateColorScale(value, colorScale))
      })
    }

    map.addSource(sourceId, { type: 'raster', url: `cog://${options.url}`, tileSize: 256 })
    map.addLayer({
      id: rasterLayerId,
      type: 'raster',
      source: sourceId,
      paint: { 'raster-opacity': layer.opacity ?? 1 },
    })

    return {
      event: {
        layerId: layer.id,
        type: 'cog',
        capabilities: detectTilesCapabilities(layer),
        instance: { sourceId, layerId: rasterLayerId },
      },
      remove: () => {
        if (map.getLayer(rasterLayerId)) map.removeLayer(rasterLayerId)
        if (map.getSource(sourceId)) map.removeSource(sourceId)
      },
      setVisible: (visible) => setLayersVisible(map, [rasterLayerId], visible),
    }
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
    const { layerIds, interactiveIds } = addVectorStyleLayers(
      map,
      sourceId,
      layer.opacity ?? 1,
      options.sourceLayer,
    )
    const unbind = hooks.onFeatureSelected
      ? interactiveIds.map((id) => bindLayerClick(map, id, layer.id, hooks))
      : []

    return {
      event: {
        layerId: layer.id,
        type: 'mvt',
        capabilities,
        instance: { sourceId, layerIds },
      },
      remove: () => {
        unbind.forEach((off) => off())
        removeGeoJsonLayers(map, sourceId, layerIds)
      },
      setVisible: (visible) => setLayersVisible(map, layerIds, visible),
      setSelected: createFeatureSelection(map, sourceId, options.sourceLayer),
    }
  } catch (error) {
    return toErrorResult(layer, capabilities, error)
  }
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
