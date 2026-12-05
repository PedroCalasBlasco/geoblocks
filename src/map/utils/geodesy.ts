import type { LatLng, MapBounds } from '@/map/types/map'
import { defined } from '@/core/utils/defined'

/**
 * Cálculos geodésicos sobre una Tierra esférica, en metros y metros
 * cuadrados. Se usan para medir (longitudes, perímetros, superficies) y para
 * pintar círculos de radio real (p. ej. la precisión de una ubicación).
 *
 * Se mide sobre la esfera y no en píxeles de Web Mercator: Mercator agranda
 * las distancias con la latitud (×1,3 en Madrid, ×2 a 60°), así que una
 * medida en píxeles solo valdría en el ecuador. El error de la esfera frente
 * al elipsoide es < 0,5 %, de sobra para un visor.
 */

/** Radio medio de la Tierra (IUGG), en metros. El mismo que usan turf y Leaflet. */
export const EARTH_RADIUS = 6_371_008.8

/** Vértices por defecto con que se aproxima un círculo como polígono. */
const DEFAULT_CIRCLE_STEPS = 64

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180
}

function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI
}

/**
 * Distancia por el círculo máximo entre dos puntos (fórmula de haversine).
 *
 * @param from - Punto de origen.
 * @param to - Punto de destino.
 * @returns La distancia en metros.
 */
export function distance(from: LatLng, to: LatLng): number {
  const dLat = toRadians(to.lat - from.lat)
  const dLng = toRadians(to.lng - from.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)))
}

/**
 * Longitud de una línea: la suma de sus tramos.
 *
 * @param points - Vértices en orden. Con menos de dos, la longitud es 0.
 * @returns La longitud en metros.
 */
export function lineLength(points: readonly LatLng[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) {
    total += distance(defined(points[i - 1], 'vértice'), defined(points[i], 'vértice'))
  }
  return total
}

/**
 * Quita el último vértice si repite el primero: un anillo puede llegar
 * cerrado (GeoJSON) o abierto (los clics del usuario), y se mide igual.
 */
function openRing(ring: readonly LatLng[]): readonly LatLng[] {
  const first = ring[0]
  const last = ring.at(-1)
  if (ring.length > 1 && first && last && first.lat === last.lat && first.lng === last.lng) {
    return ring.slice(0, -1)
  }
  return ring
}

/**
 * Perímetro de un polígono, cerrando el anillo aunque llegue abierto.
 *
 * @param ring - Vértices del contorno, cerrado o abierto.
 * @returns El perímetro en metros (0 con menos de dos vértices).
 */
export function polygonPerimeter(ring: readonly LatLng[]): number {
  const open = openRing(ring)
  if (open.length < 2) return 0
  return lineLength([...open, defined(open[0], 'vértice')])
}

/**
 * Superficie de un polígono sobre la esfera (Chamberlain y Duquette, 2007:
 * el mismo método que turf). Da igual el sentido de giro del anillo.
 *
 * @param ring - Vértices del contorno, cerrado o abierto.
 * @returns La superficie en metros cuadrados (0 con menos de tres vértices).
 */
export function polygonArea(ring: readonly LatLng[]): number {
  const open = openRing(ring)
  if (open.length < 3) return 0
  let sum = 0
  for (let i = 0; i < open.length; i++) {
    const previous = defined(open[(i + open.length - 1) % open.length], 'vértice')
    const next = defined(open[(i + 1) % open.length], 'vértice')
    const current = defined(open[i], 'vértice')
    sum += toRadians(next.lng - previous.lng) * Math.sin(toRadians(current.lat))
  }
  return Math.abs((sum * EARTH_RADIUS ** 2) / 2)
}

/**
 * Punto al que se llega desde `origin` recorriendo `meters` con el rumbo
 * `bearing` por el círculo máximo.
 *
 * @param origin - Punto de partida.
 * @param meters - Distancia a recorrer, en metros.
 * @param bearing - Rumbo en grados, desde el norte y en sentido horario.
 * @returns El punto de destino, con la longitud normalizada a [-180, 180].
 */
export function destination(origin: LatLng, meters: number, bearing: number): LatLng {
  const angular = meters / EARTH_RADIUS
  const theta = toRadians(bearing)
  const lat1 = toRadians(origin.lat)
  const lng1 = toRadians(origin.lng)
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(theta),
  )
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(theta) * Math.sin(angular) * Math.cos(lat1),
      Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2),
    )
  return { lat: toDegrees(lat2), lng: ((toDegrees(lng2) + 540) % 360) - 180 }
}

/**
 * Contorno de un círculo de radio real como polígono, para pintarlo con
 * cualquier motor (un círculo en píxeles no tendría el radio correcto al
 * cambiar de zoom o de latitud).
 *
 * @param center - Centro del círculo.
 * @param radius - Radio en metros.
 * @param steps - Número de vértices. @default 64
 * @returns El anillo cerrado (el último vértice repite el primero).
 */
export function circleRing(center: LatLng, radius: number, steps = DEFAULT_CIRCLE_STEPS): LatLng[] {
  const ring: LatLng[] = []
  for (let i = 0; i < steps; i++) ring.push(destination(center, radius, (360 * i) / steps))
  ring.push(defined(ring[0], 'vértice'))
  return ring
}

/**
 * Superficie de un círculo sobre la esfera (un casquete esférico). Para
 * radios de pocos kilómetros coincide con π·r².
 *
 * @param radius - Radio en metros, medido sobre la superficie.
 * @returns La superficie en metros cuadrados.
 */
export function circleArea(radius: number): number {
  return 2 * Math.PI * EARTH_RADIUS ** 2 * (1 - Math.cos(radius / EARTH_RADIUS))
}

/**
 * Perímetro de un círculo sobre la esfera. Para radios de pocos kilómetros
 * coincide con 2·π·r.
 *
 * @param radius - Radio en metros, medido sobre la superficie.
 * @returns El perímetro en metros.
 */
export function circlePerimeter(radius: number): number {
  return 2 * Math.PI * EARTH_RADIUS * Math.sin(radius / EARTH_RADIUS)
}

/**
 * Rectángulo alineado con los meridianos y paralelos que tiene dos vértices
 * opuestos en `a` y `b` (lo que dibuja el usuario al arrastrar).
 *
 * @param a - Una esquina.
 * @param b - La esquina opuesta.
 * @returns El anillo cerrado, empezando por la esquina suroeste.
 */
export function rectangleRing(a: LatLng, b: LatLng): LatLng[] {
  const south = Math.min(a.lat, b.lat)
  const north = Math.max(a.lat, b.lat)
  const west = Math.min(a.lng, b.lng)
  const east = Math.max(a.lng, b.lng)
  return [
    { lat: south, lng: west },
    { lat: north, lng: west },
    { lat: north, lng: east },
    { lat: south, lng: east },
    { lat: south, lng: west },
  ]
}

/**
 * Rectángulo mínimo que contiene todos los puntos.
 *
 * @param points - Puntos a encuadrar.
 * @returns Sus límites, o `null` si no hay ninguno.
 */
export function boundsOf(points: readonly LatLng[]): MapBounds | null {
  const first = points[0]
  if (!first) return null
  const bounds: MapBounds = { north: first.lat, south: first.lat, east: first.lng, west: first.lng }
  for (const { lat, lng } of points) {
    bounds.north = Math.max(bounds.north, lat)
    bounds.south = Math.min(bounds.south, lat)
    bounds.east = Math.max(bounds.east, lng)
    bounds.west = Math.min(bounds.west, lng)
  }
  return bounds
}
