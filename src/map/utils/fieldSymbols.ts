import type { BarbsUnits } from '@/map/types/style'
import type { ParticleView } from './particles'

/**
 * Símbolos quietos de un campo de vectores (flechas y barbas): dónde van y
 * qué lleva cada uno, sin canvas. Se colocan en los centros de una rejilla
 * anclada al mundo (a los píxeles de Mercator del zoom de la vista), así que
 * al arrastrar el mapa se quedan sobre el mismo sitio en vez de «nadar».
 */

/** Nudos por unidad de velocidad de los datos. */
const KNOTS_PER_UNIT: Record<BarbsUnits, number> = {
  'm/s': 3600 / 1852,
  kt: 1,
  'km/h': 1000 / 1852,
}
/** Por debajo de esta fracción de la velocidad máxima, una flecha por velocidad no se pinta. */
export const MIN_ARROW_SPEED = 0.08
/** Largo de una flecha por velocidad, como fracción de la separación: del mínimo al máximo. */
const ARROW_LENGTH_MIN = 0.35
const ARROW_LENGTH_RANGE = 0.6

/** Lo que dice una barba: banderines de 50 nudos, barbas de 10 y media barba de 5. */
export interface BarbParts {
  /** Menos de 2,5 nudos: se pinta un círculo. */
  isCalm: boolean
  pennants: number
  barbs: number
  hasHalf: boolean
}

/**
 * Los centros de una rejilla de `spacing` píxeles anclada al mundo que caen
 * en la vista.
 *
 * @param view - Lo que cubre la vista, en Mercator normalizado y en píxeles.
 * @param spacing - Píxeles entre dos centros.
 * @returns Los centros, en píxeles de la vista.
 */
export function anchoredGrid(view: ParticleView, spacing: number): [number, number][] {
  const worldSize = view.width / (view.x1 - view.x0)
  const xs = anchoredAxis(view.x0 * worldSize, view.width, spacing)
  const ys = anchoredAxis(view.y0 * worldSize, view.height, spacing)
  return ys.flatMap((y) => xs.map((x): [number, number] => [x, y]))
}

/**
 * Una velocidad en nudos.
 *
 * @param speed - Velocidad en las unidades de los datos.
 * @param units - Las unidades de los datos.
 * @returns La velocidad en nudos.
 */
export function toKnots(speed: number, units: BarbsUnits): number {
  return speed * KNOTS_PER_UNIT[units]
}

/**
 * Qué lleva la barba de una velocidad, redondeada a 5 nudos.
 *
 * @param knots - Velocidad en nudos.
 * @returns Los banderines, las barbas y la media barba (o la calma).
 */
export function barbParts(knots: number): BarbParts {
  let rest = Math.round(Math.max(0, knots) / 5) * 5
  const pennants = Math.floor(rest / 50)
  rest -= pennants * 50
  const barbs = Math.floor(rest / 10)
  rest -= barbs * 10
  return { isCalm: knots < 2.5, pennants, barbs, hasHalf: rest >= 5 }
}

/**
 * Largo de una flecha en píxeles.
 *
 * @param speed - Su velocidad.
 * @param maxSpeed - La velocidad máxima del campo.
 * @param spacing - Píxeles entre dos flechas.
 * @param length - `'speed'` (crece con la velocidad) o un largo fijo en píxeles.
 * @returns El largo, o `null` si no se pinta (por velocidad, demasiado lenta).
 */
export function arrowLength(
  speed: number,
  maxSpeed: number,
  spacing: number,
  length: 'speed' | number,
): number | null {
  if (!(speed > 0)) return null
  if (length !== 'speed') return length
  const ratio = maxSpeed > 0 ? Math.min(1, speed / maxSpeed) : 1
  if (ratio < MIN_ARROW_SPEED) return null
  return spacing * (ARROW_LENGTH_MIN + ARROW_LENGTH_RANGE * ratio)
}

/** Los centros de un eje: múltiplos de `spacing` (más media celda) en píxeles del mundo. */
function anchoredAxis(start: number, size: number, spacing: number): number[] {
  const first = Math.ceil(start / spacing - 0.5)
  const positions: number[] = []
  for (let index = first; (index + 0.5) * spacing - start < size; index++) {
    positions.push((index + 0.5) * spacing - start)
  }
  return positions
}
