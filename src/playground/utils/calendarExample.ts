import { seededRandom } from './reservoirExample'

/**
 * Datos de ejemplo del calendario de calor: la lluvia diaria (mm) de dos
 * años hidrológicos (de octubre de 2024 a septiembre de 2026) en una
 * estación inventada de clima mediterráneo: otoños y primaveras lluviosos,
 * veranos secos y algún episodio fuerte de otoño.
 */

const SEED = 1987
const FIRST_DAY = new Date(2024, 9, 1)
const DAYS = 730
/** Probabilidad de lluvia de cada mes (enero a diciembre). */
const RAIN_CHANCE = [0.28, 0.25, 0.27, 0.32, 0.28, 0.15, 0.06, 0.08, 0.2, 0.33, 0.35, 0.3]
/** Lluvia media de un día con lluvia, por mes (mm). */
const RAIN_MEAN = [6, 5, 6, 7, 7, 6, 8, 9, 12, 14, 11, 8]
/** Episodios fuertes: de vez en cuando, un día de lluvia se multiplica. */
const STORM_CHANCE = 0.05
const STORM_FACTOR = 4
const DECIMALS = 10

/** Lluvia de cada día: `[fecha, mm]` (0 en los días secos). */
export const DEMO_DAILY_RAIN: [Date, number][] = dailyRain()

function dailyRain(): [Date, number][] {
  const random = seededRandom(SEED)
  return Array.from({ length: DAYS }, (_, index) => {
    const date = new Date(FIRST_DAY)
    date.setDate(date.getDate() + index)
    return [date, rainOn(date.getMonth(), random)]
  })
}

function rainOn(month: number, random: () => number): number {
  if (random() > (RAIN_CHANCE[month] ?? 0)) return 0
  // Exponencial: muchos días de poca lluvia y pocos de mucha.
  const amount = -Math.log(1 - random()) * (RAIN_MEAN[month] ?? 0)
  const storm = random() < STORM_CHANCE ? STORM_FACTOR : 1
  return Math.round(amount * storm * DECIMALS) / DECIMALS
}
