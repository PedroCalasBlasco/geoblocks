import type {
  VectorFieldDirection,
  VectorFieldGradient,
  VectorFieldThreshold,
} from '@/map/types/layers'
import { EARTH_RADIUS } from './geodesy'

/**
 * Bandas de un campo de vectores (`VectorFieldGrid.values`): leerlas,
 * calcular `u` y `v` a partir de una banda de grados o del gradiente de una
 * banda escalar, y dejar sin dato las
 * celdas que no pasan un umbral. Todo trabaja sobre la rejilla, antes de
 * muestrear, y es independiente del motor de mapas.
 */

/** Nombre reservado: la velocidad que se calcula de `u` y `v`. */
export const SPEED_BAND = 'speed'

/** Bandas de una rejilla, ya como números (`NaN` sin dato). */
export type FieldBands = Record<string, Float32Array>

/**
 * Lee las bandas de una rejilla.
 *
 * @param values - `VectorFieldGrid.values`.
 * @param size - Celdas de la rejilla (ancho × alto).
 * @returns Las bandas como `Float32Array`.
 * @throws Si una banda se llama `speed` o no tiene un valor por celda.
 */
export function parseBands(
  values: Record<string, (number | null)[]> | undefined,
  size: number,
): FieldBands {
  const bands: FieldBands = {}
  for (const [name, list] of Object.entries(values ?? {})) {
    if (name === SPEED_BAND) {
      throw new Error(
        `La banda '${SPEED_BAND}' está reservada: es la velocidad que se calcula de u y v.`,
      )
    }
    if (!Array.isArray(list) || list.length !== size) {
      throw new Error(`La banda '${name}' del campo de vectores necesita ${size} valores.`)
    }
    bands[name] = toFloats(list)
  }
  return bands
}

/**
 * Los componentes `u` y `v` de cada celda a partir de una banda de grados
 * (desde el norte, en el sentido de las agujas del reloj) y, si se da, una
 * banda con el módulo.
 *
 * @param bands - Las bandas de la rejilla.
 * @param direction - Qué bandas y con qué convención.
 * @returns `u` (hacia el este) y `v` (hacia el norte), siempre hacia donde va el campo.
 * @throws Si falta la banda de grados o la del módulo.
 */
export function vectorsFromDirection(
  bands: FieldBands,
  direction: VectorFieldDirection,
): { u: Float32Array; v: Float32Array } {
  const degrees = requireBand(bands, direction.band, 'La dirección (`direction.band`)')
  const magnitude =
    direction.magnitude === undefined
      ? null
      : requireBand(bands, direction.magnitude, 'El módulo (`direction.magnitude`)')
  // «De dónde viene» apunta al revés que el movimiento. (Se compara con 'to' y
  // no con su contraria: check-entries leería esa cadena del bundle como un import).
  const sign = direction.convention === 'to' ? 1 : -1
  const u = new Float32Array(degrees.length)
  const v = new Float32Array(degrees.length)
  for (let index = 0; index < degrees.length; index++) {
    const radians = ((degrees[index] ?? Number.NaN) * Math.PI) / 180
    const length = magnitude ? (magnitude[index] ?? Number.NaN) : 1
    u[index] = sign * length * Math.sin(radians)
    v[index] = sign * length * Math.cos(radians)
  }
  return { u, v }
}

/** Lo que cubre la rejilla: su bbox en grados y sus celdas. */
export interface GridExtent {
  west: number
  south: number
  east: number
  north: number
  width: number
  height: number
}

/**
 * Los componentes `u` y `v` de cada celda como gradiente de una banda
 * escalar, con diferencias centradas (o de un lado en los bordes y junto a
 * los huecos). Las distancias entre celdas van en metros, así que el módulo
 * es la pendiente por metro de terreno, por `scale`.
 *
 * @param bands - Las bandas de la rejilla.
 * @param gradient - La banda, hacia dónde apuntan y el factor.
 * @param extent - El bbox y las celdas de la rejilla.
 * @returns `u` (hacia el este) y `v` (hacia el norte); `NaN` donde la banda no tiene dato.
 * @throws Si falta la banda o el factor no es un número mayor que 0.
 */
export function vectorsFromGradient(
  bands: FieldBands,
  gradient: VectorFieldGradient,
  extent: GridExtent,
): { u: Float32Array; v: Float32Array } {
  const values = requireBand(bands, gradient.band, 'El gradiente (`gradient.band`)')
  const scale = gradient.scale ?? 1
  if (!(scale > 0) || !Number.isFinite(scale)) {
    throw new Error('El factor del gradiente (`gradient.scale`) tiene que ser mayor que 0.')
  }
  // Hacia lo bajo es al revés que el gradiente. (Se compara con 'higher' por lo mismo que 'to').
  const sign = (gradient.toward === 'higher' ? 1 : -1) * scale
  const { width, height } = extent
  const stepY = (((extent.north - extent.south) / (height - 1)) * Math.PI * EARTH_RADIUS) / 180
  const stepLng = (((extent.east - extent.west) / (width - 1)) * Math.PI * EARTH_RADIUS) / 180
  const u = new Float32Array(values.length).fill(Number.NaN)
  const v = new Float32Array(values.length).fill(Number.NaN)
  for (let row = 0; row < height; row++) {
    const lat = extent.north - ((extent.north - extent.south) * row) / (height - 1)
    const stepX = stepLng * Math.cos((lat * Math.PI) / 180)
    for (let column = 0; column < width; column++) {
      const index = row * width + column
      if (Number.isNaN(values[index] ?? Number.NaN)) continue
      const east = slope(values, index, column > 0 ? -1 : 0, column < width - 1 ? 1 : 0, 1)
      // Las filas van de norte a sur: hacia el norte es la fila anterior.
      const north = slope(values, index, row < height - 1 ? width : 0, row > 0 ? -width : 0, width)
      u[index] = (sign * east) / stepX
      v[index] = (sign * north) / stepY
    }
  }
  return { u, v }
}

/**
 * Diferencia entre los vecinos de una celda por paso de rejilla: centrada si
 * tiene los dos, de un lado si solo uno, `NaN` si ninguno. `before` y `after`
 * son los desplazamientos de índice (0 si no hay vecino), y `unit` el de un paso.
 */
function slope(
  values: Float32Array,
  index: number,
  before: number,
  after: number,
  unit: number,
): number {
  const center = values[index] ?? Number.NaN
  const low = before === 0 ? Number.NaN : (values[index + before] ?? Number.NaN)
  const high = after === 0 ? Number.NaN : (values[index + after] ?? Number.NaN)
  const lowSteps = Math.abs(before / unit)
  const highSteps = Math.abs(after / unit)
  if (!Number.isNaN(low) && !Number.isNaN(high)) return (high - low) / (lowSteps + highSteps)
  if (!Number.isNaN(high)) return (high - center) / highSteps
  if (!Number.isNaN(low)) return (center - low) / lowSteps
  return Number.NaN
}

/**
 * Deja sin dato (`NaN` en `u` y `v`) las celdas cuyo valor de una banda no
 * está entre `min` y `max`, o no tiene dato. Cambia `u` y `v`.
 *
 * @param u - Componente hacia el este.
 * @param v - Componente hacia el norte.
 * @param bands - Las bandas de la rejilla.
 * @param threshold - La banda y el rango.
 * @throws Si la banda no existe.
 */
export function applyThreshold(
  u: Float32Array,
  v: Float32Array,
  bands: FieldBands,
  threshold: VectorFieldThreshold,
): void {
  const values = requireBand(bands, threshold.band, 'El umbral (`mask.threshold.band`)')
  const min = threshold.min ?? Number.NEGATIVE_INFINITY
  const max = threshold.max ?? Number.POSITIVE_INFINITY
  for (let index = 0; index < values.length; index++) {
    const value = values[index] ?? Number.NaN
    if (value >= min && value <= max) continue
    u[index] = Number.NaN
    v[index] = Number.NaN
  }
}

/**
 * El valor mínimo y máximo de cada banda, sin contar las celdas sin dato.
 * Una banda sin ningún dato da `[0, 0]`.
 *
 * @param bands - Las bandas de la rejilla.
 * @returns `[mín, máx]` por nombre de banda.
 */
export function bandRanges(bands: FieldBands): Record<string, [number, number]> {
  const ranges: Record<string, [number, number]> = {}
  for (const [name, values] of Object.entries(bands)) {
    let min = Number.POSITIVE_INFINITY
    let max = Number.NEGATIVE_INFINITY
    for (const value of values) {
      if (Number.isNaN(value)) continue
      if (value < min) min = value
      if (value > max) max = value
    }
    ranges[name] = min <= max ? [min, max] : [0, 0]
  }
  return ranges
}

/** Convierte una lista con huecos (`null`, `NaN`, no numéricos) a números, con `NaN` en los huecos. */
export function toFloats(values: (number | null)[]): Float32Array {
  return Float32Array.from(values, (value) =>
    typeof value === 'number' && Number.isFinite(value) ? value : Number.NaN,
  )
}

function requireBand(bands: FieldBands, name: string, what: string): Float32Array {
  const band = bands[name]
  if (band) return band
  const known = Object.keys(bands)
  throw new Error(
    `${what} usa la banda '${name}', que no está en el campo` +
      (known.length > 0 ? ` (hay: ${known.join(', ')}).` : ' (no tiene bandas en `values`).'),
  )
}
