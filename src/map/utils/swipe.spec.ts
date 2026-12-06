import { describe, expect, it } from 'vitest'
import {
  SWIPE_PAGE_STEP,
  SWIPE_STEP,
  clampPosition,
  positionFromKey,
  positionFromPointer,
  swipeRects,
} from './swipe'

const SIZE = { width: 400, height: 200 }
const BOX = { left: 100, top: 50, width: 400, height: 200 }

describe('clampPosition', () => {
  it.each([
    [-0.2, 0],
    [0, 0],
    [0.4, 0.4],
    [1, 1],
    [1.5, 1],
    [Number.NaN, 0.5],
  ])('turns %s into %s', (value, expected) => {
    expect(clampPosition(value)).toBe(expected)
  })
})

describe('swipeRects', () => {
  it('splits the map left and right with a vertical bar', () => {
    expect(swipeRects(SIZE, 0.25, 'vertical')).toEqual({
      left: { x: 0, y: 0, width: 100, height: 200 },
      right: { x: 100, y: 0, width: 300, height: 200 },
    })
  })

  it('splits the map top and bottom with a horizontal bar', () => {
    expect(swipeRects(SIZE, 0.25, 'horizontal')).toEqual({
      left: { x: 0, y: 0, width: 400, height: 50 },
      right: { x: 0, y: 50, width: 400, height: 150 },
    })
  })

  it('leaves one side empty at the edges', () => {
    expect(swipeRects(SIZE, 0, 'vertical').left.width).toBe(0)
    expect(swipeRects(SIZE, 1, 'vertical').right.width).toBe(0)
  })

  it.each([0, 0.3, 0.5, 1])('covers the whole map between both sides at %s', (position) => {
    const { left, right } = swipeRects(SIZE, position, 'vertical')
    expect(left.width + right.width).toBe(SIZE.width)
    expect(right.x).toBe(left.width)
  })

  it('clamps positions outside 0..1', () => {
    expect(swipeRects(SIZE, 2, 'vertical').left.width).toBe(400)
  })
})

describe('positionFromPointer', () => {
  it('reads the pointer along the axis of the bar', () => {
    expect(positionFromPointer(BOX, { clientX: 200, clientY: 0 }, 'vertical')).toBe(0.25)
    expect(positionFromPointer(BOX, { clientX: 0, clientY: 100 }, 'horizontal')).toBe(0.25)
  })

  it('clamps a pointer outside the map', () => {
    expect(positionFromPointer(BOX, { clientX: 0, clientY: 0 }, 'vertical')).toBe(0)
    expect(positionFromPointer(BOX, { clientX: 900, clientY: 0 }, 'vertical')).toBe(1)
  })

  it('falls back to the middle when the map has no size', () => {
    expect(
      positionFromPointer({ ...BOX, width: 0 }, { clientX: 200, clientY: 0 }, 'vertical'),
    ).toBe(0.5)
  })
})

describe('positionFromKey', () => {
  it('moves the bar towards the arrow on its axis', () => {
    expect(positionFromKey('ArrowLeft', 0.5, 'vertical')).toBe(0.5 - SWIPE_STEP)
    expect(positionFromKey('ArrowRight', 0.5, 'vertical')).toBe(0.5 + SWIPE_STEP)
    expect(positionFromKey('ArrowUp', 0.5, 'horizontal')).toBe(0.5 - SWIPE_STEP)
    expect(positionFromKey('ArrowDown', 0.5, 'horizontal')).toBe(0.5 + SWIPE_STEP)
  })

  it('raises the value with the up arrow on a vertical bar, as a slider does', () => {
    expect(positionFromKey('ArrowUp', 0.5, 'vertical')).toBe(0.5 + SWIPE_STEP)
    expect(positionFromKey('ArrowDown', 0.5, 'vertical')).toBe(0.5 - SWIPE_STEP)
  })

  it('jumps with Page Up, Page Down, Home and End', () => {
    expect(positionFromKey('PageDown', 0.5, 'vertical')).toBe(0.5 + SWIPE_PAGE_STEP)
    expect(positionFromKey('PageUp', 0.5, 'vertical')).toBe(0.5 - SWIPE_PAGE_STEP)
    expect(positionFromKey('Home', 0.5, 'vertical')).toBe(0)
    expect(positionFromKey('End', 0.5, 'vertical')).toBe(1)
  })

  it('stays inside 0..1 and rounds away floating point leftovers', () => {
    expect(positionFromKey('ArrowLeft', 0.02, 'vertical')).toBe(0)
    expect(positionFromKey('ArrowRight', 0.25, 'vertical')).toBe(0.3)
  })

  it('ignores other keys', () => {
    expect(positionFromKey('Enter', 0.5, 'vertical')).toBeNull()
  })
})
