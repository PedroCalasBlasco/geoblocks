import type { HydroPoint } from '@/charts/types/HydrographProps'
import { EXAMPLE_NOW } from './chartExamples'
import { seededRandom } from './reservoirExample'

/**
 * Datos de ejemplo de `GBAnomalyChart`, de una estación inventada: la
 * temperatura media de cada año desde 1961, con un calentamiento suave y
 * años más cálidos y más fríos, y la precipitación de cada mes de los
 * últimos años, con sus normales mensuales. Con semilla: el ejemplo no
 * cambia entre recargas.
 */

const FIRST_YEAR = 1961
/** Temperatura media al principio de la serie, calentamiento por año y variación de un año a otro, en °C. */
const BASE_TEMPERATURE = 14.2
const WARMING_PER_YEAR = 0.028
const YEAR_NOISE = 0.9
/** Periodo de la normal: 1991-2020, como la OMM. */
const NORMAL_FROM = 1991
const NORMAL_TO = 2020
const FIRST_RAIN_YEAR = 2016
/** Cuánto puede alejarse un mes de su normal: de casi nada a más del doble. */
const RAIN_SPREAD = 1.1
const TEMPERATURE_SEED = 19_610
const RAIN_SEED = 20_160

/** Normales mensuales de precipitación de la estación de ejemplo, en mm, de enero a diciembre. */
export const DEMO_MONTHLY_NORMALS: readonly number[] = [
  45, 38, 35, 40, 35, 18, 6, 12, 45, 70, 60, 52,
]

/** Temperatura media de cada año, en °C, desde 1961 hasta el último año completo. */
export const DEMO_ANNUAL_TEMPERATURE: HydroPoint[] = buildTemperature()

/** Temperatura media de 1991-2020: la normal de la serie anual. */
export const DEMO_TEMPERATURE_NORMAL: number = normalOf(DEMO_ANNUAL_TEMPERATURE)

/** Precipitación de cada mes, en mm, desde enero de 2016 hasta el último mes completo. */
export const DEMO_MONTHLY_RAIN: HydroPoint[] = buildRain()

function buildTemperature(): HydroPoint[] {
  const random = seededRandom(TEMPERATURE_SEED)
  const points: HydroPoint[] = []
  for (let year = FIRST_YEAR; year < EXAMPLE_NOW.getFullYear(); year++) {
    const trend = BASE_TEMPERATURE + WARMING_PER_YEAR * (year - FIRST_YEAR)
    const value = trend + (random() - 0.5) * YEAR_NOISE
    points.push([new Date(year, 0, 1), Math.round(value * 100) / 100])
  }
  return points
}

function normalOf(points: readonly HydroPoint[]): number {
  const values = points
    .filter(([date]) => date.getFullYear() >= NORMAL_FROM && date.getFullYear() <= NORMAL_TO)
    .map(([, value]) => value ?? 0)
  return Math.round((values.reduce((total, value) => total + value, 0) / values.length) * 100) / 100
}

function buildRain(): HydroPoint[] {
  const random = seededRandom(RAIN_SEED)
  const points: HydroPoint[] = []
  const end = new Date(EXAMPLE_NOW.getFullYear(), EXAMPLE_NOW.getMonth(), 1).getTime()
  for (let time = new Date(FIRST_RAIN_YEAR, 0, 1); time.getTime() < end;) {
    const normal = DEMO_MONTHLY_NORMALS[time.getMonth()] ?? 0
    // Muchos meses cerca de la normal y alguno muy seco o muy húmedo.
    const factor = Math.max(0, 1 + (random() + random() - 1) * RAIN_SPREAD)
    points.push([new Date(time), Math.round(normal * factor * 10) / 10])
    time = new Date(time.getFullYear(), time.getMonth() + 1, 1)
  }
  return points
}
