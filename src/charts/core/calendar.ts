import type { ChartCalendarOrient, ChartProps } from '@/charts/types/chart'
import { warnOnce } from '@/core/utils/warn'
import { extent } from './extent'
import { hydroYearLabel, hydroYearOf, hydroYearStartDate } from './hydroYear'
import type { SpecLocale } from './resolveSpec'

/**
 * Lo común del calendario de calor (`calendar` de `GBChart`) que no depende
 * del tamaño: los años que se dibujan, el primer día de la semana y los
 * nombres de días y meses. La geometría (casillas en px) está en
 * `engines/calendar.ts`.
 */

/** Calendario ya resuelto (`spec.calendar`). */
export interface ResolvedCalendar {
  orient: ChartCalendarOrient
  /** Primer día de la semana: 0 domingo, 1 lunes. */
  firstDay: 0 | 1
  /** Nombres cortos de los días ("L", "M"...), empezando en domingo (el orden de `getDay()`). */
  dayNames: string[]
  /** Nombres cortos de los meses ("ene", "feb"...), de enero a diciembre. */
  monthNames: string[]
  /** Un año por fila: primer y último día (medianoche local, ms) y su nombre ("2026", "2025-26"). */
  periods: CalendarPeriod[]
}

export interface CalendarPeriod {
  start: number
  end: number
  label: string
}

const DAYS_IN_WEEK = 7
const DAY_MS = 86_400_000
const MONTHS = 12
const SUNDAY = 0
const MONDAY = 1
/** Día de la semana de Intl (`weekInfo.firstDay`) para el domingo. */
const INTL_SUNDAY = 7
/** Un domingo cualquiera, para pedir a Intl los nombres de los días. */
const A_SUNDAY = new Date(2023, 0, 1)

/** El calendario, si se pide: años con datos, primer día de la semana y nombres. */
export function resolveCalendar(
  props: ChartProps,
  xs: readonly number[],
  locale: SpecLocale,
): ResolvedCalendar | false {
  if (!props.calendar || props.polar) return false
  const config = props.calendar === true ? {} : props.calendar
  if (props.series.some((series) => series.type === 'range')) warnOnce('warn.chartCalendarRanges')
  const startMonth = Math.min(Math.max(Math.round(config.startMonth ?? 1), 1), MONTHS)
  return {
    orient: config.orient ?? 'auto',
    firstDay: config.firstDay ?? localeFirstDay(locale.intlLocale.value),
    dayNames: Array.from({ length: DAYS_IN_WEEK }, (_, day) =>
      locale.formatDate(shiftDays(A_SUNDAY.getTime(), day), { weekday: 'narrow' }),
    ),
    monthNames: Array.from({ length: MONTHS }, (_, month) =>
      locale.formatDate(new Date(A_SUNDAY.getFullYear(), month, 1), { month: 'short' }),
    ),
    periods: calendarPeriods(xs, startMonth),
  }
}

/**
 * Los años que cubren `xs` (ms), de `startMonth` a `startMonth` del
 * siguiente: el primero, el que contiene el primer dato, y el último, el del último.
 */
export function calendarPeriods(xs: readonly number[], startMonth = 1): CalendarPeriod[] {
  const range = extent(xs)
  if (!range) return []
  const first = hydroYearOf(new Date(range[0]), startMonth)
  const last = hydroYearOf(new Date(range[1]), startMonth)
  const periods: CalendarPeriod[] = []
  for (let year = first; year <= last; year++) {
    const next = hydroYearStartDate(year + 1, startMonth).getTime()
    periods.push({
      start: hydroYearStartDate(year, startMonth).getTime(),
      end: shiftDays(next, -1).getTime(),
      label: hydroYearLabel(year, startMonth),
    })
  }
  return periods
}

/** Medianoche local del día de `ms`. */
export function startOfDay(ms: number): number {
  const date = new Date(ms)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

/** `ms` más `days` días de calendario (en hora local: sin saltos con el cambio de hora). */
export function shiftDays(ms: number, days: number): Date {
  const date = new Date(ms)
  date.setDate(date.getDate() + days)
  return date
}

/** Días de calendario entre dos medianoches locales. */
export function daysBetween(from: number, to: number): number {
  const a = new Date(from)
  const b = new Date(to)
  return Math.round(
    (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
      Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
      DAY_MS,
  )
}

/**
 * Primer día de la semana del idioma: el de Intl (`weekInfo`) si el
 * navegador lo da; si no, domingo en Estados Unidos y lunes en el resto.
 */
export function localeFirstDay(tag: string): 0 | 1 {
  try {
    const intl = new Intl.Locale(tag) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number }
      weekInfo?: { firstDay: number }
    }
    const info = intl.getWeekInfo?.() ?? intl.weekInfo
    if (info) return info.firstDay === INTL_SUNDAY ? SUNDAY : MONDAY
  } catch {
    // Etiqueta no válida: se decide por la región.
  }
  return /-US$/i.test(tag) ? SUNDAY : MONDAY
}
