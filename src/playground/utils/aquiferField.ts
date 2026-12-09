import type { VectorFieldGrid } from '@/map/types/layers'

/**
 * Acuífero sintético para las capas `'vectorfield'` del playground (sin
 * red): el nivel piezométrico del aluvial del Ebro junto a Zaragoza. Baja
 * hacia el río desde las dos márgenes y aguas abajo, y dos pozos que bombean
 * abren sus conos. La rejilla solo trae la banda `head` (metros sobre el
 * nivel del mar): el campo sale de su gradiente (`options.gradient`).
 */

/** Extensión de la rejilla: unos 33 × 22 km alrededor de la ciudad. */
const AQUIFER_BBOX: VectorFieldGrid['bbox'] = [-1.12, 41.56, -0.72, 41.76]
const AQUIFER_COLUMNS = 81
const AQUIFER_ROWS = 41
/** Nivel del río en el extremo oeste (m) y lo que baja por grado hacia el este. */
const RIVER = { level: 205, drop: 40 }
/** El cauce del Ebro de oeste a este (Alagón, Utebo, el Pilar, la Cartuja), simplificado. */
const RIVER_AXIS: [number, number][] = [
  [-1.13, 41.77],
  [-1.0, 41.72],
  [-0.93, 41.675],
  [-0.877, 41.657],
  [-0.8, 41.64],
  [-0.72, 41.62],
]
/** Lo que sube el nivel por grado de distancia al río, en cada margen. */
const BANK_RISE = { north: 140, south: 180 }
/** Pozos: posición, caudal (m de descenso por unidad de logaritmo) y radio de influencia (grados). */
const WELLS: { at: [number, number]; drawdown: number; radius: number }[] = [
  { at: [-0.99, 41.62], drawdown: 2.6, radius: 0.06 },
  { at: [-0.84, 41.7], drawdown: 1.8, radius: 0.05 },
]
/** Radio mínimo del cono, para que el pozo no dé un pozo infinito. */
const WELL_CORE = 0.003

/**
 * La rejilla del acuífero.
 *
 * @returns Una rejilla con la banda `head`, sin `u` ni `v`.
 */
export function createAquiferField(): VectorFieldGrid {
  const [west, south, east, north] = AQUIFER_BBOX
  const head: number[] = []
  for (let row = 0; row < AQUIFER_ROWS; row++) {
    const lat = north - ((north - south) * row) / (AQUIFER_ROWS - 1)
    for (let column = 0; column < AQUIFER_COLUMNS; column++) {
      const lng = west + ((east - west) * column) / (AQUIFER_COLUMNS - 1)
      head.push(Math.round(headAt(lng, lat) * 100) / 100)
    }
  }
  return {
    bbox: AQUIFER_BBOX,
    width: AQUIFER_COLUMNS,
    height: AQUIFER_ROWS,
    values: { head },
  }
}

/** El nivel en un punto: el del río, lo que sube la margen y lo que bajan los pozos. */
function headAt(lng: number, lat: number): number {
  const offset = lat - riverLatAt(lng)
  const rise = offset > 0 ? BANK_RISE.north : BANK_RISE.south
  let head = RIVER.level - (lng - AQUIFER_BBOX[0]) * RIVER.drop + Math.abs(offset) * rise
  for (const { at, drawdown, radius } of WELLS) {
    const distance = Math.max(WELL_CORE, Math.hypot(lng - at[0], lat - at[1]))
    if (distance < radius) head -= drawdown * Math.log(radius / distance)
  }
  return head
}

/** Latitud del cauce en una longitud, entre los puntos del eje (y prolongando el primer y el último tramo). */
function riverLatAt(lng: number): number {
  for (let index = 1; index < RIVER_AXIS.length; index++) {
    const [x0, y0] = RIVER_AXIS[index - 1] ?? [0, 0]
    const [x1, y1] = RIVER_AXIS[index] ?? [0, 0]
    if (lng <= x1 || index === RIVER_AXIS.length - 1)
      return y0 + ((lng - x0) / (x1 - x0)) * (y1 - y0)
  }
  return RIVER_AXIS[0]?.[1] ?? 0
}
