import type { WindObservation } from '@/charts/types/WindRoseProps'
import { seededRandom } from './reservoirExample'

/**
 * Datos de ejemplo de `GBWindRoseChart`: un año de observaciones horarias
 * en una estación inventada de interior, con un viento dominante del oeste
 * (frentes, más fuerte), otro del nordeste (más flojo) y calmas por la noche.
 */

const HOURS_PER_YEAR = 8760
const SEED = 2026
/** Regímenes de viento: dirección media (°), dispersión (°), velocidad media y su variación (m/s). */
const REGIMES = [
  { share: 0.5, direction: 275, spread: 35, speed: 5.5, gust: 4 },
  { share: 0.3, direction: 45, spread: 30, speed: 3.2, gust: 2.2 },
  { share: 0.2, direction: 160, spread: 70, speed: 2, gust: 1.8 },
] as const
/** Probabilidad de calma en las horas de la noche (estabilidad). */
const NIGHT_CALM = 0.22
const NIGHT_START = 22
const NIGHT_END = 6
const HOURS_PER_DAY = 24
const FULL_TURN = 360
const DECIMALS = 10
const KMH_PER_MS = 3.6

/** Un año de observaciones horarias (dirección en grados y velocidad en m/s). */
export const DEMO_WIND: WindObservation[] = windYear()

/** Las mismas velocidades en km/h. */
export const DEMO_WIND_KMH: WindObservation[] = DEMO_WIND.map(({ direction, speed }) => ({
  direction,
  speed: speed === null ? null : round(speed * KMH_PER_MS),
}))

function windYear(): WindObservation[] {
  const random = seededRandom(SEED)
  return Array.from({ length: HOURS_PER_YEAR }, (_, hour) => observation(hour, random))
}

function observation(hour: number, random: () => number): WindObservation {
  const time = hour % HOURS_PER_DAY
  const isNight = time >= NIGHT_START || time < NIGHT_END
  if (isNight && random() < NIGHT_CALM) {
    return { direction: Math.round(random() * FULL_TURN), speed: round(random() * 0.4) }
  }
  const regime = pickRegime(random())
  // Suma de dos uniformes: más observaciones cerca de la media que en los extremos.
  const direction = regime.direction + (random() + random() - 1) * regime.spread
  const speed = Math.max(0, regime.speed + (random() + random() - 1) * regime.gust * 2)
  return {
    direction: Math.round(((direction % FULL_TURN) + FULL_TURN) % FULL_TURN),
    speed: round(speed),
  }
}

function pickRegime(value: number): (typeof REGIMES)[number] {
  let total = 0
  for (const regime of REGIMES) {
    total += regime.share
    if (value < total) return regime
  }
  return REGIMES[0]
}

function round(value: number): number {
  return Math.round(value * DECIMALS) / DECIMALS
}
