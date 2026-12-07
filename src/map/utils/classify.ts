import { defined } from '@/core/utils/defined'

/**
 * Clasificación de valores numéricos en clases, para mapas de coropletas:
 * devuelve los umbrales con los que se construye un `steps` de `LayerStyle`.
 * Cada umbral es el primer valor de su clase (incluido), así que `k` clases
 * dan `k - 1` umbrales.
 */

/**
 * Método de clasificación:
 *
 * - `'quantile'`: el mismo número de elementos en cada clase.
 * - `'equal'`: intervalos del mismo ancho entre el mínimo y el máximo.
 * - `'jenks'`: cortes naturales (Fisher-Jenks), que minimizan la varianza
 *   dentro de cada clase; los grupos que ya hay en los datos quedan juntos.
 */
export type ClassificationMethod = 'quantile' | 'equal' | 'jenks'

/** Con más valores, Jenks trabaja con una muestra repartida (su coste crece con n²). */
const JENKS_MAX_SAMPLE = 1000

/**
 * Calcula los umbrales que reparten `values` en `classes` clases.
 *
 * @param values - Valores a clasificar. Se ignoran los que no son números finitos.
 * @param method - Cómo se reparten (ver {@link ClassificationMethod}).
 * @param classes - Número de clases deseado. Puede salir alguna menos si hay
 *   valores repetidos (dos umbrales iguales serían una clase vacía).
 * @returns Umbrales en orden creciente, todos mayores que el mínimo. Vacío si
 *   no hay al menos dos valores distintos o se pide una sola clase.
 *
 * @example
 * ```ts
 * classify([1, 2, 3, 4, 10, 11, 12, 30], 'jenks', 3) // [10, 30]
 * ```
 */
export function classify(
  values: readonly number[],
  method: ClassificationMethod,
  classes: number,
): number[] {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b)
  const count = Math.floor(classes)
  const min = sorted[0]
  const max = sorted[sorted.length - 1]
  if (count < 2 || min === undefined || max === undefined || min === max) return []
  const breaks =
    method === 'equal'
      ? equalBreaks(min, max, count)
      : method === 'jenks'
        ? jenksBreaks(sample(sorted, JENKS_MAX_SAMPLE), count)
        : quantileBreaks(sorted, count)
  return cleanBreaks(breaks, min)
}

/**
 * Los valores numéricos de una propiedad en una lista de elementos. Los que
 * vienen como texto numérico (`'12.5'`) también cuentan, como en el estilo.
 *
 * @param features - Elementos (o sus `properties`).
 * @param property - Propiedad a leer.
 * @returns Los valores que son números finitos, en el orden de los elementos.
 */
export function numericValues(
  features: readonly { properties?: Record<string, unknown> | null }[],
  property: string,
): number[] {
  return features.flatMap((feature) => {
    const raw = feature.properties?.[property]
    const value = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw
    return typeof value === 'number' && Number.isFinite(value) ? [value] : []
  })
}

function equalBreaks(min: number, max: number, classes: number): number[] {
  const width = (max - min) / classes
  return Array.from({ length: classes - 1 }, (_, index) => min + width * (index + 1))
}

function quantileBreaks(sorted: number[], classes: number): number[] {
  return Array.from({ length: classes - 1 }, (_, index) => {
    const position = Math.floor(((index + 1) * sorted.length) / classes)
    return sorted[Math.min(position, sorted.length - 1)] ?? Number.NaN
  })
}

/**
 * Cortes naturales por programación dinámica: para cada número de clases y
 * cada prefijo de los datos, el mejor reparto. Devuelve el primer valor de
 * cada clase a partir de la segunda.
 */
function jenksBreaks(sorted: number[], classes: number): number[] {
  const count = sorted.length
  const k = Math.min(classes, count)
  // Sumas acumuladas para calcular la varianza de cualquier tramo en O(1).
  const sums = new Float64Array(count + 1)
  const squares = new Float64Array(count + 1)
  sorted.forEach((value, index) => {
    sums[index + 1] = (sums[index] ?? 0) + value
    squares[index + 1] = (squares[index] ?? 0) + value * value
  })
  function cost(from: number, to: number): number {
    const sum = (sums[to + 1] ?? 0) - (sums[from] ?? 0)
    const square = (squares[to + 1] ?? 0) - (squares[from] ?? 0)
    return square - (sum * sum) / (to - from + 1)
  }
  // best[c][j]: menor coste de repartir sorted[0..j] en c + 1 clases; start, dónde empieza la última.
  const best = Array.from({ length: k }, () => new Float64Array(count).fill(Infinity))
  const start = Array.from({ length: k }, () => new Int32Array(count))
  for (let to = 0; to < count; to++) defined(best[0], 'fila de Jenks')[to] = cost(0, to)
  for (let c = 1; c < k; c++) fillJenksRow(c, best, start, cost)
  return backtrackJenks(sorted, start, k)
}

function fillJenksRow(
  c: number,
  best: Float64Array[],
  start: Int32Array[],
  cost: (from: number, to: number) => number,
): void {
  const previous = defined(best[c - 1], 'fila de Jenks')
  const row = defined(best[c], 'fila de Jenks')
  const starts = defined(start[c], 'fila de Jenks')
  for (let to = c; to < row.length; to++) {
    for (let from = c; from <= to; from++) {
      const candidate = (previous[from - 1] ?? Infinity) + cost(from, to)
      if (candidate < (row[to] ?? Infinity)) {
        row[to] = candidate
        starts[to] = from
      }
    }
  }
}

function backtrackJenks(sorted: number[], start: Int32Array[], classes: number): number[] {
  const breaks: number[] = []
  let to = sorted.length - 1
  for (let c = classes - 1; c > 0; c--) {
    const from = defined(start[c], 'fila de Jenks')[to] ?? 0
    breaks.unshift(sorted[from] ?? Number.NaN)
    to = from - 1
  }
  return breaks
}

/** Una muestra repartida de una lista ordenada, con sus extremos. */
function sample(sorted: number[], size: number): number[] {
  if (sorted.length <= size) return sorted
  const step = (sorted.length - 1) / (size - 1)
  return Array.from({ length: size }, (_, index) => sorted[Math.round(index * step)] ?? 0)
}

/** Sin repetidos, en orden y por encima del mínimo (un umbral en el mínimo deja vacía la primera clase). */
function cleanBreaks(breaks: number[], min: number): number[] {
  const valid = breaks.filter((value) => Number.isFinite(value) && value > min)
  return [...new Set(valid)].sort((a, b) => a - b)
}
