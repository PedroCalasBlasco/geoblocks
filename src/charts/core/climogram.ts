import type { HydroPoint } from '@/charts/types/HydrographProps'

const MONTHS = 12
/**
 * Días que pueden faltar en un mes para que su temperatura media cuente:
 * la regla de la OMM (un mes no vale si faltan 11 días o más).
 */
const MAX_MISSING_TEMPERATURE_DAYS = 10

/**
 * Valores de un mes del climograma: la precipitación total y la temperatura
 * media de ese mes, normalmente promediadas a lo largo de muchos años (una
 * normal climatológica).
 */
export interface ClimogramMonth {
  /** Mes, de 1 a 12. */
  month: number
  /** Precipitación total del mes, en mm. */
  precipitation: number | null
  /** Temperatura media del mes, en °C. */
  temperature: number | null
  /** Media de las temperaturas máximas diarias, en °C: con la mínima, dibuja una banda. */
  temperatureMax?: number | null
  /** Media de las temperaturas mínimas diarias, en °C. */
  temperatureMin?: number | null
}

/** Series diarias (o más finas) de las que sale `climateNormals`. */
export interface ClimateSeries {
  /** Precipitación, en mm: las lecturas de un día se suman. */
  precipitation?: readonly HydroPoint[]
  /** Temperatura media, en °C: las lecturas de un día se promedian. */
  temperature?: readonly HydroPoint[]
  /** Temperatura máxima diaria, en °C. */
  temperatureMax?: readonly HydroPoint[]
  /** Temperatura mínima diaria, en °C. */
  temperatureMin?: readonly HydroPoint[]
}

/** Qué años entran en `climateNormals`. */
export interface ClimateNormalsOptions {
  /** Primer año (del calendario) que cuenta. Por defecto, el primero con datos. */
  from?: number
  /** Último año que cuenta. Por defecto, el último con datos. */
  to?: number
}

type DailyMode = 'sum' | 'mean'

/**
 * Los 12 meses de un climograma desde series diarias: para cada mes, la
 * media a lo largo de los años de su precipitación total y de su
 * temperatura media. Un mes de un año solo cuenta si está completo: la
 * precipitación, sin ningún día sin dato (un total con huecos se quedaría
 * corto); la temperatura, con 10 días sin dato como mucho (regla de la OMM).
 *
 * @param series - Las series diarias; las que falten salen como `null`.
 * @param options - Años que cuentan.
 * @returns Los 12 meses, de enero a diciembre (`null` donde no hay ningún año válido).
 *
 * @example
 * ```ts
 * climateNormals({ precipitation: lluvia, temperature: temperatura }, { from: 1991, to: 2020 })
 * // [{ month: 1, precipitation: 48.2, temperature: 6.1 }, ...]
 * ```
 */
export function climateNormals(
  series: ClimateSeries,
  options: ClimateNormalsOptions = {},
): ClimogramMonth[] {
  const precipitation = monthlyNormals(series.precipitation, 'sum', options)
  const temperature = monthlyNormals(series.temperature, 'mean', options)
  const temperatureMax = series.temperatureMax
    ? monthlyNormals(series.temperatureMax, 'mean', options)
    : undefined
  const temperatureMin = series.temperatureMin
    ? monthlyNormals(series.temperatureMin, 'mean', options)
    : undefined
  return Array.from({ length: MONTHS }, (_, index) => ({
    month: index + 1,
    precipitation: precipitation[index] ?? null,
    temperature: temperature[index] ?? null,
    ...(temperatureMax ? { temperatureMax: temperatureMax[index] ?? null } : {}),
    ...(temperatureMin ? { temperatureMin: temperatureMin[index] ?? null } : {}),
  }))
}

/** La normal de cada mes (índice 0 = enero) de una serie, o `null` sin años válidos. */
function monthlyNormals(
  points: readonly HydroPoint[] | undefined,
  mode: DailyMode,
  options: ClimateNormalsOptions,
): (number | null)[] {
  const byMonth: number[][] = Array.from({ length: MONTHS }, () => [])
  for (const [key, days] of monthsOf(dailyValues(points ?? [], mode))) {
    const [year, month] = key.split('-').map(Number) as [number, number]
    if (!countsYear(year, options)) continue
    const value = monthValue(days, year, month, mode)
    if (value !== null) byMonth[month]?.push(value)
  }
  return byMonth.map((values) =>
    values.length ? values.reduce((total, value) => total + value, 0) / values.length : null,
  )
}

/** Un valor por día (medianoche local): la suma o la media de sus lecturas. */
function dailyValues(points: readonly HydroPoint[], mode: DailyMode): Map<number, number> {
  const days = new Map<number, { sum: number; count: number }>()
  for (const [date, value] of points) {
    if (value === null) continue
    const time = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
    const total = days.get(time) ?? { sum: 0, count: 0 }
    days.set(time, { sum: total.sum + value, count: total.count + 1 })
  }
  return new Map(
    Array.from(days, ([time, { sum, count }]) => [time, mode === 'sum' ? sum : sum / count]),
  )
}

/** Los valores diarios agrupados por año y mes (`'2024-0'` es enero de 2024). */
function monthsOf(days: Map<number, number>): Map<string, number[]> {
  const months = new Map<string, number[]>()
  for (const [time, value] of days) {
    const date = new Date(time)
    const key = `${date.getFullYear()}-${date.getMonth()}`
    months.set(key, [...(months.get(key) ?? []), value])
  }
  return months
}

/** El total o la media de un mes, o `null` si le faltan demasiados días. */
function monthValue(days: number[], year: number, month: number, mode: DailyMode): number | null {
  const missing = daysInMonth(year, month) - days.length
  const sum = days.reduce((total, value) => total + value, 0)
  if (mode === 'sum') return missing === 0 ? sum : null
  return missing <= MAX_MISSING_TEMPERATURE_DAYS ? sum / days.length : null
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

function countsYear(year: number, options: ClimateNormalsOptions): boolean {
  if (options.from !== undefined && year < options.from) return false
  return options.to === undefined || year <= options.to
}
