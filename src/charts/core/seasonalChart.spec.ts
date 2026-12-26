import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildSeasonal } from './seasonalChart'
import { fakeLocale } from './chart.fixtures'
import type { ChartPoint, ChartRangePoint } from '@/charts/types/chart'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import type { SeasonalProps, SeasonalStatistic } from '@/charts/types/SeasonalProps'

const day = (year: number, month: number, date: number): Date => new Date(year, month - 1, date)

/** Cinco años de histórico (2020-21 a 2024-25) y el actual (2025-26), el 1 y el 2 de octubre. */
const history: HydroPoint[] = [
  ...[10, 20, 30, 40, 50].flatMap((value, index): HydroPoint[] => [
    [day(2020 + index, 10, 1), value],
    [day(2020 + index, 10, 2), value * 2],
  ]),
  [day(2025, 10, 1), 0],
  [day(2025, 10, 2), 35],
]

const build = (extra: Partial<SeasonalProps> = {}) =>
  buildSeasonal({ history, ...extra }, fakeLocale)
const byId = (chart: ReturnType<typeof build>, id: string) => chart.series.find((s) => s.id === id)
const values = (chart: ReturnType<typeof build>, id: string) =>
  (byId(chart, id)?.data as ChartPoint[] | undefined)?.map(([, value]) => value)
const plain = (text: string | undefined) => text?.replace(/\u00a0/g, ' ')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('buildSeasonal', () => {
  describe('series', () => {
    it('draws the bands, widest first, the median and the current year', () => {
      const chart = build()
      expect(chart.series.map((s) => s.id)).toEqual([
        'band-10-90',
        'band-25-75',
        'median',
        'current',
      ])
      expect(byId(chart, 'current')?.name).toBe('2025-26')
      expect(values(chart, 'current')).toEqual([0, 35])
    })

    it('builds each band from its percentiles, without the drawn year', () => {
      const band = byId(build(), 'band-10-90')?.data as ChartRangePoint[]
      expect(band[0]).toEqual([day(2025, 10, 1), 14, 46])
      expect(values(build(), 'median')).toEqual([30, 60])
    })

    it('names the bands and groups the history with its period', () => {
      expect(byId(build(), 'band-25-75')).toMatchObject({
        name: 'Histórico P25–P75',
        legendLabel: 'P25–P75',
        legendGroup: 'Histórico 2020-21 a 2024-25',
      })
      expect(byId(build({ bands: [[100, 0]] }), 'band-0-100')).toMatchObject({
        name: 'Mínimo–máximo histórico',
        legendLabel: 'Mínimo–máximo',
      })
      expect(byId(build({ bands: [[0, 90]] }), 'band-0-90')?.legendLabel).toBe('Mínimo–P90')
    })

    it('stacks the bands in the context grey', () => {
      const chart = build()
      expect(byId(chart, 'band-10-90')).toMatchObject({
        color: 'var(--gb-color-text-muted)',
        opacity: 0.15,
      })
      expect(byId(chart, 'median')).toMatchObject({ lineStyle: 'dashed' })
    })

    it('leaves out the median and invalid bands', () => {
      const chart = build({
        median: false,
        bands: [
          [50, 50],
          [-5, 90],
          [0, 90],
        ],
      })
      expect(chart.series.map((s) => s.id)).toEqual(['band-0-90', 'current'])
    })

    it('puts the last value with its unit in the legend of the current year', () => {
      expect(plain(byId(build(), 'current')?.legendLabel)).toBe('2025-26: 35 m³/s')
      expect(plain(byId(build({ unit: 'cm' }), 'current')?.legendLabel)).toBe('2025-26: 35 cm')
    })

    it('adds the previous year on the dates of the drawn one', () => {
      const previous = byId(build({ previousYear: true }), 'previous')
      expect(previous?.name).toBe('2024-25')
      expect((previous?.data as ChartPoint[])[0]).toEqual([day(2025, 10, 1), 50])
    })

    it('uses the given statistics and warns once about a missing percentile', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const statistics: SeasonalStatistic[] = [
        { month: 10, day: 1, percentiles: { 10: 1, 50: 2, 90: 3 } },
      ]
      const chart = build({ statistics, current: [[day(2025, 10, 1), 2]] })
      expect(chart.series.map((s) => s.id)).toEqual(['band-10-90', 'median', 'current'])
      expect(byId(chart, 'median')?.legendGroup).toBe('Histórico')
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('25'))
    })
  })

  describe('axis', () => {
    it('takes the label and unit of the variable', () => {
      expect(build().yAxes?.[0]).toMatchObject({
        id: 'value',
        label: 'Caudal',
        unit: 'm³/s',
        scale: 'linear',
        beginAtZero: true,
      })
      expect(build({ variable: 'snow' }).yAxes?.[0]).toMatchObject({ unit: 'mm' })
      expect(build({ variable: 'level', label: 'Cota' }).yAxes?.[0]).toMatchObject({
        label: 'Cota',
        unit: 'm',
      })
    })

    it('goes logarithmic without zero and drops values that are not positive', () => {
      const chart = build({ logScale: true })
      expect(chart.yAxes?.[0]).toMatchObject({ scale: 'log', beginAtZero: false })
      expect(values(chart, 'current')).toEqual([null, 35])
    })

    it('applies the overrides', () => {
      const chart = build({
        yAxisOverrides: { value: { min: 1 } },
        seriesOverrides: { current: { color: 'red' } },
      })
      expect(chart.yAxes?.[0]).toMatchObject({ min: 1 })
      expect(byId(chart, 'current')?.color).toBe('red')
    })
  })

  it('spans the whole hydrological year with the defaults of the chart', () => {
    const chart = build()
    expect(chart.xAxis).toMatchObject({ min: day(2025, 10, 1), max: day(2026, 10, 1) })
    expect(chart).toMatchObject({ legend: 'bottom', tooltip: true, now: false })
  })
})
