import type { HydroPoint } from '@/charts/types/HydrographProps'
import { EXAMPLE_NOW } from './chartExamples'

/**
 * Datos de ejemplo de `GBReservoirChart`: un embalse inventado con lecturas
 * semanales desde el año hidrológico 2000-01 hasta hoy. Cada año sigue la
 * misma estación (mínimo en otoño, máximo en primavera) con su propia
 * humedad, de un generador con semilla: así el ejemplo no cambia entre
 * recargas y hay años secos y húmedos.
 */

/** Capacidad del embalse de ejemplo, en hm³. */
export const DEMO_RESERVOIR_CAPACITY = 835
/** Nombre del embalse de ejemplo (inventado). */
export const DEMO_RESERVOIR_NAME = 'Embalse de Valdeprado'

const FIRST_YEAR = 2000
const WEEK_MS = 7 * 86_400_000
/** Llenado medio, amplitud de la estación y margen de un año a otro (fracciones de la capacidad). */
const MEAN_FILL = 0.55
const SEASON_AMPLITUDE = 0.17
const YEAR_SPREAD = 0.11
/** Ruido de una semana a otra y límites del llenado (fracciones de la capacidad). */
const WEEKLY_NOISE = 0.02
const MIN_FILL = 0.12
const MAX_FILL = 0.97
/** Semana del año hidrológico en que el embalse está más lleno (finales de abril). */
const PEAK_WEEK = 30
const WEEKS_PER_YEAR = 52
const SEED = 20_001

/** Volúmenes semanales del embalse de ejemplo, en hm³, desde octubre de 2000 hasta hoy. */
export const DEMO_RESERVOIR_HISTORY: HydroPoint[] = buildHistory()

function buildHistory(): HydroPoint[] {
  const random = seededRandom(SEED)
  const points: HydroPoint[] = []
  const end = EXAMPLE_NOW.getTime()
  // La humedad de cada año, de −1 (seco) a 1 (húmedo); a lo largo del año
  // pasa de la del anterior a la suya, para que el volumen no salte en octubre.
  let previousWetness = random() * 2 - 1
  for (let year = FIRST_YEAR; new Date(year, 9, 1).getTime() <= end; year++) {
    const wetness = random() * 2 - 1
    const start = new Date(year, 9, 1).getTime()
    for (let week = 0; week < WEEKS_PER_YEAR; week++) {
      const time = start + week * WEEK_MS
      if (time > end) break
      const progress = week / WEEKS_PER_YEAR
      const blended = previousWetness + (wetness - previousWetness) * progress
      points.push([new Date(time), volumeAt(week, blended, random)])
    }
    previousWetness = wetness
  }
  return points
}

function volumeAt(week: number, wetness: number, random: () => number): number {
  const season = Math.cos(((week - PEAK_WEEK) / WEEKS_PER_YEAR) * 2 * Math.PI)
  const noise = (random() - 0.5) * WEEKLY_NOISE
  const fill = MEAN_FILL + SEASON_AMPLITUDE * season + YEAR_SPREAD * wetness + noise
  const clamped = Math.min(Math.max(fill, MIN_FILL), MAX_FILL)
  return Math.round(clamped * DEMO_RESERVOIR_CAPACITY * 10) / 10
}

/** Generador pseudoaleatorio con semilla (mulberry32): da siempre la misma secuencia. */
export function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
  }
}
