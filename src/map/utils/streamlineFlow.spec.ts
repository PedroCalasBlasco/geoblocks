import { describe, expect, it } from 'vitest'
import {
  FLOW_ALPHA_STEPS,
  FLOW_PERIOD,
  FLOW_TAIL,
  gustAlpha,
  lineOffset,
  travelTimes,
} from './streamlineFlow'

describe('travelTimes', () => {
  it('counts the distance where the field is at its maximum', () => {
    const line = [
      { x: 0, y: 0, value: 10 },
      { x: 3, y: 4, value: 10 },
      { x: 6, y: 8, value: 10 },
    ]
    expect(travelTimes(line, 10)).toEqual([0, 5, 10])
  })

  it('takes longer where the field is weaker, and does not stop in a calm', () => {
    const line = [
      { x: 0, y: 0, value: 5 },
      { x: 10, y: 0, value: 5 },
      { x: 20, y: 0, value: 0 },
    ]
    const [start, half, calm] = travelTimes(line, 10)
    expect(start).toBe(0)
    expect(half).toBeCloseTo(20)
    expect(calm).toBeCloseTo(20 + 10 / 0.15)
  })

  it('handles an empty line and a field without speed', () => {
    expect(travelTimes([], 10)).toEqual([])
    const line = [
      { x: 0, y: 0, value: 0 },
      { x: 2, y: 0, value: 0 },
    ]
    expect(travelTimes(line, 0)).toEqual([0, 2])
  })
})

describe('lineOffset', () => {
  it('spreads consecutive lines inside one period', () => {
    const offsets = [0, 1, 2, 3, 4, 5].map(lineOffset)
    for (const offset of offsets) {
      expect(offset).toBeGreaterThanOrEqual(0)
      expect(offset).toBeLessThan(FLOW_PERIOD)
    }
    expect(new Set(offsets).size).toBe(offsets.length)
  })
})

describe('gustAlpha', () => {
  it('is full at the head and fades along the tail', () => {
    expect(gustAlpha(100, 100)).toBe(1)
    expect(gustAlpha(100 - FLOW_TAIL / 2, 100)).toBe(0.5)
    expect(gustAlpha(100 - FLOW_TAIL, 100)).toBe(0)
  })

  it('is 0 ahead of the head and past the tail', () => {
    expect(gustAlpha(101, 100)).toBe(0)
    expect(gustAlpha(100 - FLOW_TAIL - 1, 100)).toBe(0)
  })

  it('repeats every period', () => {
    expect(gustAlpha(80, 100 + FLOW_PERIOD)).toBe(gustAlpha(80, 100))
    expect(gustAlpha(80 - 3 * FLOW_PERIOD, 100)).toBe(gustAlpha(80, 100))
  })

  it.each([0, 7, 19.5, 33, 51, 69])('comes in steps of 1/8 (%s px behind the head)', (behind) => {
    const alpha = gustAlpha(100 - behind, 100)
    expect(alpha * FLOW_ALPHA_STEPS).toBeCloseTo(Math.round(alpha * FLOW_ALPHA_STEPS))
  })
})
