import type { ResolvedChartSpec, ResolvedSeries } from '@/charts/core/resolveSpec'
import { defined } from '@/core/utils/defined'
import {
  daysBetween,
  shiftDays,
  startOfDay,
  type CalendarPeriod,
  type ResolvedCalendar,
} from '@/charts/core/calendar'

/**
 * Geometría común del calendario de calor (`calendar` de `GBChart`): la
 * usan los dos motores para que las casillas caigan en el mismo sitio.
 * ECharts recibe de aquí el tamaño de casilla y la posición de cada año
 * para su calendario nativo; Chart.js dibuja con ella las casillas, las
 * líneas entre meses y los textos.
 *
 * Cada año es una rejilla de semanas × 7 días. En horizontal, las semanas
 * van en columnas y los días de la semana en filas; en vertical, al revés.
 * La casilla `slot` de un año es su día número `slot - offset`, donde
 * `offset` es el hueco de la primera semana antes del primer día.
 */

/** Un año ya colocado: esquina de su rejilla (px), hueco de la primera semana y semanas. */
export interface PlacedPeriod extends CalendarPeriod {
  index: number
  x: number
  y: number
  offset: number
  weeks: number
  days: number
}

export interface CalendarLayout {
  orient: 'horizontal' | 'vertical'
  /** Lado de una casilla (px). */
  cell: number
  periods: PlacedPeriod[]
}

/** Una casilla con dato: el día, su serie y su valor. */
export interface CalendarEntry {
  day: number
  series: ResolvedSeries
  /** X del punto tal como llega (para el tooltip y los eventos). */
  x: number
  value: number
}

/** Hueco entre casillas (px), del color de la superficie. */
export const CALENDAR_CELL_GAP = 1
/** Margen hasta el borde del lienzo (px). */
const EDGE = 8
/** Sitio para el nombre del año (px). */
export const CALENDAR_YEAR_SPACE = 20
/** Sitio para los nombres de los días (px). */
export const CALENDAR_DAY_SPACE = 22
/** Sitio para los nombres de los meses: alto en horizontal, ancho en vertical (px). */
export const CALENDAR_MONTH_SPACE = 18
const MONTH_SPACE_VERTICAL = 32
/** Separación entre dos años (px). */
const PERIOD_GAP = 10
/** Casillas como mucho de este lado (px): con poco dato, no se hacen enormes. */
const MAX_CELL = 26
const MIN_CELL = 2
const DAYS_IN_WEEK = 7
/** Hueco mínimo entre dos nombres de mes (px). */
const LABEL_ROOM = 4
const HALF = 2

/** Las casillas de cada año en un lienzo de `width` × `height` px. */
export function calendarLayout(
  spec: ResolvedChartSpec,
  width: number,
  height: number,
): CalendarLayout {
  const calendar = spec.calendar
  if (!calendar || !calendar.periods.length) return { orient: 'horizontal', cell: 0, periods: [] }
  const shapes = calendar.periods.map((period) => periodShape(period, calendar.firstDay))
  const maxWeeks = Math.max(...shapes.map((shape) => shape.weeks))
  const count = shapes.length
  const horizontal = horizontalCell(count, maxWeeks, width, height)
  const vertical = verticalCell(count, maxWeeks, width, height)
  const orient =
    calendar.orient === 'auto'
      ? vertical > horizontal
        ? 'vertical'
        : 'horizontal'
      : calendar.orient
  const raw = orient === 'horizontal' ? horizontal : vertical
  const cell = Math.max(Math.floor(Math.min(raw, MAX_CELL)), MIN_CELL)
  const periods = calendar.periods.map((period, index) => ({
    ...period,
    ...defined(shapes[index], 'forma del año'),
    index,
    ...periodOrigin(orient, index, count, maxWeeks, cell, { width, height }),
  }))
  return { orient, cell, periods }
}

function periodShape(
  period: CalendarPeriod,
  firstDay: 0 | 1,
): { offset: number; weeks: number; days: number } {
  const offset = (new Date(period.start).getDay() - firstDay + DAYS_IN_WEEK) % DAYS_IN_WEEK
  const days = daysBetween(period.start, period.end) + 1
  return { offset, days, weeks: Math.ceil((days + offset) / DAYS_IN_WEEK) }
}

function horizontalCell(count: number, weeks: number, width: number, height: number): number {
  const across = (width - EDGE * HALF - CALENDAR_YEAR_SPACE - CALENDAR_DAY_SPACE) / weeks
  const down =
    (height - EDGE * HALF - count * CALENDAR_MONTH_SPACE - (count - 1) * PERIOD_GAP) /
    (DAYS_IN_WEEK * count)
  return Math.min(across, down)
}

function verticalCell(count: number, weeks: number, width: number, height: number): number {
  const across =
    (width - EDGE * HALF - count * MONTH_SPACE_VERTICAL - (count - 1) * PERIOD_GAP) /
    (DAYS_IN_WEEK * count)
  const down = (height - EDGE * HALF - CALENDAR_YEAR_SPACE - CALENDAR_DAY_SPACE) / weeks
  return Math.min(across, down)
}

/** Esquina de la rejilla del año `index`, con el conjunto centrado en el lienzo. */
function periodOrigin(
  orient: 'horizontal' | 'vertical',
  index: number,
  count: number,
  weeks: number,
  cell: number,
  size: { width: number; height: number },
): { x: number; y: number } {
  const week = DAYS_IN_WEEK * cell
  const labels = CALENDAR_YEAR_SPACE + CALENDAR_DAY_SPACE
  const stacked = count * (CALENDAR_MONTH_SPACE + week) + (count - 1) * PERIOD_GAP
  const sideBySide = count * (MONTH_SPACE_VERTICAL + week) + (count - 1) * PERIOD_GAP
  if (orient === 'horizontal') {
    const left = centered(size.width, labels + weeks * cell)
    const top = centered(size.height, stacked)
    return {
      x: left + labels,
      y: top + CALENDAR_MONTH_SPACE + index * (CALENDAR_MONTH_SPACE + week + PERIOD_GAP),
    }
  }
  const left = centered(size.width, sideBySide)
  return {
    x: left + MONTH_SPACE_VERTICAL + index * (MONTH_SPACE_VERTICAL + week + PERIOD_GAP),
    y: centered(size.height, labels + weeks * cell) + labels,
  }
}

/** Dónde empieza un bloque de `block` px centrado en `available` px (nunca antes del margen). */
function centered(available: number, block: number): number {
  return Math.max(EDGE, (available - block) / HALF)
}

/** Esquina (px) de la casilla número `slot` de un año. */
export function slotPosition(
  layout: CalendarLayout,
  period: PlacedPeriod,
  slot: number,
): { x: number; y: number } {
  const week = Math.floor(slot / DAYS_IN_WEEK)
  const weekday = slot % DAYS_IN_WEEK
  return layout.orient === 'horizontal'
    ? { x: period.x + week * layout.cell, y: period.y + weekday * layout.cell }
    : { x: period.x + weekday * layout.cell, y: period.y + week * layout.cell }
}

/** La casilla de un día (su esquina, px), o `null` si no cae en ningún año. */
export function dayCell(layout: CalendarLayout, day: number): { x: number; y: number } | null {
  const start = startOfDay(day)
  const period = layout.periods.find((p) => start >= p.start && start <= p.end)
  if (!period) return null
  return slotPosition(layout, period, daysBetween(period.start, start) + period.offset)
}

/** El día (medianoche local, ms) bajo un punto (px), o `null` fuera de las casillas. */
export function calendarHit(layout: CalendarLayout, x: number, y: number): number | null {
  if (!(layout.cell > 0)) return null
  for (const period of layout.periods) {
    const across = Math.floor((x - period.x) / layout.cell)
    const down = Math.floor((y - period.y) / layout.cell)
    const [week, weekday] = layout.orient === 'horizontal' ? [across, down] : [down, across]
    if (weekday < 0 || weekday >= DAYS_IN_WEEK || week < 0 || week >= period.weeks) continue
    const index = week * DAYS_IN_WEEK + weekday - period.offset
    if (index < 0 || index >= period.days) continue
    return shiftDays(period.start, index).getTime()
  }
  return null
}

/**
 * Las casillas con dato de las series visibles, por día. Si dos series
 * tienen el mismo día, gana la última (va encima).
 */
export function calendarEntries(
  spec: ResolvedChartSpec,
  hidden: ReadonlySet<string> = new Set(),
): Map<number, CalendarEntry> {
  const entries = new Map<number, CalendarEntry>()
  for (const series of spec.series) {
    if (series.type === 'range' || hidden.has(series.name)) continue
    for (const [x, value] of series.points) {
      if (value === null || typeof x !== 'number') continue
      const day = startOfDay(x)
      entries.set(day, { day, series, x, value })
    }
  }
  return entries
}

/** Primeros días de mes de un año, y el día siguiente al último (para cerrar la rejilla). */
export function monthBoundaries(period: PlacedPeriod): number[] {
  const days: number[] = []
  const date = new Date(period.start)
  while (date.getTime() <= period.end) {
    days.push(date.getTime())
    date.setMonth(date.getMonth() + 1)
  }
  days.push(shiftDays(period.end, 1).getTime())
  return days
}

/**
 * La línea (px) que separa el mes que empieza en `day` del anterior: baja
 * por el borde de su semana y, si el mes no empieza el primer día de la
 * semana, se escalona para dejar los días del mes anterior a un lado.
 */
export function monthBoundaryLine(
  layout: CalendarLayout,
  period: PlacedPeriod,
  day: number,
): [number, number][] {
  const slot = daysBetween(period.start, day) + period.offset
  const week = Math.floor(slot / DAYS_IN_WEEK)
  const weekday = slot % DAYS_IN_WEEK
  // En unidades de casilla: [semana, día de la semana].
  const units: [number, number][] = weekday
    ? [
        [week + 1, 0],
        [week + 1, weekday],
        [week, weekday],
        [week, DAYS_IN_WEEK],
      ]
    : [
        [week, 0],
        [week, DAYS_IN_WEEK],
      ]
  return units.map(([w, d]) =>
    layout.orient === 'horizontal'
      ? [period.x + w * layout.cell, period.y + d * layout.cell]
      : [period.x + d * layout.cell, period.y + w * layout.cell],
  )
}

/**
 * Nombres de los días en el orden de `getDay()` (domingo primero), como
 * los pide ECharts. Con casillas más bajas que el texto, solo uno de cada
 * dos (desde el primer día de la semana): si no, se montarían.
 */
export function calendarDayNames(
  calendar: ResolvedCalendar,
  layout: CalendarLayout,
  fontSize: number,
): string[] {
  const isCompact = layout.cell < fontSize
  return calendar.dayNames.map((name, day) => {
    const row = (day - calendar.firstDay + DAYS_IN_WEEK) % DAYS_IN_WEEK
    return isCompact && row % HALF ? '' : name
  })
}

/** Ancho medio de un carácter, en fracción del tamaño de letra (para no montar los meses). */
const CHAR_WIDTH = 0.62
/** Semanas que ocupa un mes, de media. */
const WEEKS_PER_MONTH = 4.35
const MONTHS = 12

/**
 * Nombres de los meses (de enero a diciembre), como los pide ECharts. Si un
 * mes es más estrecho que su nombre, solo uno de cada dos o de cada tres
 * (desde el primer mes de cada año): si no, se montarían.
 */
export function calendarMonthNames(
  calendar: ResolvedCalendar,
  layout: CalendarLayout,
  fontSize: number,
): string[] {
  const widest = Math.max(...calendar.monthNames.map((name) => name.length))
  const room = WEEKS_PER_MONTH * layout.cell
  const every = Math.max(Math.ceil((widest * fontSize * CHAR_WIDTH + LABEL_ROOM) / room), 1)
  const first = layout.periods[0] ? new Date(layout.periods[0].start).getMonth() : 0
  return calendar.monthNames.map((name, month) =>
    ((month - first + MONTHS) % MONTHS) % every ? '' : name,
  )
}
