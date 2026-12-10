import { describe, expect, it } from 'vitest'
import { classify, numericValues } from './classify'

describe('classify', () => {
  describe('quantile', () => {
    it('puts the same number of values in each class', () => {
      expect(classify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'quantile', 5)).toEqual([3, 5, 7, 9])
    })

    it('ignores the input order', () => {
      expect(classify([10, 1, 9, 2, 8, 3, 7, 4, 6, 5], 'quantile', 5)).toEqual([3, 5, 7, 9])
    })

    it('drops repeated thresholds instead of leaving empty classes', () => {
      expect(classify([1, 1, 1, 1, 1, 1, 2, 3], 'quantile', 4)).toEqual([2])
    })
  })

  describe('equal', () => {
    it('splits the range into intervals of the same width', () => {
      expect(classify([0, 3, 100], 'equal', 4)).toEqual([25, 50, 75])
    })
  })

  describe('jenks', () => {
    it('keeps natural groups together', () => {
      expect(classify([1, 2, 3, 4, 10, 11, 12, 30], 'jenks', 3)).toEqual([10, 30])
    })

    it('finds the gap between two clusters', () => {
      expect(classify([5, 6, 7, 50, 51, 52, 53], 'jenks', 2)).toEqual([50])
    })

    it('handles more values than its sample size', () => {
      const values = [
        ...Array.from({ length: 1500 }, (_, index) => index / 1500),
        ...Array.from({ length: 1500 }, (_, index) => 100 + index / 1500),
      ]
      const [threshold] = classify(values, 'jenks', 2)
      expect(threshold).toBeGreaterThanOrEqual(100)
      expect(threshold).toBeLessThan(100.01)
    })

    it('returns at most one threshold per distinct value', () => {
      expect(classify([1, 2, 3], 'jenks', 5)).toEqual([2, 3])
    })
  })

  it.each(['quantile', 'equal', 'jenks'] as const)(
    '%s returns increasing thresholds above the minimum',
    (method) => {
      const values = [3, 8, 1, 21, 13, 2, 5, 34, 1, 55]
      const breaks = classify(values, method, 4)
      expect(breaks.length).toBeGreaterThan(0)
      expect(breaks.length).toBeLessThanOrEqual(3)
      expect([...breaks].sort((a, b) => a - b)).toEqual(breaks)
      expect(breaks.every((threshold) => threshold > 1 && threshold <= 55)).toBe(true)
    },
  )

  it.each([
    ['no values', [], 5],
    ['a single distinct value', [4, 4, 4], 3],
    ['one class', [1, 2, 3], 1],
  ])('returns no thresholds with %s', (_, values, classes) => {
    expect(classify(values, 'quantile', classes)).toEqual([])
  })

  it('ignores values that are not finite numbers', () => {
    expect(classify([1, Number.NaN, 2, Infinity, 3, 4], 'equal', 3)).toEqual([2, 3])
  })
})

describe('numericValues', () => {
  it('reads numbers and numeric text, skipping the rest', () => {
    const features = [
      { properties: { flow: 4 } },
      { properties: { flow: '12.5' } },
      { properties: { flow: 'n/a' } },
      { properties: { flow: '' } },
      { properties: {} },
      { properties: null },
    ]
    expect(numericValues(features, 'flow')).toEqual([4, 12.5])
  })
})
