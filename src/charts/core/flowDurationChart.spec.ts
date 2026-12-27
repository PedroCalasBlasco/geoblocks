import { describe, expect, it } from 'vitest'
import { buildFlowDuration } from './flowDurationChart'
import { fakeLocale } from './chart.fixtures'
import type { ChartPoint, ChartXAnnotation } from '@/charts/types/chart'
import type { FlowDurationProps } from '@/charts/types/FlowDurationProps'
import type { HydroPoint } from '@/charts/types/HydrographProps'

/** 101 días de 2024 con caudales 0..100: Qp = 100 − p. */
const values: HydroPoint[] = Array.from({ length: 101 }, (_, i) => [new Date(2024, 0, 1 + i), i])
/** Dos años secos (2022–2023) con la mitad de caudal. */
const dry: HydroPoint[] = Array.from({ length: 101 }, (_, i) => [
  new Date(2022, 0, 1 + i * 7),
  i / 2,
])

const build = (extra: Partial<FlowDurationProps> = {}) =>
  buildFlowDuration({ values, ...extra }, fakeLocale)
const byId = (chart: ReturnType<typeof build>, id: string) => chart.series.find((s) => s.id === id)
const points = (chart: ReturnType<typeof build>, id: string) =>
  byId(chart, id)?.data as ChartPoint[] | undefined
const lines = (chart: ReturnType<typeof build>) =>
  (chart.annotations?.x ?? []) as (ChartXAnnotation & { value: number })[]

describe('buildFlowDuration', () => {
  describe('curves', () => {
    it('draws the main curve on a 0–100 % axis, named after its years', () => {
      const chart = build()
      const curve = byId(chart, 'curve')
      expect(curve).toMatchObject({ type: 'line', name: '2024', yAxis: 'flow' })
      expect(curve?.color).toBeUndefined()
      expect(points(chart, 'curve')?.[0]).toEqual([0, 100])
      expect(chart.xAxis).toMatchObject({
        type: 'value',
        unit: '%',
        min: 0,
        max: 100,
        label: 'Tiempo en que se supera',
      })
    })

    it('adds the compared curves after the main one, named after their period', () => {
      const chart = build({ compare: [{ id: 'seco', values: dry }] })
      expect(chart.series.map((s) => s.id)).toEqual(['curve', 'compare-seco', 'quantiles'])
      expect(byId(chart, 'compare-seco')?.name).toBe('2022–2023')
      expect(points(chart, 'compare-seco')?.[0]).toEqual([0, 50])
    })

    it('keeps the given names and colours', () => {
      const chart = build({
        name: 'Histórico',
        compare: [{ id: 'a', name: 'Año seco', values: dry, color: '#f00' }],
      })
      expect(byId(chart, 'curve')?.name).toBe('Histórico')
      expect(byId(chart, 'compare-a')).toMatchObject({ name: 'Año seco', color: '#f00' })
    })

    it('draws only the compared curves without values, and nothing without data', () => {
      expect(build({ values: undefined, compare: [{ id: 'a', values: dry }] }).series).toHaveLength(
        1,
      )
      expect(build({ values: [] }).series).toEqual([])
      expect(build({ values: [] }).annotations?.x).toEqual([])
    })

    it('uses a generic name for a series without valid dates', () => {
      const undated: HydroPoint[] = [[new Date(Number.NaN), 3]]
      expect(byId(build({ values: undated }), 'curve')?.name).toBe('Caudales clasificados')
    })
  })

  describe('characteristic flows', () => {
    it('marks Q10, Q50 and Q90 with points and labelled lines', () => {
      const chart = build()
      expect(points(chart, 'quantiles')).toEqual([
        [10, 90],
        [50, 50],
        [90, 10],
      ])
      expect(byId(chart, 'quantiles')).toMatchObject({
        type: 'scatter',
        color: 'var(--gb-data-cat-1)',
      })
      expect(lines(chart).map((line) => [line.value, line.label])).toEqual([
        [10, 'Q10: 90 m³/s'],
        [50, 'Q50: 50 m³/s'],
        [90, 'Q90: 10 m³/s'],
      ])
    })

    it('marks the chosen ones, ignores those out of 0–100 and none with []', () => {
      const chart = build({ quantiles: [5, 95, 150], unit: 'l/s' })
      expect(lines(chart).map((line) => line.label)).toEqual(['Q5: 95 l/s', 'Q95: 5 l/s'])
      expect(byId(build({ quantiles: [] }), 'quantiles')).toBeUndefined()
      expect(build({ quantiles: [] }).annotations?.x).toEqual([])
    })

    it('paints the points in the colour of the main curve', () => {
      const chart = build({ seriesOverrides: { curve: { color: '#123' } } })
      expect(byId(chart, 'curve')?.color).toBe('#123')
      expect(byId(chart, 'quantiles')?.color).toBe('#123')
    })

    it('keeps the project annotations after its own', () => {
      const chart = build({
        annotations: { x: [{ value: 75 }], y: [{ value: 20, label: 'Qeco' }] },
      })
      expect(lines(chart).map((line) => line.value)).toEqual([10, 50, 90, 75])
      expect(chart.annotations?.y).toEqual([{ value: 20, label: 'Qeco' }])
    })
  })

  describe('flow axis', () => {
    it('is logarithmic by default and leaves the flows ≤ 0 out', () => {
      const chart = build()
      expect(chart.yAxes?.[0]).toMatchObject({
        id: 'flow',
        scale: 'log',
        beginAtZero: false,
        unit: 'm³/s',
        label: 'Caudal',
      })
      expect(points(chart, 'curve')?.at(-1)).toEqual([100, null])
    })

    it('is linear with logScale: false, keeping the zeros', () => {
      const chart = build({ logScale: false })
      expect(chart.yAxes?.[0]).toMatchObject({ scale: 'linear', beginAtZero: true })
      expect(points(chart, 'curve')?.at(-1)).toEqual([100, 0])
    })

    it('accepts a label, a unit and axis overrides', () => {
      const chart = build({
        label: 'Aportación',
        unit: 'hm³',
        yAxisOverrides: { flow: { min: 1 } },
      })
      expect(chart.yAxes?.[0]).toMatchObject({ label: 'Aportación', unit: 'hm³', min: 1 })
    })
  })

  describe('pass-through', () => {
    it('applies its defaults and passes the GBChart props through', () => {
      const chart = build({ xAxis: { max: 50, label: 'Excedencia' }, zoom: true, height: 300 })
      expect(chart).toMatchObject({ legend: 'bottom', tooltip: true, zoom: true, height: 300 })
      expect(chart.xAxis).toMatchObject({ max: 50, label: 'Excedencia', unit: '%' })
    })

    it('applies the series overrides by id', () => {
      const chart = build({ seriesOverrides: { curve: { lineStyle: 'dashed' } } })
      expect(byId(chart, 'curve')?.lineStyle).toBe('dashed')
    })
  })
})
