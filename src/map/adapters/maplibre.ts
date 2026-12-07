import type {
  GeoJSONSource,
  LayerSpecification,
  LngLatBoundsLike,
  MapLibreMap,
  MapMouseEvent,
} from 'maplibre-gl'
import type {
  LatLng,
  MapAdapterEvent,
  MapBounds,
  MapImage,
  MapPointerEventType,
  MapTarget,
} from '@/map/types/map'
import type { ResolvedBaseLayer } from './basemap'
import { createCaptureCanvas, readAttribution } from './capture'
import { createMaplibreMinimap, type MaplibreMapConstructor } from './maplibreMinimap'
import type { MapEngine, ResolvedGraphic } from './types'

/** Fuente GeoJSON con todos los gráficos de los widgets. */
const GRAPHICS_SOURCE = 'gb-graphics'
/** Capas de los gráficos, de abajo arriba. */
const GRAPHICS_LAYERS = {
  fill: 'gb-graphics-fill',
  line: 'gb-graphics-line',
  dashedLine: 'gb-graphics-line-dashed',
  point: 'gb-graphics-point',
} as const
const DASH_PATTERN = [2, 2]
const ATTRIBUTION_SELECTOR = '.maplibregl-ctrl-attrib-inner'

/** Eventos de MapLibre para cada evento de puntero. El `click` de MapLibre ya llega encima de las capas. */
const POINTER_EVENTS = {
  click: 'click',
  dblclick: 'dblclick',
  pointermove: 'mousemove',
  pointerleave: 'mouseout',
  contextmenu: 'contextmenu',
} as const satisfies Record<MapPointerEventType, string>

/** Opciones de {@link createMaplibreEngine}. */
export interface MaplibreEngineOptions {
  /** Si el mapa admite interacción (prop `interactive` de `GBMap`). */
  interactive: boolean
  /** Capa base del mapa, para el minimapa. */
  baseLayer: ResolvedBaseLayer
  /** El constructor `Map` de MapLibre, para crear el minimapa. */
  MapClass: MaplibreMapConstructor
}

/**
 * Implementa el {@link MapEngine} de `GBMap` sobre un mapa de MapLibre GL JS.
 *
 * Hay que crearlo justo después de `new Map()`, antes de su evento `load`:
 * los gráficos esperan a ese evento para añadir su fuente. No sirve
 * preguntar `isStyleLoaded()`, que también da `false` mientras cargan
 * teselas, y entonces se esperaría a un `load` que ya pasó.
 *
 * @param map - El mapa recién creado.
 * @param options - Si el mapa admite interacción.
 * @returns El motor.
 */
export function createMaplibreEngine(map: MapLibreMap, options: MaplibreEngineOptions): MapEngine {
  let isStyleReady = map.isStyleLoaded()
  /** Gráficos pedidos antes de `load`: se pintan al llegar. */
  let pending: ResolvedGraphic[] | null = null
  if (!isStyleReady) {
    map.once('load', () => {
      isStyleReady = true
      if (pending) renderGraphics(pending)
    })
  }

  function renderGraphics(graphics: ResolvedGraphic[]): void {
    if (!isStyleReady) {
      pending = graphics
      return
    }
    pending = null
    const data = toFeatureCollection(graphics)
    const source = map.getSource(GRAPHICS_SOURCE) as GeoJSONSource | undefined
    if (source) {
      source.setData(data)
      return
    }
    map.addSource(GRAPHICS_SOURCE, { type: 'geojson', data })
    for (const layer of graphicsLayers()) map.addLayer(layer)
  }

  return {
    getZoom: () => map.getZoom(),
    setZoom: (zoom) => map.setZoom(zoom),
    getCenter: () => {
      const { lat, lng } = map.getCenter()
      return { lat, lng }
    },
    setCenter: (center) => map.panTo([center.lng, center.lat]),
    getBounds: () => toBounds(map),
    getMinZoom: () => map.getMinZoom(),
    getMaxZoom: () => map.getMaxZoom(),
    flyTo: (target, flyOptions) => flyTo(map, target, flyOptions),
    renderGraphics,
    raiseGraphics: () => raiseGraphics(map),
    setCursor: (cursor) => {
      map.getCanvas().style.cursor = cursor ?? ''
    },
    setDoubleClickZoom: (enabled) => {
      if (enabled && options.interactive) map.doubleClickZoom.enable()
      else map.doubleClickZoom.disable()
    },
    on: (event, handler) => listen(map, event, handler),
    onPointer: (type, handler) => listenPointer(map, type, handler),
    project: (latlng) => {
      const point = map.project([latlng.lng, latlng.lat])
      return { x: point.x, y: point.y }
    },
    getBearing: () => map.getBearing(),
    setBearing: (bearing, rotateOptions) =>
      map.rotateTo(bearing, {
        animate: rotateOptions.animate,
        ...withoutUndefined({ duration: rotateOptions.duration }),
      }),
    canRotate: () => options.interactive && map.dragRotate.isEnabled(),
    captureImage: () => captureView(map),
    createMinimap: (container, minimapOptions) =>
      createMaplibreMinimap(map, options.MapClass, container, minimapOptions, options.baseLayer),
    destroy: () => {
      pending = null
      if (isStyleReady) removeGraphics(map)
      map.getCanvas().style.cursor = ''
    },
  }
}

/**
 * La vista como imagen. MapLibre no conserva el dibujo del canvas WebGL
 * (`preserveDrawingBuffer: false`, que es más rápido): se lee justo en el
 * evento `render`, antes de que el navegador lo descarte, forzando un
 * fotograma con `triggerRepaint`.
 */
function captureView(map: MapLibreMap): Promise<MapImage> {
  return new Promise((resolve, reject) => {
    map.once('render', () => {
      try {
        resolve(copyCanvas(map))
      } catch (error) {
        reject(error)
      }
    })
    map.triggerRepaint()
  })
}

function copyCanvas(map: MapLibreMap): MapImage {
  const source = map.getCanvas()
  const width = source.clientWidth || source.width
  const height = source.clientHeight || source.height
  const { canvas, context } = createCaptureCanvas(source.width, source.height)
  context.drawImage(source, 0, 0)
  return {
    canvas,
    width,
    height,
    pixelRatio: source.width / width,
    attribution: readAttribution(map.getContainer(), ATTRIBUTION_SELECTOR),
  }
}

function toBounds(map: MapLibreMap): MapBounds {
  const bounds = map.getBounds()
  return {
    north: bounds.getNorth(),
    south: bounds.getSouth(),
    east: bounds.getEast(),
    west: bounds.getWest(),
  }
}

function flyTo(
  map: MapLibreMap,
  target: MapTarget,
  options: { animate: boolean; duration?: number },
): void {
  if ('center' in target) {
    const center: [number, number] = [target.center.lng, target.center.lat]
    const camera = { center, zoom: target.zoom ?? map.getZoom() }
    if (options.animate)
      map.flyTo({ ...camera, ...withoutUndefined({ duration: options.duration }) })
    else map.jumpTo(camera)
    return
  }
  const { north, south, east, west } = target.bounds
  const bounds: LngLatBoundsLike = [
    [west, south],
    [east, north],
  ]
  map.fitBounds(bounds, {
    padding: target.padding ?? 0,
    animate: options.animate,
    ...withoutUndefined({ maxZoom: target.maxZoom, duration: options.duration }),
  })
}

/**
 * Quita las claves sin valor. MapLibre mezcla las opciones con las suyas por
 * defecto, y un `maxZoom: undefined` explícito pisa el suyo y acaba en NaN.
 */
function withoutUndefined<T extends Record<string, unknown>>(values: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  ) as Partial<T>
}

function toFeatureCollection(graphics: ResolvedGraphic[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    // El estilo va plano en las propiedades: las capas lo leen con `['get', ...]`.
    features: graphics.map((graphic) => ({
      type: 'Feature',
      id: graphic.id,
      geometry: graphic.geometry,
      properties: { ...graphic.style },
    })),
  }
}

/** Capas que pintan la fuente de gráficos, leyendo el estilo de cada feature. */
function graphicsLayers(): LayerSpecification[] {
  const isPolygon = ['==', ['geometry-type'], 'Polygon']
  const isNotPoint = ['!=', ['geometry-type'], 'Point']
  const linePaint = { 'line-color': ['get', 'color'], 'line-width': ['get', 'weight'] }
  const layers = [
    {
      id: GRAPHICS_LAYERS.fill,
      type: 'fill',
      filter: isPolygon,
      paint: { 'fill-color': ['get', 'fillColor'], 'fill-opacity': ['get', 'fillOpacity'] },
    },
    {
      id: GRAPHICS_LAYERS.line,
      type: 'line',
      filter: ['all', isNotPoint, ['!', ['get', 'dashed']]],
      paint: linePaint,
    },
    {
      id: GRAPHICS_LAYERS.dashedLine,
      type: 'line',
      filter: ['all', isNotPoint, ['get', 'dashed']],
      paint: { ...linePaint, 'line-dasharray': DASH_PATTERN },
    },
    {
      id: GRAPHICS_LAYERS.point,
      type: 'circle',
      filter: ['==', ['geometry-type'], 'Point'],
      paint: {
        'circle-radius': ['get', 'radius'],
        'circle-color': ['get', 'fillColor'],
        'circle-opacity': ['get', 'fillOpacity'],
        'circle-stroke-color': ['get', 'color'],
        'circle-stroke-width': ['get', 'weight'],
      },
    },
  ]
  // Las expresiones de MapLibre (`['get', ...]`) no se dejan inferir como sus tipos: se afirman aquí.
  return layers.map((layer) => ({ ...layer, source: GRAPHICS_SOURCE }) as LayerSpecification)
}

/** Sube las capas de gráficos encima de todo, en su orden. */
function raiseGraphics(map: MapLibreMap): void {
  for (const id of Object.values(GRAPHICS_LAYERS)) {
    if (map.getLayer(id)) map.moveLayer(id)
  }
}

function removeGraphics(map: MapLibreMap): void {
  for (const id of Object.values(GRAPHICS_LAYERS)) {
    if (map.getLayer(id)) map.removeLayer(id)
  }
  if (map.getSource(GRAPHICS_SOURCE)) map.removeSource(GRAPHICS_SOURCE)
}

function listen(map: MapLibreMap, event: MapAdapterEvent, handler: () => void): () => void {
  function handleEvent(): void {
    handler()
  }
  map.on(event, handleEvent)
  return () => map.off(event, handleEvent)
}

function listenPointer(
  map: MapLibreMap,
  type: MapPointerEventType,
  handler: (latlng: LatLng) => void,
): () => void {
  const event = POINTER_EVENTS[type]
  function handlePointer(maplibreEvent: MapMouseEvent): void {
    handler({ lat: maplibreEvent.lngLat.lat, lng: maplibreEvent.lngLat.lng })
  }
  map.on(event, handlePointer)
  return () => map.off(event, handlePointer)
}
