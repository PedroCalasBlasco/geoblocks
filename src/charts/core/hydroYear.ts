import type { HydroPoint } from '@/charts/types/HydrographProps'

/**
 * Lo común de las gráficas que comparan un año con los anteriores día a día
 * (embalse, estacional): el año hidrológico, el paso de una serie a diaria y
 * el reparto de sus valores por día del año.
 */

/** Mes en que empieza el año hidrológico en España: octubre. */
export const DEFAULT_YEAR_START = 10
/** Hueco máximo, en días, que se rellena al pasar una serie a diaria (las semanales caben). */
const MAX_GAP_DAYS = 31
const DAY_MS = 86_400_000
const FEBRUARY = 1
const LEAP_DAY = 29
const MONTHS = 12
/** Más días de los que tiene un mes: así el orden de mes y día cabe en un número. */
const MONTH_SLOT = 32

/** Mes y día del calendario: un día del año, sin el año. */
export interface DayOfYear {
  /** Mes, de 1 a 12. */
  month: number
  /** Día del mes, de 1 a 31. */
  day: number
}

/** Qué años hidrológicos de una serie larga entran en unas estadísticas. */
export interface HydroYearSelection {
  /** Mes en que empieza el año hidrológico (1–12). @default 10 */
  yearStart?: number
  /** Primer año hidrológico que cuenta (el año en que empieza). Por defecto, el primero con datos. */
  from?: number
  /** Último año hidrológico que cuenta. Por defecto, el último con datos. */
  to?: number
  /** Años hidrológicos que no cuentan (p. ej. el que se dibuja). */
  exclude?: readonly number[]
}

/** Los valores de un día del año: uno por cada año con dato ese día. */
export interface DayValues extends DayOfYear {
  values: number[]
}

/**
 * Año hidrológico de una fecha: el año en que empieza. Con el inicio en
 * octubre, el 15/11/2025 es del 2025 (2025-26) y el 15/03/2026, también.
 *
 * @param date - La fecha.
 * @param yearStart - Mes de inicio del año hidrológico (1–12).
 * @returns El año en que empieza su año hidrológico.
 */
export function hydroYearOf(date: Date, yearStart = DEFAULT_YEAR_START): number {
  return date.getMonth() + 1 >= yearStart ? date.getFullYear() : date.getFullYear() - 1
}

/**
 * Nombre de un año hidrológico: `'2025-26'`, o `'2026'` si empieza en enero.
 *
 * @param startYear - Año en que empieza.
 * @param yearStart - Mes de inicio del año hidrológico (1–12).
 * @returns El nombre.
 */
export function hydroYearLabel(startYear: number, yearStart = DEFAULT_YEAR_START): string {
  if (yearStart === 1) return String(startYear)
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`
}

/**
 * Primer instante de un año hidrológico (medianoche local del día 1 de su mes de inicio).
 *
 * @param startYear - Año en que empieza.
 * @param yearStart - Mes de inicio (1–12).
 * @returns La fecha.
 */
export function hydroYearStartDate(startYear: number, yearStart = DEFAULT_YEAR_START): Date {
  return new Date(startYear, yearStart - 1, 1)
}

/**
 * Los puntos de un año hidrológico, en orden.
 *
 * @param points - Una serie de cualquier duración.
 * @param startYear - Año en que empieza el año hidrológico.
 * @param yearStart - Mes de inicio (1–12).
 * @returns Los puntos de ese año.
 */
export function hydroYearPoints(
  points: readonly HydroPoint[],
  startYear: number,
  yearStart = DEFAULT_YEAR_START,
): HydroPoint[] {
  const from = hydroYearStartDate(startYear, yearStart).getTime()
  const to = hydroYearStartDate(startYear + 1, yearStart).getTime()
  return sortByDate(points.filter(([date]) => date.getTime() >= from && date.getTime() < to))
}

/**
 * Pasa los puntos de un año al año siguiente (misma fecha y hora un año
 * después), para dibujar el año anterior sobre el actual. El 29 de febrero
 * se pierde si el año de destino no es bisiesto.
 *
 * @param points - Los puntos.
 * @param years - Cuántos años se desplazan. @default 1
 * @returns Los puntos desplazados.
 */
export function shiftYears(points: readonly HydroPoint[], years = 1): HydroPoint[] {
  const shifted: HydroPoint[] = []
  for (const [date, value] of points) {
    const moved = withYear(date, date.getFullYear() + years)
    if (moved) shifted.push([moved, value])
  }
  return shifted
}

/**
 * Los años hidrológicos de una serie que entrarían en unas estadísticas
 * con esas opciones, en orden: p. ej. para nombrar el periodo de la banda.
 *
 * @param history - Valores de varios años.
 * @param options - Mes de inicio y años que cuentan.
 * @returns Los años (el año en que empieza cada uno).
 */
export function statisticsYears(
  history: readonly HydroPoint[],
  options: HydroYearSelection = {},
): number[] {
  const yearStart = options.yearStart ?? DEFAULT_YEAR_START
  const years = new Set<number>()
  for (const [date, value] of history) {
    if (value !== null) years.add(hydroYearOf(date, yearStart))
  }
  return Array.from(years)
    .filter((year) => countsYear(year, options))
    .sort((a, b) => a - b)
}

/**
 * Reparte una serie larga por día del año: se pasa a diaria (la media de
 * las lecturas de cada día e interpolando entre días, así valen series
 * semanales) y junta cada día con el mismo día de los demás años. Van en
 * el orden del año hidrológico.
 *
 * @param history - Valores de varios años, en cualquier orden.
 * @param options - Mes de inicio y años que cuentan.
 * @returns Los valores de cada día con algún dato.
 */
export function dailyValuesByDay(
  history: readonly HydroPoint[],
  options: HydroYearSelection = {},
): DayValues[] {
  const yearStart = options.yearStart ?? DEFAULT_YEAR_START
  const byDay = new Map<number, DayValues>()
  // A diario toda la serie de una vez: así los días entre la última lectura
  // de un año y la primera del siguiente también tienen valor.
  for (const [date, value] of toDaily(history)) {
    if (value === null || !countsYear(hydroYearOf(date, yearStart), options)) continue
    const month = date.getMonth() + 1
    const day = date.getDate()
    const order = hydroDayOrder({ month, day }, yearStart)
    const entry = byDay.get(order) ?? { month, day, values: [] }
    entry.values.push(value)
    byDay.set(order, entry)
  }
  return Array.from(byDay)
    .sort((a, b) => a[0] - b[0])
    .map(([, entry]) => entry)
}

/**
 * Pone unas estadísticas por día del año sobre las fechas de un año
 * hidrológico concreto, para dibujarlas junto a ese año. El 29 de febrero
 * se salta si el año no es bisiesto.
 *
 * @param statistics - Estadísticas por mes y día.
 * @param startYear - Año en que empieza el año hidrológico de destino.
 * @param yearStart - Mes de inicio (1–12).
 * @returns Cada estadística con su fecha, en orden.
 */
export function placeStatistics<T extends DayOfYear>(
  statistics: readonly T[],
  startYear: number,
  yearStart = DEFAULT_YEAR_START,
): (T & { date: Date })[] {
  const placed: (T & { date: Date })[] = []
  for (const statistic of statistics) {
    const year = statistic.month >= yearStart ? startYear : startYear + 1
    const date = new Date(year, statistic.month - 1, statistic.day)
    // Un día que no existe ese año (29/02) se desbordaría al mes siguiente.
    if (date.getMonth() !== statistic.month - 1) continue
    placed.push({ ...statistic, date })
  }
  return placed.sort((a, b) => a.date.getTime() - b.date.getTime())
}

/**
 * Una lectura por día (la media de las de cada día, a medianoche local) y
 * los días sin lectura rellenos por interpolación lineal, salvo en huecos
 * de más de un mes.
 */
function toDaily(points: readonly HydroPoint[]): HydroPoint[] {
  const known = dailyMeans(points)
  const daily: HydroPoint[] = []
  known.forEach(([time, value], index) => {
    daily.push([new Date(time), value])
    const next = known[index + 1]
    if (next) daily.push(...between([time, value], next))
  })
  return daily
}

/** La media de las lecturas de cada día, en orden: `[medianoche en ms, media]`. */
function dailyMeans(points: readonly HydroPoint[]): [number, number][] {
  const days = new Map<number, { sum: number; count: number }>()
  for (const [date, value] of points) {
    if (value === null) continue
    const time = startOfDay(date).getTime()
    const total = days.get(time) ?? { sum: 0, count: 0 }
    days.set(time, { sum: total.sum + value, count: total.count + 1 })
  }
  return Array.from(days, ([time, { sum, count }]): [number, number] => [time, sum / count]).sort(
    (a, b) => a[0] - b[0],
  )
}

/** Los días intermedios entre dos lecturas diarias, interpolados (ninguno si el hueco es largo). */
function between(start: [number, number], end: [number, number]): HydroPoint[] {
  const first = new Date(start[0])
  const gap = Math.round((end[0] - start[0]) / DAY_MS)
  if (gap > MAX_GAP_DAYS) return []
  const points: HydroPoint[] = []
  for (let step = 1; step < gap; step++) {
    // Por fecha del calendario y no sumando ms: un cambio de hora no descoloca el día.
    const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + step)
    points.push([date, start[1] + ((end[1] - start[1]) * step) / gap])
  }
  return points
}

function countsYear(year: number, options: HydroYearSelection): boolean {
  if (options.from !== undefined && year < options.from) return false
  if (options.to !== undefined && year > options.to) return false
  return !(options.exclude ?? []).includes(year)
}

/** Posición de un mes y día dentro del año hidrológico, para ordenar. */
function hydroDayOrder({ month, day }: DayOfYear, yearStart: number): number {
  return ((month - yearStart + MONTHS) % MONTHS) * MONTH_SLOT + day
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function sortByDate(points: readonly HydroPoint[]): HydroPoint[] {
  return [...points].sort((a, b) => a[0].getTime() - b[0].getTime())
}

/** La misma fecha y hora en otro año; `null` para un 29 de febrero en un año no bisiesto. */
function withYear(date: Date, year: number): Date | null {
  const moved = new Date(date)
  moved.setFullYear(year)
  const isLostLeapDay =
    date.getMonth() === FEBRUARY && date.getDate() === LEAP_DAY && moved.getMonth() !== FEBRUARY
  return isLostLeapDay ? null : moved
}
