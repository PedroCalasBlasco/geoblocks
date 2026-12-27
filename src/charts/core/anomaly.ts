import type { HydroPoint } from '@/charts/types/HydrographProps'

const MONTHS = 12
const PERCENT = 100

/**
 * Normal con la que se compara: un solo valor (p. ej. la temperatura media
 * anual de 1991-2020) o 12 valores mensuales, de enero a diciembre (la
 * normal de cada mes).
 */
export type AnomalyNormal = number | readonly number[]

/**
 * Cómo se expresa la anomalía: `'difference'`, valor menos normal, en la
 * unidad de la variable (+1,2 °C); `'percent'`, la diferencia en % de la
 * normal (+20 % es un 20 % por encima; habitual en precipitación).
 */
export type AnomalyMode = 'difference' | 'percent'

/**
 * Anomalías de una serie respecto a una normal: cada valor menos la normal
 * (la de su mes, si la normal es mensual) o, con `'percent'`, esa
 * diferencia en % de la normal. Un valor nulo, o una normal de 0 en `'percent'`, da `null`.
 *
 * @param values - La serie (mensual o anual).
 * @param normal - Un valor, o 12 valores mensuales de enero a diciembre.
 * @param mode - Diferencia o porcentaje. @default 'difference'
 * @returns Las anomalías, en las mismas fechas.
 *
 * @example
 * ```ts
 * anomalies(temperaturasAnuales, 15.2) // [[2024-01-01, 0.8], ...]
 * anomalies(lluviaMensual, normalesMensuales, 'percent') // [[2024-10-01, -35], ...]
 * ```
 */
export function anomalies(
  values: readonly HydroPoint[],
  normal: AnomalyNormal,
  mode: AnomalyMode = 'difference',
): HydroPoint[] {
  return values.map(([date, value]): HydroPoint => {
    const reference = typeof normal === 'number' ? normal : normal[date.getMonth() % MONTHS]
    if (value === null || reference === undefined) return [date, null]
    if (mode === 'difference') return [date, value - reference]
    return [date, reference === 0 ? null : ((value - reference) / reference) * PERCENT]
  })
}

/**
 * Media móvil de una serie de periodos seguidos: en cada punto, la media de
 * los `window` últimos (él incluido). Hasta tener `window` periodos, o si
 * falta alguno de ellos, da `null`.
 *
 * @param points - La serie, en orden y sin periodos saltados.
 * @param window - Cuántos periodos entran en cada media (p. ej. 10 años o 12 meses).
 * @returns La media móvil, en las mismas fechas.
 *
 * @example
 * ```ts
 * runningMean(anomaliasAnuales, 10)
 * ```
 */
export function runningMean(points: readonly HydroPoint[], window: number): HydroPoint[] {
  const size = Math.max(1, Math.round(window))
  return points.map(([date], index): HydroPoint => {
    if (index + 1 < size) return [date, null]
    const values = points.slice(index + 1 - size, index + 1).map(([, value]) => value)
    if (values.some((value) => value === null)) return [date, null]
    const sum = values.reduce<number>((total, value) => total + (value ?? 0), 0)
    return [date, sum / size]
  })
}
