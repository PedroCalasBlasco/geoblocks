/** Tendencia de una serie: del primer valor al último. */
export type SparklineTrend = 'up' | 'down' | 'flat'

/**
 * Margen relativo al rango de la serie por debajo del cual un cambio del
 * primer al último valor cuenta como estable (ruido, no tendencia).
 */
const FLAT_TOLERANCE = 0.02
/** Decimales de las coordenadas del trazado: subpíxel, sin ruido en el SVG. */
const COORDINATE_DECIMALS = 2

/** Opciones de `sparklineGeometry`. */
export interface SparklineGeometryOptions {
  /** Ancho del dibujo, en px. */
  width: number
  /** Alto del dibujo, en px. */
  height: number
  /** Margen interior, en px, para que el trazo y el punto final no se corten. @default 2 */
  inset?: number
  /** Mínimo de la escala vertical. Por defecto, el de la serie. */
  min?: number
  /** Máximo de la escala vertical. Por defecto, el de la serie. */
  max?: number
}

/** Dibujo de un sparkline, listo para un `<path>`. */
export interface SparklineGeometry {
  /** Trazado de la línea (`d`); se corta en los huecos (`null`). Vacío sin valores. */
  line: string
  /** Trazado del área bajo cada tramo, cerrada contra el borde inferior. */
  area: string
  /** Posición del último valor, para marcarlo; `null` si no hay ninguno. */
  last: { x: number; y: number } | null
}

/**
 * Dibuja una serie como sparkline: los valores repartidos a lo ancho, en
 * orden, y escalados a lo alto entre `min` y `max`. Un valor `null` corta la
 * línea; un tramo de un solo valor es un punto, que solo se ve en el área o
 * en el último valor. Una serie plana (mínimo = máximo) va por el centro.
 *
 * @param values - La serie, en orden; `null` donde falta el dato.
 * @param options - El tamaño, el margen y la escala.
 * @returns Los trazados de la línea y el área, y la posición del último valor.
 *
 * @example
 * ```ts
 * sparklineGeometry([3, 5, null, 4], { width: 96, height: 24 }).line
 * // 'M2 18L33.33 2M95.33 10' (aprox.)
 * ```
 */
export function sparklineGeometry(
  values: readonly (number | null)[],
  options: SparklineGeometryOptions,
): SparklineGeometry {
  const { width, height, inset = 2 } = options
  const valid = values.filter(isNumber)
  const min = options.min ?? Math.min(...valid)
  const max = options.max ?? Math.max(...valid)
  const step = values.length > 1 ? (width - 2 * inset) / (values.length - 1) : 0
  const bottom = height - inset

  function y(value: number): number {
    if (max === min) return height / 2
    const ratio = (clamp(value, min, max) - min) / (max - min)
    return bottom - ratio * (height - 2 * inset)
  }

  const segments = segmentsOf(values, (value, index) => ({
    x: round(inset + index * step),
    y: round(y(value)),
  }))
  const line = segments.map((points) => points.map(pathCommand).join('')).join('')
  const lastPoint = segments[segments.length - 1]?.at(-1)
  const isLastValue = isNumber(values[values.length - 1] ?? null)
  return { line, area: areaOf(segments, bottom), last: isLastValue && lastPoint ? lastPoint : null }
}

/**
 * Tendencia de una serie: compara el primer valor con el último (sin contar
 * huecos). Un cambio menor que el 2 % del rango de la serie es estable.
 *
 * @param values - La serie; `null` donde falta el dato.
 * @returns `'up'`, `'down'` o `'flat'` (también con menos de dos valores).
 */
export function sparklineTrend(values: readonly (number | null)[]): SparklineTrend {
  const valid = values.filter(isNumber)
  const first = valid[0]
  const last = valid[valid.length - 1]
  if (first === undefined || last === undefined || valid.length < 2) return 'flat'
  const range = Math.max(...valid) - Math.min(...valid)
  if (Math.abs(last - first) <= range * FLAT_TOLERANCE) return 'flat'
  return last > first ? 'up' : 'down'
}

/** Punto de un sparkline, en px. */
interface Point {
  x: number
  y: number
}

/** Tramos seguidos de valores: un hueco (`null`) empieza uno nuevo. */
function segmentsOf(
  values: readonly (number | null)[],
  position: (value: number, index: number) => Point,
): Point[][] {
  const segments: Point[][] = []
  let current: Point[] = []
  values.forEach((value, index) => {
    if (isNumber(value)) {
      current.push(position(value, index))
      return
    }
    if (current.length) segments.push(current)
    current = []
  })
  if (current.length) segments.push(current)
  return segments
}

/** Área bajo cada tramo de dos o más puntos, cerrada contra `bottom`. */
function areaOf(segments: Point[][], bottom: number): string {
  return segments
    .map((points) => {
      const first = points[0]
      const end = points.at(-1)
      if (!first || !end || points.length < 2) return ''
      return `${points.map(pathCommand).join('')}L${end.x} ${bottom}L${first.x} ${bottom}Z`
    })
    .join('')
}

function pathCommand(point: Point, index: number): string {
  return `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`
}

function isNumber(value: number | null): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function round(value: number): number {
  const factor = 10 ** COORDINATE_DECIMALS
  return Math.round(value * factor) / factor
}
