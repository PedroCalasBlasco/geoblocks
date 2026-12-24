import { describe, expect, it } from 'vitest'
import { sparklineGeometry, sparklineTrend } from './sparkline'

const SIZE = { width: 104, height: 24, inset: 2 }

describe('sparklineGeometry', () => {
  it('spreads the values across the width and scales them to the height', () => {
    const { line } = sparklineGeometry([0, 10, 5], SIZE)
    // x: 2, 52, 102; y: el mínimo abajo (22), el máximo arriba (2).
    expect(line).toBe('M2 22L52 2L102 12')
  })

  it('breaks the line at missing values', () => {
    const { line } = sparklineGeometry([0, 10, null, 0, 10], SIZE)
    expect(line).toBe('M2 22L27 2M77 22L102 2')
  })

  it('closes an area under each segment of two or more points', () => {
    const { area } = sparklineGeometry([0, 10, null, 5], SIZE)
    expect(area).toBe('M2 22L35.33 2L35.33 22L2 22Z')
  })

  it('marks the last value, or nothing when it is missing', () => {
    expect(sparklineGeometry([0, 10], SIZE).last).toEqual({ x: 102, y: 2 })
    expect(sparklineGeometry([0, 10, null], SIZE).last).toBeNull()
  })

  it('uses a shared scale and clamps values outside it', () => {
    const { line } = sparklineGeometry([5, 20], { ...SIZE, min: 0, max: 10 })
    expect(line).toBe('M2 12L102 2')
  })

  it('draws a flat series through the middle', () => {
    expect(sparklineGeometry([4, 4, 4], SIZE).line).toBe('M2 12L52 12L102 12')
  })

  it.each([[[]], [[null, null]]])('draws nothing without values (%j)', (values) => {
    expect(sparklineGeometry(values, SIZE)).toEqual({ line: '', area: '', last: null })
  })

  it('puts a single value at the start', () => {
    expect(sparklineGeometry([7], SIZE)).toEqual({
      line: 'M2 12',
      area: '',
      last: { x: 2, y: 12 },
    })
  })
})

describe('sparklineTrend', () => {
  it.each([
    [[1, 2, 3], 'up'],
    [[3, 2, 1], 'down'],
    [[1, 9, 1], 'flat'],
    [[null, 1, 5, null], 'up'],
    [[100, 0, 101], 'flat'],
    [[100, 0, 103], 'up'],
    [[5], 'flat'],
    [[], 'flat'],
  ] as const)('%j goes %s', (values, trend) => {
    expect(sparklineTrend(values)).toBe(trend)
  })
})
