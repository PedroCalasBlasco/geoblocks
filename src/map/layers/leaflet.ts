import type * as L from 'leaflet'
import type { GeoRaster, GeoRasterLayerOptions } from 'georaster-layer-for-leaflet'
import { resolveNamespace } from '@/core/utils/resolveNamespace'
import { TILE_CROSS_ORIGIN } from '@/map/adapters/capture'
import type {
  COGOptions,
  FeatureSelectedEvent,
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
import type { FeatureState } from './style/resolve'
import {
  createLeafletStyler,
  featureStateOf,
  vectorTileGeometry,
  type LeafletFeatureStyle,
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

/** El elemento de un evento del puntero sobre una capa `L.GeoJSON`, como lo reciben los hooks. */
function toFeatureEvent(event: L.LeafletMouseEvent, layerId: string): FeatureSelectedEvent | null {
  const source = event.propagatedFrom as (L.Layer & { feature?: GeoJsonFeature }) | undefined
  const feature = source?.feature
  if (!feature) return null
  return {
    layerId,
    feature,
    properties: (feature.properties ?? {}) as Record<string, unknown>,
    coordinates: [event.latlng.lng, event.latlng.lat],
  }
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
    const featureEvent = toFeatureEvent(event, layerId)
    if (!featureEvent) return
    Leaflet.DomEvent.stopPropagation(event)
    hooks.onFeatureSelected?.(featureEvent)
  })
}

/**
 * Avisa (vía `hooks.onFeatureHovered`) del elemento de la capa que entra
 * bajo el puntero, y `null` al salir. Leaflet ya pone el cursor de mano en
 * los elementos interactivos.
 */
function bindFeatureHover(geoJsonLayer: L.GeoJSON, layerId: string, hooks: LayerRenderHooks): void {
  if (!hooks.onFeatureHovered) return
  geoJsonLayer.on('mouseover', (event: L.LeafletMouseEvent) => {
    const featureEvent = toFeatureEvent(event, layerId)
    if (featureEvent) hooks.onFeatureHovered?.(featureEvent)
  })
  geoJsonLayer.on('mouseout', () => hooks.onFeatureHovered?.(null))
}

/** Clase del elemento seleccionado; su aspecto (brillo, grosor) está en los estilos de `GBMap`. */
export const SELECTED_FEATURE_CLASS = 'gb-feature--selected'
/**
 * Clase de un trazado con brillo (estados de `LayerStyle`): `GBMap` lo pinta
 * con una sombra del color de {@link FEATURE_GLOW_VARIABLE}.
 */
export const FEATURE_GLOW_CLASS = 'gb-feature--glow'
/** Variable CSS con el color del brillo de un trazado. */
export const FEATURE_GLOW_VARIABLE = '--gb-feature-glow'
/** El marcador seleccionado, por encima de los demás; el señalado, por encima del resto. */
const SELECTED_MARKER_Z_OFFSET = 1000
const HOVERED_MARKER_Z_OFFSET = 500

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

/**
 * Estados de los elementos de una capa `L.GeoJSON`: el seleccionado y el
 * señalado, que se vuelven a marcar al reaparecer.
 */
interface FeatureStates {
  setSelected: (feature: GeoJsonFeature | null) => void
  setHovered: (feature: GeoJsonFeature | null) => void
  /** Vuelve a marcarlos (un marcador o un trazado estrenan elemento cada vez que se añaden al mapa). */
  refresh: () => void
  isSelected: (sublayer: FeatureSublayer) => boolean
  isHovered: (sublayer: FeatureSublayer) => boolean
  /** El elemento seleccionado, o `null`. */
  selectedFeature: () => GeoJsonFeature | null
}

/** Cómo pinta sus estados una capa con `LayerStyle`. */
interface FeatureStateHooks {
  /** Vuelve a pintar una sub-capa con su estado actual. */
  apply: (sublayer: FeatureSublayer) => void
  /** Si la capa atenúa al resto cuando tiene selección. */
  isDimmable: () => boolean
  /** La capa ha pasado a tener selección o ha dejado de tenerla (ya repintada). */
  onDimmingChange: () => void
}

/**
 * Marca los elementos de una capa `L.GeoJSON`: una clase en el seleccionado
 * (el icono del marcador o el `<path>`) y, encima de los demás, primero el
 * seleccionado y luego el señalado. Busca la sub-capa por el mismo objeto
 * `feature` que dio el evento y, si no, por su `id`. Con `hooks` (capas con
 * `LayerStyle`) además las repinta, y a todas cuando cambia el atenuado.
 */
function createFeatureStates(geoJsonLayer: L.GeoJSON, hooks?: FeatureStateHooks): FeatureStates {
  let selected: FeatureSublayer | null = null
  let hovered: FeatureSublayer | null = null

  function mark(sublayer: FeatureSublayer): void {
    // Antes que la clase: un marcador con `LayerStyle` estrena elemento al cambiar de icono.
    hooks?.apply(sublayer)
    const isSelected = sublayer === selected
    sublayer.getElement?.()?.classList.toggle(SELECTED_FEATURE_CLASS, isSelected)
    sublayer.setZIndexOffset?.(zIndexOffset(sublayer))
    if (isSelected || sublayer === hovered) sublayer.bringToFront?.()
  }
  function zIndexOffset(sublayer: FeatureSublayer): number {
    if (sublayer === selected) return SELECTED_MARKER_Z_OFFSET
    return sublayer === hovered ? HOVERED_MARKER_Z_OFFSET : 0
  }
  function find(feature: GeoJsonFeature): FeatureSublayer | null {
    const sublayers = geoJsonLayer.getLayers() as FeatureSublayer[]
    const same = sublayers.find((sublayer) => sublayer.feature === feature)
    if (same) return same
    if (feature.id === undefined) return null
    return sublayers.find((sublayer) => sublayer.feature?.id === feature.id) ?? null
  }
  /** El seleccionado, siempre encima del señalado. */
  function raiseSelected(): void {
    selected?.bringToFront?.()
  }
  function setSelected(feature: GeoJsonFeature | null): void {
    const previous = selected
    selected = feature ? find(feature) : null
    const isDimmingChanged = (previous === null) !== (selected === null)
    if (isDimmingChanged && hooks?.isDimmable()) {
      for (const sublayer of geoJsonLayer.getLayers() as FeatureSublayer[]) mark(sublayer)
      raiseSelected()
      hooks.onDimmingChange()
      return
    }
    if (previous) mark(previous)
    if (selected) mark(selected)
  }
  function setHovered(feature: GeoJsonFeature | null): void {
    const previous = hovered
    hovered = feature ? find(feature) : null
    if (previous === hovered) return
    if (previous) mark(previous)
    if (hovered) mark(hovered)
    raiseSelected()
  }

  return {
    setSelected,
    setHovered,
    refresh: () => {
      if (hovered) mark(hovered)
      if (selected) mark(selected)
    },
    isSelected: (sublayer) => sublayer === selected,
    isHovered: (sublayer) => sublayer === hovered,
    selectedFeature: () => selected?.feature ?? null,
  }
}

/** Pone o quita el brillo de un trazado (Leaflet no tiene sombras: va por CSS). */
function setGlow(element: Element | undefined, color: string): void {
  if (!(element instanceof SVGElement || element instanceof HTMLElement)) return
  element.classList.toggle(FEATURE_GLOW_CLASS, color !== '')
  if (color) element.style.setProperty(FEATURE_GLOW_VARIABLE, color)
  else element.style.removeProperty(FEATURE_GLOW_VARIABLE)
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
  states: FeatureStates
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
      states: createFeatureStates(geoJsonLayer),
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
  function styleOf(feature: unknown, state: FeatureState = 'normal'): LeafletFeatureStyle {
    return styler.featureStyle(feature as GeoJsonFeature, map.getZoom(), state)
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
  const states = createFeatureStates(geoJsonLayer, {
    apply,
    isDimmable: () => resolved.states.dimmed !== null,
    onDimmingChange: () => labels?.update(),
  })
  const labels = hasLabels(resolved)
    ? createLeafletLabels(map, {
        layerId: layer.id,
        features: data.features,
        label: (feature, zoom) => styler.label(feature, zoom, labelStateOf(feature)),
        opacity: layer.opacity ?? 1,
      })
    : null

  function stateOf(sublayer: FeatureSublayer): FeatureState {
    return featureStateOf(resolved.states, {
      isSelected: states.isSelected(sublayer),
      isHovered: states.isHovered(sublayer),
      isDimming: states.selectedFeature() !== null,
    })
  }
  /** Las etiquetas solo siguen al atenuado: el señalado no cuenta. */
  function labelStateOf(feature: GeoJsonFeature): FeatureState {
    const selected = states.selectedFeature()
    return featureStateOf(resolved.states, {
      isSelected: feature === selected,
      isHovered: false,
      isDimming: selected !== null,
    })
  }
  function apply(sublayer: FeatureSublayer): void {
    const feature = sublayer.feature
    if (!feature) return
    const state = stateOf(sublayer)
    if (!sublayer.setIcon) {
      const style = styleOf(feature, state)
      sublayer.setStyle?.(style)
      setGlow(sublayer.getElement?.(), style.glow ?? '')
      return
    }
    // Los marcadores llevan el brillo dibujado en su icono.
    const symbol = styler.pointSymbol(feature, map.getZoom(), state)
    if (symbol.type !== 'marker') return
    sublayer.setIcon(markerIcon(Leaflet, symbol.marker))
    sublayer.setOpacity?.(symbol.marker.opacity)
  }
  function applyAll(): void {
    for (const sublayer of geoJsonLayer.getLayers() as FeatureSublayer[]) apply(sublayer)
    states.refresh()
  }
  function handleZoom(): void {
    if (resolved.usesZoom) applyAll()
  }

  map.on('zoomend', handleZoom)
  return {
    geoJsonLayer,
    states,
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
  const { geoJsonLayer, states, restyle, labels, dispose } = createGeoJsonLayer(
    Leaflet,
    map,
    layer,
    hooks,
    data,
    options,
  )
  geoJsonLayer.addTo(map)
  bindFeatureClick(Leaflet, geoJsonLayer, layer.id, hooks)
  bindFeatureHover(geoJsonLayer, layer.id, hooks)

  return {
    event: { layerId: layer.id, type: layer.type, capabilities, instance: geoJsonLayer },
    remove: () => {
      dispose()
      geoJsonLayer.remove()
    },
    setVisible: (visible) => {
      setLayerAttached(map, geoJsonLayer, visible)
      labels?.setVisible(visible)
      if (visible) states.refresh()
    },
    setSelected: states.setSelected,
    setHovered: states.setHovered,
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
    const { geoJsonLayer, states, restyle, labels, dispose } = createStyledGeoJsonLayer(
      Leaflet,
      map,
      layer,
      hooks,
      data as unknown as GeoJsonFeatureCollection,
      undefined,
    )
    geoJsonLayer.addTo(map)

    // Sin edición, una capa WFS solo se mira: ni clic ni puntero.
    if (options.editable) {
      bindFeatureClick(Leaflet, geoJsonLayer, layer.id, hooks)
      bindFeatureHover(geoJsonLayer, layer.id, hooks)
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
        if (visible) states.refresh()
      },
      setSelected: states.setSelected,
      setHovered: states.setHovered,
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

/**
 * El elemento de un evento sobre una tesela MVT. `leaflet.vectorgrid` no
 * tipa `event.layer` (el elemento, con sus `properties`): existe en runtime
 * pero no en `@types/leaflet.vectorgrid`. Tampoco trae su geometría completa.
 */
function toVectorTileEvent(event: L.LeafletMouseEvent, layerId: string): FeatureSelectedEvent {
  const properties =
    (event as unknown as { layer?: { properties?: Record<string, unknown> } }).layer?.properties ??
    {}
  return {
    layerId,
    feature: { type: 'Feature', geometry: null, properties },
    properties,
    coordinates: [event.latlng.lng, event.latlng.lat],
  }
}

/**
 * Reenvía el clic y el puntero sobre las teselas MVT. Sin estados: las
 * teselas de `leaflet.vectorgrid` no se pueden repintar elemento a elemento
 * sin un id, así que en Leaflet una capa MVT solo avisa.
 */
function bindVectorTileEvents(
  Leaflet: typeof L,
  vectorGridLayer: L.Layer,
  layerId: string,
  hooks: LayerRenderHooks,
): void {
  if (hooks.onFeatureSelected) {
    vectorGridLayer.on('click', (event: L.LeafletMouseEvent) => {
      Leaflet.DomEvent.stopPropagation(event)
      hooks.onFeatureSelected?.(toVectorTileEvent(event, layerId))
    })
  }
  if (!hooks.onFeatureHovered) return
  vectorGridLayer.on('mouseover', (event: L.LeafletMouseEvent) => {
    hooks.onFeatureHovered?.(toVectorTileEvent(event, layerId))
  })
  vectorGridLayer.on('mouseout', () => hooks.onFeatureHovered?.(null))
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

    const interactive = Boolean(hooks.onFeatureSelected || hooks.onFeatureHovered)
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
    bindVectorTileEvents(Leaflet, vectorGridLayer, layer.id, hooks)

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
