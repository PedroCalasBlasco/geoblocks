import { describe, expect, it, vi } from 'vitest'
import {
  ARROW_BOX,
  ARROW_PATH,
  arrowImageId,
  arrowSvg,
  drawArrow,
  parseArrowImageId,
  placeAlongLine,
} from './lineArrow'

describe('arrowImageId / parseArrowImageId', () => {
  it.each(['#ff0000', 'rgba(1, 2, 3, 0.5)'])('round-trips the color %s', (color) => {
    expect(parseArrowImageId(arrowImageId(color))).toBe(color)
  })

  it.each(['gb-marker|circle', 'gb-line-arrow|', 'other'])('rejects %s', (id) => {
    expect(parseArrowImageId(id)).toBeNull()
  })
})

describe('drawArrow', () => {
  it('fills the arrow path with the color at the pixel ratio', () => {
    const context = { scale: vi.fn(), fill: vi.fn(), fillStyle: '' }
    const createPath = vi.fn((d: string) => ({ d }) as unknown as Path2D)
    drawArrow(context, '#123456', 2, createPath)
    expect(context.scale).toHaveBeenCalledWith(2, 2)
    expect(context.fillStyle).toBe('#123456')
    expect(createPath).toHaveBeenCalledWith(ARROW_PATH)
    expect(context.fill).toHaveBeenCalledWith({ d: ARROW_PATH })
  })
})

describe('arrowSvg', () => {
  it('draws the arrow at its size, rotated and colored', () => {
    const svg = arrowSvg('#abcdef', 12, 90)
    expect(svg).toContain('width="12" height="12"')
    expect(svg).toContain(`viewBox="0 0 ${ARROW_BOX} ${ARROW_BOX}"`)
    expect(svg).toContain('rotate(90deg)')
    expect(svg).toContain(`d="${ARROW_PATH}" fill="#abcdef"`)
  })

  it('escapes the color', () => {
    expect(arrowSvg('"><script>', 12, 0)).not.toContain('<script>')
  })
})

describe('placeAlongLine', () => {
  it('places one arrow every spacing, starting at half of it', () => {
    const placements = placeAlongLine(
      [
        { x: 0, y: 0 },
        { x: 250, y: 0 },
      ],
      100,
    )
    expect(placements.map((placement) => placement.x)).toEqual([50, 150, 250])
    expect(placements.every((placement) => placement.angle === 0)).toBe(true)
  })

  it('keeps counting across vertices and turns with each segment', () => {
    const placements = placeAlongLine(
      [
        { x: 0, y: 0 },
        { x: 60, y: 0 },
        { x: 60, y: 100 },
      ],
      80,
    )
    expect(placements).toEqual([
      { x: 40, y: 0, angle: 0 },
      { x: 60, y: 60, angle: 90 },
    ])
  })

  it('points backwards on a line drawn right to left', () => {
    const [placement] = placeAlongLine(
      [
        { x: 100, y: 0 },
        { x: 0, y: 0 },
      ],
      100,
    )
    expect(placement?.angle).toBe(180)
  })

  it('skips repeated vertices', () => {
    const placements = placeAlongLine(
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: -100 },
      ],
      100,
    )
    expect(placements).toEqual([{ x: 0, y: -50, angle: -90 }])
  })

  it.each([
    [
      'a line shorter than half the spacing',
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      100,
    ],
    ['a single vertex', [{ x: 0, y: 0 }], 100],
    [
      'a spacing of zero',
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      0,
    ],
  ])('returns nothing for %s', (_case, points, spacing) => {
    expect(placeAlongLine(points, spacing)).toEqual([])
  })
})
