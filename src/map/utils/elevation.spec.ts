import { describe, expect, it } from 'vitest'
import type { ElevationProfilePoint } from '@/map/types/ElevationProfileProps'
import {
  buildElevationGraphics,
  buildProfile,
  elevationDomain,
  elevationInUnits,
  nearestPointIndex,
  profileChartPaths,
  profileStats,
  sampleLine,
} from './elevation'
import { distance } from './geodesy'

const A = { lat: 40, lng: -4 }
const B = { lat: 40, lng: -3.9 }
const C = { lat: 40.1, lng: -3.9 }

function point(distanceM: number, elevation: number | null): ElevationProfilePoint {
  return { distance: distanceM, elevation, coordinates: [0, 0] }
}

describe('sampleLine', () => {
  it('spreads the points evenly along the line, with both ends', () => {
    const { coordinates, distances } = sampleLine([A, B, C], 5)
    const total = distance(A, B) + distance(B, C)
    expect(coordinates).toHaveLength(5)
    expect(coordinates[0]).toEqual(A)
    expect(coordinates[4]).toEqual(C)
    expect(distances[4]).toBeCloseTo(total)
    distances.forEach((at, index) => expect(at).toBeCloseTo((total * index) / 4))
  })

  it('places an intermediate point on its segment', () => {
    const { coordinates } = sampleLine([A, B], 3)
    expect(coordinates[1]?.lat).toBeCloseTo(40)
    expect(coordinates[1]?.lng).toBeCloseTo(-3.95)
  })

  it('asks for at least the two ends', () => {
    expect(sampleLine([A, B], 1).coordinates).toHaveLength(2)
  })

  it('keeps a line without length as it is', () => {
    expect(sampleLine([A], 10)).toEqual({ coordinates: [A], distances: [0] })
    expect(sampleLine([A, A], 10).coordinates).toHaveLength(2)
  })
})

describe('profileStats', () => {
  it('sums what goes up and what goes down, skipping missing heights', () => {
    const stats = profileStats([
      point(0, 100),
      point(10, 150),
      point(20, null),
      point(30, 120),
      point(40, 130),
    ])
    expect(stats).toEqual({ length: 40, min: 100, max: 150, gain: 60, loss: 30 })
  })

  it('has no heights when none came back', () => {
    expect(profileStats([point(0, null), point(5, null)])).toEqual({
      length: 5,
      min: null,
      max: null,
      gain: null,
      loss: null,
    })
  })

  it('is empty without points', () => {
    expect(profileStats([]).length).toBe(0)
  })
})

describe('buildProfile', () => {
  it('pairs each point with its height, as [lng, lat]', () => {
    const profile = buildProfile({ coordinates: [A, B], distances: [0, 8500] }, [700, 820])
    expect(profile.points).toEqual([
      { distance: 0, elevation: 700, coordinates: [-4, 40] },
      { distance: 8500, elevation: 820, coordinates: [-3.9, 40] },
    ])
    expect(profile.stats.gain).toBe(120)
  })

  it('turns missing or non finite heights into null', () => {
    const profile = buildProfile({ coordinates: [A, B, C], distances: [0, 1, 2] }, [
      Number.NaN,
      null,
    ])
    expect(profile.points.map((p) => p.elevation)).toEqual([null, null, null])
  })
})

describe('elevationDomain', () => {
  it('adds a tenth of the range above and below', () => {
    expect(elevationDomain(profileStats([point(0, 1000), point(1, 2000)]))).toEqual([900, 2100])
  })

  it('adds at least ten metres, so a flat line does not look like a mountain', () => {
    expect(elevationDomain(profileStats([point(0, 500), point(1, 500)]))).toEqual([490, 510])
  })

  it('is null without heights', () => {
    expect(elevationDomain(profileStats([point(0, null)]))).toBeNull()
  })
})

describe('profileChartPaths', () => {
  const profile = buildProfile({ coordinates: [A, B, C], distances: [0, 50, 100] }, [10, 30, 20])

  it('draws the line and the area in the box, with y growing downwards', () => {
    const { line, area } = profileChartPaths(profile, 100, 100)
    // Rango 10–30 con margen de 10 m: 0–40.
    expect(line).toBe('M0,75L50,25L100,50')
    expect(area).toBe('M0,100L0,75L50,25L100,50L100,100Z')
  })

  it('breaks the line where a height is missing', () => {
    const gappy = buildProfile({ coordinates: [A, B, C], distances: [0, 50, 100] }, [10, null, 20])
    expect(profileChartPaths(gappy, 100, 100).line.match(/M/g)).toHaveLength(2)
  })

  it('draws nothing without heights or length', () => {
    const empty = buildProfile({ coordinates: [A], distances: [0] }, [null])
    expect(profileChartPaths(empty, 100, 100)).toEqual({ line: '', area: '' })
  })
})

describe('nearestPointIndex', () => {
  const points = [point(0, 1), point(10, 1), point(20, 1)]

  it.each([
    [0, 0],
    [4, 0],
    [6, 1],
    [19, 2],
    [99, 2],
  ])('finds the point nearest to %s m', (at, expected) => {
    expect(nearestPointIndex(points, at)).toBe(expected)
  })

  it('is null without points', () => {
    expect(nearestPointIndex([], 3)).toBeNull()
  })
})

describe('elevationInUnits', () => {
  it('keeps metres or turns them into feet', () => {
    expect(elevationInUnits(100, 'metric')).toEqual({ value: 100, unit: 'm' })
    const feet = elevationInUnits(100, 'imperial')
    expect(feet.unit).toBe('ft')
    expect(feet.value).toBeCloseTo(328.084)
  })
})

describe('buildElevationGraphics', () => {
  const base = { vertices: [], cursor: null, line: null, active: null, color: '#123456' }

  it('paints the profile line and the marked point', () => {
    const graphics = buildElevationGraphics({
      ...base,
      line: [
        [-4, 40],
        [-3.9, 40],
      ],
      active: [-3.95, 40],
    })
    expect(graphics.map((g) => g.id)).toEqual(['line', 'active'])
    expect(graphics[1]?.style?.fillColor).toBe('#123456')
  })

  it('paints the line being drawn, its vertices and a dashed stretch to the cursor', () => {
    const graphics = buildElevationGraphics({ ...base, vertices: [A, B], cursor: C })
    expect(graphics.map((g) => g.id)).toEqual(['drawing', 'cursor', 'vertex-0', 'vertex-1'])
    expect(graphics[1]?.style?.dashed).toBe(true)
  })

  it('paints nothing without a line', () => {
    expect(buildElevationGraphics(base)).toEqual([])
  })
})
