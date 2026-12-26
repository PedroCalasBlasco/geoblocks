import { dailyValuesByDay, type HydroYearSelection } from './hydroYear'
import type { HydroPoint } from '@/charts/types/HydrographProps'

/**
 * Estadística histórica de un día del año (mes y día del calendario): lo
 * que dibuja la banda y la media de `GBReservoirChart`.
 */
export interface ReservoirStatistic {
  /** Mes, de 1 a 12. */
  month: number
  /** Día del mes, de 1 a 31. */
  day: number
  /** Mínimo de los años con dato ese día. */
  min: number
  /** Máximo de los años con dato ese día. */
  max: number
  /** Media de los años con dato ese día. */
  mean: number
  /** Cuántos años tienen dato ese día. */
  count?: number
}

/** Qué años entran en `reservoirStatistics`. */
export type ReservoirStatisticsOptions = HydroYearSelection

/**
 * Estadísticas por día del año (mínimo, máximo y media) de una serie
 * larga de volúmenes: la serie se pasa a diario (la media de cada día,
 * interpolando entre lecturas, así valen series semanales) y cada día se
 * compara con el mismo día de los demás años. Van en el orden del año
 * hidrológico (de octubre a septiembre).
 *
 * @param history - Volúmenes de varios años, en cualquier orden.
 * @param options - Mes de inicio y años que cuentan.
 * @returns Una estadística por día con algún dato.
 *
 * @example
 * ```ts
 * reservoirStatistics(volumenes, { from: 1995, to: 2024 }) // [{ month: 10, day: 1, min, max, mean, count }, ...]
 * ```
 */
export function reservoirStatistics(
  history: readonly HydroPoint[],
  options: ReservoirStatisticsOptions = {},
): ReservoirStatistic[] {
  return dailyValuesByDay(history, options).map(({ month, day, values }) => ({
    month,
    day,
    min: Math.min(...values),
    max: Math.max(...values),
    mean: values.reduce((total, value) => total + value, 0) / values.length,
    count: values.length,
  }))
}
