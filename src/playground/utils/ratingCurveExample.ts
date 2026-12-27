import { curveAt, ratingDischarge } from '@/charts/core/ratingCurve'
import type { Gauging, RatingCurve } from '@/charts/types/RatingCurveProps'
import { seededRandom } from './reservoirExample'

/**
 * Datos de ejemplo de `GBRatingCurveChart`: una estación de aforo inventada
 * con dos curvas de gasto. La avenida de marzo de 2021 rebajó el lecho, y
 * desde entonces el mismo nivel lleva más caudal: hubo que hacer una curva
 * nueva. Cada curva tiene dos tramos (el cauce y, por encima de un nivel, el
 * desbordamiento a las orillas), y los aforos se reparten de 2014 a hoy con
 * su error de medida.
 */

/** Fin de la vigencia de la curva antigua (la avenida). */
const CHANGE = new Date(2021, 2, 1)

/** Curvas de gasto de la estación de ejemplo. */
export const DEMO_RATING_CURVES: RatingCurve[] = [
  {
    id: 'antigua',
    validFrom: new Date(2012, 9, 1),
    validTo: CHANGE,
    segments: [
      { a: 9, h0: 0.15, b: 1.9, to: 1.4 },
      { a: 15.04, h0: 0.45, b: 1.75, from: 1.4 },
    ],
  },
  {
    id: 'vigente',
    validFrom: CHANGE,
    segments: [
      { a: 10.5, h0: 0.05, b: 1.85, to: 1.5 },
      { a: 17.75, h0: 0.4, b: 1.7, from: 1.5 },
    ],
  },
]

/** Nivel actual de ejemplo, en m. */
export const DEMO_CURRENT_LEVEL = 1.35

const FIRST_YEAR = 2014
const LAST_YEAR = 2026
const GAUGINGS_PER_YEAR = 3
/** Niveles aforados: casi siempre bajos o medios, alguno de avenida. */
const MIN_LEVEL = 0.35
const LEVEL_RANGE = 2.6
const LEVEL_SKEW = 2
/** Error típico de un aforo (±6 %). */
const MEASUREMENT_ERROR = 0.06
const SEED = 2_021
const MONTHS = 12

/** Aforos de la estación de ejemplo. */
export const DEMO_GAUGINGS: Gauging[] = buildGaugings()

function buildGaugings(): Gauging[] {
  const random = seededRandom(SEED)
  const gaugings: Gauging[] = []
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
    for (let i = 0; i < GAUGINGS_PER_YEAR; i++) {
      const date = new Date(year, Math.floor(random() * MONTHS), 1 + Math.floor(random() * 28))
      const level = round(MIN_LEVEL + LEVEL_RANGE * random() ** LEVEL_SKEW, 100)
      const curve = curveAt(DEMO_RATING_CURVES, date)
      const expected = curve ? ratingDischarge(curve.segments, level) : null
      if (expected === null) continue
      const error = 1 + (random() * 2 - 1) * MEASUREMENT_ERROR
      gaugings.push({ date, level, discharge: round(expected * error, 100) })
    }
  }
  return gaugings
}

function round(value: number, factor: number): number {
  return Math.round(value * factor) / factor
}
