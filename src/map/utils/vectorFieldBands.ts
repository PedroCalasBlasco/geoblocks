import type { VectorFieldDirection, VectorFieldThreshold } from '@/map/types/layers'

/**
 * Bandas de un campo de vectores (`VectorFieldGrid.values`): leerlas,
 * calcular `u` y `v` a partir de una banda de grados y dejar sin dato las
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
