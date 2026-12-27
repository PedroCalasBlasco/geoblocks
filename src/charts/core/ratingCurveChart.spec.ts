import { describe, expect, it } from 'vitest'
import { buildRatingCurve } from './ratingCurveChart'
import { fakeLocale } from './chart.fixtures'
import type { ChartPoint, ChartRangePoint, ChartYAnnotation } from '@/charts/types/chart'
import type { Gauging, RatingCurve, RatingCurveProps } from '@/charts/types/RatingCurveProps'

const old: RatingCurve = {
  id: 'old',
  segments: [{ a: 8, h0: 0.1, b: 2 }],
  validTo: new Date(2020, 0, 1),
}
/** Q = 10·(h − 0,2)²: Q(1,2 m) = 10. */
const current: RatingCurve = {
  id: 'current',
  segments: [{ a: 10, h0: 0.2, b: 2 }],
  validFrom: new Date(2020, 0, 1),
}
const gaugings: Gauging[] = [
  { date: new Date(2018, 3, 1), level: 1.2, discharge: 7 },
  { date: new Date(2022, 3, 1), level: 1.2, discharge: 11 },
  { date: new Date(2023, 3, 1), level: 2.2, discharge: 40 },
]

const build = (extra: Partial<RatingCurveProps> = {}) =>
  buildRatingCurve({ curves: [old, current], gaugings, ...extra }, fakeLocale)
const byId = (chart: ReturnType<typeof build>, id: string) => chart.series.find((s) => s.id === id)
const points = (chart: ReturnType<typeof build>, id: string) =>
  byId(chart, id)?.data as ChartPoint[] | undefined

describe('buildRatingCurve', () => {
  describe('curves', () => {
    it('puts the discharge on X and the level on Y', () => {
      const chart = build()
      expect(chart.xAxis).toMatchObject({
        type: 'value',
        unit: 'm³/s',
        scale: 'linear',
        label: 'Caudal',
      })
      expect(chart.yAxes?.[0]).toMatchObject({ id: 'level', unit: 'm', label: 'Nivel' })
    })

    it('highlights the latest curve and dashes the others, each with its palette colour', () => {
      const chart = build()
      expect(byId(chart, 'curve-old')).toMatchObject({
        color: 'var(--gb-data-cat-1)',
        lineStyle: 'dashed',
        lineWidth: 1.5,
      })
      expect(byId(chart, 'curve-current')).toMatchObject({
        color: 'var(--gb-data-cat-2)',
        lineStyle: 'solid',
        lineWidth: 2.5,
      })
    })

    it('highlights the chosen curve with activeCurve', () => {
      expect(byId(build({ activeCurve: 'old' }), 'curve-old')?.lineStyle).toBe('solid')
    })

    it('names each curve after its validity', () => {
      const chart = build()
      expect(byId(chart, 'curve-old')?.name).toBe('Hasta ene 2020')
      expect(byId(chart, 'curve-current')?.name).toBe('Desde ene 2020')
      const both = { ...current, validTo: new Date(2024, 2, 1) }
      expect(byId(build({ curves: [both] }), 'curve-current')?.name).toBe('ene 2020 – mar 2024')
      const undated = { id: 'u', segments: current.segments }
      expect(byId(build({ curves: [undated] }), 'curve-u')?.name).toBe('Curva de gasto')
    })

    it('draws each curve from its h0 up to the highest gauging, sorted by flow', () => {
      const curve = points(build(), 'curve-current') ?? []
      expect(curve[0]).toEqual([0, 0.2])
      expect(curve.at(-1)?.[1]).toBeCloseTo(2.2)
      expect(curve.at(-1)?.[0]).toBeCloseTo(40)
      const flows = curve.map(([q]) => q as number)
      expect([...flows].sort((a, b) => a - b)).toEqual(flows)
    })

    it('stops a bounded curve at the top of its segments', () => {
      const bounded = { id: 'b', segments: [{ a: 10, h0: 0.2, b: 2, to: 1.2 }] }
      expect(points(build({ curves: [bounded] }), 'curve-b')?.at(-1)?.[1]).toBeCloseTo(1.2)
    })
  })

  describe('gaugings', () => {
    it('groups the gaugings by the curve in force on their date, in its colour', () => {
      const chart = build()
      expect(points(chart, 'gaugings-old')).toEqual([[7, 1.2]])
      expect(points(chart, 'gaugings-current')).toEqual([
        [11, 1.2],
        [40, 2.2],
      ])
      expect(byId(chart, 'gaugings-current')).toMatchObject({
        type: 'scatter',
        color: 'var(--gb-data-cat-2)',
        name: 'Aforos (Desde ene 2020)',
      })
    })

    it('puts the deviation from its curve in the tooltip note', () => {
      expect(byId(build(), 'gaugings-current')?.notes).toEqual(['desvío +10 %', 'desvío 0 %'])
    })

    it('greys out the gaugings outside every validity', () => {
      const chart = build({ curves: [current] })
      expect(byId(chart, 'gaugings-other')).toMatchObject({
        name: 'Aforos fuera de vigencia',
        color: 'var(--gb-color-text-muted)',
      })
      expect(byId(chart, 'gaugings-other')?.notes).toBeUndefined()
      expect(chart.series.at(-1)?.id).toBe('gaugings-other')
    })

    it('draws only the gaugings without curves', () => {
      const chart = build({ curves: undefined })
      expect(chart.series.map((s) => [s.id, s.name])).toEqual([['gaugings-other', 'Aforos']])
    })
  })

  describe('tolerance band', () => {
    it('bounds the active curve by ±tolerance of its flow', () => {
      const chart = build({ tolerance: 10 })
      const band = byId(chart, 'tolerance')
      expect(band).toMatchObject({ type: 'range', color: 'var(--gb-data-cat-2)', opacity: 0.15 })
      expect(band?.name).toBe('Tolerancia ±10 %')
      const at40 = (band?.data as ChartRangePoint[]).find(
        ([q]) => Math.abs((q as number) - 40) < 1e-6,
      )
      // Q = 10·(h − 0,2)² → h = 0,2 + √(Q / 10)
      expect(at40?.[1]).toBeCloseTo(0.2 + Math.sqrt(40 / 1.1 / 10))
      expect(at40?.[2]).toBeCloseTo(0.2 + Math.sqrt(40 / 0.9 / 10))
      expect(chart.series[0]?.id).toBe('tolerance')
    })

    it('caps the tolerance at 90 % and draws none without it', () => {
      expect(byId(build({ tolerance: 150 }), 'tolerance')?.name).toBe('Tolerancia ±90 %')
      expect(byId(build({ tolerance: 0 }), 'tolerance')).toBeUndefined()
      expect(byId(build(), 'tolerance')).toBeUndefined()
    })
  })

  describe('current level', () => {
    it('marks the level on the active curve with its flow', () => {
      const chart = build({ current: 1.2 })
      const point = points(chart, 'current')?.[0]
      expect(point?.[0]).toBeCloseTo(10)
      expect(point?.[1]).toBe(1.2)
      expect(chart.annotations?.y).toEqual([
        { yAxis: 'level', value: 1.2, label: 'Ahora: 1,2 m · 10 m³/s' },
      ])
    })

    it('keeps only the line when no curve gives a flow at that level', () => {
      const chart = build({ curves: undefined, current: 1.5 })
      expect(byId(chart, 'current')).toBeUndefined()
      expect((chart.annotations?.y as ChartYAnnotation[])[0]?.label).toBe('Ahora: 1,5 m')
    })

    it('adds the project annotations after its own', () => {
      const flood: ChartYAnnotation = { value: 3, label: 'Desbordamiento' }
      const chart = build({ current: 1.2, annotations: { y: [flood] } })
      expect(chart.annotations?.y?.at(-1)).toEqual(flood)
    })
  })

  describe('log scale', () => {
    it('puts both axes on a log scale and leaves out the flows ≤ 0', () => {
      const chart = build({ logScale: true })
      expect(chart.xAxis?.scale).toBe('log')
      expect(chart.yAxes?.[0]?.scale).toBe('log')
      expect(points(chart, 'curve-current')?.every(([q]) => (q as number) > 0)).toBe(true)
    })

    it('cuts the curves at a tenth of the lowest gauged flow', () => {
      const flows = (points(build({ logScale: true }), 'curve-current') ?? []).map(
        ([q]) => q as number,
      )
      expect(Math.min(...flows)).toBeGreaterThanOrEqual(0.7)
      expect(Math.min(...flows)).toBeLessThan(1.5)
    })
  })

  describe('pass-through', () => {
    it('applies its defaults, units, labels and overrides', () => {
      const chart = build({
        dischargeUnit: 'l/s',
        dischargeLabel: 'Q',
        levelUnit: 'cm',
        levelLabel: 'H',
        yAxisOverrides: { level: { min: 0 } },
        seriesOverrides: { 'curve-current': { color: '#123' } },
        height: 300,
      })
      expect(chart).toMatchObject({ tooltip: { mode: 'item' }, legend: 'bottom', height: 300 })
      expect(chart.xAxis).toMatchObject({ unit: 'l/s', label: 'Q' })
      expect(chart.yAxes?.[0]).toMatchObject({ unit: 'cm', label: 'H', min: 0 })
      expect(byId(chart, 'curve-current')?.color).toBe('#123')
      expect(byId(chart, 'gaugings-current')?.color).toBe('#123')
    })
  })
})
