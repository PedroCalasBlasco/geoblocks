import type { VectorFieldGrid } from '@/map/types/layers'

/**
 * Viento sintético para las capas `'vectorfield'` del playground (sin red):
 * cierzo del noroeste encauzado por el valle del Ebro, más fuerte en el eje y
 * más flojo hacia las sierras, y un remolino al sur que lo desvía. Las
 * velocidades van de 0 a unos 18 m/s, como un día de cierzo fuerte.
 */

/** Extensión de la rejilla: el valle del Ebro con margen alrededor de Zaragoza. */
const WIND_BBOX: VectorFieldGrid['bbox'] = [-4, 39.6, 2.4, 43.6]
/** Nodos de la rejilla (de oeste a este y de norte a sur). */
const WIND_COLUMNS = 65
const WIND_ROWS = 41
/** Cierzo en el eje del valle, en m/s. */
const CIERZO_SPEED = 14
/** Dirección hacia la que sopla el cierzo (sureste), en radianes desde el este. */
const CIERZO_HEADING = (-35 * Math.PI) / 180
/** Eje del valle: una recta por Zaragoza con la dirección del cierzo. */
const VALLEY_ORIGIN: [number, number] = [-0.9, 41.65]
/** Anchura del valle, en grados: a esa distancia del eje el cierzo cae a un tercio. */
const VALLEY_WIDTH = 0.9
/** Centro, radio (grados) y velocidad máxima (m/s) del remolino. */
const EDDY_CENTER: [number, number] = [-1.6, 40.6]
const EDDY_RADIUS = 0.7
const EDDY_SPEED = 9

/**
 * La rejilla del viento sintético.
 *
 * @returns Una rejilla `{ bbox, width, height, u, v }` lista para `VectorFieldOptions.data`.
 */
export function createWindField(): VectorFieldGrid {
  const [west, south, east, north] = WIND_BBOX
  const u: number[] = []
  const v: number[] = []
  for (let row = 0; row < WIND_ROWS; row++) {
    const lat = north - ((north - south) * row) / (WIND_ROWS - 1)
    for (let column = 0; column < WIND_COLUMNS; column++) {
      const lng = west + ((east - west) * column) / (WIND_COLUMNS - 1)
      const [cierzoU, cierzoV] = cierzo(lng, lat)
      const [eddyU, eddyV] = eddy(lng, lat)
      u.push(round(cierzoU + eddyU))
      v.push(round(cierzoV + eddyV))
    }
  }
  return { bbox: WIND_BBOX, width: WIND_COLUMNS, height: WIND_ROWS, u, v }
}

/** El cierzo: a lo largo del eje del valle, más flojo cuanto más lejos. */
function cierzo(lng: number, lat: number): [number, number] {
  const along: [number, number] = [Math.cos(CIERZO_HEADING), Math.sin(CIERZO_HEADING)]
  const offset: [number, number] = [lng - VALLEY_ORIGIN[0], lat - VALLEY_ORIGIN[1]]
  // Distancia al eje: la componente perpendicular a la dirección del cierzo.
  const distance = Math.abs(offset[0] * along[1] - offset[1] * along[0])
  const speed = CIERZO_SPEED * Math.exp(-((distance / VALLEY_WIDTH) ** 2))
  return [along[0] * speed, along[1] * speed]
}

/** El remolino: gira en sentido antihorario, más rápido a un radio del centro. */
function eddy(lng: number, lat: number): [number, number] {
  const dx = lng - EDDY_CENTER[0]
  const dy = lat - EDDY_CENTER[1]
  const distance = Math.hypot(dx, dy)
  if (distance === 0) return [0, 0]
  const ratio = distance / EDDY_RADIUS
  const speed = EDDY_SPEED * ratio * Math.exp(1 - ratio)
  return [(-dy / distance) * speed, (dx / distance) * speed]
}

/** Dos decimales bastan, y aligeran el JSON que enseña el playground. */
function round(value: number): number {
  return Math.round(value * 100) / 100
}
