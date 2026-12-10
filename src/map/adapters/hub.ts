import type {
  FlyToOptions,
  LatLng,
  MapAdapter,
  MapAdapterEvent,
  MapAdapterEventHandler,
  MapBounds,
  MapGraphic,
  MapGraphicStyle,
  MapImage,
  MapInteraction,
  MapPointerEventType,
  MapPointerHandler,
  MapSelectionHandler,
  MapHoverHandler,
  MapTarget,
  MapViewState,
  MinimapHandle,
  MinimapOptions,
  ScreenRect,
} from '@/map/types/map'
import type { FeatureSelectedEvent } from '@/map/types/layers'
import { prefersReducedMotion } from '@/map/utils/motion'
import type { MapEngine, ResolvedGraphic, ResolvedMinimapOptions } from './types'

/** Opciones de {@link createMapAdapterHub}. */
export interface MapAdapterHubOptions {
  /** Vista que dar mientras no hay mapa (las props `center`/`zoom` de `GBMap`). */
  fallbackView: () => MapViewState
  /** Color de los gráficos sin color propio (el primario del tema, ya resuelto). */
  defaultColor: () => string
  /** Nombre visible de una capa, por su id (de las `layers` de `GBMap`). */
  layerName?: (layerId: string) => string | undefined
  /** Marca en su capa el elemento seleccionado, o ninguno (lo hace el gestor de capas de `GBMap`). */
  selectFeature?: (selection: FeatureSelectedEvent | null) => void
  /** Señala en su capa un elemento, o ninguno (lo hace el gestor de capas de `GBMap`). */
  hoverFeature?: (selection: FeatureSelectedEvent | null) => void
  /** Recorta una capa a un rectángulo de la pantalla (`MapAdapter.setLayerClip`). */
  clipLayer?: (layerId: string, rect: ScreenRect | null) => void
  /**
   * Deja quietas (`true`) o vuelve a mover las animaciones de las capas. Se
   * llama alrededor de `captureImage`, para exportar su versión quieta.
   */
  holdAnimations?: (isHeld: boolean) => void
}

/** Adaptador estable de un `GBMap`, con el motor que haya en cada momento debajo. */
export interface MapAdapterHub {
  /** El adaptador que reciben los widgets. No cambia aunque se recree el mapa. */
  adapter: Required<MapAdapter>
  /** Conecta el motor del mapa recién creado, o `null` al destruirlo. */
  attach(engine: MapEngine | null): void
  /** Sube los gráficos por encima de las capas (tras cargar una nueva). */
  raiseGraphics(): void
  /** Si algún widget se ha quedado los clics (`captureClicks`). */
  isCapturingClicks(): boolean
  /** Avisa a los widgets de una selección: un elemento, o `null` si el clic no dio con ninguno. */
  select(event: FeatureSelectedEvent | null): void
  /** Avisa a los widgets del elemento bajo el puntero, o `null` al salir de todos. */
  hover(event: FeatureSelectedEvent | null): void
}

const VIEW_EVENTS: MapAdapterEvent[] = ['move', 'zoom', 'zoomstart', 'zoomend', 'rotate', 'click']
const POINTER_EVENTS: MapPointerEventType[] = [
  'click',
  'dblclick',
  'pointermove',
  'pointerleave',
  'contextmenu',
]
const DEFAULT_WEIGHT = 2
const DEFAULT_POINT_RADIUS = 6
const DEFAULT_POLYGON_FILL_OPACITY = 0.2
/** El recuadro del minimapa deja ver el mapa debajo. */
const MINIMAP_FOOTPRINT_FILL_OPACITY = 0.15

/** Un minimapa pedido: dónde y cómo, y el del motor actual (se recrea con cada motor). */
interface MinimapEntry {
  container: HTMLElement
  options: MinimapOptions
  handle: MinimapHandle | null
}

interface HubState {
  options: MapAdapterHubOptions
  engine: MapEngine | null
  /** Para soltar los listeners del motor actual. */
  unsubscribers: (() => void)[]
  graphics: Map<string, MapGraphic[]>
  /** Modos de interacción pedidos, en orden: manda el último. */
  interactions: { ownerId: string; interaction: MapInteraction }[]
  viewHandlers: Map<MapAdapterEvent, Set<MapAdapterEventHandler>>
  pointerHandlers: Map<MapPointerEventType, Set<MapPointerHandler>>
  selectionHandlers: Set<MapSelectionHandler>
  hoverHandlers: Set<MapHoverHandler>
  /** Vuelo pedido antes de que hubiera mapa: se aplica (sin animación) al conectarlo. */
  pendingTarget: MapTarget | null
  minimaps: Set<MinimapEntry>
}

/**
 * Crea el adaptador que `GBMap` provee a sus widgets. Guarda lo que piden
 * (gráficos, modo de interacción, listeners) y lo aplica al motor que haya
 * debajo; al recrear el mapa (otro motor, otro basemap), lo vuelve a aplicar.
 *
 * @param options - Vista sin mapa y color por defecto de los gráficos.
 * @returns El hub: el adaptador y cómo conectarle un motor.
 */
export function createMapAdapterHub(options: MapAdapterHubOptions): MapAdapterHub {
  const state: HubState = {
    options,
    engine: null,
    unsubscribers: [],
    graphics: new Map(),
    interactions: [],
    viewHandlers: new Map(),
    pointerHandlers: new Map(),
    selectionHandlers: new Set(),
    hoverHandlers: new Set(),
    pendingTarget: null,
    minimaps: new Set(),
  }
  const adapter = createAdapter(state)
  return {
    adapter,
    attach: (engine) => attachEngine(state, engine),
    raiseGraphics: () => state.engine?.raiseGraphics(),
    isCapturingClicks: adapter.isCapturingClicks,
    select: (event) => state.selectionHandlers.forEach((handler) => handler(event)),
    hover: (event) => state.hoverHandlers.forEach((handler) => handler(event)),
  }
}

function createAdapter(state: HubState): Required<MapAdapter> {
  const fallback = state.options.fallbackView
  return {
    getZoom: () => state.engine?.getZoom() ?? fallback().zoom,
    setZoom: (zoom) => state.engine?.setZoom(zoom),
    getCenter: () => state.engine?.getCenter() ?? fallback().center,
    setCenter: (center) => state.engine?.setCenter(center),
    getBounds: () => state.engine?.getBounds() ?? boundsAround(fallback().center),
    getMinZoom: () => state.engine?.getMinZoom() ?? 0,
    getMaxZoom: () => state.engine?.getMaxZoom() ?? Number.POSITIVE_INFINITY,
    on: (event, handler) => handlerSet(state.viewHandlers, event).add(handler),
    off: (event, handler) => state.viewHandlers.get(event)?.delete(handler),
    flyTo: (target, flyOptions) => flyTo(state, target, flyOptions),
    setGraphics: (ownerId, graphics) => setGraphics(state, ownerId, graphics),
    setInteraction: (ownerId, interaction) => setInteraction(state, ownerId, interaction),
    onPointer: (type, handler) => {
      handlerSet(state.pointerHandlers, type).add(handler)
      return () => state.pointerHandlers.get(type)?.delete(handler)
    },
    project: (latlng) => state.engine?.project(latlng) ?? null,
    getBearing: () => state.engine?.getBearing() ?? 0,
    setBearing: (bearing, flyOptions = {}) =>
      state.engine?.setBearing(bearing, {
        animate: flyOptions.animate ?? !prefersReducedMotion(),
        duration: flyOptions.duration,
      }),
    canRotate: () => state.engine?.canRotate() ?? false,
    isCapturingClicks: () => activeInteraction(state)?.captureClicks === true,
    onFeatureSelected: (handler) => {
      state.selectionHandlers.add(handler)
      return () => state.selectionHandlers.delete(handler)
    },
    getLayerName: (layerId) => state.options.layerName?.(layerId),
    setSelectedFeature: (selection) => state.options.selectFeature?.(selection),
    onFeatureHovered: (handler) => {
      state.hoverHandlers.add(handler)
      return () => state.hoverHandlers.delete(handler)
    },
    setHoveredFeature: (selection) => state.options.hoverFeature?.(selection),
    setLayerClip: (layerId, rect) => state.options.clipLayer?.(layerId, rect),
    captureImage: () => captureStill(state),
    createMinimap: (container, minimapOptions) => createMinimap(state, container, minimapOptions),
  }
}

/**
 * Captura la vista con las animaciones en su versión quieta: un fotograma
 * suelto podría pillar un efecto a medias (un pulso casi transparente).
 */
async function captureStill(state: HubState): Promise<MapImage> {
  const engine = state.engine
  if (!engine) throw new Error('El mapa todavía no está listo')
  state.options.holdAnimations?.(true)
  try {
    return await engine.captureImage()
  } finally {
    state.options.holdAnimations?.(false)
  }
}

function handlerSet<K, H>(handlers: Map<K, Set<H>>, key: K): Set<H> {
  let set = handlers.get(key)
  if (!set) {
    set = new Set()
    handlers.set(key, set)
  }
  return set
}

/** Sin mapa no hay extensión: se devuelve la del centro. */
function boundsAround(center: LatLng): MapBounds {
  return { north: center.lat, south: center.lat, east: center.lng, west: center.lng }
}

function attachEngine(state: HubState, engine: MapEngine | null): void {
  for (const unsubscribe of state.unsubscribers) unsubscribe()
  state.unsubscribers = []
  for (const minimap of state.minimaps) {
    minimap.handle?.destroy()
    minimap.handle = null
  }
  state.engine?.destroy()
  state.engine = engine
  if (!engine) return

  for (const event of VIEW_EVENTS) {
    state.unsubscribers.push(engine.on(event, () => dispatchView(state, event)))
  }
  for (const type of POINTER_EVENTS) {
    state.unsubscribers.push(
      engine.onPointer(type, (latlng) => dispatchPointer(state, type, latlng)),
    )
  }
  if (state.graphics.size) renderGraphics(state)
  // Sin modos pedidos, el motor se queda como viene (cursor y doble clic del motor).
  if (state.interactions.length) applyInteraction(state)
  if (state.pendingTarget) {
    engine.flyTo(state.pendingTarget, { animate: false })
    state.pendingTarget = null
  }
  for (const minimap of state.minimaps) minimap.handle = buildMinimap(state, minimap)
}

function createMinimap(
  state: HubState,
  container: HTMLElement,
  options: MinimapOptions,
): MinimapHandle {
  const entry: MinimapEntry = { container, options, handle: null }
  state.minimaps.add(entry)
  entry.handle = buildMinimap(state, entry)
  return {
    resize: () => entry.handle?.resize(),
    destroy: () => {
      entry.handle?.destroy()
      entry.handle = null
      state.minimaps.delete(entry)
    },
  }
}

/** El minimapa en el motor actual, con el recuadro del color del tema si no trae uno. */
function buildMinimap(state: HubState, entry: MinimapEntry): MinimapHandle | null {
  if (!state.engine) return null
  const footprint = entry.options.footprint ?? {}
  const color = footprint.color ?? state.options.defaultColor()
  const resolved: ResolvedMinimapOptions = {
    ...entry.options,
    footprint: {
      color,
      fillColor: footprint.fillColor ?? color,
      fillOpacity: footprint.fillOpacity ?? MINIMAP_FOOTPRINT_FILL_OPACITY,
      weight: footprint.weight ?? DEFAULT_WEIGHT,
      radius: footprint.radius ?? DEFAULT_POINT_RADIUS,
      dashed: footprint.dashed ?? false,
    },
  }
  return state.engine.createMinimap(entry.container, resolved)
}

function dispatchView(state: HubState, event: MapAdapterEvent): void {
  const { engine } = state
  const handlers = state.viewHandlers.get(event)
  if (!engine || !handlers?.size) return
  const view: MapViewState = {
    center: engine.getCenter(),
    zoom: engine.getZoom(),
    bounds: engine.getBounds(),
  }
  for (const handler of handlers) handler(view)
}

function dispatchPointer(state: HubState, type: MapPointerEventType, latlng: LatLng): void {
  for (const handler of state.pointerHandlers.get(type) ?? []) handler({ type, latlng })
}

function flyTo(state: HubState, target: MapTarget, flyOptions: FlyToOptions = {}): void {
  if (!state.engine) {
    state.pendingTarget = target
    return
  }
  const animate = flyOptions.animate ?? !prefersReducedMotion()
  state.engine.flyTo(target, { animate, duration: flyOptions.duration })
}

function setGraphics(state: HubState, ownerId: string, graphics: MapGraphic[]): void {
  if (graphics.length) state.graphics.set(ownerId, graphics)
  else state.graphics.delete(ownerId)
  renderGraphics(state)
}

function renderGraphics(state: HubState): void {
  if (!state.engine) return
  const color = state.options.defaultColor()
  const resolved: ResolvedGraphic[] = []
  for (const [ownerId, graphics] of state.graphics) {
    for (const graphic of graphics) {
      resolved.push({
        id: `${ownerId}:${graphic.id}`,
        geometry: graphic.geometry,
        style: resolveStyle(graphic, color),
      })
    }
  }
  state.engine.renderGraphics(resolved)
}

/** Completa el estilo de un gráfico con los valores por defecto. */
function resolveStyle(graphic: MapGraphic, defaultColor: string): Required<MapGraphicStyle> {
  const style = graphic.style ?? {}
  const color = style.color ?? defaultColor
  const isPoint = graphic.geometry.type === 'Point'
  return {
    color,
    fillColor: style.fillColor ?? color,
    fillOpacity: style.fillOpacity ?? (isPoint ? 1 : DEFAULT_POLYGON_FILL_OPACITY),
    weight: style.weight ?? DEFAULT_WEIGHT,
    radius: style.radius ?? DEFAULT_POINT_RADIUS,
    dashed: style.dashed ?? false,
  }
}

function setInteraction(
  state: HubState,
  ownerId: string,
  interaction: MapInteraction | null,
): void {
  state.interactions = state.interactions.filter((entry) => entry.ownerId !== ownerId)
  if (interaction) state.interactions.push({ ownerId, interaction })
  applyInteraction(state)
}

function activeInteraction(state: HubState): MapInteraction | undefined {
  return state.interactions.at(-1)?.interaction
}

function applyInteraction(state: HubState): void {
  const active = activeInteraction(state)
  state.engine?.setCursor(active?.cursor ?? null)
  state.engine?.setDoubleClickZoom(active?.doubleClickZoom ?? true)
}
