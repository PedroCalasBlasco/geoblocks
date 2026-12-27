import { describe, expect, it } from 'vitest'
import {
  curveAt,
  fitRatingCurve,
  gaugingDeviation,
  ratingDischarge,
  ratingLevel,
  type RatingSegment,
} from './ratingCurve'

/** Q = 10·(h − 0,2)², para h ≥ 0,2. */
const single: RatingSegment[] = [{ a: 10, h0: 0.2, b: 2 }]
/** Dos tramos: el bajo hasta 1 m y el alto desde 1 m. */
const twoSegments: RatingSegment[] = [
  { a: 20, h0: 0.5, b: 1, from: 1 },
  { a: 10, h0: 0, b: 2, to: 1 },
]

describe('ratingDischarge', () => {
  it.each([
    [0.2, 0],
    [1.2, 10],
    [2.2, 40],
  ])('Q(%d m) = %d', (level, discharge) => {
    expect(ratingDischarge(single, level)).toBeCloseTo(discharge)
  })

  it('is 0 below h0', () => {
    expect(ratingDischarge(single, 0.1)).toBe(0)
  })

  it('takes the segment that contains the level, in any order', () => {
    expect(ratingDischarge(twoSegments, 0.5)).toBeCloseTo(2.5)
    expect(ratingDischarge(twoSegments, 1)).toBeCloseTo(10)
    expect(ratingDischarge(twoSegments, 2)).toBeCloseTo(30)
  })

  it('includes the top of a bounded curve and gives null outside every segment', () => {
    const bounded: RatingSegment[] = [{ a: 1, h0: 0, b: 1, from: 1, to: 2 }]
    expect(ratingDischarge(bounded, 2)).toBe(2)
    expect(ratingDischarge(bounded, 2.5)).toBeNull()
    expect(ratingDischarge(bounded, 0.5)).toBeNull()
    expect(ratingDischarge([], 1)).toBeNull()
  })
})

describe('ratingLevel', () => {
  it('inverts ratingDischarge', () => {
    for (const level of [0.4, 1, 1.7, 3]) {
      const discharge = ratingDischarge(twoSegments, level) ?? 0
      expect(ratingLevel(twoSegments, discharge)).toBeCloseTo(level)
    }
  })

  it('gives null for flows that are not positive or out of every segment', () => {
    expect(ratingLevel(single, 0)).toBeNull()
    expect(ratingLevel(single, -1)).toBeNull()
    expect(ratingLevel([{ a: 1, h0: 0, b: 1, to: 2 }], 5)).toBeNull()
  })
})

describe('gaugingDeviation', () => {
  it('is the % of the curve flow at the gauged level', () => {
    expect(gaugingDeviation({ level: 1.2, discharge: 11 }, single)).toBeCloseTo(10)
    expect(gaugingDeviation({ level: 1.2, discharge: 9 }, single)).toBeCloseTo(-10)
  })

  it('is null where the curve gives no flow', () => {
    expect(gaugingDeviation({ level: 0.1, discharge: 1 }, single)).toBeNull()
    expect(gaugingDeviation({ level: 5, discharge: 1 }, [{ a: 1, h0: 0, b: 1, to: 2 }])).toBeNull()
  })
})

describe('curveAt', () => {
  const old = { id: 'old', validTo: new Date(2020, 0, 1) }
  const current = { id: 'current', validFrom: new Date(2020, 0, 1) }

  it('finds the curve in force, with validFrom included and validTo excluded', () => {
    expect(curveAt([old, current], new Date(2019, 5, 1))?.id).toBe('old')
    expect(curveAt([old, current], new Date(2020, 0, 1))?.id).toBe('current')
  })

  it('gives undefined when none is in force', () => {
    const closed = { id: 'c', validFrom: new Date(2020, 0, 1), validTo: new Date(2021, 0, 1) }
    expect(curveAt([closed], new Date(2022, 0, 1))).toBeUndefined()
  })
})

describe('fitRatingCurve', () => {
  const truth: RatingSegment = { a: 15, h0: 0.3, b: 1.7 }
  const gaugings = [0.6, 0.8, 1.1, 1.5, 2, 2.8, 3.5].map((level) => ({
    level,
    discharge: ratingDischarge([truth], level) ?? 0,
  }))

  it('recovers a, h0 and b from exact gaugings', () => {
    const fit = fitRatingCurve(gaugings)
    expect(fit?.h0).toBeCloseTo(0.3, 2)
    expect(fit?.b).toBeCloseTo(1.7, 1)
    expect(fit?.a).toBeCloseTo(15, 0)
  })

  it('fits only a and b with a known h0', () => {
    const fit = fitRatingCurve(gaugings, { h0: 0.3 })
    expect(fit).toMatchObject({ h0: 0.3 })
    expect(fit?.b).toBeCloseTo(1.7, 6)
    expect(fit?.a).toBeCloseTo(15, 6)
  })

  it('keeps h0 below every gauging', () => {
    const noisy = gaugings.map((g, i) => ({ ...g, discharge: g.discharge * (i % 2 ? 1.05 : 0.95) }))
    const fit = fitRatingCurve(noisy)
    expect(fit?.h0).toBeLessThan(0.6)
  })

  it('gives null without two distinct valid levels or with h0 above a gauging', () => {
    expect(fitRatingCurve([])).toBeNull()
    expect(fitRatingCurve([{ level: 1, discharge: 3 }])).toBeNull()
    expect(
      fitRatingCurve([
        { level: 1, discharge: 3 },
        { level: 1, discharge: 4 },
      ]),
    ).toBeNull()
    expect(
      fitRatingCurve([
        { level: 1, discharge: 0 },
        { level: 2, discharge: 4 },
      ]),
    ).toBeNull()
    expect(fitRatingCurve(gaugings, { h0: 1 })).toBeNull()
  })
})
