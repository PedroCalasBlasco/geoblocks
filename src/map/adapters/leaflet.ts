import type * as L from 'leaflet'
import type {
  LatLng,
  MapAdapterEvent,
  MapBounds,
  MapPointerEventType,
  MapTarget,
} from '@/map/types/map'
import type { ResolvedBaseLayer } from './basemap'
import { captureLeafletView } from './leafletCapture'
import { createLeafletMinimap } from './leafletMinimap'
import type { MapEngine, ResolvedGraphic } from './types'

/**
 * Pane propio de los gráficos de los widgets: por encima de las capas y los
 * marcadores (600) y por debajo de tooltips (650) y popups (700).
 */
const GRAPHICS_PANE = 'gb-graphics'
const GRAPHICS_PANE_Z_INDEX = '640'
const MS_PER_SECOND = 1000

/**
 * Eventos de Leaflet para cada evento de puntero. El clic se escucha en
 * `preclick`, que Leaflet lanza en el mapa antes de repartir el clic a las
 * capas: así llega también cuando se hace clic encima de un elemento (al
 * medir sobre una capa, por ejemplo), que corta el `click` del mapa.
 */
const POINTER_EVENTS: Record<MapPointerEventType, string> = {
  click: 'preclick',
  dblclick: 'dblclick',
  pointermove: 'mousemove',
  pointerleave: 'mouseout',
  contextmenu: 'contextmenu',
}

/** Opciones de {@link createLeafletEngine}. */
export interface LeafletEngineOptions {
  /** Si el mapa admite interacción (prop `interactive` de `GBMap`). */
  interactive: boolean
  /** Capa base del mapa, para el minimapa. */
  baseLayer: ResolvedBaseLayer
}

/**
 * Implementa el {@link MapEngine} de `GBMap` sobre un mapa de Leaflet.
 *
 * @param map - El mapa ya creado.
 * @param Leaflet - El espacio de nombres de Leaflet (cargado con `import()`).
 * @param options - Si el mapa admite interacción.
 * @returns El motor.
 */
export function createLeafletEngine(
  map: L.Map,
  Leaflet: typeof L,
  options: LeafletEngineOptions,
): MapEngine {
  let graphicsLayer: L.GeoJSON | null = null

  function renderGraphics(graphics: ResolvedGraphic[]): void {
    graphicsLayer?.remove()
    graphicsLayer = null
    if (!graphics.length) return
    ensureGraphicsPane(map)
    graphicsLayer = Leaflet.geoJSON(toFeatureCollection(graphics), {
      pane: GRAPHICS_PANE,
      interactive: false,
      style: (feature) => pathStyle(feature),
      pointToLayer: (feature, latlng) =>
        Leaflet.circleMarker(latlng, { ...pathStyle(feature), pane: GRAPHICS_PANE }),
    }).addTo(map)
  }

  return {
    getZoom: () => map.getZoom(),
    setZoom: (zoom) => map.setZoom(zoom),
    getCenter: () => toLatLng(map.getCenter()),
    setCenter: (center) => map.panTo([center.lat, center.lng]),
    getBounds: () => toBounds(map.getBounds()),
    getMinZoom: () => map.getMinZoom(),
    getMaxZoom: () => map.getMaxZoom(),
    flyTo: (target, flyOptions) => flyTo(map, target, flyOptions),
    renderGraphics,
    // Los gráficos van en su propio pane, con z-index fijo: siempre quedan encima.
    raiseGraphics: () => {},
    setCursor: (cursor) => {
      map.getContainer().style.cursor = cursor ?? ''
    },
    setDoubleClickZoom: (enabled) => {
      if (enabled && options.interactive) map.doubleClickZoom.enable()
      else map.doubleClickZoom.disable()
    },
    on: (event, handler) => listen(map, event, handler),
    onPointer: (type, handler) => listenPointer(map, type, handler),
    project: (latlng) => {
      const point = map.latLngToContainerPoint([latlng.lat, latlng.lng])
      return { x: point.x, y: point.y }
    },
    // Leaflet no gira la vista: el norte siempre está arriba.
    getBearing: () => 0,
    setBearing: () => {},
    canRotate: () => false,
    captureImage: () => captureLeafletView(map),
    createMinimap: (container, minimapOptions) =>
      createLeafletMinimap(map, Leaflet, container, minimapOptions, options.baseLayer),
    destroy: () => {
      graphicsLayer?.remove()
      graphicsLayer = null
      map.getContainer().style.cursor = ''
    },
  }
}

function toLatLng(latlng: L.LatLng): LatLng {
  return { lat: latlng.lat, lng: latlng.lng }
}

function toBounds(bounds: L.LatLngBounds): MapBounds {
  return {
    north: bounds.getNorth(),
    south: bounds.getSouth(),
    east: bounds.getEast(),
    west: bounds.getWest(),
  }
}

function flyTo(
  map: L.Map,
  target: MapTarget,
  options: { animate: boolean; duration?: number },
): void {
  const duration = options.duration === undefined ? undefined : options.duration / MS_PER_SECOND
  if ('center' in target) {
    const center: L.LatLngExpression = [target.center.lat, target.center.lng]
    const zoom = target.zoom ?? map.getZoom()
    if (options.animate) map.flyTo(center, zoom, { duration })
    else map.setView(center, zoom, { animate: false })
    return
  }
  const { north, south, east, west } = target.bounds
  const bounds: L.LatLngBoundsExpression = [
    [south, west],
    [north, east],
  ]
  const padding: L.PointExpression = [target.padding ?? 0, target.padding ?? 0]
  const fitOptions = { padding, maxZoom: target.maxZoom }
  if (options.animate) map.flyToBounds(bounds, { ...fitOptions, duration })
  else map.fitBounds(bounds, { ...fitOptions, animate: false })
}

function ensureGraphicsPane(map: L.Map): void {
  if (map.getPane(GRAPHICS_PANE)) return
  const pane = map.createPane(GRAPHICS_PANE)
  pane.style.zIndex = GRAPHICS_PANE_Z_INDEX
}

function toFeatureCollection(graphics: ResolvedGraphic[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: graphics.map((graphic) => ({
      type: 'Feature',
      id: graphic.id,
      geometry: graphic.geometry,
      properties: { style: graphic.style },
    })),
  }
}

/** Estilo de Leaflet a partir del estilo resuelto que viaja en las propiedades del feature. */
function pathStyle(feature: GeoJSON.Feature | undefined): L.CircleMarkerOptions {
  const style = (feature?.properties as { style?: ResolvedGraphic['style'] } | null)?.style
  if (!style) return {}
  return {
    color: style.color,
    fillColor: style.fillColor,
    fillOpacity: style.fillOpacity,
    weight: style.weight,
    radius: style.radius,
    dashArray: style.dashed ? '6 6' : undefined,
  }
}

function listen(map: L.Map, event: MapAdapterEvent, handler: () => void): () => void {
  function handleEvent(): void {
    handler()
  }
  map.on(event, handleEvent)
  return () => map.off(event, handleEvent)
}

function listenPointer(
  map: L.Map,
  type: MapPointerEventType,
  handler: (latlng: LatLng) => void,
): () => void {
  const event = POINTER_EVENTS[type]
  function handlePointer(leafletEvent: L.LeafletMouseEvent): void {
    // `preclick` también salta al soltar tras arrastrar el mapa: eso no es un clic.
    if (type === 'click' && wasDragged(map)) return
    handler(toLatLng(leafletEvent.latlng))
  }
  map.on(event, handlePointer as L.LeafletEventHandlerFn)
  return () => map.off(event, handlePointer as L.LeafletEventHandlerFn)
}

/** Si el último gesto fue un arrastre del mapa. `moved()` existe en el Drag de Leaflet, pero sin tipar. */
function wasDragged(map: L.Map): boolean {
  return (map.dragging as L.Handler & { moved?: () => boolean }).moved?.() ?? false
}
