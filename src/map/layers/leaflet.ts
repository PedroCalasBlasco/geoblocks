import type * as L from 'leaflet'
import type { GeoRaster, GeoRasterLayerOptions } from 'georaster-layer-for-leaflet'
import { resolveNamespace } from '@/core/utils/resolveNamespace'
import { TILE_CROSS_ORIGIN } from '@/map/adapters/capture'
import type {
  COGOptions,
  GeoJSONOptions,
  GeoJsonFeature,
  GeoJsonFeatureCollection,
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
import { markerGeometry, markerSvg } from '@/map/utils/markerSymbol'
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
import { createLeafletLayerClip } from './leafletClip'
import { createLeafletLabels, type LeafletLabels } from './leafletLabels'
import { resolveLayerStyle, type ResolvedLayerStyle } from './style/resolve'
import {
  createLeafletStyler,
  vectorTileGeometry,
  type LeafletMarkerStyle,
  type LeafletPointSymbol,
  type LeafletStyler,
} from './style/leaflet'
import {
  toErrorInstance,
  type LayerRenderer,
  type LayerRenderHooks,
  type RenderedLayer,
} from './types'

/**
 * Registro de renderers de capas dinámicas para Leaflet. Cada `render` carga
 * Leaflet de forma perezosa (vía `import()` dinámico, igual que `GBMap`) y
 * necesita la instancia real de `L.Map` — no la interfaz mínima que usa
 * `GBMap` internamente para su propio ciclo de vida — porque aquí sí hace
 * falta la API completa (paneles, `GeoJSON`, `TileLayer.WMS`...).
 */

async function loadLeaflet(): Promise<typeof L> {
  const mod = await import('leaflet')
  return resolveNamespace<typeof L>(mod)
}

/** `georaster` no distribuye tipos propios: se apoya en `GeoRaster` de `georaster-layer-for-leaflet`, la forma que igualmente espera su constructor. */
type ParseGeoraster = (input: string | ArrayBuffer) => Promise<GeoRaster>

async function loadGeoraster(): Promise<ParseGeoraster> {
  const mod = await import('georaster')
  return resolveNamespace<ParseGeoraster>(mod)
}

async function loadGeoRasterLayer(): Promise<new (options: GeoRasterLayerOptions) => L.Layer> {
  const mod = await import('georaster-layer-for-leaflet')
  return resolveNamespace<new (options: GeoRasterLayerOptions) => L.Layer>(mod)
}

/**
 * `leaflet.vectorgrid` (dependencia opcional para renderizar MVT en Leaflet)
 * es un plugin "clásico": su bundle da por hecho que `L` ya existe como
 * variable global (lo muta directamente, `L.vectorGrid.protobuf = ...`) en
 * vez de importar `leaflet` como módulo. Como aquí `Leaflet` se carga vía
 * `import()` (nunca se expone en `window`), hay que exponerlo temporalmente
 * antes de cargar el plugin para que pueda encontrarlo y ampliarlo — después
 * de este `import()`, `Leaflet.vectorGrid` ya está disponible en la misma
 * referencia que ya teníamos.
 */
async function loadVectorGrid(Leaflet: typeof L): Promise<void> {
  const globalScope = globalThis as unknown as { L?: typeof L }
  if (globalScope.L !== Leaflet) globalScope.L = Leaflet
  await import('leaflet.vectorgrid')
}

/** Opacidades por defecto de un trazado de Leaflet (`L.Path`). */
const LEAFLET_PATH_OPACITY = 1
const LEAFLET_PATH_FILL_OPACITY = 0.2

/**
 * Envuelve un `style` por feature (nuestro tipo agnóstico) añadiéndole la
 * opacidad de la capa. `L.GeoJSON` no tiene `setOpacity` (solo `L.TileLayer`
 * la tiene): hay que colar la opacidad dentro del propio `style`.
 *
 * La opacidad de la capa MULTIPLICA la del estilo (como en MapLibre): un
 * relleno translúcido sigue siéndolo al bajar la opacidad, en vez de
 * volverse opaco con `opacity: 1`.
 */
export function withOpacity(
  style: ((feature: GeoJsonFeature) => Record<string, unknown>) | undefined,
  opacity: number | undefined,
): L.StyleFunction | undefined {
  if (!style && opacity === undefined) return undefined
  return (feature) => {
    const base = style?.(feature as unknown as GeoJsonFeature) ?? {}
    if (opacity === undefined) return base
    function own(key: string, fallback: number): number {
      return typeof base[key] === 'number' ? (base[key] as number) : fallback
    }
    return {
      ...base,
      opacity: own('opacity', LEAFLET_PATH_OPACITY) * opacity,
      fillOpacity: own('fillOpacity', LEAFLET_PATH_FILL_OPACITY) * opacity,
    }
  }
}

/**
 * Muestra u oculta una capa de teselas (WMS/Tiles) alternando la visibilidad
 * de su pane dedicado (`pane: layer.id`). Solo se usa para esos dos tipos:
 * las capas vectoriales (GeoJSON/WFS) usan {@link setLayerAttached} en su
 * lugar (ver ahí el porqué).
 */
function setPaneVisible(map: L.Map, paneId: string, visible: boolean): void {
  const pane = map.getPane(paneId)
  if (pane) pane.style.display = visible ? '' : 'none'
}

/** z-index de los panes de las capas de teselas (ráster y MVT): sobre `tilePane` (200, el mapa base) y bajo `overlayPane` (400, las capas GeoJSON). */
const RASTER_PANE_Z_INDEX = 300

/**
 * Crea el pane dedicado de una capa de teselas (WMS/Tiles/WMTS) si todavía no
 * existe. Sin esto, pasar `pane: layer.id` a `L.TileLayer`/`L.TileLayer.WMS`
 * apunta a un pane que Leaflet nunca creó (`map.getPane()` devuelve
 * `undefined`), y el propio `onAdd` del `GridLayer` explota al intentar
 * usarlo (y deja el layer en un estado a medio inicializar que también rompe
 * animaciones de zoom posteriores).
 */
function ensurePane(map: L.Map, paneId: string): void {
  if (map.getPane(paneId)) return
  // Leaflet da a todo pane nuevo el z-index de `overlayPane` (400), y al crearse después lo tapaba:
  // un WMS acababa encima de todas las capas GeoJSON. Entre el mapa base (200) y ellas.
  map.createPane(paneId).style.zIndex = String(RASTER_PANE_Z_INDEX)
}

/**
 * Muestra u oculta una capa vectorial (GeoJSON/WFS) añadiéndola o quitándola
 * del mapa. A diferencia de las capas de teselas, estas NO usan un pane
 * dedicado: cuando una capa `Path` (Polygon/CircleMarker/...) apunta a un
 * pane que no es el por defecto, Leaflet crea ahí un renderer SVG/Canvas
 * propio que queda registrado como otra capa más del mapa — y al destruir
 * el mapa (`map.remove()`), el orden de limpieza en cascada de Leaflet choca
 * con ese renderer y lanza `Cannot read properties of undefined (reading
 * '_removePath')`. Usar el pane por defecto (`overlayPane`, compartido y
 * probado por el propio Leaflet) evita el problema por completo.
 */
function setLayerAttached(map: L.Map, layer: L.Layer, attached: boolean): void {
  const isAttached = map.hasLayer(layer)
  if (attached && !isAttached) layer.addTo(map)
  else if (!attached && isAttached) map.removeLayer(layer)
}

/**
 * Reenvía el click sobre un feature de una capa GeoJSON/WFS vía
 * `hooks.onFeatureSelected`. Corta la propagación del click hacia el mapa
 * (`Leaflet.DomEvent.stopPropagation`) para que GBMap no emita también
 * `map-click` con las mismas coordenadas: ese evento es solo para clicks que
 * NO han encontrado ningún feature.
 */
function bindFeatureClick(
  Leaflet: typeof L,
  geoJsonLayer: L.GeoJSON,
  layerId: string,
  hooks: LayerRenderHooks,
): void {
  if (!hooks.onFeatureSelected) return
  geoJsonLayer.on('click', (event: L.LeafletMouseEvent) => {
    const source = event.propagatedFrom as (L.Layer & { feature?: GeoJsonFeature }) | undefined
    const feature = source?.feature
    if (!feature) return
    Leaflet.DomEvent.stopPropagation(event)
    hooks.onFeatureSelected?.({
      layerId,
      feature,
      properties: (feature.properties ?? {}) as Record<string, unknown>,
      coordinates: [event.latlng.lng, event.latlng.lat],
    })
  })
}

/** Clase del elemento seleccionado; su aspecto (brillo, grosor) está en los estilos de `GBMap`. */
export const SELECTED_FEATURE_CLASS = 'gb-feature--selected'
/** El marcador seleccionado, por encima de los demás. */
const SELECTED_MARKER_Z_OFFSET = 1000

/** Lo que tiene una sub-capa de un `L.GeoJSON` (marcador o trazado) que hace falta para marcarla. */
interface FeatureSublayer {
  feature?: GeoJsonFeature
  getElement?: () => Element | undefined
  setZIndexOffset?: (offset: number) => unknown
  bringToFront?: () => unknown
  setStyle?: (style: L.PathOptions) => unknown
  setIcon?: (icon: L.Icon | L.DivIcon) => unknown
  setOpacity?: (opacity: number) => unknown
}

/** Selección de una capa `L.GeoJSON`: marca la sub-capa del elemento y la vuelve a marcar al reaparecer. */
interface FeatureSelection {
  setSelected: (feature: GeoJsonFeature | null) => void
  /** Vuelve a poner la clase (un marcador estrena elemento cada vez que se añade al mapa). */
  refresh: () => void
  /** Si una sub-capa es la del elemento seleccionado. */
  isSelected: (sublayer: FeatureSublayer) => boolean
}

/**
 * Marca como seleccionado un elemento de una capa `L.GeoJSON`: una clase en
 * su elemento (el icono del marcador o el `<path>`) y, encima de los demás.
 * Busca la sub-capa por el mismo objeto `feature` que dio el clic y, si no,
 * por su `id`. `onMark` permite además cambiar su estilo (las capas con
 * `LayerStyle` lo agrandan como en MapLibre).
 */
function createFeatureSelection(
  geoJsonLayer: L.GeoJSON,
  onMark?: (sublayer: FeatureSublayer, isSelected: boolean) => void,
): FeatureSelection {
  let selected: FeatureSublayer | null = null

  function mark(sublayer: FeatureSublayer, isSelected: boolean): void {
    // Antes que la clase: un marcador con `LayerStyle` estrena elemento al cambiar de icono.
    onMark?.(sublayer, isSelected)
    sublayer.getElement?.()?.classList.toggle(SELECTED_FEATURE_CLASS, isSelected)
    sublayer.setZIndexOffset?.(isSelected ? SELECTED_MARKER_Z_OFFSET : 0)
    if (isSelected) sublayer.bringToFront?.()
  }

  function find(feature: GeoJsonFeature): FeatureSublayer | null {
    const sublayers = geoJsonLayer.getLayers() as FeatureSublayer[]
    const same = sublayers.find((sublayer) => sublayer.feature === feature)
    if (same) return same
    if (feature.id === undefined) return null
    return sublayers.find((sublayer) => sublayer.feature?.id === feature.id) ?? null
  }

  return {
    setSelected: (feature) => {
      if (selected) mark(selected, false)
      selected = feature ? find(feature) : null
      if (selected) mark(selected, true)
    },
    refresh: () => {
      if (selected) mark(selected, true)
    },
    isSelected: (sublayer) => sublayer === selected,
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

/** Opciones compartidas por GeoJSON/TopoJSON/KML una vez resueltas a `FeatureCollection`. */
interface GeoJsonLikeOptions {
  style?: (feature: GeoJsonFeature) => Record<string, unknown>
  pointToLayer?: GeoJSONOptions['pointToLayer']
  onEachFeature?: GeoJSONOptions['onEachFeature']
}

/** Sin `resolveColor`, los colores del estilo pasan tal cual. */
function keepColor(color: string): string {
  return color
}

/**
 * Si la capa se pinta con `LayerStyle`: siempre que lo tenga, y también sin
 * él salvo que use las funciones de Leaflet obsoletas (`options.style`,
 * `options.pointToLayer`), que se respetan para no romper a quien las usa.
 */
function usesLayerStyle(layer: LayerConfig, options: GeoJsonLikeOptions): boolean {
  return layer.style !== undefined || (!options.style && !options.pointToLayer)
}

/** Una capa `L.GeoJSON` ya creada, con su selección y, si tiene `LayerStyle`, cómo repintarla. */
interface GeoJsonLayerHandle {
  geoJsonLayer: L.GeoJSON
  selection: FeatureSelection
  restyle?: () => void
  /** Etiquetas de la capa, si su estilo las tiene. */
  labels: LeafletLabels | null
  /** Suelta los listeners que haya puesto en el mapa (y quita las etiquetas). */
  dispose: () => void
}

/** Crea la capa `L.GeoJSON` de unos datos, con `LayerStyle` o con las funciones obsoletas. */
function createGeoJsonLayer(
  Leaflet: typeof L,
  map: L.Map,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
  data: GeoJsonFeatureCollection,
  options: GeoJsonLikeOptions,
): GeoJsonLayerHandle {
  if (!usesLayerStyle(layer, options)) {
    const geoJsonLayer = Leaflet.geoJSON(data as unknown as GeoJSON.GeoJsonObject, {
      style: withOpacity(options.style, layer.opacity),
      pointToLayer: options.pointToLayer as L.GeoJSONOptions['pointToLayer'],
      onEachFeature: options.onEachFeature as L.GeoJSONOptions['onEachFeature'],
    })
    return {
      geoJsonLayer,
      selection: createFeatureSelection(geoJsonLayer),
      labels: null,
      dispose: () => {},
    }
  }
  return createStyledGeoJsonLayer(Leaflet, map, layer, hooks, data, options.onEachFeature)
}

/** Clase del icono de los marcadores de `LayerStyle` (sustituye al fondo de `leaflet-div-icon`). */
export const STYLED_MARKER_CLASS = 'gb-feature-marker'

/** El `L.divIcon` de un marcador, con el ancla en el centro de su caja (ver `markerGeometry`). */
function markerIcon(Leaflet: typeof L, marker: LeafletMarkerStyle): L.DivIcon {
  const geometry = markerGeometry(marker.symbol)
  const width = geometry.width * marker.scale
  const height = geometry.height * marker.scale
  return Leaflet.divIcon({
    html: markerSvg(marker.symbol, { scale: marker.scale, rotation: marker.rotation }),
    className: STYLED_MARKER_CLASS,
    iconSize: [width, height],
    iconAnchor: [width / 2, height / 2],
  })
}

/** La sub-capa de un punto: un círculo o un marcador. */
function createPointLayer(
  Leaflet: typeof L,
  latlng: L.LatLng,
  symbol: LeafletPointSymbol,
): L.Layer {
  if (symbol.type === 'circle') return Leaflet.circleMarker(latlng, symbol.style)
  return Leaflet.marker(latlng, {
    icon: markerIcon(Leaflet, symbol.marker),
    opacity: symbol.marker.opacity,
  })
}

/**
 * Crea una capa `L.GeoJSON` pintada con el `LayerStyle` de la capa: círculos
 * o marcadores para los puntos y trazados para el resto, con la selección
 * agrandándolos como en MapLibre. Si algún valor depende del zoom, se
 * repinta al hacer zoom.
 */
function createStyledGeoJsonLayer(
  Leaflet: typeof L,
  map: L.Map,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
  data: GeoJsonFeatureCollection,
  onEachFeature: GeoJSONOptions['onEachFeature'],
): GeoJsonLayerHandle {
  let resolved = resolveStyle()
  let styler = createStyler()

  function resolveStyle(): ResolvedLayerStyle {
    return resolveLayerStyle(layer.style, hooks.resolveColor ?? keepColor, hooks.resolveIcon)
  }
  function createStyler(): LeafletStyler {
    return createLeafletStyler(resolved, layer.opacity ?? 1, hooks.locale?.())
  }
  function styleOf(feature: unknown, isSelected = false): L.PathOptions {
    return styler.featureStyle(feature as GeoJsonFeature, map.getZoom(), isSelected)
  }

  const geoJsonLayer = Leaflet.geoJSON(data as unknown as GeoJSON.GeoJsonObject, {
    style: (feature) => styleOf(feature),
    pointToLayer: (feature, latlng) =>
      createPointLayer(
        Leaflet,
        latlng,
        styler.pointSymbol(feature as unknown as GeoJsonFeature, map.getZoom()),
      ),
    onEachFeature: onEachFeature as L.GeoJSONOptions['onEachFeature'],
  })
  const selection = createFeatureSelection(geoJsonLayer, apply)
  const labels = hasLabels(resolved)
    ? createLeafletLabels(map, {
        layerId: layer.id,
        features: data.features,
        label: (feature, zoom) => styler.label(feature, zoom),
        opacity: layer.opacity ?? 1,
      })
    : null

  function apply(sublayer: FeatureSublayer, isSelected: boolean): void {
    const feature = sublayer.feature
    if (!feature) return
    if (!sublayer.setIcon) {
      sublayer.setStyle?.(styleOf(feature, isSelected))
      return
    }
    const symbol = styler.pointSymbol(feature, map.getZoom(), isSelected)
    if (symbol.type !== 'marker') return
    sublayer.setIcon(markerIcon(Leaflet, symbol.marker))
    sublayer.setOpacity?.(symbol.marker.opacity)
    // El icono nuevo es otro elemento: recupera la clase de selección.
    if (isSelected) sublayer.getElement?.()?.classList.add(SELECTED_FEATURE_CLASS)
  }
  function applyAll(): void {
    for (const sublayer of geoJsonLayer.getLayers() as FeatureSublayer[]) {
      apply(sublayer, selection.isSelected(sublayer))
    }
  }
  function handleZoom(): void {
    if (resolved.usesZoom) applyAll()
  }

  map.on('zoomend', handleZoom)
  return {
    geoJsonLayer,
    selection,
    restyle: () => {
      resolved = resolveStyle()
      styler = createStyler()
      applyAll()
      labels?.update()
    },
    labels,
    dispose: () => {
      map.off('zoomend', handleZoom)
      labels?.remove()
    },
  }
}

function hasLabels(style: ResolvedLayerStyle): boolean {
  return [style.base, ...style.rules.map((rule) => rule.symbolizer)].some(
    (symbolizer) => symbolizer.label !== null,
  )
}

/**
 * Vuelca un `FeatureCollection` GeoJSON ya resuelto (venga directamente de una
 * capa `'geojson'`, o convertido desde TopoJSON/KML) como capa Leaflet. El
 * click en features siempre está activo (a diferencia de WFS, que lo activa
 * solo si `options.editable`): estos tres tipos son datos estáticos ya
 * resueltos en el cliente, sin un equivalente a "solo lectura" del servidor.
 */
function renderGeoJsonFeatureCollection(
  Leaflet: typeof L,
  map: L.Map,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
  data: GeoJsonFeatureCollection,
  options: GeoJsonLikeOptions,
  capabilities: LayerCapabilities,
): RenderedLayer {
  const { geoJsonLayer, selection, restyle, labels, dispose } = createGeoJsonLayer(
    Leaflet,
    map,
    layer,
    hooks,
    data,
    options,
  )
  geoJsonLayer.addTo(map)
  bindFeatureClick(Leaflet, geoJsonLayer, layer.id, hooks)

  return {
    event: { layerId: layer.id, type: layer.type, capabilities, instance: geoJsonLayer },
    remove: () => {
      dispose()
      geoJsonLayer.remove()
    },
    setVisible: (visible) => {
      setLayerAttached(map, geoJsonLayer, visible)
      labels?.setVisible(visible)
      if (visible) selection.refresh()
    },
    setSelected: selection.setSelected,
    restyle,
  }
}

async function renderGeoJSON(
  map: L.Map,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as GeoJSONOptions
  const capabilities = detectGeoJSONCapabilities(layer)
  try {
    const Leaflet = await loadLeaflet()
    const data =
      typeof options.data === 'string' ? await (await fetch(options.data)).json() : options.data
    return renderGeoJsonFeatureCollection(Leaflet, map, layer, hooks, data, options, capabilities)
  } catch (error) {
    return toErrorResult(layer, capabilities, error)
  }
}

async function renderTopoJSON(
  map: L.Map,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as TopoJSONOptions
  const capabilities = detectGeoJSONCapabilities(layer)
  try {
    const Leaflet = await loadLeaflet()
    const data = await resolveTopoJsonData(options)
    return renderGeoJsonFeatureCollection(Leaflet, map, layer, hooks, data, options, capabilities)
  } catch (error) {
    return toErrorResult(layer, capabilities, error)
  }
}

async function renderKML(
  map: L.Map,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as KMLOptions
  const capabilities = detectGeoJSONCapabilities(layer)
  try {
    const Leaflet = await loadLeaflet()
    const data = await resolveKmlData(options)
    return renderGeoJsonFeatureCollection(Leaflet, map, layer, hooks, data, options, capabilities)
  } catch (error) {
    return toErrorResult(layer, capabilities, error)
  }
}

async function renderWMS(
  map: L.Map,
  layer: LayerConfig,
  _hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as WMSOptions
  try {
    const Leaflet = await loadLeaflet()
    ensurePane(map, layer.id)
    const wmsLayer = Leaflet.tileLayer.wms(options.url, {
      layers: options.layers,
      format: options.format ?? 'image/png',
      transparent: options.transparent ?? true,
      version: options.version ?? '1.3.0',
      styles: options.style ?? '',
      opacity: layer.opacity ?? 1,
      pane: layer.id,
      crossOrigin: TILE_CROSS_ORIGIN,
      ...(options.time ? { time: options.time } : {}),
    } as L.WMSOptions)
    wmsLayer.addTo(map)

    return {
      event: {
        layerId: layer.id,
        type: 'wms',
        capabilities: detectWMSCapabilities(layer),
        instance: wmsLayer,
      },
      remove: () => wmsLayer.remove(),
      setVisible: (visible) => setPaneVisible(map, layer.id, visible),
    }
  } catch (error) {
    return toErrorResult(layer, detectWMSCapabilities(layer), error)
  }
}

async function renderWFS(
  map: L.Map,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as WFSOptions
  try {
    const Leaflet = await loadLeaflet()
    const data = await fetchWfsFeatures(options)
    const { geoJsonLayer, selection, restyle, labels, dispose } = createStyledGeoJsonLayer(
      Leaflet,
      map,
      layer,
      hooks,
      data as unknown as GeoJsonFeatureCollection,
      undefined,
    )
    geoJsonLayer.addTo(map)

    if (options.editable) {
      bindFeatureClick(Leaflet, geoJsonLayer, layer.id, hooks)
    }

    return {
      event: {
        layerId: layer.id,
        type: 'wfs',
        capabilities: detectWFSCapabilities(layer),
        instance: geoJsonLayer,
      },
      remove: () => {
        dispose()
        geoJsonLayer.remove()
      },
      setVisible: (visible) => {
        setLayerAttached(map, geoJsonLayer, visible)
        labels?.setVisible(visible)
        if (visible) selection.refresh()
      },
      setSelected: selection.setSelected,
      restyle,
    }
  } catch (error) {
    return toErrorResult(layer, detectWFSCapabilities(layer), error)
  }
}

async function renderTiles(
  map: L.Map,
  layer: LayerConfig,
  _hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as TilesOptions
  try {
    const Leaflet = await loadLeaflet()
    ensurePane(map, layer.id)
    const tiles = Leaflet.tileLayer(options.url, {
      attribution: options.attribution,
      maxZoom: options.maxZoom ?? 19,
      minZoom: options.minZoom ?? 0,
      opacity: layer.opacity ?? 1,
      pane: layer.id,
      crossOrigin: TILE_CROSS_ORIGIN,
    })
    tiles.addTo(map)

    return {
      event: {
        layerId: layer.id,
        type: 'tiles',
        capabilities: detectTilesCapabilities(layer),
        instance: tiles,
      },
      remove: () => tiles.remove(),
      setVisible: (visible) => setPaneVisible(map, layer.id, visible),
    }
  } catch (error) {
    return toErrorResult(layer, detectTilesCapabilities(layer), error)
  }
}

async function renderWMTS(
  map: L.Map,
  layer: LayerConfig,
  _hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as WMTSOptions
  try {
    const Leaflet = await loadLeaflet()
    ensurePane(map, layer.id)
    const tiles = Leaflet.tileLayer(buildWmtsTileUrl(options), {
      attribution: options.attribution,
      maxZoom: options.maxZoom ?? 19,
      minZoom: options.minZoom ?? 0,
      opacity: layer.opacity ?? 1,
      pane: layer.id,
      crossOrigin: TILE_CROSS_ORIGIN,
    })
    tiles.addTo(map)

    return {
      event: {
        layerId: layer.id,
        type: 'wmts',
        capabilities: detectTilesCapabilities(layer),
        instance: tiles,
      },
      remove: () => tiles.remove(),
      setVisible: (visible) => setPaneVisible(map, layer.id, visible),
    }
  } catch (error) {
    return toErrorResult(layer, detectTilesCapabilities(layer), error)
  }
}

async function renderCOG(
  map: L.Map,
  layer: LayerConfig,
  _hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as COGOptions
  try {
    const [parseGeoraster, GeoRasterLayer] = await Promise.all([
      loadGeoraster(),
      loadGeoRasterLayer(),
    ])
    const georaster = await parseGeoraster(options.url)
    ensurePane(map, layer.id)

    const colorScale = options.colorScale
    const cogLayer = new GeoRasterLayer({
      georaster,
      opacity: layer.opacity ?? 1,
      pane: layer.id,
      resolution: 256,
      ...(colorScale
        ? {
            pixelValuesToColorFn: (values: number[]) => {
              const value = values[0]
              if (
                value === undefined ||
                !Number.isFinite(value) ||
                value === georaster.noDataValue
              ) {
                return null
              }
              const [r, g, b, a] = interpolateColorScale(value, colorScale)
              return `rgba(${r}, ${g}, ${b}, ${a})`
            },
          }
        : {}),
    })
    cogLayer.addTo(map)

    return {
      event: {
        layerId: layer.id,
        type: 'cog',
        capabilities: detectTilesCapabilities(layer),
        instance: cogLayer,
      },
      remove: () => cogLayer.remove(),
      setVisible: (visible) => setPaneVisible(map, layer.id, visible),
    }
  } catch (error) {
    return toErrorResult(layer, detectTilesCapabilities(layer), error)
  }
}

/** Función de estilo por elemento tal como la tipa `@types/leaflet.vectorgrid`. */
type VectorTileStyleFunction = (properties: Record<string, string>, zoom: number) => L.PathOptions

/**
 * Estilos por sub-capa para `leaflet.vectorgrid` que solo pintan `sourceLayer`,
 * como MapLibre. `vectorgrid` pinta todas las sub-capas de la tesela, y las que
 * no tienen estilo salen con el azul por defecto de Leaflet; un estilo vacío
 * (`[]`) hace que se salte sus elementos.
 */
export function onlySourceLayer(
  sourceLayer: string,
  styleOf: MvtStyle['styleOf'],
): Record<string, VectorTileStyleFunction> {
  return new Proxy({} as Record<string, VectorTileStyleFunction>, {
    get: (_styles, layerName) => (layerName === sourceLayer ? styleOf : []),
  })
}

/** Estilo de una capa MVT antes de los cambios de `options.style` (obsoleto). */
const LEGACY_MVT_STYLE: L.PathOptions = { color: '#2563eb', weight: 2, fillColor: '#2563eb' }

/**
 * Estilo de los elementos de una capa MVT en `leaflet.vectorgrid`, que lo pide
 * con sus propiedades y el zoom. Con `LayerStyle` (o sin `options.style`, que
 * está obsoleto), el de la capa, con la geometría que dice su estilo (ver
 * `vectorTileGeometry`); si no, el de antes con los cambios de `options.style`.
 */
interface MvtStyle {
  styleOf: (properties: Record<string, unknown>, zoom: number) => L.PathOptions
  /** Resuelve de nuevo el estilo (los colores del tema). Devuelve si hay que repintar. */
  refresh: () => boolean
}

function createMvtStyle(layer: LayerConfig, hooks: LayerRenderHooks): MvtStyle {
  const options = layer.options as MVTOptions
  const legacyStyle = layer.style === undefined ? options.style : undefined
  const opacity = layer.opacity ?? 1
  if (legacyStyle) {
    return {
      styleOf: (properties, zoom) => ({
        ...LEGACY_MVT_STYLE,
        opacity,
        fillOpacity: opacity * 0.35,
        ...legacyStyle(properties, zoom),
      }),
      refresh: () => false,
    }
  }
  function build(): LeafletStyler {
    return createLeafletStyler(
      resolveLayerStyle(layer.style, hooks.resolveColor ?? keepColor, hooks.resolveIcon),
      opacity,
    )
  }
  const geometry = vectorTileGeometry(layer.style)
  let styler = build()
  return {
    styleOf: (properties, zoom) => styler.vectorTileStyle(properties, zoom, geometry),
    refresh: () => {
      styler = build()
      return true
    },
  }
}

async function renderMVT(
  map: L.Map,
  layer: LayerConfig,
  hooks: LayerRenderHooks,
): Promise<RenderedLayer> {
  const options = layer.options as MVTOptions
  const capabilities = detectGeoJSONCapabilities(layer)
  try {
    const Leaflet = await loadLeaflet()
    await loadVectorGrid(Leaflet)
    ensurePane(map, layer.id)

    const interactive = Boolean(hooks.onFeatureSelected)
    const mvtStyle = createMvtStyle(layer, hooks)
    const vectorGridLayer = Leaflet.vectorGrid.protobuf(options.url, {
      vectorTileLayerStyles: onlySourceLayer(options.sourceLayer, mvtStyle.styleOf),
      interactive,
      minZoom: options.minZoom ?? 0,
      maxZoom: options.maxZoom ?? 14,
      attribution: options.attribution,
      pane: layer.id,
    })
    vectorGridLayer.addTo(map)

    if (interactive) {
      vectorGridLayer.on('click', (event: L.LeafletMouseEvent) => {
        // `leaflet.vectorgrid` no tipa `event.layer` (el feature clicado, con
        // sus `properties`): existe en runtime pero no en `@types/leaflet.vectorgrid`.
        const properties =
          (event as unknown as { layer?: { properties?: Record<string, unknown> } }).layer
            ?.properties ?? {}
        Leaflet.DomEvent.stopPropagation(event)
        hooks.onFeatureSelected?.({
          layerId: layer.id,
          // El evento de click solo trae las propiedades del feature, no su
          // geometría completa: `leaflet.vectorgrid` no la expone ahí.
          feature: { type: 'Feature', geometry: null, properties },
          properties,
          coordinates: [event.latlng.lng, event.latlng.lat],
        })
      })
    }

    return {
      event: { layerId: layer.id, type: 'mvt', capabilities, instance: vectorGridLayer },
      remove: () => vectorGridLayer.remove(),
      setVisible: (visible) => setPaneVisible(map, layer.id, visible),
      // `redraw` vuelve a crear las teselas, que piden de nuevo su estilo.
      restyle: () => {
        if (mvtStyle.refresh()) vectorGridLayer.redraw()
      },
    }
  } catch (error) {
    return toErrorResult(layer, capabilities, error)
  }
}

const baseRegistry: Record<LayerType, LayerRenderer<L.Map>> = {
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

export const leafletLayerRegistry = withLayerClipRegistry(baseRegistry, {
  createClip: (map, layer, rendered) =>
    createLeafletLayerClip(map, layer.id, rendered.event.instance),
  project: (map, [lng, lat]) => map.latLngToContainerPoint([lat, lng]),
})
