import { describe, expect, it } from 'vitest'
import { buildAnomaly } from './anomalyChart'
import { fakeLocale } from './chart.fixtures'
import type { AnomalyProps } from '@/charts/types/AnomalyProps'
import type { ChartPoint, ChartYAnnotation } from '@/charts/types/chart'
import type { HydroPoint } from '@/charts/types/HydrographProps'

const year = (value: number): Date => new Date(value, 0, 1)
/** Cinco años alrededor de una normal de 15 °C. */
const values: HydroPoint[] = [14, 16, 15, 17, 13].map((value, index) => [year(2020 + index), value])

const build = (extra: Partial<AnomalyProps> = {}) =>
  buildAnomaly({ values, normal: 15, ...extra }, fakeLocale)
const byId = (chart: ReturnType<typeof build>, id: string) => chart.series.find((s) => s.id === id)
const ys = (chart: ReturnType<typeof build>, id: string) =>
  (byId(chart, id)?.data as ChartPoint[] | undefined)?.map(([, value]) => value)

describe('buildAnomaly', () => {
  describe('bars', () => {
    it('splits the anomalies by sign into two stacked bar series', () => {
      const chart = build()
      expect(chart.series.map((s) => [s.id, s.type, s.stack])).toEqual([
        ['above', 'bar', 'anomaly'],
        ['below', 'bar', 'anomaly'],
      ])
      expect(ys(chart, 'above')).toEqual([null, 1, null, 2, null])
      expect(ys(chart, 'below')).toEqual([-1, null, null, null, -2])
    })

    it('paints the temperature above normal warm and the rain above normal cool', () => {
      expect(byId(build(), 'above')?.color).toBe('var(--gb-data-div-warm-2)')
      expect(byId(build(), 'below')?.color).toBe('var(--gb-data-div-cool-2)')
      expect(byId(build({ variable: 'precipitation' }), 'above')?.color).toBe(
        'var(--gb-data-div-cool-2)',
      )
      expect(byId(build({ polarity: 'warm-positive', variable: 'flow' }), 'above')?.color).toBe(
        'var(--gb-data-div-warm-2)',
      )
    })

    it('uses the percentage of the normal with mode percent', () => {
      const chart = build({ mode: 'percent', values: [[year(2020), 18]] })
      expect(ys(chart, 'above')).toEqual([20])
      expect(chart.yAxes?.[0]?.unit).toBe('%')
    })

    it('takes the given anomalies over the values, sorted', () => {
      const chart = build({
        anomalies: [
          [year(2021), -3],
          [year(2020), 4],
        ],
      })
      expect(ys(chart, 'above')).toEqual([4, null])
    })

    it('draws nothing without anomalies nor a normal', () => {
      expect(ys(buildAnomaly({ values }, fakeLocale), 'above')).toEqual([])
    })
  })

  describe('running mean', () => {
    it('adds the running mean of the anomalies, named in years for a yearly series', () => {
      const mean = byId(build({ runningMean: 2 }), 'running-mean')
      expect(mean).toMatchObject({ type: 'line', name: 'Media móvil de 2 años' })
      expect(ys(build({ runningMean: 2 }), 'running-mean')).toEqual([null, 0, 0.5, 1, 0])
    })

    it('names it in months for a monthly series', () => {
      const monthly: HydroPoint[] = [1, 2, 3].map((value, index) => [
        new Date(2024, index, 1),
        value,
      ])
      expect(byId(build({ values: monthly, runningMean: 12 }), 'running-mean')?.name).toBe(
        'Media móvil de 12 meses',
      )
    })

    it('leaves it out without the prop or with a window under 2', () => {
      expect(byId(build(), 'running-mean')).toBeUndefined()
      expect(byId(build({ runningMean: 1 }), 'running-mean')).toBeUndefined()
    })
  })

  describe('axes', () => {
    it('writes the dates as years in a yearly series and as months in a monthly one', () => {
      expect(build().xAxis).toMatchObject({
        type: 'time',
        format: { year: 'numeric' },
        tooltipFormat: { year: 'numeric' },
      })
      const monthly: HydroPoint[] = [1, 2, 3].map((value, index) => [
        new Date(2024, index, 1),
        value,
      ])
      expect(build({ values: monthly }).xAxis).toMatchObject({
        tooltipFormat: { month: 'long', year: 'numeric' },
      })
    })

    it('takes the label and unit of the variable, or the given ones', () => {
      expect(build().yAxes?.[0]).toMatchObject({
        id: 'anomaly',
        label: 'Anomalía de temperatura',
        unit: '°C',
      })
      expect(build({ variable: 'flow', label: 'Caudal', unit: 'l/s' }).yAxes?.[0]).toMatchObject({
        label: 'Caudal',
        unit: 'l/s',
      })
    })

    it('marks the normal at zero', () => {
      const [normal] = (build().annotations?.y ?? []) as Extract<
        ChartYAnnotation,
        { value: number }
      >[]
      expect(normal).toMatchObject({ value: 0, label: 'Normal', yAxis: 'anomaly' })
    })
  })

  it('applies the overrides and the chart defaults', () => {
    const chart = build({
      seriesOverrides: { above: { color: 'orange' } },
      yAxisOverrides: { anomaly: { min: -5 } },
      xAxis: { label: 'Año' },
    })
    expect(byId(chart, 'above')?.color).toBe('orange')
    expect(chart.yAxes?.[0]).toMatchObject({ min: -5 })
    expect(chart.xAxis).toMatchObject({ label: 'Año', type: 'time' })
    expect(chart).toMatchObject({ legend: 'bottom', tooltip: true, now: false })
  })
})
