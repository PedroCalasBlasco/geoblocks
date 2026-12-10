import type * as L from 'leaflet'
import type { GeoJsonFeature } from '@/map/types/layers'
import type { AnimationClock, AnimationFrame } from '@/map/utils/animationClock'
import { cycleFramePhase } from '@/map/utils/animationPhase'
import { pulseShape } from '@/map/utils/pointPulse'
import type { LeafletPointPulse } from './style/leaflet'
import type { ResolvedLayerAnimation } from './style/resolve'

/**
 * El pulso de los puntos de una capa en Leaflet (`PointStyle.pulse`): un
 * círculo debajo de cada punto que crece y se desvanece con el reloj del
 * mapa. Cada cambio de fase repinta los círculos uno a uno (`setRadius`), así
 * que está pensado para decenas de puntos.
 *
 * Los círculos van en un grupo del `overlayPane` que la capa añade antes que
 * sus puntos, para quedar debajo sin otro renderer (ver `setLayerAttached`).
 */

/** Grupo del pulso de cada capa `L.GeoJSON`, para recortarlo con ella. */
const pulseGroups = new WeakMap<object, L.FeatureGroup>()

/**
 * El grupo del pulso de una capa `L.GeoJSON`, si lo tiene.
 *
 * @param instance - La capa de Leaflet (`event.instance`).
 */
export function pointPulseGroupOf(instance: unknown): L.FeatureGroup | undefined {
  return typeof instance === 'object' && instance !== null ? pulseGroups.get(instance) : undefined
}

/** Opciones de {@link createLeafletPointPulses}. */
export interface LeafletPointPulsesOptions {
  /** La capa `L.GeoJSON` de los puntos, con la que se recorta el grupo. */
  owner: object
  /** Elementos de la capa: solo cuentan los puntos con pulso. */
  features: GeoJsonFeature[]
  /** El pulso de un elemento con el zoom y el estado de ahora. */
  pulse: (feature: GeoJsonFeature, zoom: number) => LeafletPointPulse | null
  /** Si un punto se ve ahora (no está dentro de un grupo). Sin él, todos. */
  isShown?: (feature: GeoJsonFeature) => boolean
  /** El reloj del mapa; sin él, el pulso se queda en su versión quieta. */
  clock?: AnimationClock
  /** El control de animación de la capa, que cambia al repintarla. */
  animation: () => ResolvedLayerAnimation
}

/** El pulso de los puntos de una capa ya creado. */
export interface LeafletPointPulses {
  /** Si algún punto tiene pulso. */
  isEmpty: boolean
  /** Lo muestra u oculta. Se muestra antes que los puntos de la capa, para quedar debajo. */
  setVisible: (visible: boolean) => void
  /** Vuelve a pintar el de un elemento (cambio de estado) o, sin él, todos (zoom, tema, grupos). */
  update: (feature?: GeoJsonFeature) => void
  /** Lo quita y deja de moverlo. */
  remove: () => void
}

/** El círculo del pulso de un punto. */
interface PulsePoint {
  feature: GeoJsonFeature
  circle: L.CircleMarker
  pulse: LeafletPointPulse
  /** Fase pintada ahora, o `null` si hay que pintarla. */
  phase: number | null
}

/**
 * Crea el pulso de los puntos de una capa, oculto hasta `setVisible(true)`.
 *
 * @param Leaflet - El espacio de nombres de Leaflet.
 * @param map - El mapa.
 * @param options - Elementos, el pulso de cada uno, el reloj y el control de animación.
 * @returns Cómo mostrarlo, repintarlo y quitarlo.
 */
export function createLeafletPointPulses(
  Leaflet: typeof L,
  map: L.Map,
  options: LeafletPointPulsesOptions,
): LeafletPointPulses {
  const group = Leaflet.featureGroup()
  let frame: AnimationFrame = { time: 0, isStill: true }
  const points = createPoints()
  if (points.length > 0) pulseGroups.set(options.owner, group)
  const unsubscribe =
    points.length > 0 && options.clock ? options.clock.subscribe({ frame: handleFrame }) : () => {}

  function createPoints(): PulsePoint[] {
    const zoom = map.getZoom()
    return options.features.flatMap((feature) => {
      const pulse = options.pulse(feature, zoom)
      const latlng = pointLatLng(Leaflet, feature)
      if (!pulse || !latlng) return []
      const circle = Leaflet.circleMarker(latlng, {
        stroke: false,
        fill: true,
        fillColor: pulse.color,
        interactive: false,
      })
      return [{ feature, circle, pulse, phase: null }]
    })
  }
  function handleFrame(next: AnimationFrame): void {
    frame = next
    for (const point of points) paint(point)
  }
  /** Solo si cambia la fase: cada `setRadius` vuelve a dibujar el círculo. */
  function paint(point: PulsePoint): void {
    const animation = options.animation()
    const speed = animation.isPaused ? 0 : animation.speed
    const phase = cycleFramePhase(frame, point.pulse.period, speed)
    if (phase === point.phase) return
    point.phase = phase
    const { growth, fade } = pulseShape(phase, point.pulse.growth)
    point.circle.setRadius(point.pulse.radius + growth)
    point.circle.setStyle({ fillColor: point.pulse.color, fillOpacity: point.pulse.opacity * fade })
  }
  function updatePoint(point: PulsePoint): void {
    const pulse = options.pulse(point.feature, map.getZoom())
    if (pulse) point.pulse = pulse
    point.phase = null
    paint(point)
    const isShown = options.isShown?.(point.feature) ?? true
    if (isShown && !group.hasLayer(point.circle)) group.addLayer(point.circle)
    else if (!isShown && group.hasLayer(point.circle)) group.removeLayer(point.circle)
  }
  function find(feature: GeoJsonFeature): PulsePoint[] {
    const own = points.filter((point) => point.feature === feature)
    if (own.length > 0 || feature.id === undefined) return own
    return points.filter((point) => point.feature.id === feature.id)
  }

  for (const point of points) updatePoint(point)
  return {
    isEmpty: points.length === 0,
    setVisible: (visible) => {
      const isAttached = map.hasLayer(group)
      if (visible && !isAttached) group.addTo(map)
      else if (!visible && isAttached) map.removeLayer(group)
    },
    update: (feature) => {
      for (const point of feature ? find(feature) : points) updatePoint(point)
    },
    remove: () => {
      unsubscribe()
      group.remove()
      pulseGroups.delete(options.owner)
    },
  }
}

/** La coordenada de un punto, o `null` si no es un punto válido. */
function pointLatLng(Leaflet: typeof L, feature: GeoJsonFeature): L.LatLng | null {
  const geometry = feature.geometry
  if (geometry?.type !== 'Point' || !('coordinates' in geometry)) return null
  const [lng, lat] = geometry.coordinates as unknown[]
  return typeof lng === 'number' && typeof lat === 'number' ? Leaflet.latLng(lat, lng) : null
}
