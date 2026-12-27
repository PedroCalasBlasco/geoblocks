/**
 * Cálculos de la curva de gasto (nivel–caudal) en la forma habitual de los
 * organismos de cuenca: uno o varios tramos Q = a·(h − h0)^b, cada uno con su
 * rango de niveles.
 */

/** Tramo de una curva de gasto: Q = a·(h − h0)^b entre los niveles `from` y `to`. */
export interface RatingSegment {
  /** Coeficiente. */
  a: number
  /** Nivel de caudal nulo (en la unidad del nivel): por debajo, Q = 0. */
  h0: number
  /** Exponente. */
  b: number
  /** Nivel desde el que vale el tramo. Sin él, desde abajo del todo. */
  from?: number
  /** Nivel hasta el que vale el tramo. Sin él, hasta arriba del todo. */
  to?: number
}

/** Aforo: una medida a la vez del nivel y del caudal, con su fecha. */
export interface Gauging {
  date: Date
  level: number
  discharge: number
}

/** Opciones de `fitRatingCurve`. */
export interface FitRatingCurveOptions {
  /** Nivel de caudal nulo, si se conoce. Sin él, se busca el que mejor ajusta. */
  h0?: number
}

/** Intervalo de vigencia de algo (una curva): desde `validFrom` (incluido) hasta `validTo` (excluido). */
export interface Validity {
  validFrom?: Date
  validTo?: Date
}

/** Puntos de cada pasada de la búsqueda de h0. */
const SEARCH_STEPS = 200
/** Pasadas: la primera recorre todo el rango; cada una afina alrededor de la mejor. */
const SEARCH_PASSES = 3
/** Hasta dónde por debajo del aforo más bajo se busca h0, en veces el rango de niveles. */
const SEARCH_DEPTH = 2
/** Margen sobre el aforo más bajo: h0 tiene que quedar por debajo de todos. */
const SEARCH_MARGIN = 1e-3
/** Tolerancia al comprobar si un nivel cae en un tramo (redondeo al invertir la fórmula). */
const LEVEL_EPSILON = 1e-9

/**
 * Caudal de una curva de gasto para un nivel: el del tramo que contiene el
 * nivel (el último incluye su límite superior). Por debajo de h0, 0.
 *
 * @param segments - Tramos de la curva.
 * @param level - Nivel.
 * @returns El caudal, o `null` si el nivel no cae en ningún tramo.
 *
 * @example
 * ```ts
 * ratingDischarge([{ a: 12, h0: 0.2, b: 1.6 }], 1.2) // 12
 * ```
 */
export function ratingDischarge(segments: readonly RatingSegment[], level: number): number | null {
  const segment = segmentForLevel(segments, level)
  if (!segment) return null
  return level <= segment.h0 ? 0 : segment.a * (level - segment.h0) ** segment.b
}

/**
 * Nivel de una curva de gasto para un caudal (la fórmula invertida): el del
 * primer tramo en cuyo rango cae.
 *
 * @param segments - Tramos de la curva.
 * @param discharge - Caudal (> 0).
 * @returns El nivel, o `null` si el caudal no es positivo o no sale en ningún tramo.
 */
export function ratingLevel(segments: readonly RatingSegment[], discharge: number): number | null {
  if (!(discharge > 0)) return null
  for (const segment of sortedSegments(segments)) {
    if (!(segment.a > 0) || segment.b === 0) continue
    const level = segment.h0 + (discharge / segment.a) ** (1 / segment.b)
    if (isInSegment(segment, level, LEVEL_EPSILON)) return level
  }
  return null
}

/**
 * Desvío de un aforo respecto a una curva, en % del caudal de la curva a su
 * nivel: +5 es un caudal aforado un 5 % mayor que el de la curva.
 *
 * @param gauging - El aforo.
 * @param segments - Tramos de la curva.
 * @returns El desvío en %, o `null` si la curva no da caudal (> 0) a ese nivel.
 */
export function gaugingDeviation(
  gauging: Pick<Gauging, 'level' | 'discharge'>,
  segments: readonly RatingSegment[],
): number | null {
  const expected = ratingDischarge(segments, gauging.level)
  if (expected === null || expected <= 0) return null
  return ((gauging.discharge - expected) / expected) * 100
}

/**
 * La curva vigente en una fecha: la primera cuya vigencia la contiene
 * (`validFrom` incluido, `validTo` excluido; sin límite, abierta por ese lado).
 *
 * @param curves - Curvas con su vigencia.
 * @param date - La fecha.
 * @returns La curva, o `undefined` si ninguna está vigente.
 */
export function curveAt<T extends Validity>(curves: readonly T[], date: Date): T | undefined {
  const time = date.getTime()
  return curves.find(
    ({ validFrom, validTo }) =>
      (!validFrom || validFrom.getTime() <= time) && (!validTo || time < validTo.getTime()),
  )
}

/**
 * Ajusta un tramo Q = a·(h − h0)^b a unos aforos, por mínimos cuadrados en
 * logaritmos. Si no se da `h0`, se busca el que deja menos error, por debajo
 * del aforo más bajo. Solo cuentan los aforos con caudal positivo.
 *
 * @param gaugings - Los aforos (o sus pares nivel/caudal).
 * @param options - `h0`, si se conoce.
 * @returns El tramo ajustado (sin límites de nivel), o `null` con menos de
 * dos niveles distintos válidos.
 *
 * @example
 * ```ts
 * const tramo = fitRatingCurve(aforos)
 * ratingDischarge([tramo], 1.5)
 * ```
 */
export function fitRatingCurve(
  gaugings: readonly Pick<Gauging, 'level' | 'discharge'>[],
  options: FitRatingCurveOptions = {},
): RatingSegment | null {
  const valid = gaugings.filter(
    ({ level, discharge }) => Number.isFinite(level) && Number.isFinite(discharge) && discharge > 0,
  )
  const levels = valid.map(({ level }) => level)
  const low = Math.min(...levels)
  const span = Math.max(...levels) - low
  if (valid.length < 2 || !(span > 0)) return null
  if (options.h0 !== undefined) return fitWithH0(valid, options.h0)?.segment ?? null
  return searchH0(valid, low - SEARCH_DEPTH * span, low - SEARCH_MARGIN * span)
}

/** Busca h0 en pasadas cada vez más finas alrededor del mejor. */
function searchH0(
  gaugings: readonly Pick<Gauging, 'level' | 'discharge'>[],
  from: number,
  to: number,
): RatingSegment | null {
  let best: { segment: RatingSegment; error: number } | null = null
  let [start, end] = [from, to]
  for (let pass = 0; pass < SEARCH_PASSES; pass++) {
    const step = (end - start) / SEARCH_STEPS
    for (let i = 0; i <= SEARCH_STEPS; i++) {
      const fit = fitWithH0(gaugings, start + i * step)
      if (fit && (!best || fit.error < best.error)) best = fit
    }
    if (!best) return null
    start = Math.max(from, best.segment.h0 - step)
    end = Math.min(to, best.segment.h0 + step)
  }
  return best?.segment ?? null
}

/** Regresión lineal de ln Q frente a ln(h − h0), con su suma de errores al cuadrado. */
function fitWithH0(
  gaugings: readonly Pick<Gauging, 'level' | 'discharge'>[],
  h0: number,
): { segment: RatingSegment; error: number } | null {
  if (gaugings.some(({ level }) => level <= h0)) return null
  const xs = gaugings.map(({ level }) => Math.log(level - h0))
  const ys = gaugings.map(({ discharge }) => Math.log(discharge))
  const meanX = mean(xs)
  const meanY = mean(ys)
  let sxx = 0
  let sxy = 0
  xs.forEach((x, i) => {
    sxx += (x - meanX) ** 2
    sxy += (x - meanX) * ((ys[i] ?? meanY) - meanY)
  })
  if (sxx === 0) return null
  const b = sxy / sxx
  const lnA = meanY - b * meanX
  const error = xs.reduce((sum, x, i) => sum + ((ys[i] ?? 0) - lnA - b * x) ** 2, 0)
  return { segment: { a: Math.exp(lnA), h0, b }, error }
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

/** El tramo que contiene un nivel: el último incluye su límite superior. */
function segmentForLevel(
  segments: readonly RatingSegment[],
  level: number,
): RatingSegment | undefined {
  const sorted = sortedSegments(segments)
  return (
    sorted.find((segment) => isInSegment(segment, level, 0, false)) ??
    sorted.find((segment) => isInSegment(segment, level, 0, true))
  )
}

function isInSegment(
  segment: RatingSegment,
  level: number,
  epsilon: number,
  isClosedTop = true,
): boolean {
  const aboveFrom = segment.from === undefined || level >= segment.from - epsilon
  if (segment.to === undefined) return aboveFrom
  return aboveFrom && (isClosedTop ? level <= segment.to + epsilon : level < segment.to)
}

function sortedSegments(segments: readonly RatingSegment[]): RatingSegment[] {
  return [...segments].sort(
    (a, b) => (a.from ?? Number.NEGATIVE_INFINITY) - (b.from ?? Number.NEGATIVE_INFINITY),
  )
}
