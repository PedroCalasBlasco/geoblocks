import { describe, expect, it } from 'vitest'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import { anomalies, runningMean } from './anomaly'

const month = (year: number, index: number): Date => new Date(year, index, 1)
const values = (points: HydroPoint[]) => points.map(([, value]) => value)

describe('anomalies', () => {
  const series: HydroPoint[] = [
    [month(2024, 0), 12],
    [month(2024, 1), 8],
    [month(2024, 2), null],
  ]

  it('subtracts a single normal from each value', () => {
    expect(values(anomalies(series, 10))).toEqual([2, -2, null])
  })

  it('subtracts the normal of each month, from January to December', () => {
    const monthly = [6, 10, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    expect(values(anomalies(series, monthly))).toEqual([6, -2, null])
  })

  it('gives the difference as a percentage of the normal', () => {
    expect(values(anomalies(series, 10, 'percent'))).toEqual([20, -20, null])
  })

  it('gives null in percent against a normal of zero', () => {
    expect(values(anomalies([[month(2024, 0), 5]], 0, 'percent'))).toEqual([null])
  })

  it('keeps the dates', () => {
    expect(anomalies(series, 10).map(([date]) => date)).toEqual(series.map(([date]) => date))
  })
})

describe('runningMean', () => {
  const series: HydroPoint[] = [1, 2, 3, 4, 5].map((value, index) => [month(2024, index), value])

  it('averages the last window periods, null until there are enough', () => {
    expect(values(runningMean(series, 3))).toEqual([null, null, 2, 3, 4])
  })

  it('gives null when a value of the window is missing', () => {
    const gap: HydroPoint[] = series.map(([date, value], index) => [
      date,
      index === 1 ? null : value,
    ])
    expect(values(runningMean(gap, 2))).toEqual([null, null, null, 3.5, 4.5])
  })

  it('with a window of one, gives the series itself', () => {
    expect(values(runningMean(series, 1))).toEqual([1, 2, 3, 4, 5])
  })
})
