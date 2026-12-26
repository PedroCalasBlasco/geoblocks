import type { HydroPoint } from '@/charts/types/HydrographProps'
import { EXAMPLE_NOW } from './chartExamples'
import { seededRandom } from './reservoirExample'

/**
 * Datos de ejemplo de `GBSeasonalChart`: caudales diarios de una estación
 * de aforo inventada desde el año hidrológico 2000-01 hasta hoy. Un caudal
 * base que sigue la estación (aguas altas en invierno y primavera, estiaje
 * en verano) y avenidas sueltas que crecen de golpe y bajan poco a poco,
 * cada año con su propia humedad. Del estiaje a una avenida hay varios
 * órdenes de magnitud: el ejemplo luce con la escala logarítmica.
 */

/** Nombre de la estación de ejemplo (inventada). */
export const DEMO_FLOW_STATION = 'Río Valdeprado en Puente Alto'

const FIRST_YEAR = 2000
const DAYS_PER_YEAR = 365
/** Caudal base medio, en m³/s, y cuánto cambia con la estación y de un año a otro (en log). */
const BASE_FLOW = 6
const SEASON_AMPLITUDE = 1.1
const YEAR_SPREAD = 0.55
/** Día del año hidrológico con más caudal base (mediados de febrero). */
const PEAK_DAY = 135
/** Avenidas: probabilidad diaria (más en otoño e invierno), tamaño y cuánto queda al día siguiente. */
const STORM_CHANCE = 0.035
const STORM_SCALE = 18
const RECESSION = 0.72
const DAILY_NOISE = 0.08
const SEED = 19_900

/** Caudales diarios de la estación de ejemplo, en m³/s, desde octubre de 2000 hasta hoy. */
export const DEMO_FLOW_HISTORY: HydroPoint[] = buildHistory()

function buildHistory(): HydroPoint[] {
  const random = seededRandom(SEED)
  const points: HydroPoint[] = []
  const end = EXAMPLE_NOW.getTime()
  let storm = 0
  for (let year = FIRST_YEAR; new Date(year, 9, 1).getTime() <= end; year++) {
    const wetness = random() * 2 - 1
    for (let day = 0; day < DAYS_PER_YEAR; day++) {
      const date = new Date(year, 9, 1 + day)
      if (date.getTime() > end) break
      const season = Math.cos(((day - PEAK_DAY) / DAYS_PER_YEAR) * 2 * Math.PI)
      storm = storm * RECESSION + stormAt(season, wetness, random)
      const base = BASE_FLOW * Math.exp(SEASON_AMPLITUDE * season + YEAR_SPREAD * wetness)
      const noise = Math.exp((random() - 0.5) * DAILY_NOISE)
      points.push([date, Math.round((base + storm) * noise * 100) / 100])
    }
  }
  return points
}

/** El caudal que suma una avenida que empieza hoy (casi siempre, ninguna). */
function stormAt(season: number, wetness: number, random: () => number): number {
  // Más avenidas en la estación húmeda y en los años húmedos.
  const chance = STORM_CHANCE * (1 + season) * (1 + wetness / 2)
  if (random() > chance) return 0
  // Tamaño de cola larga: muchas pequeñas y alguna grande.
  return STORM_SCALE * Math.log(1 - random()) ** 2
}
