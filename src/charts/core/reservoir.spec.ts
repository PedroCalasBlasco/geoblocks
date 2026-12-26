import { describe, expect, it } from 'vitest'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import { reservoirStatistics } from './reservoir'

const day = (year: number, month: number, date: number): Date => new Date(year, month - 1, date)

describe('reservoirStatistics', () => {
  const history: HydroPoint[] = [
    // 2023-24: 100 y 200 el 1 y el 3 de octubre (el 2 se interpola).
    [day(2023, 10, 1), 100],
    [day(2023, 10, 3), 200],
    // 2024-25: 300 los mismos días.
    [day(2024, 10, 1), 300],
    [day(2024, 10, 3), 300],
  ]

  it('gives the min, max and mean of each day, filling the days between readings', () => {
    expect(reservoirStatistics(history)).toEqual([
      { month: 10, day: 1, min: 100, max: 300, mean: 200, count: 2 },
      { month: 10, day: 2, min: 150, max: 300, mean: 225, count: 2 },
      { month: 10, day: 3, min: 200, max: 300, mean: 250, count: 2 },
    ])
  })

  it('counts only the chosen years', () => {
    expect(reservoirStatistics(history, { exclude: [2024] })[1]).toMatchObject({
      min: 150,
      max: 150,
      count: 1,
    })
    expect(reservoirStatistics(history, { from: 2024 })[0]).toMatchObject({ min: 300 })
    expect(reservoirStatistics(history, { to: 2023 })[0]).toMatchObject({ max: 100 })
  })

  it('orders the days from the start of the hydrological year', () => {
    const stats = reservoirStatistics([
      [day(2024, 9, 30), 1],
      [day(2024, 10, 1), 2],
    ])
    // El 30/09 es del año 2023-24 y el 1/10 del 2024-25: el 1/10 va primero.
    expect(stats.map((s) => `${s.month}-${s.day}`)).toEqual(['10-1', '9-30'])
  })

  it('fills the days between the last reading of a year and the first of the next', () => {
    const stats = reservoirStatistics([
      [day(2024, 9, 28), 100],
      [day(2024, 10, 2), 140],
    ])
    expect(stats.map((s) => [`${s.month}-${s.day}`, s.mean])).toEqual([
      ['10-1', 130],
      ['10-2', 140],
      ['9-28', 100],
      ['9-29', 110],
      ['9-30', 120],
    ])
  })

  it('does not fill gaps longer than a month', () => {
    const stats = reservoirStatistics([
      [day(2024, 10, 1), 1],
      [day(2024, 12, 1), 2],
    ])
    expect(stats).toHaveLength(2)
  })

  it('averages the readings of a day and skips missing values', () => {
    const stats = reservoirStatistics([
      [new Date(2024, 9, 1, 8), 1],
      [new Date(2024, 9, 1, 20), 5],
      [day(2024, 10, 2), null],
    ])
    expect(stats).toEqual([{ month: 10, day: 1, min: 3, max: 3, mean: 3, count: 1 }])
  })
})
