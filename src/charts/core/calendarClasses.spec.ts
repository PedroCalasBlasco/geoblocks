import { describe, expect, it } from 'vitest'
import { calendarThresholds, classOf, dailyValues, roundThreshold } from './calendarClasses'

const day = (d: number, h = 0) => new Date(2026, 0, d, h)

describe('dailyValues', () => {
  const values: [Date, number | null][] = [
    [day(2, 6), 4],
    [day(1, 1), 1],
    [day(1, 23), 3],
    [day(2, 12), null],
    [day(3, 5), null],
    [day(4, 1), Number.NaN],
  ]

  it.each([
    ['sum', [4, 4]],
    ['mean', [2, 4]],
    ['max', [3, 4]],
    ['min', [1, 4]],
  ] as const)('combines the values of each local day with %s', (aggregate, expected) => {
    const days = dailyValues(values, aggregate)
    expect(days.map(([, value]) => value)).toEqual(expected)
  })

  it('sorts the days, starts them at local midnight and skips days without valid values', () => {
    const days = dailyValues(values)
    expect(days.map(([date]) => date)).toEqual([day(1), day(2)])
  })

  it('sums by default and ignores invalid dates', () => {
    expect(
      dailyValues([
        [new Date(Number.NaN), 3],
        [day(5), 2],
      ]),
    ).toEqual([[day(5), 2]])
  })
})

describe('roundThreshold', () => {
  it.each([
    [3.6, 5],
    [3.4, 2],
    [13, 10],
    [0.07, 0.05],
    [1.4, 1],
    [1.6, 2],
    [7.6, 10],
    [0.18, 0.2],
    [240, 200],
  ])('rounds %f to %f', (value, expected) => {
    expect(roundThreshold(value)).toBe(expected)
  })
})

describe('calendarThresholds', () => {
  it('rounds the quantiles of the positive values', () => {
    const values = Array.from({ length: 101 }, (_, i) => i)
    expect(calendarThresholds(values)).toEqual([20, 50, 100])
  })

  it('ignores zeros, negatives and non-finite values and drops repeated thresholds', () => {
    expect(calendarThresholds([0, -3, Number.POSITIVE_INFINITY, 1, 1, 1, 1])).toEqual([1])
  })

  it('finds no threshold without positive values', () => {
    expect(calendarThresholds([0, 0, -1])).toEqual([])
    expect(calendarThresholds([])).toEqual([])
  })

  it('accepts another number of thresholds', () => {
    expect(calendarThresholds([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 1)).toEqual([5])
  })
})

describe('classOf', () => {
  it.each([
    [-5, 0],
    [0, 0],
    [4.9, 0],
    [5, 1],
    [12, 2],
  ])('puts %f in class %i', (value, expected) => {
    expect(classOf(value, [0, 5, 10])).toBe(expected)
  })
})
