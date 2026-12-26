import { describe, expect, it } from 'vitest'
import { buildClimogram } from './climogramChart'
import { fakeLocale } from './chart.fixtures'
import type { ChartPoint, ChartRangePoint } from '@/charts/types/chart'
import type { ClimogramMonth, ClimogramProps } from '@/charts/types/ClimogramProps'

/** Un clima mediterráneo: julio y agosto secos (P < 2T). */
const PRECIPITATION = [45, 38, 35, 40, 35, 18, 6, 12, 45, 70, 60, 52]
const TEMPERATURE = [10, 11, 13, 15, 19, 23, 26, 26, 23, 18, 14, 11]
const months: ClimogramMonth[] = PRECIPITATION.map((precipitation, index) => ({
  month: index + 1,
  precipitation,
  temperature: TEMPERATURE[index] ?? null,
}))

const build = (extra: Partial<ClimogramProps> = {}) =>
  buildClimogram({ months, ...extra }, fakeLocale)
const byId = (chart: ReturnType<typeof build>, id: string) => chart.series.find((s) => s.id === id)
const xs = (chart: ReturnType<typeof build>, id: string) =>
  (byId(chart, id)?.data as ChartPoint[]).map(([x]) => x)
const plain = (text: string | undefined) => text?.replace(/\u00a0/g, ' ')

describe('buildClimogram', () => {
  describe('series', () => {
    it('draws the precipitation as bars and the temperature as a line, month by month', () => {
      const chart = build()
      expect(chart.series.map((s) => [s.id, s.type, s.yAxis])).toEqual([
        ['precipitation', 'bar', 'precipitation'],
        ['temperature', 'line', 'temperature'],
      ])
      expect(chart.xAxis).toEqual({ type: 'category' })
      expect(xs(chart, 'precipitation')).toHaveLength(12)
      expect((byId(chart, 'temperature')?.data as ChartPoint[])[6]?.[1]).toBe(26)
    })

    it('names the months in the active language and starts with yearStart', () => {
      const first = (chart: ReturnType<typeof build>) => xs(chart, 'precipitation')[0]
      const january = fakeLocale.formatDate(new Date(2001, 0, 1), { month: 'short' })
      const october = fakeLocale.formatDate(new Date(2001, 9, 1), { month: 'short' })
      expect(first(build())).toBe(january)
      expect(first(build({ yearStart: 10 }))).toBe(october)
      expect((byId(build({ yearStart: 10 }), 'precipitation')?.data as ChartPoint[])[0]?.[1]).toBe(
        70,
      )
    })

    it('puts the yearly total and mean in the legend, only with the twelve months', () => {
      const chart = build()
      expect(plain(byId(chart, 'precipitation')?.legendLabel)).toBe('Precipitación: 456 mm al año')
      expect(plain(byId(chart, 'temperature')?.legendLabel)).toBe('Temperatura: 17,4 °C de media')
      expect(byId(build({ months: months.slice(1) }), 'precipitation')?.legendLabel).toBeUndefined()
    })

    it('leaves an empty gap for a missing month', () => {
      const chart = build({ months: months.filter((m) => m.month !== 3) })
      expect((byId(chart, 'precipitation')?.data as ChartPoint[])[2]?.[1]).toBeNull()
    })

    it('adds the band of highs and lows when the months bring them', () => {
      const withRange = months.map((m) => ({
        ...m,
        temperatureMax: (m.temperature ?? 0) + 5,
        temperatureMin: (m.temperature ?? 0) - 5,
      }))
      const band = byId(build({ months: withRange }), 'temperature-range')
      expect(band).toMatchObject({
        type: 'range',
        yAxis: 'temperature',
        legendLabel: 'Máximas–mínimas',
      })
      expect((band?.data as ChartRangePoint[])[0]?.slice(1)).toEqual([5, 15])
      expect(byId(build(), 'temperature-range')).toBeUndefined()
    })
  })

  describe('Gaussen', () => {
    it('aligns the axes so that 1 °C is level with 2 mm', () => {
      const [precipitation, temperature] = build({ gaussen: true }).yAxes ?? []
      expect(temperature).toMatchObject({ min: 0, max: 40, step: 10 })
      expect(precipitation).toMatchObject({ min: 0, max: 80, step: 20 })
    })

    it('goes below zero with frost, keeping the ratio', () => {
      const frost = months.map((m) => (m.month === 1 ? { ...m, temperature: -3 } : m))
      const [precipitation, temperature] = build({ gaussen: true, months: frost }).yAxes ?? []
      expect(temperature).toMatchObject({ min: -10, max: 40 })
      expect(precipitation).toMatchObject({ min: -20, max: 80 })
    })

    it('shades the dry months between the rain and twice the temperature', () => {
      const dry = byId(build({ gaussen: true }), 'dry')?.data as ChartRangePoint[]
      expect(dry.map(([, low, high]) => (low === null ? null : [low, high]))).toEqual([
        null,
        null,
        null,
        [30, 30],
        [35, 38],
        [18, 46],
        [6, 52],
        [12, 52],
        [45, 46],
        [36, 36],
        null,
        null,
      ])
    })

    it('has no dry period in a wet climate or without gaussen', () => {
      const wet = months.map((m) => ({ ...m, precipitation: 100 }))
      expect(byId(build({ gaussen: true, months: wet }), 'dry')).toBeUndefined()
      expect(byId(build(), 'dry')).toBeUndefined()
    })

    it('leaves the engine free without gaussen, with the temperature not tied to 0 °C', () => {
      const [precipitation, temperature] = build().yAxes ?? []
      expect(precipitation).toMatchObject({ unit: 'mm', beginAtZero: true })
      expect(precipitation?.step).toBeUndefined()
      expect(temperature).toMatchObject({ unit: '°C', position: 'right', beginAtZero: false })
    })
  })

  it('applies the overrides and the chart defaults', () => {
    const chart = build({
      seriesOverrides: { precipitation: { color: 'teal' } },
      yAxisOverrides: { temperature: { max: 50 } },
    })
    expect(byId(chart, 'precipitation')?.color).toBe('teal')
    expect(chart.yAxes?.[1]).toMatchObject({ max: 50 })
    expect(chart).toMatchObject({ legend: 'bottom', tooltip: true, now: false })
  })
})
