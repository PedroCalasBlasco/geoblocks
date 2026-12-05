import { describe, expect, it } from 'vitest'
import {
  EARTH_RADIUS,
  boundsOf,
  circleArea,
  circlePerimeter,
  circleRing,
  destination,
  distance,
  lineLength,
  polygonArea,
  polygonPerimeter,
  rectangleRing,
} from './geodesy'

const MADRID = { lat: 40.4168, lng: -3.7038 }
const BARCELONA = { lat: 41.3874, lng: 2.1686 }

/** Un grado de meridiano (o de ecuador) en la esfera de radio medio. */
const ONE_DEGREE = (Math.PI * EARTH_RADIUS) / 180

describe('distance', () => {
  it('returns 0 for the same point', () => {
    expect(distance(MADRID, MADRID)).toBe(0)
  })

  it('measures one degree along the equator and along a meridian', () => {
    expect(distance({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(ONE_DEGREE, 6)
    expect(distance({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(ONE_DEGREE, 6)
  })

  it('matches the known Madrid–Barcelona great-circle distance (≈ 505 km)', () => {
    expect(distance(MADRID, BARCELONA) / 1000).toBeCloseTo(505, 0)
  })

  it('is symmetric', () => {
    expect(distance(MADRID, BARCELONA)).toBeCloseTo(distance(BARCELONA, MADRID), 9)
  })

  it('shrinks a degree of longitude with the cosine of the latitude', () => {
    const at60 = distance({ lat: 60, lng: 0 }, { lat: 60, lng: 1 })
    expect(at60).toBeCloseTo(ONE_DEGREE / 2, -1)
  })

  it('crosses the antimeridian by the short way', () => {
    expect(distance({ lat: 0, lng: 179.5 }, { lat: 0, lng: -179.5 })).toBeCloseTo(ONE_DEGREE, 6)
  })
})

describe('lineLength', () => {
  it.each([[[]], [[MADRID]]])('returns 0 with fewer than two points (%#)', (points) => {
    expect(lineLength(points)).toBe(0)
  })

  it('adds up every segment', () => {
    const points = [
      { lat: 0, lng: 0 },
      { lat: 0, lng: 1 },
      { lat: 0, lng: 3 },
    ]
    expect(lineLength(points)).toBeCloseTo(3 * ONE_DEGREE, 6)
  })
})

describe('polygonArea and polygonPerimeter', () => {
  // Cuadrado de 1° × 1° junto al ecuador: ≈ 12 364 km² en la esfera.
  const square = [
    { lat: 0, lng: 0 },
    { lat: 0, lng: 1 },
    { lat: 1, lng: 1 },
    { lat: 1, lng: 0 },
  ]

  it('measures a 1° square at the equator', () => {
    expect(polygonArea(square) / 1e6).toBeCloseTo(12_364, -1)
    expect(polygonPerimeter(square)).toBeCloseTo(4 * ONE_DEGREE, -2)
  })

  it('gives the same result for a closed ring and an open one', () => {
    const closed = [...square, square[0]!]
    expect(polygonArea(closed)).toBeCloseTo(polygonArea(square), 6)
    expect(polygonPerimeter(closed)).toBeCloseTo(polygonPerimeter(square), 6)
  })

  it('does not depend on the winding order', () => {
    expect(polygonArea([...square].reverse())).toBeCloseTo(polygonArea(square), 6)
  })

  it('returns 0 area with fewer than three vertices', () => {
    expect(polygonArea(square.slice(0, 2))).toBe(0)
    expect(polygonPerimeter(square.slice(0, 1))).toBe(0)
  })
})

describe('destination', () => {
  it('lands at the given distance and bearing', () => {
    const target = destination(MADRID, 10_000, 90)
    expect(distance(MADRID, target)).toBeCloseTo(10_000, 3)
    expect(target.lat).toBeCloseTo(MADRID.lat, 2)
    expect(target.lng).toBeGreaterThan(MADRID.lng)
  })

  it('goes north along the meridian with bearing 0', () => {
    const target = destination({ lat: 0, lng: 0 }, ONE_DEGREE, 0)
    expect(target.lat).toBeCloseTo(1, 9)
    expect(target.lng).toBeCloseTo(0, 9)
  })

  it('keeps the longitude within [-180, 180] across the antimeridian', () => {
    const target = destination({ lat: 0, lng: 179.9 }, ONE_DEGREE, 90)
    expect(target.lng).toBeCloseTo(-179.1, 6)
  })
})

describe('circleRing, circleArea and circlePerimeter', () => {
  it('builds a closed ring whose vertices are all at the radius', () => {
    const ring = circleRing(MADRID, 500, 16)
    expect(ring).toHaveLength(17)
    expect(ring.at(-1)).toEqual(ring[0])
    for (const vertex of ring) expect(distance(MADRID, vertex)).toBeCloseTo(500, 3)
  })

  it('matches π·r² and 2·π·r for small radii', () => {
    expect(circleArea(1000)).toBeCloseTo(Math.PI * 1000 ** 2, -1)
    expect(circlePerimeter(1000)).toBeCloseTo(2 * Math.PI * 1000, 2)
  })

  it('is close to the area of its polygon approximation', () => {
    const ring = circleRing(MADRID, 2000, 256)
    expect(polygonArea(ring) / circleArea(2000)).toBeCloseTo(1, 3)
  })
})

describe('rectangleRing', () => {
  it('orders the corners from the south-west whatever corners are given', () => {
    const ring = rectangleRing({ lat: 41, lng: -3 }, { lat: 40, lng: -4 })
    expect(ring).toEqual([
      { lat: 40, lng: -4 },
      { lat: 41, lng: -4 },
      { lat: 41, lng: -3 },
      { lat: 40, lng: -3 },
      { lat: 40, lng: -4 },
    ])
  })
})

describe('boundsOf', () => {
  it('returns null for no points', () => {
    expect(boundsOf([])).toBeNull()
  })

  it('wraps every point', () => {
    expect(boundsOf([MADRID, BARCELONA])).toEqual({
      north: BARCELONA.lat,
      south: MADRID.lat,
      east: BARCELONA.lng,
      west: MADRID.lng,
    })
  })
})
