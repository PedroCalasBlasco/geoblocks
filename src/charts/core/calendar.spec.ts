import { afterEach, describe, expect, it, vi } from 'vitest'
import { calendarPeriods, daysBetween, localeFirstDay, shiftDays, startOfDay } from './calendar'
import { resolveSpec } from './resolveSpec'
import { fakeLocale, fakeTokens } from './chart.fixtures'
import type { ChartProps, ChartSeries } from '@/charts/types/chart'

const RAIN: ChartSeries[] = [
  {
    id: 'lluvia',
    name: 'Lluvia',
    type: 'bar',
    data: [
      [new Date(2025, 10, 3, 7, 30), 4],
      [new Date(2026, 1, 14), 12],
      [new Date(2026, 5, 1), null],
    ],
  },
]

function calendarSpec(extra: Partial<ChartProps> = {}) {
  return resolveSpec({ series: RAIN, calendar: true, ...extra }, fakeTokens(), fakeLocale)
}

afterEach(() => vi.restoreAllMocks())

describe('calendarPeriods', () => {
  it('covers whole calendar years from the first value to the last', () => {
    const periods = calendarPeriods([
      new Date(2025, 10, 3).getTime(),
      new Date(2026, 1, 14).getTime(),
    ])
    expect(periods).toEqual([
      {
        start: new Date(2025, 0, 1).getTime(),
        end: new Date(2025, 11, 31).getTime(),
        label: '2025',
      },
      {
        start: new Date(2026, 0, 1).getTime(),
        end: new Date(2026, 11, 31).getTime(),
        label: '2026',
      },
    ])
  })

  it('starts each row on startMonth, as hydrological years', () => {
    const periods = calendarPeriods(
      [new Date(2025, 10, 3).getTime(), new Date(2026, 1, 14).getTime()],
      10,
    )
    expect(periods).toEqual([
      {
        start: new Date(2025, 9, 1).getTime(),
        end: new Date(2026, 8, 30).getTime(),
        label: '2025-26',
      },
    ])
  })

  it('is empty without values', () => {
    expect(calendarPeriods([])).toEqual([])
  })
})

describe('day helpers', () => {
  it('startOfDay drops the time of day', () => {
    expect(startOfDay(new Date(2026, 2, 29, 18, 45).getTime())).toBe(
      new Date(2026, 2, 29).getTime(),
    )
  })

  it('shiftDays and daysBetween count calendar days, also across a daylight saving change', () => {
    const before = new Date(2026, 2, 27).getTime()
    const after = shiftDays(before, 3)
    expect(after).toEqual(new Date(2026, 2, 30))
    expect(daysBetween(before, after.getTime())).toBe(3)
    expect(daysBetween(after.getTime(), before)).toBe(-3)
  })
})

describe('localeFirstDay', () => {
  it.each([
    ['es-ES', 1],
    ['en-GB', 1],
    ['en-US', 0],
    ['no válida!!', 1],
  ])('falls back on the region for %s: %d', (tag, day) => {
    expect(localeFirstDay(tag)).toBe(day)
  })

  it('uses the week info of Intl when the browser gives it', () => {
    const proto = Intl.Locale.prototype as unknown as Record<string, unknown>
    proto.getWeekInfo = function (this: Intl.Locale) {
      return { firstDay: this.region === 'ES' ? 7 : 1 }
    }
    try {
      expect(localeFirstDay('es-ES')).toBe(0)
      expect(localeFirstDay('en-US')).toBe(1)
    } finally {
      delete proto.getWeekInfo
    }
  })
})

describe('resolveSpec with calendar', () => {
  it('is false without the prop, and polar wins over it', () => {
    expect(resolveSpec({ series: RAIN }, fakeTokens(), fakeLocale).calendar).toBe(false)
    expect(calendarSpec({ polar: true }).calendar).toBe(false)
  })

  it('resolves the defaults: auto orientation, Monday first, Spanish names and the years with values', () => {
    const { calendar } = calendarSpec()
    expect(calendar).toMatchObject({ orient: 'auto', firstDay: 1 })
    if (!calendar) throw new Error('sin calendario')
    expect(calendar.dayNames).toEqual(['D', 'L', 'M', 'X', 'J', 'V', 'S'])
    expect(calendar.monthNames[0]).toBe('ene')
    expect(calendar.monthNames).toHaveLength(12)
    expect(calendar.periods.map((period) => period.label)).toEqual(['2025', '2026'])
  })

  it('takes its options and clamps the start month', () => {
    const spec = calendarSpec({ calendar: { orient: 'vertical', firstDay: 0, startMonth: 13.4 } })
    expect(spec.calendar).toMatchObject({ orient: 'vertical', firstDay: 0 })
    const zero = calendarSpec({ calendar: { startMonth: 0 } })
    expect(zero.calendar && zero.calendar.periods[0]?.label).toBe('2025')
    // Diciembre: el 3/11/2025 cae en el año de diciembre de 2024 y el 14/2/2026, en el siguiente.
    const december = calendarSpec({ calendar: { startMonth: 13.4 } })
    expect(december.calendar && december.calendar.periods.map((p) => p.label)).toEqual([
      '2024-25',
      '2025-26',
    ])
  })

  it('forces a time X axis with dates, a tooltip per cell and no zoom or annotations', () => {
    const spec = calendarSpec({
      xAxis: { type: 'category' },
      zoom: true,
      tooltip: { mode: 'shared' },
      annotations: { y: [{ value: 5, label: 'Umbral' }] },
      now: true,
    })
    expect(spec.xAxis.type).toBe('time')
    expect(spec.tooltip).toMatchObject({ mode: 'item' })
    expect(spec.zoom).toBe(false)
    expect(spec.annotations).toEqual({ x: [], y: [] })
    const day = new Date(2026, 1, 14).getTime()
    expect(spec.xAxis.formatTick(day)).toBe('14/02/2026')
    expect(spec.xAxis.formatTooltip(day)).toBe('14 feb 2026')
  })

  it('keeps the formats the X axis gives', () => {
    const spec = calendarSpec({ xAxis: { format: 'dayMonth', tooltipFormat: 'date' } })
    const day = new Date(2026, 1, 14).getTime()
    expect(spec.xAxis.formatTick(day)).toBe(fakeLocale.formatDate(day, 'dayMonth'))
    expect(spec.xAxis.formatTooltip(day)).toBe('14/02/2026')
  })

  it('warns once that bands are not drawn', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    calendarSpec({
      series: [
        ...RAIN,
        { id: 'banda', name: 'Banda', type: 'range', data: [[new Date(2026, 0, 1), 1, 2]] },
      ],
    })
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('range'))
  })
})
