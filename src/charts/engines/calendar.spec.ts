import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveSpec } from '@/charts/core/resolveSpec'
import { fakeLocale, fakeTokens } from '@/charts/core/chart.fixtures'
import type { ChartCalendarConfig, ChartSeries } from '@/charts/types/chart'
import {
  CALENDAR_CELL_GAP,
  calendarDayNames,
  calendarEntries,
  calendarHit,
  calendarLayout,
  calendarMonthNames,
  dayCell,
  monthBoundaries,
  monthBoundaryLine,
  slotPosition,
} from './calendar'
import { toEChartsCalendarOption } from './echarts'
import { dayTarget, drawCalendar, toChartJsCalendarConfig } from './chartjsCalendar'

// Opciones de las librerías: tipos laxos a propósito.
type Any = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const WIDE = { width: 1000, height: 300 }
const TALL = { width: 360, height: 900 }

function day(month: number, date: number, year = 2026): number {
  return new Date(year, month, date).getTime()
}

/** Lluvia de 2026: dos días de A (5 y 6 de enero), uno de B (7 de enero) y uno de B en diciembre. */
function rain(): ChartSeries[] {
  return [
    {
      id: 'a',
      name: 'A',
      type: 'bar',
      data: [
        [new Date(day(0, 5)), 2],
        [new Date(day(0, 6)), 3],
      ],
    },
    {
      id: 'b',
      name: 'B',
      type: 'bar',
      data: [
        [new Date(day(0, 7)), 12],
        [new Date(day(0, 8)), null],
        [new Date(day(11, 31)), 40],
      ],
    },
  ]
}

function calendarSpec(calendar: ChartCalendarConfig = {}, series = rain()) {
  return resolveSpec({ series, calendar }, fakeTokens(), fakeLocale)
}

afterEach(() => vi.restoreAllMocks())

describe('calendarLayout', () => {
  it('puts each year in a row on a wide canvas and in a column on a tall one', () => {
    expect(calendarLayout(calendarSpec(), WIDE.width, WIDE.height).orient).toBe('horizontal')
    expect(calendarLayout(calendarSpec(), TALL.width, TALL.height).orient).toBe('vertical')
  })

  it('keeps the orientation it is given', () => {
    const spec = calendarSpec({ orient: 'vertical' })
    expect(calendarLayout(spec, WIDE.width, WIDE.height).orient).toBe('vertical')
  })

  it('shapes 2026 (starting on a Thursday) as 53 weeks with a gap of 3 days, Monday first', () => {
    const [period] = calendarLayout(calendarSpec(), WIDE.width, WIDE.height).periods
    expect(period).toMatchObject({ offset: 3, weeks: 53, days: 365, label: '2026' })
    const sunday = calendarLayout(calendarSpec({ firstDay: 0 }), WIDE.width, WIDE.height)
    expect(sunday.periods[0]).toMatchObject({ offset: 4, weeks: 53 })
  })

  it('makes the cells as large as fit, up to a maximum, and centres the block', () => {
    const layout = calendarLayout(calendarSpec(), WIDE.width, WIDE.height)
    expect(layout.cell).toBe(17)
    const large = calendarLayout(calendarSpec(), 4000, 4000)
    expect(large.cell).toBe(26)
    expect(large.periods[0]!.x).toBeGreaterThan(1000)
    const tiny = calendarLayout(calendarSpec({ orient: 'horizontal' }), 10, 10)
    expect(tiny.cell).toBe(2)
  })

  it('stacks the years one under the other', () => {
    const series = rain()
    ;(series[0]!.data as [Date, number | null][]).push([new Date(day(5, 1, 2025)), 1])
    const layout = calendarLayout(calendarSpec({ orient: 'horizontal' }, series), 1000, 600)
    expect(layout.periods.map((period) => period.label)).toEqual(['2025', '2026'])
    expect(layout.periods[1]!.y).toBeGreaterThan(layout.periods[0]!.y + 7 * layout.cell)
    const columns = calendarLayout(calendarSpec({ orient: 'vertical' }, series), 600, 1000)
    expect(columns.periods[1]!.x).toBeGreaterThan(columns.periods[0]!.x + 7 * columns.cell)
  })

  it('is empty without a calendar or without values', () => {
    const plain = resolveSpec({ series: rain() }, fakeTokens(), fakeLocale)
    expect(calendarLayout(plain, 100, 100)).toEqual({ orient: 'horizontal', cell: 0, periods: [] })
    expect(calendarLayout(calendarSpec({}, []), 100, 100).periods).toEqual([])
  })
})

describe('calendar cells', () => {
  const spec = calendarSpec()

  it.each([
    ['horizontal', WIDE],
    ['vertical', TALL],
  ] as const)('finds every day of the year where it was placed (%s)', (orient, size) => {
    const layout = calendarLayout(calendarSpec({ orient }), size.width, size.height)
    const half = layout.cell / 2
    for (let date = 1; date <= 365; date++) {
      const ms = day(0, date)
      const cell = dayCell(layout, ms)!
      expect(calendarHit(layout, cell.x + half, cell.y + half)).toBe(ms)
    }
  })

  it('lays Monday 5 January in the second week, first row', () => {
    const layout = calendarLayout(spec, WIDE.width, WIDE.height)
    const period = layout.periods[0]!
    expect(dayCell(layout, day(0, 5, 2026) + 3_600_000)).toEqual({
      x: period.x + layout.cell,
      y: period.y,
    })
    expect(slotPosition(layout, period, 0)).toEqual({ x: period.x, y: period.y })
  })

  it('misses outside the year, in the gaps of the first and last week and off the grid', () => {
    const layout = calendarLayout(spec, WIDE.width, WIDE.height)
    const period = layout.periods[0]!
    expect(dayCell(layout, day(0, 1, 2027))).toBeNull()
    expect(calendarHit(layout, period.x + 1, period.y + 1)).toBeNull()
    expect(calendarHit(layout, period.x - 5, period.y + 1)).toBeNull()
    expect(
      calendarHit(layout, period.x + 52 * layout.cell + 1, period.y + 6 * layout.cell + 1),
    ).toBeNull()
    expect(calendarHit({ orient: 'horizontal', cell: 0, periods: [] }, 0, 0)).toBeNull()
  })

  it('keeps the visible days with a value; the last series wins a day', () => {
    const series = rain()
    ;(series[1]!.data as [Date, number | null][]).push([new Date(day(0, 5)), 9])
    const entries = calendarEntries(calendarSpec({}, series))
    expect(entries.get(day(0, 5))).toMatchObject({ series: { id: 'b' }, value: 9 })
    expect(entries.has(day(0, 8))).toBe(false)
    const hidden = calendarEntries(spec, new Set(['B']))
    expect([...hidden.keys()]).toEqual([day(0, 5), day(0, 6)])
  })
})

describe('calendar month lines and names', () => {
  const spec = calendarSpec()
  const layout = calendarLayout(spec, WIDE.width, WIDE.height)
  const period = layout.periods[0]!

  it('has a line at the start of every month and one closing the year', () => {
    const boundaries = monthBoundaries(period)
    expect(boundaries).toHaveLength(13)
    expect(boundaries[1]).toBe(day(1, 1))
    expect(boundaries.at(-1)).toBe(day(0, 1, 2027))
  })

  it('steps the line around a month that starts mid-week, and is straight otherwise', () => {
    // 1 de enero de 2026: jueves (cuarta fila de su semana).
    const january = monthBoundaryLine(layout, period, day(0, 1))
    const { cell, x, y } = { cell: layout.cell, x: period.x, y: period.y }
    expect(january).toEqual([
      [x + cell, y],
      [x + cell, y + 3 * cell],
      [x, y + 3 * cell],
      [x, y + 7 * cell],
    ])
    // 1 de junio de 2026: lunes.
    const june = monthBoundaryLine(layout, period, day(5, 1))
    expect(june).toHaveLength(2)
    const vertical = calendarLayout(calendarSpec({ orient: 'vertical' }), TALL.width, TALL.height)
    const line = monthBoundaryLine(vertical, vertical.periods[0]!, day(5, 1))
    expect(line[0]![1]).toBe(line[1]![1])
  })

  it('writes every day name with room, and one of every two without it', () => {
    const calendar = spec.calendar
    if (!calendar) throw new Error('sin calendario')
    expect(calendarDayNames(calendar, layout, 12)).toEqual(['D', 'L', 'M', 'X', 'J', 'V', 'S'])
    expect(calendarDayNames(calendar, { ...layout, cell: 8 }, 12)).toEqual([
      'D',
      'L',
      '',
      'X',
      '',
      'V',
      '',
    ])
  })

  it('writes every month name with room, and thins them out without it', () => {
    const calendar = spec.calendar
    if (!calendar) throw new Error('sin calendario')
    expect(calendarMonthNames(calendar, layout, 12).filter(Boolean)).toHaveLength(12)
    const narrow = calendarMonthNames(calendar, { ...layout, cell: 4 }, 12)
    expect(narrow.slice(0, 3)).toEqual(['ene', '', 'mar'])
    const none = calendarMonthNames(calendar, { orient: 'horizontal', cell: 4, periods: [] }, 12)
    expect(none[0]).toBe('ene')
  })
})

/** Un contexto de canvas que apunta los textos y las casillas que se dibujan. */
function recordingContext() {
  const texts: string[] = []
  const cells: string[] = []
  const ctx = new Proxy({} as Any, {
    get(target: Any, key: string) {
      if (key in target) return target[key]
      if (key === 'fillText') return (text: string) => texts.push(text)
      if (key === 'fillRect') return () => cells.push(String(target.fillStyle))
      if (key === 'createPattern') return () => null
      return () => {}
    },
    set(target: Any, key: string, value: unknown) {
      target[key] = value
      return true
    },
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts, cells }
}

describe('Chart.js calendar drawing', () => {
  const spec = calendarSpec({ orient: 'horizontal' })

  it('is an empty canvas with axes off: the gbCalendar plugin draws it all', () => {
    const config = toChartJsCalendarConfig({ spec, hidden: new Set(), hovered: null }) as Any
    expect(config.data.datasets).toEqual([])
    expect(config.plugins.map((p: Any) => p.id)).toEqual(['gbCalendar'])
    const { ctx, texts } = recordingContext()
    config.plugins[0].afterDraw({ ctx, width: WIDE.width, height: WIDE.height })
    expect(texts).toContain('2026')
  })

  it('draws a cell per day, coloured with its series, and the month, day and year names', () => {
    const { ctx, texts, cells } = recordingContext()
    drawCalendar(ctx, { spec, hidden: new Set(), hovered: day(0, 5) }, WIDE)
    expect(cells).toHaveLength(365)
    expect(cells.filter((fill) => fill !== spec.theme.grid)).toHaveLength(4)
    expect(texts).toEqual(expect.arrayContaining(['ene', 'dic', 'L', 'D', '2026']))
  })

  it('writes the year on top of each column in vertical', () => {
    const { ctx, texts } = recordingContext()
    const vertical = calendarSpec({ orient: 'vertical' })
    drawCalendar(ctx, { spec: vertical, hidden: new Set(), hovered: day(0, 1, 2030) }, TALL)
    expect(texts).toContain('2026')
  })

  it('draws nothing without values', () => {
    const { ctx, cells } = recordingContext()
    drawCalendar(ctx, { spec: calendarSpec({}, []), hidden: new Set(), hovered: null }, WIDE)
    expect(cells).toEqual([])
  })

  it('gives the series and value of a day with data, and just the day otherwise', () => {
    const state = { spec, hidden: new Set<string>(), hovered: null }
    expect(dayTarget(state, day(0, 7))).toEqual({
      key: day(0, 7),
      x: day(0, 7),
      seriesId: 'b',
      value: 12,
    })
    expect(dayTarget(state, day(0, 9))).toEqual({ key: day(0, 9), x: day(0, 9) })
  })
})

describe('ECharts calendar option', () => {
  it('places a native calendar per year with the common geometry', () => {
    const spec = calendarSpec({ orient: 'horizontal' })
    const option = toEChartsCalendarOption(spec, WIDE.width, WIDE.height) as Any
    const layout = calendarLayout(spec, WIDE.width, WIDE.height)
    const [calendar] = option.calendar
    expect(calendar).toMatchObject({
      orient: 'horizontal',
      left: layout.periods[0]!.x,
      top: layout.periods[0]!.y,
      cellSize: [layout.cell, layout.cell],
      range: ['2026-01-01', '2026-12-31'],
      dayLabel: { firstDay: 1, nameMap: ['D', 'L', 'M', 'X', 'J', 'V', 'S'] },
    })
    expect(calendar.monthLabel.nameMap[0]).toBe('ene')
    expect(calendar.yearLabel.formatter()).toBe('2026')
  })

  it('draws each series as squares of its colour, one ECharts series per year', () => {
    const spec = calendarSpec({ orient: 'vertical' })
    const option = toEChartsCalendarOption(spec, TALL.width, TALL.height) as Any
    const layout = calendarLayout(spec, TALL.width, TALL.height)
    expect(option.calendar[0].monthLabel.align).toBe('right')
    expect(option.series.map((s: Any) => s.id)).toEqual(['a__p0', 'b__p0'])
    expect(option.series[1]).toMatchObject({
      name: 'B',
      type: 'scatter',
      coordinateSystem: 'calendar',
      calendarIndex: 0,
      symbol: 'rect',
      symbolSize: layout.cell - CALENDAR_CELL_GAP,
    })
    expect(option.series[1].data).toEqual([
      [day(0, 7), 12],
      [day(11, 31), 40],
    ])
  })

  it('has no calendars without values', () => {
    const option = toEChartsCalendarOption(calendarSpec({}, []), 100, 100) as Any
    expect(option.calendar).toEqual([])
    const plain = resolveSpec({ series: rain() }, fakeTokens(), fakeLocale)
    expect((toEChartsCalendarOption(plain, 100, 100) as Any).calendar).toEqual([])
  })
})
