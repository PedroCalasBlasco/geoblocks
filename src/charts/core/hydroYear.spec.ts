import { describe, expect, it } from 'vitest'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import {
  dailyValuesByDay,
  hydroYearLabel,
  hydroYearOf,
  hydroYearPoints,
  placeStatistics,
  shiftYears,
  statisticsYears,
} from './hydroYear'

const day = (year: number, month: number, date: number): Date => new Date(year, month - 1, date)

describe('hydroYearOf', () => {
  it.each([
    [day(2025, 9, 30), 2024],
    [day(2025, 10, 1), 2025],
    [day(2026, 3, 15), 2025],
    [day(2026, 12, 31), 2026],
  ])('puts %s in the hydrological year that starts in %i', (date, expected) => {
    expect(hydroYearOf(date)).toBe(expected)
  })

  it('follows another start month', () => {
    expect(hydroYearOf(day(2026, 3, 15), 1)).toBe(2026)
    expect(hydroYearOf(day(2026, 8, 31), 9)).toBe(2025)
  })
})

describe('hydroYearLabel', () => {
  it.each([
    [2025, 10, '2025-26'],
    [1999, 10, '1999-00'],
    [2026, 1, '2026'],
  ])('names %i (start month %i) as %s', (year, start, expected) => {
    expect(hydroYearLabel(year, start)).toBe(expected)
  })
})

describe('hydroYearPoints', () => {
  it('keeps the points of one hydrological year, sorted', () => {
    const points: HydroPoint[] = [
      [day(2026, 10, 1), 4],
      [day(2026, 2, 1), 2],
      [day(2025, 10, 1), 1],
      [day(2025, 9, 30), 0],
    ]
    expect(hydroYearPoints(points, 2025).map(([, value]) => value)).toEqual([1, 2])
  })
})

describe('shiftYears', () => {
  it('moves the points a year on, losing a leap day that does not exist', () => {
    const shifted = shiftYears([
      [day(2024, 2, 28), 1],
      [day(2024, 2, 29), 2],
      [new Date(2024, 2, 1, 8), 3],
    ])
    expect(shifted).toEqual([
      [day(2025, 2, 28), 1],
      [new Date(2025, 2, 1, 8), 3],
    ])
  })
})

describe('statisticsYears', () => {
  it('lists the counted years in order', () => {
    const history: HydroPoint[] = [
      [day(2026, 1, 1), 1],
      [day(2023, 11, 1), 1],
      [day(2024, 11, 1), null],
    ]
    expect(statisticsYears(history)).toEqual([2023, 2025])
    expect(statisticsYears(history, { exclude: [2025] })).toEqual([2023])
  })
})

describe('placeStatistics', () => {
  const stat = (month: number, date: number) => ({ month, day: date, min: 1, max: 2, mean: 1.5 })

  it('puts each day on the dates of the hydrological year', () => {
    const placed = placeStatistics([stat(3, 1), stat(10, 1)], 2025)
    expect(placed.map((s) => s.date)).toEqual([day(2025, 10, 1), day(2026, 3, 1)])
  })

  it('skips the leap day in a year without one', () => {
    expect(placeStatistics([stat(2, 29)], 2024)).toHaveLength(0)
    expect(placeStatistics([stat(2, 29)], 2023)[0]?.date).toEqual(day(2024, 2, 29))
  })
})

describe('dailyValuesByDay', () => {
  it('averages the readings of a day and skips missing values', () => {
    const days = dailyValuesByDay([
      [new Date(2024, 9, 1, 8), 1],
      [new Date(2024, 9, 1, 20), 5],
      [day(2024, 10, 2), null],
    ])
    expect(days).toEqual([{ month: 10, day: 1, values: [3] }])
  })

  it('groups the same day of each year in hydrological order', () => {
    const days = dailyValuesByDay([
      [day(2024, 9, 30), 1],
      [day(2023, 10, 1), 2],
      [day(2024, 10, 1), 4],
    ])
    expect(days).toEqual([
      { month: 10, day: 1, values: [2, 4] },
      { month: 9, day: 30, values: [1] },
    ])
  })
})
