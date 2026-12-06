import { describe, expect, it } from 'vitest'
import { boundsCorners, centerFromKey, footprintRing, minimapZoom, pointInPolygon } from './minimap'

describe('minimapZoom', () => {
  it.each([
    [12, 5, 0, 18, 7],
    [3, 5, 0, 18, 0],
    [22, 2, 0, 18, 18],
    [10.5, 4, 0, 18, 6.5],
  ])('main zoom %d minus %d within [%d, %d] is %d', (main, offset, min, max, expected) => {
    expect(minimapZoom(main, offset, min, max)).toBe(expected)
  })
})

describe('boundsCorners and footprintRing', () => {
  const bounds = { north: 41, south: 40, east: -3, west: -4 }

  it('gives the corners clockwise from the top left', () => {
    expect(boundsCorners(bounds)).toEqual([
      { lat: 41, lng: -4 },
      { lat: 41, lng: -3 },
      { lat: 40, lng: -3 },
      { lat: 40, lng: -4 },
    ])
  })

  it('closes the ring in GeoJSON order', () => {
    const ring = footprintRing(boundsCorners(bounds))
    expect(ring).toHaveLength(5)
    expect(ring[0]).toEqual([-4, 41])
    expect(ring.at(-1)).toEqual(ring[0])
  })

  it('gives an empty ring without corners', () => {
    expect(footprintRing([])).toEqual([])
  })
})

describe('pointInPolygon', () => {
  const square = [
    { x: 10, y: 10 },
    { x: 50, y: 10 },
    { x: 50, y: 40 },
    { x: 10, y: 40 },
  ]
  const diamond = [
    { x: 30, y: 0 },
    { x: 60, y: 30 },
    { x: 30, y: 60 },
    { x: 0, y: 30 },
  ]

  it.each([
    [{ x: 30, y: 25 }, true],
    [{ x: 5, y: 25 }, false],
    [{ x: 30, y: 45 }, false],
  ])('knows whether %o is inside a square', (point, expected) => {
    expect(pointInPolygon(point, square)).toBe(expected)
  })

  it('works with a turned footprint', () => {
    expect(pointInPolygon({ x: 30, y: 30 }, diamond)).toBe(true)
    expect(pointInPolygon({ x: 5, y: 5 }, diamond)).toBe(false)
  })

  it('is never inside an empty polygon', () => {
    expect(pointInPolygon({ x: 0, y: 0 }, [])).toBe(false)
  })
})

describe('centerFromKey', () => {
  const center = { lat: 40, lng: -3 }
  const bounds = { north: 41, south: 39, east: -1, west: -5 }

  it.each([
    ['ArrowUp', { lat: 41, lng: -3 }],
    ['ArrowDown', { lat: 39, lng: -3 }],
    ['ArrowLeft', { lat: 40, lng: -5 }],
    ['ArrowRight', { lat: 40, lng: -1 }],
  ])('moves half a view with %s', (key, expected) => {
    expect(centerFromKey(key, center, bounds)).toEqual(expected)
  })

  it('ignores other keys', () => {
    expect(centerFromKey('Enter', center, bounds)).toBeNull()
  })
})
