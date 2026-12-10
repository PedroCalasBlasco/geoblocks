import { describe, expect, it } from 'vitest'
import { anchoredGrid, arrowLength, barbParts, MIN_ARROW_SPEED, toKnots } from './fieldSymbols'
import type { ParticleView } from './particles'

/** Una vista de `width` × `height` px en un mundo de 1024 px (zoom 2), desde (x, y) del mundo. */
function viewAt(x: number, y: number, width = 100, height = 60): ParticleView {
  const world = 1024
  return {
    x0: x / world,
    y0: y / world,
    x1: (x + width) / world,
    y1: (y + height) / world,
    width,
    height,
  }
}

describe('anchoredGrid', () => {
  it('puts the centers half a cell from the multiples of the spacing', () => {
    const points = anchoredGrid(viewAt(0, 0), 20)
    expect(points.slice(0, 3)).toEqual([
      [10, 10],
      [30, 10],
      [50, 10],
    ])
    expect(points).toHaveLength(5 * 3)
  })

  it('keeps the symbols on the same place of the world when the view moves', () => {
    const before = anchoredGrid(viewAt(0, 0), 20)
    // Siete píxeles a la derecha: los mismos centros, siete píxeles más a la izquierda en pantalla.
    const after = anchoredGrid(viewAt(7, 0), 20)
    expect(after[0]).toEqual([3, 10])
    expect(after[1]).toEqual([23, 10])
    expect(before[1]).toEqual([30, 10])
  })

  it('brings in the next center when the first one leaves the view', () => {
    const points = anchoredGrid(viewAt(15, 0), 20)
    expect(points[0]).toEqual([15, 10])
  })
})

describe('toKnots', () => {
  it.each([
    [10, 'm/s', 19.438],
    [10, 'kt', 10],
    [100, 'km/h', 53.996],
  ] as const)('%d %s are %d knots', (speed, units, knots) => {
    expect(toKnots(speed, units)).toBeCloseTo(knots, 2)
  })
})

describe('barbParts', () => {
  it.each([
    [0, { isCalm: true, pennants: 0, barbs: 0, hasHalf: false }],
    [2.4, { isCalm: true, pennants: 0, barbs: 0, hasHalf: false }],
    [3, { isCalm: false, pennants: 0, barbs: 0, hasHalf: true }],
    [10, { isCalm: false, pennants: 0, barbs: 1, hasHalf: false }],
    [27, { isCalm: false, pennants: 0, barbs: 2, hasHalf: true }],
    [50, { isCalm: false, pennants: 1, barbs: 0, hasHalf: false }],
    [73, { isCalm: false, pennants: 1, barbs: 2, hasHalf: true }],
    [104, { isCalm: false, pennants: 2, barbs: 0, hasHalf: true }],
  ])('%d knots are drawn as %o', (knots, parts) => {
    expect(barbParts(knots)).toEqual(parts)
  })
})

describe('arrowLength', () => {
  it('grows with the speed from 35 % to 95 % of the spacing', () => {
    expect(arrowLength(10, 10, 40, 'speed')).toBeCloseTo(38)
    expect(arrowLength(5, 10, 40, 'speed')).toBeCloseTo(26)
  })

  it('hides the arrows slower than a fraction of the top speed', () => {
    expect(arrowLength(MIN_ARROW_SPEED * 10 - 0.01, 10, 40, 'speed')).toBeNull()
    expect(arrowLength(MIN_ARROW_SPEED * 10, 10, 40, 'speed')).not.toBeNull()
  })

  it('keeps a fixed length for every arrow with some speed', () => {
    expect(arrowLength(0.01, 10, 40, 12)).toBe(12)
    expect(arrowLength(0, 10, 40, 12)).toBeNull()
  })
})
