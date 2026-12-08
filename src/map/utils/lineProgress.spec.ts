import { describe, expect, it } from 'vitest'
import { splitByProgress } from './lineProgress'

describe('splitByProgress', () => {
  it('splits a straight line into pieces of the same length', () => {
    const pieces = splitByProgress(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      4,
    )
    expect(pieces.map((piece) => piece.points.map((point) => point.x))).toEqual([
      [0, 25],
      [25, 50],
      [50, 75],
      [75, 100],
    ])
    expect(pieces.map((piece) => piece.progress)).toEqual([0.125, 0.375, 0.625, 0.875])
  })

  it('keeps the inner vertices inside their piece', () => {
    const pieces = splitByProgress(
      [
        { x: 0, y: 0 },
        { x: 30, y: 0 },
        { x: 30, y: 70 },
      ],
      2,
    )
    expect(pieces.map((piece) => piece.points)).toEqual([
      [
        { x: 0, y: 0 },
        { x: 30, y: 0 },
        { x: 30, y: 20 },
      ],
      [
        { x: 30, y: 20 },
        { x: 30, y: 70 },
      ],
    ])
  })

  it('measures progress by length, not by vertex count', () => {
    const pieces = splitByProgress(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 20, y: 0 },
        { x: 100, y: 0 },
      ],
      2,
    )
    expect(pieces[0]?.points.at(-1)).toEqual({ x: 50, y: 0 })
  })

  it('ends exactly on the last vertex', () => {
    const pieces = splitByProgress(
      [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 3, y: 0 },
      ],
      3,
    )
    expect(pieces.at(-1)?.points.at(-1)).toEqual({ x: 3, y: 0 })
    // Cada trozo empieza donde acaba el anterior.
    for (let index = 1; index < pieces.length; index++) {
      expect(pieces[index]?.points[0]).toEqual(pieces[index - 1]?.points.at(-1))
    }
  })

  it('returns a single piece with a count below one', () => {
    const pieces = splitByProgress(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      0,
    )
    expect(pieces).toHaveLength(1)
    expect(pieces[0]?.progress).toBe(0.5)
  })

  it.each([
    ['a single vertex', [{ x: 1, y: 1 }]],
    [
      'repeated vertices',
      [
        { x: 1, y: 1 },
        { x: 1, y: 1 },
      ],
    ],
  ])('returns nothing for %s', (_case, points) => {
    expect(splitByProgress(points, 4)).toEqual([])
  })
})
