import { dailyValuesByDay, type HydroYearSelection } from './hydroYear'
import type { HydroPoint } from '@/charts/types/HydrographProps'

/** Percentiles que calcula `seasonalStatistics` si no se piden otros. */
export const DEFAULT_PERCENTILES: readonly number[] = [10, 25, 50, 75, 90]
const MAX_PERCENTILE = 100

/**
 * Estadística histórica de un día del año (mes y día del calendario): los
 * percentiles que dibujan las bandas y la mediana de `GBSeasonalChart`.
 */
export interface SeasonalStatistic {
  /** Mes, de 1 a 12. */
  month: number
  /** Día del mes, de 1 a 31. */
  day: number
  /**
   * Valor de cada percentil ese día, por su número (0 es el mínimo, 50 la
   * mediana y 100 el máximo): `{ 10: 2.1, 50: 4.8, 90: 12.3 }`.
   */
  percentiles: Record<number, number>
  /** Cuántos años tienen dato ese día. */
  count?: number
}

/** Qué años entran en `seasonalStatistics` y qué percentiles se calculan. */
export interface SeasonalStatisticsOptions extends HydroYearSelection {
  /** Percentiles, de 0 (mínimo) a 100 (máximo). @default [10, 25, 50, 75, 90] */
  percentiles?: readonly number[]
}

/**
 * Percentil de unos valores ordenados de menor a mayor, interpolando entre
 * los dos más cercanos (el método por defecto de NumPy y de R, tipo 7):
 * 0 es el mínimo, 50 la mediana y 100 el máximo.
 *
 * @param sorted - Valores en orden ascendente.
 * @param p - Percentil, de 0 a 100.
 * @returns El valor, o `NaN` si no hay valores.
 *
 * @example
 * ```ts
 * percentile([1, 2, 3, 4], 50) // 2.5
 * ```
 */
export function percentile(sorted: readonly number[], p: number): number {
  if (!sorted.length) return Number.NaN
  const clamped = Math.min(Math.max(p, 0), MAX_PERCENTILE)
  const position = (clamped / MAX_PERCENTILE) * (sorted.length - 1)
  const lower = Math.floor(position)
  const low = sorted[lower] ?? Number.NaN
  const high = sorted[Math.ceil(position)] ?? low
  return low + (high - low) * (position - lower)
}

/**
 * Percentiles por día del año de una serie larga (caudales, niveles,
 * nieve...): la serie se pasa a diaria (la media de cada día, interpolando
 * entre lecturas, así valen series semanales) y cada día se compara con el
 * mismo día de los demás años. Van en el orden del año hidrológico.
 *
 * @param history - Valores de varios años, en cualquier orden.
 * @param options - Mes de inicio, años que cuentan y percentiles.
 * @returns Una estadística por día con algún dato.
 *
 * @example
 * ```ts
 * seasonalStatistics(caudales, { from: 1990, percentiles: [10, 50, 90] })
 * // [{ month: 10, day: 1, percentiles: { 10: 1.2, 50: 3.4, 90: 9.8 }, count: 30 }, ...]
 * ```
 */
export function seasonalStatistics(
  history: readonly HydroPoint[],
  options: SeasonalStatisticsOptions = {},
): SeasonalStatistic[] {
  const wanted = options.percentiles ?? DEFAULT_PERCENTILES
  return dailyValuesByDay(history, options).map(({ month, day, values }) => {
    const sorted = [...values].sort((a, b) => a - b)
    const percentiles: Record<number, number> = {}
    for (const p of wanted) percentiles[p] = percentile(sorted, p)
    return { month, day, percentiles, count: values.length }
  })
}
