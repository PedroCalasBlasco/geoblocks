import { describe, expect, it } from 'vitest'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import { percentile, seasonalStatistics } from './seasonal'

const day = (year: number, month: number, date: number): Date => new Date(year, month - 1, date)

describe('percentile', () => {
  it.each([
    [[1, 2, 3, 4], 50, 2.5],
    [[1, 2, 3, 4], 0, 1],
    [[1, 2, 3, 4], 100, 4],
    [[10, 20, 30, 40, 50], 25, 20],
    [[10, 20, 30, 40, 50], 10, 14],
    [[7], 90, 7],
  ])('gives the percentile of %j at %i as %d', (sorted, p, expected) => {
    expect(percentile(sorted, p)).toBeCloseTo(expected)
  })

  it('clamps the percentile to 0–100 and gives NaN without values', () => {
    expect(percentile([1, 2], -5)).toBe(1)
    expect(percentile([1, 2], 120)).toBe(2)
    expect(percentile([], 50)).toBeNaN()
  })
})

describe('seasonalStatistics', () => {
  /** Cinco años con 10, 20, 30, 40 y 50 el 1 de octubre. */
  const history: HydroPoint[] = [10, 20, 30, 40, 50].map((value, index) => [
    day(2020 + index, 10, 1),
    value,
  ])

  it('gives the default percentiles of each day', () => {
    expect(seasonalStatistics(history)).toEqual([
      { month: 10, day: 1, percentiles: { 10: 14, 25: 20, 50: 30, 75: 40, 90: 46 }, count: 5 },
    ])
  })

  it('computes the asked percentiles, with 0 and 100 as the min and max', () => {
    const [stat] = seasonalStatistics(history, { percentiles: [0, 100] })
    expect(stat?.percentiles).toEqual({ 0: 10, 100: 50 })
  })

  it('counts only the chosen years', () => {
    const [stat] = seasonalStatistics(history, { exclude: [2024], percentiles: [100] })
    expect(stat).toMatchObject({ percentiles: { 100: 40 }, count: 4 })
  })
})
