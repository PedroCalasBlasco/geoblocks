/**
 * Datos del calendario de calor (`GBCalendarChart`): de una serie temporal a
 * un valor por día, y de los valores a clases por umbrales. Funciones puras,
 * sin dependencias de la gráfica.
 */

/** Cómo se juntan los valores de un mismo día. */
export type CalendarAggregate = 'sum' | 'mean' | 'max' | 'min'

/** Un día con su valor: `[medianoche local del día, valor]`. */
export type DailyValue = [Date, number]

/** Umbrales por defecto de `calendarThresholds`. */
const DEFAULT_THRESHOLDS = 4
/** Mantisas de los umbrales redondos: 1, 2, 5, 10, 20, 50… */
const ROUND_STEPS = [1, 2, 5, 10] as const
const DECIMAL = 10

/**
 * Junta los valores de cada día natural (en hora local): suma, media,
 * máximo o mínimo. Se ignoran los `null` y los valores no finitos, y un día
 * sin ningún valor válido no sale.
 *
 * @param values - Puntos `[instante, valor]`, en cualquier orden.
 * @param aggregate - Cómo se juntan los valores de un día.
 * @returns Un valor por día, ordenados por fecha.
 */
export function dailyValues(
  values: readonly (readonly [Date, number | null])[],
  aggregate: CalendarAggregate = 'sum',
): DailyValue[] {
  const days = new Map<number, number[]>()
  for (const [instant, value] of values) {
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    const day = new Date(instant.getFullYear(), instant.getMonth(), instant.getDate()).getTime()
    if (Number.isNaN(day)) continue
    const list = days.get(day)
    if (list) list.push(value)
    else days.set(day, [value])
  }
  return [...days.entries()]
    .sort(([a], [b]) => a - b)
    .map(([day, list]) => [new Date(day), combine(list, aggregate)])
}

function combine(list: readonly number[], aggregate: CalendarAggregate): number {
  if (aggregate === 'max') return Math.max(...list)
  if (aggregate === 'min') return Math.min(...list)
  const sum = list.reduce((total, value) => total + value, 0)
  return aggregate === 'mean' ? sum / list.length : sum
}

/**
 * Umbrales redondos para repartir los valores en clases: los cuantiles de
 * los valores positivos (p. ej. con 4, los del 20, 40, 60 y 80 %),
 * redondeados a 1, 2 o 5 por una potencia de 10 y sin repetir. Así cada
 * clase tiene días aunque los datos estén muy sesgados (como la lluvia).
 *
 * @param values - Los valores (los no positivos no cuentan para los cuantiles).
 * @param count - Cuántos umbrales buscar (pueden salir menos si se repiten).
 * @returns Los umbrales, de menor a mayor; ninguno si no hay valores positivos.
 */
export function calendarThresholds(
  values: readonly number[],
  count: number = DEFAULT_THRESHOLDS,
): number[] {
  const positive = values
    .filter((value) => value > 0 && Number.isFinite(value))
    .sort((a, b) => a - b)
  if (!positive.length) return []
  const thresholds = new Set<number>()
  for (let i = 1; i <= count; i++) {
    const value = quantile(positive, i / (count + 1))
    thresholds.add(roundThreshold(value))
  }
  return [...thresholds].sort((a, b) => a - b)
}

/** El cuantil `q` (0–1) de una lista ordenada, interpolando entre vecinos. */
function quantile(sorted: readonly number[], q: number): number {
  const position = (sorted.length - 1) * q
  const below = Math.floor(position)
  const low = sorted[below] ?? 0
  const high = sorted[Math.min(below + 1, sorted.length - 1)] ?? low
  return low + (high - low) * (position - below)
}

/**
 * El número redondo (1, 2 o 5 por una potencia de 10) más cercano a un valor positivo.
 *
 * @param value - Un valor positivo.
 * @returns El número redondo más cercano (p. ej. 3,6 → 5; 13 → 10; 0,07 → 0,05).
 */
export function roundThreshold(value: number): number {
  const power = DECIMAL ** Math.floor(Math.log10(value))
  const mantissa = value / power
  const step = ROUND_STEPS.reduce((best, candidate) =>
    Math.abs(candidate - mantissa) < Math.abs(best - mantissa) ? candidate : best,
  )
  // Evita colas de coma flotante (0,1 × 2 = 0,20000000000000001).
  return Number((step * power).toPrecision(1))
}

/**
 * La clase de un valor: la última cuyo límite inferior no lo supera, y la
 * primera para lo que quede por debajo de todas.
 *
 * @param value - El valor.
 * @param lowers - Límite inferior de cada clase, de menor a mayor.
 * @returns El índice de la clase.
 */
export function classOf(value: number, lowers: readonly number[]): number {
  let index = 0
  lowers.forEach((lower, i) => {
    if (value >= lower) index = i
  })
  return index
}
