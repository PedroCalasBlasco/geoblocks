import { describe, expect, it } from 'vitest'
import {
  LABEL_PADDING,
  lineLabelAnchor,
  placeLabels,
  pointLabelBox,
  poleOfInaccessibility,
  rotatedLabelBox,
  type PixelPoint,
} from './labelPlacement'

describe('lineLabelAnchor', () => {
  it('places the label halfway along the line, not at its middle vertex', () => {
    const anchor = lineLabelAnchor([
      [0, 0],
      [10, 0],
      [10, 30],
    ])
    expect(anchor?.point).toEqual([10, 10])
    expect(anchor?.angle).toBe(90)
  })

  it.each([
    [[10, 0], 0],
    [[-10, 0], 0],
    [[10, 10], 45],
    [[-10, -10], 45],
    [[-10, 10], -45],
  ] as [PixelPoint, number][])('keeps the text upright for a segment towards %j', (end, angle) => {
    expect(lineLabelAnchor([[0, 0], end])?.angle).toBeCloseTo(angle, 5)
  })

  it('returns null for a line without length', () => {
    expect(lineLabelAnchor([[3, 3]])).toBeNull()
    expect(
      lineLabelAnchor([
        [3, 3],
        [3, 3],
      ]),
    ).toBeNull()
  })
})

describe('poleOfInaccessibility', () => {
  const square: PixelPoint[] = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
    [0, 0],
  ]

  it('finds the centre of a square', () => {
    const [x, y] = poleOfInaccessibility([square], 0.5) ?? [NaN, NaN]
    expect(x).toBeCloseTo(50, 0)
    expect(y).toBeCloseTo(50, 0)
  })

  it('stays inside an L shape, where the centroid falls outside', () => {
    const shape: PixelPoint[] = [
      [0, 0],
      [100, 0],
      [100, 20],
      [20, 20],
      [20, 100],
      [0, 100],
      [0, 0],
    ]
    const [x, y] = poleOfInaccessibility([shape], 0.5) ?? [NaN, NaN]
    expect(x <= 20 || y <= 20).toBe(true)
  })

  it('moves away from a hole', () => {
    const hole: PixelPoint[] = [
      [30, 30],
      [70, 30],
      [70, 70],
      [30, 70],
      [30, 30],
    ]
    const [x, y] = poleOfInaccessibility([square, hole], 0.5) ?? [NaN, NaN]
    const isInHole = x > 30 && x < 70 && y > 30 && y < 70
    expect(isInHole).toBe(false)
  })

  it('returns null for a polygon without area', () => {
    expect(
      poleOfInaccessibility([
        [
          [0, 0],
          [10, 0],
          [20, 0],
          [0, 0],
        ],
      ]),
    ).toBeNull()
    expect(poleOfInaccessibility([])).toBeNull()
  })
})

describe('pointLabelBox', () => {
  const size = { width: 40, height: 10 }

  it.each([
    ['center', { x: -20, y: -5 }],
    ['bottom', { x: -20, y: 6 }],
    ['top', { x: -20, y: -16 }],
    ['left', { x: -46, y: -5 }],
    ['right', { x: 6, y: -5 }],
  ] as const)('puts a %s label beside the point, at the offset', (position, corner) => {
    expect(pointLabelBox([0, 0], size, position, 6)).toEqual({ ...corner, ...size })
  })
})

describe('rotatedLabelBox', () => {
  it('keeps the box of an unrotated text and swaps it at 90°', () => {
    const size = { width: 40, height: 10 }
    expect(rotatedLabelBox([0, 0], size, 0)).toEqual({ x: -20, y: -5, width: 40, height: 10 })
    const turned = rotatedLabelBox([0, 0], size, 90)
    expect(turned.width).toBeCloseTo(10, 5)
    expect(turned.height).toBeCloseTo(40, 5)
  })
})

describe('placeLabels', () => {
  const box = (x: number) => ({ x, y: 0, width: 10, height: 10 })

  it('hides the labels that collide with one already placed, in order', () => {
    const candidates = [box(0), box(5), box(30)].map((b) => ({ box: b, allowOverlap: false }))
    expect(placeLabels(candidates)).toEqual([true, false, true])
  })

  it('keeps a padding between labels', () => {
    const gap = LABEL_PADDING * 2
    const touching = [box(0), box(10 + gap - 1)].map((b) => ({ box: b, allowOverlap: false }))
    const apart = [box(0), box(10 + gap)].map((b) => ({ box: b, allowOverlap: false }))
    expect(placeLabels(touching)).toEqual([true, false])
    expect(placeLabels(apart)).toEqual([true, true])
  })

  it('always places labels with allowOverlap, without pushing others away', () => {
    const candidates = [
      { box: box(0), allowOverlap: true },
      { box: box(2), allowOverlap: false },
      { box: box(4), allowOverlap: true },
    ]
    expect(placeLabels(candidates)).toEqual([true, true, true])
  })
})
