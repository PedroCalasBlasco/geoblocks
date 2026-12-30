import type { ResolvedChartSpec } from '@/charts/core/resolveSpec'
import type { ChartLibrary } from '@/charts/types/chart'
import { daysBetween, startOfDay } from '@/charts/core/calendar'
import {
  CALENDAR_CELL_GAP,
  CALENDAR_DAY_SPACE,
  CALENDAR_YEAR_SPACE,
  calendarDayNames,
  calendarMonthNames,
  calendarEntries,
  calendarHit,
  calendarLayout,
  dayCell,
  monthBoundaries,
  monthBoundaryLine,
  slotPosition,
  type CalendarEntry,
  type CalendarLayout,
  type PlacedPeriod,
} from './calendar'
import {
  mountChartJsCanvas,
  seriesFill,
  toChartJsCanvasConfig,
  type CanvasChartConstructor,
  type CanvasDrawing,
  type CanvasState,
} from './chartjsCanvas'
import type { ChartEngineHandlers, ChartEngineInstance } from './types'

/**
 * Calendario de calor en Chart.js, que no tiene calendario: un plugin
 * dibuja las casillas, las líneas entre meses y los textos con la
 * geometría común de `calendar.ts` (la misma con la que se coloca el
 * calendario nativo de ECharts). El cursor y los clics se resuelven por la
 * casilla bajo el puntero; el resto es el lienzo común de `chartjsCanvas.ts`.
 */

/** Lo que el plugin necesita en cada dibujo: lo resaltado es un día (ms). */
type CalendarState = CanvasState<number>

const LINE_WIDTH = 1
const HOVER_WIDTH = 2
/** Separación entre los textos y la rejilla (px). */
const LABEL_GAP = 4
const DAYS_IN_WEEK = 7
const HALF = 2

/** El calendario, para el lienzo común de Chart.js. */
const CALENDAR_DRAWING: CanvasDrawing<number> = {
  id: 'gbCalendar',
  draw: drawCalendar,
  target(state, size, x, y) {
    const layout = calendarLayout(state.spec, size.width, size.height)
    const day = calendarHit(layout, x, y)
    return day === null ? null : dayTarget(state, day)
  },
  anchor(state, size, x) {
    const day = startOfDay(Number(x))
    const layout = calendarLayout(state.spec, size.width, size.height)
    const cell = dayCell(layout, day)
    if (!cell) return null
    const middle = layout.cell / HALF
    return { target: dayTarget(state, day), x: cell.x + middle, y: cell.y + middle }
  },
  toChartX: (x) => new Date(Number(x)),
}

/** Configuración de Chart.js para el calendario (lo dibuja el plugin `gbCalendar`). Pura. */
export function toChartJsCalendarConfig(state: CalendarState): Record<string, unknown> {
  return toChartJsCanvasConfig(state, CALENDAR_DRAWING)
}

/** Monta el calendario de Chart.js en `element`. */
export function mountChartJsCalendar(
  Chart: CanvasChartConstructor,
  element: HTMLElement,
  initialSpec: ResolvedChartSpec,
  handlers: ChartEngineHandlers,
  nativeOptions?: (options: unknown, library: ChartLibrary) => unknown,
): ChartEngineInstance {
  return mountChartJsCanvas(Chart, element, initialSpec, handlers, CALENDAR_DRAWING, nativeOptions)
}

/** Lo que hay en un día: su casilla y, si tiene dato, su serie y su valor. */
export function dayTarget(
  state: CalendarState,
  day: number,
): { key: number; x: number; seriesId?: string; value?: number } {
  const entry = calendarEntries(state.spec, state.hidden).get(day)
  return entry
    ? { key: day, x: entry.x, seriesId: entry.series.id, value: entry.value }
    : { key: day, x: day }
}

/** Dibuja el calendario entero en el contexto, con el tamaño (CSS px) del lienzo. */
export function drawCalendar(
  ctx: CanvasRenderingContext2D,
  state: CalendarState,
  size: { width: number; height: number },
): void {
  const { spec } = state
  const layout = calendarLayout(spec, size.width, size.height)
  if (!layout.periods.length) return
  ctx.save()
  const entries = calendarEntries(spec, state.hidden)
  for (const period of layout.periods) drawCells(ctx, spec, entries, layout, period)
  for (const period of layout.periods) drawMonthLines(ctx, spec, layout, period)
  if (state.hovered !== null) drawHover(ctx, spec, layout, state.hovered)
  for (const period of layout.periods) drawLabels(ctx, spec, layout, period)
  ctx.restore()
}

/** Las casillas de un año: con el color de su serie si tienen dato; si no, el de la rejilla. */
function drawCells(
  ctx: CanvasRenderingContext2D,
  spec: ResolvedChartSpec,
  entries: ReadonlyMap<number, CalendarEntry>,
  layout: CalendarLayout,
  period: PlacedPeriod,
): void {
  const size = layout.cell - CALENDAR_CELL_GAP
  const inset = CALENDAR_CELL_GAP / HALF
  for (let index = 0; index < period.days; index++) {
    const { x, y } = slotPosition(layout, period, index + period.offset)
    const day = new Date(period.start)
    day.setDate(day.getDate() + index)
    const entry = entries.get(day.getTime())
    ctx.fillStyle = entry ? seriesFill(ctx, entry.series) : spec.theme.grid
    ctx.fillRect(x + inset, y + inset, size, size)
  }
}

/** Las líneas que separan los meses (y cierran el año). */
function drawMonthLines(
  ctx: CanvasRenderingContext2D,
  spec: ResolvedChartSpec,
  layout: CalendarLayout,
  period: PlacedPeriod,
): void {
  ctx.strokeStyle = spec.theme.axis
  ctx.lineWidth = LINE_WIDTH
  for (const day of monthBoundaries(period)) {
    const [first, ...rest] = monthBoundaryLine(layout, period, day)
    if (!first) continue
    ctx.beginPath()
    ctx.moveTo(first[0], first[1])
    for (const [x, y] of rest) ctx.lineTo(x, y)
    ctx.stroke()
  }
}

/** El borde de la casilla bajo el cursor. */
function drawHover(
  ctx: CanvasRenderingContext2D,
  spec: ResolvedChartSpec,
  layout: CalendarLayout,
  day: number,
): void {
  const cell = dayCell(layout, day)
  if (!cell) return
  ctx.strokeStyle = spec.theme.text
  ctx.lineWidth = HOVER_WIDTH
  ctx.strokeRect(cell.x, cell.y, layout.cell, layout.cell)
}

/** Nombres de los meses, de los días y del año. */
function drawLabels(
  ctx: CanvasRenderingContext2D,
  spec: ResolvedChartSpec,
  layout: CalendarLayout,
  period: PlacedPeriod,
): void {
  const { theme } = spec
  ctx.fillStyle = theme.textMuted
  ctx.font = `${theme.fontSize}px ${theme.fontFamily}`
  drawMonthLabels(ctx, spec, layout, period)
  drawDayLabels(ctx, spec, layout, period)
  drawYearLabel(ctx, layout, period)
}

/** El nombre de cada mes junto a su primera semana completa. */
function drawMonthLabels(
  ctx: CanvasRenderingContext2D,
  spec: ResolvedChartSpec,
  layout: CalendarLayout,
  period: PlacedPeriod,
): void {
  if (!spec.calendar) return
  const isHorizontal = layout.orient === 'horizontal'
  ctx.textAlign = isHorizontal ? 'left' : 'right'
  ctx.textBaseline = isHorizontal ? 'bottom' : 'top'
  const names = calendarMonthNames(spec.calendar, layout, spec.theme.fontSize)
  for (const day of monthBoundaries(period).slice(0, -1)) {
    const slot = daysBetween(period.start, day) + period.offset
    const week = Math.ceil(slot / DAYS_IN_WEEK)
    const name = names[new Date(day).getMonth()]
    if (!name) continue
    if (isHorizontal) ctx.fillText(name, period.x + week * layout.cell, period.y - LABEL_GAP)
    else ctx.fillText(name, period.x - LABEL_GAP, period.y + week * layout.cell)
  }
}

/** Los nombres de los días de la semana (uno de cada dos si no caben). */
function drawDayLabels(
  ctx: CanvasRenderingContext2D,
  spec: ResolvedChartSpec,
  layout: CalendarLayout,
  period: PlacedPeriod,
): void {
  if (!spec.calendar) return
  const names = calendarDayNames(spec.calendar, layout, spec.theme.fontSize)
  const isHorizontal = layout.orient === 'horizontal'
  ctx.textAlign = isHorizontal ? 'right' : 'center'
  ctx.textBaseline = isHorizontal ? 'middle' : 'bottom'
  for (let row = 0; row < DAYS_IN_WEEK; row++) {
    const name = names[(row + spec.calendar.firstDay) % DAYS_IN_WEEK]
    if (!name) continue
    const middle = (row + 1 / HALF) * layout.cell
    if (isHorizontal) ctx.fillText(name, period.x - LABEL_GAP, period.y + middle)
    else ctx.fillText(name, period.x + middle, period.y - LABEL_GAP)
  }
}

/** El nombre del año: en vertical a la izquierda de su fila, o encima de su columna. */
function drawYearLabel(
  ctx: CanvasRenderingContext2D,
  layout: CalendarLayout,
  period: PlacedPeriod,
): void {
  const middle = (DAYS_IN_WEEK * layout.cell) / HALF
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (layout.orient === 'vertical') {
    const y = period.y - CALENDAR_DAY_SPACE - CALENDAR_YEAR_SPACE / HALF
    ctx.fillText(period.label, period.x + middle, y)
    return
  }
  ctx.save()
  ctx.translate(period.x - CALENDAR_DAY_SPACE - CALENDAR_YEAR_SPACE / HALF, period.y + middle)
  ctx.rotate(-Math.PI / HALF)
  ctx.fillText(period.label, 0, 0)
  ctx.restore()
}
