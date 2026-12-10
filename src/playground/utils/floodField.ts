import type { VectorFieldGrid } from '@/map/types/layers'

/**
 * Inundación sintética para las capas `'vectorfield'` del playground (sin
 * red): un tramo de río que serpentea hacia el este cerca de Zaragoza, como
 * la salida de un modelo hidráulico 2D (Iber, HEC-RAS). Cada celda trae la
 * velocidad del agua (`u`, `v`, en m/s) y el calado (`depth`, en m). Hay
 * velocidad también donde no hay agua, a propósito: así se ve lo que hace
 * `mask.threshold`.
 */

/** Extensión de la rejilla: unos 23 × 11 km. */
const FLOOD_BBOX: VectorFieldGrid['bbox'] = [-1.06, 41.6, -0.78, 41.7]
const FLOOD_COLUMNS = 113
const FLOOD_ROWS = 41
/** Eje del cauce: una sinusoide alrededor de esta latitud. */
const CHANNEL = { lat: 41.65, amplitude: 0.014, wavelength: 0.09 }
/** Calado en el eje del cauce y su anchura (grados), y lo que se extiende la llanura inundada. */
const DEPTH = { channel: 3.2, channelWidth: 0.004, plain: 0.9, plainWidth: 0.022 }
/**
 * Velocidad en el eje del cauce y en la llanura, en m/s, y una deriva hacia
 * el este en todas partes, incluso sin agua: como el ruido de un modelo en
 * celdas secas, que es lo que quita el umbral del calado.
 */
const VELOCITY = { channel: 2.4, plain: 0.5, background: 0.2 }

/**
 * La rejilla de la inundación.
 *
 * @returns Una rejilla con `u`, `v` y la banda `depth`.
 */
export function createFloodField(): VectorFieldGrid {
  const [west, south, east, north] = FLOOD_BBOX
  const u: number[] = []
  const v: number[] = []
  const depth: number[] = []
  for (let row = 0; row < FLOOD_ROWS; row++) {
    const lat = north - ((north - south) * row) / (FLOOD_ROWS - 1)
    for (let column = 0; column < FLOOD_COLUMNS; column++) {
      const lng = west + ((east - west) * column) / (FLOOD_COLUMNS - 1)
      const cell = floodAt(lng, lat)
      u.push(round(cell.u))
      v.push(round(cell.v))
      depth.push(round(cell.depth))
    }
  }
  return {
    bbox: FLOOD_BBOX,
    width: FLOOD_COLUMNS,
    height: FLOOD_ROWS,
    u,
    v,
    values: { depth },
  }
}

/** El agua en un punto: sigue el cauce, más rápida y más honda cerca del eje. */
function floodAt(lng: number, lat: number): { u: number; v: number; depth: number } {
  const phase = (2 * Math.PI * (lng - FLOOD_BBOX[0])) / CHANNEL.wavelength
  const centerLat = CHANNEL.lat + CHANNEL.amplitude * Math.sin(phase)
  // Pendiente del eje: hacia dónde va el agua en ese punto.
  const slope = (CHANNEL.amplitude * 2 * Math.PI * Math.cos(phase)) / CHANNEL.wavelength
  const length = Math.hypot(1, slope)
  const distance = Math.abs(lat - centerLat) / length
  const inChannel = Math.exp(-((distance / DEPTH.channelWidth) ** 2))
  const onPlain = Math.max(0, 1 - distance / DEPTH.plainWidth)
  const speed = VELOCITY.channel * inChannel + VELOCITY.plain * onPlain
  return {
    u: speed / length + VELOCITY.background,
    v: (speed * slope) / length,
    depth: DEPTH.channel * inChannel + DEPTH.plain * onPlain,
  }
}

/** Dos decimales bastan, y aligeran el JSON que enseña el playground. */
function round(value: number): number {
  return Math.round(value * 100) / 100
}
