import type { GeoJsonGeometry, VectorFieldGrid } from '@/map/types/layers'

/**
 * Mar sintético para las capas `'vectorfield'` del playground (sin red): la
 * costa de Tarragona a Valencia con el delta del Ebro, simplificada a mano,
 * la tierra como polígono, las corrientes y un temporal de levante. Sirven
 * para probar la máscara (`outside`, `coast`) y la dirección por grados.
 */

/**
 * Costa de norte a sur (Malgrat → cabo de San Antonio), con el delta del Ebro.
 * Unos 2–3 km de precisión; el delta, a menos de 1 km, para las crestas. Empieza y acaba fuera de las rejillas: los bordes
 * del polígono de tierra también cuentan como costa en `mask.coast`.
 */
const COAST: [number, number][] = [
  [2.75, 41.64],
  [2.45, 41.54],
  [2.25, 41.45],
  [2.2, 41.4],
  [2.0, 41.27],
  [1.81, 41.23],
  [1.4, 41.14],
  [1.25, 41.11],
  [1.06, 41.06],
  [0.8, 40.88],
  [0.71, 40.81],
  // La bahía del Fangar y su flecha.
  [0.708, 40.786],
  [0.72, 40.766],
  [0.75, 40.759],
  [0.772, 40.766],
  [0.765, 40.783],
  [0.726, 40.789],
  [0.774, 40.792],
  // El delta hasta el cabo de Tortosa, el Trabucador y la Banya.
  [0.784, 40.768],
  [0.818, 40.753],
  [0.853, 40.735],
  [0.873, 40.72],
  [0.866, 40.7],
  [0.856, 40.687],
  [0.839, 40.674],
  [0.815, 40.663],
  [0.784, 40.652],
  [0.75, 40.642],
  [0.709, 40.601],
  [0.681, 40.569],
  [0.62, 40.557],
  [0.592, 40.575],
  [0.62, 40.585],
  [0.668, 40.59],
  [0.7, 40.598],
  // Por dentro de la bahía dels Alfacs hasta La Ràpita.
  [0.725, 40.63],
  [0.716, 40.638],
  [0.654, 40.631],
  [0.613, 40.624],
  [0.586, 40.618],
  [0.572, 40.606],
  [0.545, 40.58],
  [0.517, 40.544],
  [0.476, 40.477],
  [0.42, 40.42],
  [0.41, 40.36],
  [0.28, 40.25],
  [0.14, 40.09],
  [0.06, 40.05],
  [0.02, 39.97],
  [-0.06, 39.88],
  [-0.22, 39.66],
  [-0.32, 39.45],
  [-0.24, 39.17],
  [-0.16, 38.99],
  [0.1, 38.84],
  [0.23, 38.8],
]
/** Puntos que cierran el polígono de tierra, fuera de las rejillas. */
const LAND_CLOSURE: [number, number][] = [
  [0.23, 38.0],
  [-4, 38.0],
  [-4, 42.5],
  [2.75, 42.5],
]

/** La tierra, para `mask.outside` (corrientes solo en el mar) o `mask.coast` (franja por fuera). */
export const LAND: GeoJsonGeometry = {
  type: 'Polygon',
  coordinates: [[...COAST, ...LAND_CLOSURE, COAST[0] ?? [2.75, 41.64]]],
}

/** Extensión de las dos rejillas: el mar de Tarragona a Valencia y algo de tierra. */
const SEA_BBOX: VectorFieldGrid['bbox'] = [-0.8, 38.9, 2.6, 41.6]
const CURRENT_COLUMNS = 69
const CURRENT_ROWS = 55
const WAVE_COLUMNS = 35
const WAVE_ROWS = 28

/** Corriente del Norte: baja hacia el suroeste, paralela a la costa, con el núcleo mar adentro. */
const NORTHERN_CURRENT = { speed: 0.5, offshore: 0.3, width: 0.22 }
/** Recta que sigue la costa a grandes rasgos (de Barcelona a Valencia). */
const COAST_AXIS: [[number, number], [number, number]] = [
  [2.2, 41.4],
  [-0.3, 39.4],
]
/** Remolino anticiclónico (gira en el sentido de las agujas del reloj) frente al delta. */
const EDDY = { center: [1.55, 40.25] as [number, number], radius: 0.3, speed: 0.35 }
/** Pluma del Ebro: el agua del río sale de la desembocadura y se abre. */
const PLUME = { mouth: [0.88, 40.72] as [number, number], radius: 0.25, speed: 0.3 }

/**
 * Las corrientes de superficie, en m/s (0 a unos 0,6). Hay valores también en
 * tierra, a propósito: así se ve lo que hace `mask.outside`.
 *
 * @returns Una rejilla `{ bbox, width, height, u, v }`.
 */
export function createCurrentsField(): VectorFieldGrid {
  const u: number[] = []
  const v: number[] = []
  eachNode(CURRENT_COLUMNS, CURRENT_ROWS, (lng, lat) => {
    const parts = [northernCurrent(lng, lat), eddy(lng, lat), plume(lng, lat)]
    u.push(round(parts.reduce((sum, [east]) => sum + east, 0)))
    v.push(round(parts.reduce((sum, [, north]) => sum + north, 0)))
  })
  return { bbox: SEA_BBOX, width: CURRENT_COLUMNS, height: CURRENT_ROWS, u, v }
}

/**
 * Un temporal de levante: el oleaje llega del este-noreste, con más altura
 * mar adentro y al norte. Sin `u` ni `v`: la dirección sale de la banda `dir`
 * (grados de procedencia) y el módulo, de `hs`.
 *
 * @returns Una rejilla con las bandas `dir` (°), `hs` (m) y `tp` (s).
 */
export function createCoastWavesField(): VectorFieldGrid {
  const dir: number[] = []
  const hs: number[] = []
  const tp: number[] = []
  eachNode(WAVE_COLUMNS, WAVE_ROWS, (lng, lat) => {
    const offshore = Math.max(0, distanceToAxis(lng, lat))
    // Más al norte, más del noreste; mar adentro, más altura y más periodo.
    dir.push(round(95 - (lat - 39) * 12))
    hs.push(round(1 + 2.6 * (1 - Math.exp(-offshore / 0.4)) + (lat - 39) * 0.3))
    tp.push(round(7 + 3 * (1 - Math.exp(-offshore / 0.5))))
  })
  return {
    bbox: SEA_BBOX,
    width: WAVE_COLUMNS,
    height: WAVE_ROWS,
    values: { dir, hs, tp },
  }
}

function eachNode(
  columns: number,
  rows: number,
  callback: (lng: number, lat: number) => void,
): void {
  const [west, south, east, north] = SEA_BBOX
  for (let row = 0; row < rows; row++) {
    const lat = north - ((north - south) * row) / (rows - 1)
    for (let column = 0; column < columns; column++) {
      callback(west + ((east - west) * column) / (columns - 1), lat)
    }
  }
}

/** Distancia (en grados) a la recta de la costa, positiva hacia el mar (el sureste). */
function distanceToAxis(lng: number, lat: number): number {
  const [[ax, ay], [bx, by]] = COAST_AXIS
  const length = Math.hypot(bx - ax, by - ay)
  return ((lng - ax) * (by - ay) - (lat - ay) * (bx - ax)) / -length
}

function northernCurrent(lng: number, lat: number): [number, number] {
  const [[ax, ay], [bx, by]] = COAST_AXIS
  const length = Math.hypot(bx - ax, by - ay)
  const along: [number, number] = [(bx - ax) / length, (by - ay) / length]
  const { speed, offshore, width } = NORTHERN_CURRENT
  const strength = speed * Math.exp(-(((distanceToAxis(lng, lat) - offshore) / width) ** 2))
  return [along[0] * strength, along[1] * strength]
}

function eddy(lng: number, lat: number): [number, number] {
  const dx = lng - EDDY.center[0]
  const dy = lat - EDDY.center[1]
  const distance = Math.hypot(dx, dy)
  if (distance === 0) return [0, 0]
  const ratio = distance / EDDY.radius
  const speed = EDDY.speed * ratio * Math.exp(1 - ratio)
  // Sentido de las agujas del reloj: perpendicular hacia la derecha del radio.
  return [(dy / distance) * speed, (-dx / distance) * speed]
}

function plume(lng: number, lat: number): [number, number] {
  const dx = lng - PLUME.mouth[0]
  const dy = lat - PLUME.mouth[1]
  const distance = Math.hypot(dx, dy)
  if (distance === 0) return [0, 0]
  const speed = PLUME.speed * Math.exp(-distance / PLUME.radius)
  return [(dx / distance) * speed, (dy / distance) * speed]
}

/** Dos decimales bastan, y aligeran el JSON que enseña el playground. */
function round(value: number): number {
  return Math.round(value * 100) / 100
}
