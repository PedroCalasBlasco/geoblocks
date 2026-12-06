import type { LatLng, MapBounds, ScreenPoint } from '@/map/types/map'

/**
 * Cálculos de `GBMapMinimap`, comunes a los dos motores: el zoom del
 * minimapa, la forma del recuadro de la vista y adónde llevan el mapa el
 * puntero y las flechas.
 */

/** Fracción de la vista que mueve el mapa una flecha sobre el minimapa. */
export const MINIMAP_KEY_STEP = 0.5

/** Desplazamiento en px por debajo del cual soltar el puntero es un clic, no un arrastre. */
export const MINIMAP_CLICK_TOLERANCE = 4

const KEY_DIRECTIONS: Record<string, [number, number]> = {
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}

/**
 * Zoom del minimapa: el del mapa principal menos `offset`, dentro de sus límites.
 *
 * @param mainZoom - Zoom del mapa principal.
 * @param offset - Niveles por debajo.
 * @param minZoom - Zoom mínimo del minimapa.
 * @param maxZoom - Zoom máximo del minimapa.
 * @returns El zoom del minimapa.
 */
export function minimapZoom(
  mainZoom: number,
  offset: number,
  minZoom: number,
  maxZoom: number,
): number {
  return Math.min(maxZoom, Math.max(minZoom, mainZoom - offset))
}

/**
 * El recuadro de la vista como anillo GeoJSON cerrado (`[lng, lat]`).
 *
 * @param corners - Las esquinas de la vista, en orden.
 * @returns El anillo, con la primera esquina repetida al final.
 */
export function footprintRing(corners: readonly LatLng[]): [number, number][] {
  const ring = corners.map((corner): [number, number] => [corner.lng, corner.lat])
  const first = ring[0]
  return first ? [...ring, first] : ring
}

/**
 * Las cuatro esquinas de una extensión, en el sentido de las agujas del reloj
 * desde la superior izquierda.
 *
 * @param bounds - La extensión.
 * @returns Las esquinas.
 */
export function boundsCorners(bounds: MapBounds): LatLng[] {
  return [
    { lat: bounds.north, lng: bounds.west },
    { lat: bounds.north, lng: bounds.east },
    { lat: bounds.south, lng: bounds.east },
    { lat: bounds.south, lng: bounds.west },
  ]
}

/**
 * Si un punto cae dentro de un polígono (regla par-impar), p. ej. el
 * puntero dentro del recuadro de la vista.
 *
 * @param point - El punto.
 * @param polygon - Los vértices del polígono, sin cerrar.
 * @returns `true` si está dentro.
 */
export function pointInPolygon(point: ScreenPoint, polygon: readonly ScreenPoint[]): boolean {
  let isInside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]
    const b = polygon[j]
    if (!a || !b) continue
    const crosses =
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    if (crosses) isInside = !isInside
  }
  return isInside
}

/**
 * Centro al que lleva el mapa una flecha sobre el minimapa: media vista en
 * esa dirección.
 *
 * @param key - La tecla (`ArrowUp`...).
 * @param center - Centro actual.
 * @param bounds - Extensión de la vista actual.
 * @returns El nuevo centro, o `null` si la tecla no mueve el mapa.
 */
export function centerFromKey(key: string, center: LatLng, bounds: MapBounds): LatLng | null {
  const direction = KEY_DIRECTIONS[key]
  if (!direction) return null
  const [dx, dy] = direction
  return {
    lat: center.lat + dy * (bounds.north - bounds.south) * MINIMAP_KEY_STEP,
    lng: center.lng + dx * (bounds.east - bounds.west) * MINIMAP_KEY_STEP,
  }
}
