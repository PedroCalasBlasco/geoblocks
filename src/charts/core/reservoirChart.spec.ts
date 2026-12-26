import { describe, expect, it } from 'vitest'
import { buildReservoir } from './reservoirChart'
import { fakeLocale } from './chart.fixtures'
import type { ChartPoint, ChartRangePoint, ChartYAnnotation } from '@/charts/types/chart'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import type { ReservoirProps } from '@/charts/types/ReservoirProps'

const day = (year: number, month: number, date: number): Date => new Date(year, month - 1, date)

/** Dos años de histórico (2023-24 y 2024-25) y el actual (2025-26), con lecturas el 1 y el 2 de octubre. */
const history: HydroPoint[] = [
  [day(2023, 10, 1), 400],
  [day(2023, 10, 2), 420],
  [day(2024, 10, 1), 600],
  [day(2024, 10, 2), 620],
  [day(2025, 10, 1), 500],
  [day(2025, 10, 2), 510],
]

const build = (extra: Partial<ReservoirProps> = {}) =>
  buildReservoir({ capacity: 1000, history, ...extra }, fakeLocale)
const byId = (chart: ReturnType<typeof build>, id: string) => chart.series.find((s) => s.id === id)
const values = (chart: ReturnType<typeof build>, id: string) =>
  (byId(chart, id)?.data as ChartPoint[] | undefined)?.map(([, value]) => value)
/** Los formateadores separan número y unidad con un espacio no separable. */
const plain = (text: string | undefined) => text?.replace(/\u00a0/g, ' ')
const capacity = (chart: ReturnType<typeof build>) =>
  chart.annotations?.y?.[0] as Extract<ChartYAnnotation, { value: number }>

describe('buildReservoir', () => {
  describe('series', () => {
    it('draws the history behind the current year, from the last reading year', () => {
      const chart = build()
      expect(chart.series.map((s) => s.id)).toEqual(['range', 'mean', 'current'])
      expect(byId(chart, 'current')?.name).toBe('2025-26')
      expect(values(chart, 'current')).toEqual([500, 510])
    })

    it('builds the band and the mean without the drawn year', () => {
      const chart = build()
      const range = byId(chart, 'range')?.data as ChartRangePoint[]
      expect(range[0]).toEqual([day(2025, 10, 1), 400, 600])
      expect(values(chart, 'mean')).toEqual([500, 520])
    })

    it('names the history group with its period', () => {
      expect(byId(build(), 'range')).toMatchObject({
        name: 'Mínimo–máximo histórico',
        legendLabel: 'Mínimo–máximo',
        legendGroup: 'Histórico 2023-24 a 2024-25',
      })
    })

    it('puts the last volume and its fill in the legend of the current year', () => {
      expect(plain(byId(build(), 'current')?.legendLabel)).toBe('2025-26: 510 hm³ (51 %)')
    })

    it('uses the given statistics and current year instead of the history', () => {
      const chart = buildReservoir(
        {
          capacity: 1000,
          current: [[day(2025, 10, 1), 700]],
          statistics: [{ month: 10, day: 1, min: 1, max: 9, mean: 5 }],
        },
        fakeLocale,
      )
      expect(values(chart, 'current')).toEqual([700])
      expect(values(chart, 'mean')).toEqual([5])
      expect(byId(chart, 'mean')?.legendGroup).toBe('Histórico')
    })

    it('draws another year when asked', () => {
      expect(values(build({ year: 2024 }), 'current')).toEqual([600, 620])
    })

    it('has no history series without history or statistics', () => {
      const chart = buildReservoir({ capacity: 1000, current: history.slice(4) }, fakeLocale)
      expect(chart.series.map((s) => s.id)).toEqual(['current'])
    })

    it('applies the series overrides', () => {
      expect(
        byId(build({ seriesOverrides: { current: { color: 'red' } } }), 'current')?.color,
      ).toBe('red')
    })
  })

  describe('previous year', () => {
    it('is off by default', () => {
      expect(byId(build(), 'previous')).toBeUndefined()
    })

    it('comes from the history, on the dates of the current year', () => {
      const previous = byId(build({ previousYear: true }), 'previous')
      expect(previous?.name).toBe('2024-25')
      expect(previous?.data).toEqual([
        [day(2025, 10, 1), 600],
        [day(2025, 10, 2), 620],
      ])
    })

    it('can be given apart', () => {
      expect(values(build({ previousYear: [[day(2024, 10, 1), 42]] }), 'previous')).toEqual([42])
    })
  })

  describe('display', () => {
    it('is in hm³ with the capacity as a line', () => {
      const chart = build()
      expect(chart.yAxes?.[0]).toMatchObject({ id: 'volume', unit: 'hm³', beginAtZero: true })
      expect(capacity(chart).value).toBe(1000)
      expect(plain(capacity(chart).label)).toBe('Capacidad: 1000 hm³')
    })

    it('turns every series into % of the capacity, with the capacity at 100 %', () => {
      const chart = build({ display: 'percent' })
      expect(chart.yAxes?.[0]?.unit).toBe('%')
      expect(values(chart, 'current')).toEqual([50, 51])
      expect((byId(chart, 'range')?.data as ChartRangePoint[])[0]).toEqual([
        day(2025, 10, 1),
        40,
        60,
      ])
      expect(capacity(chart).value).toBe(100)
      expect(plain(byId(chart, 'current')?.legendLabel)).toBe('2025-26: 510 hm³ (51 %)')
    })
  })

  describe('axes', () => {
    it('spans the whole hydrological year, with months as ticks', () => {
      expect(build().xAxis).toMatchObject({
        type: 'time',
        min: day(2025, 10, 1),
        max: day(2026, 10, 1),
        format: { month: 'short' },
      })
    })

    it('follows another start month', () => {
      const chart = build({ yearStart: 1 })
      expect(chart.xAxis).toMatchObject({ min: day(2025, 1, 1), max: day(2026, 1, 1) })
      expect(byId(chart, 'current')?.name).toBe('2025')
    })
  })
})
