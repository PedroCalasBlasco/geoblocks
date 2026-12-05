import { describe, expect, it } from 'vitest'
import { buildMeasureGraphics, measureQuantities, measureShape } from './measure'
import { circleArea, distance } from './geodesy'
import type { LatLng } from '@/map/types/map'

const A: LatLng = { lat: 40, lng: -4 }
const B: LatLng = { lat: 40, lng: -3.9 }
const C: LatLng = { lat: 40.1, lng: -3.9 }

describe('measureShape', () => {
  it.each([
    ['line', 1],
    ['polygon', 2],
    ['rectangle', 1],
    ['circle', 1],
  ] as const)('returns null for a %s with %i point(s)', (tool, count) => {
    expect(measureShape(tool, [A, B, C].slice(0, count))).toBeNull()
  })

  it('measures a line along the sphere', () => {
    const result = measureShape('line', [A, B, C])
    expect(result?.geometry).toEqual({
      type: 'LineString',
      coordinates: [
        [-4, 40],
        [-3.9, 40],
        [-3.9, 40.1],
      ],
    })
    expect(result?.length).toBeCloseTo(distance(A, B) + distance(B, C), 6)
    expect(result?.area).toBeUndefined()
  })

  it('closes the polygon ring and measures perimeter and area', () => {
    const result = measureShape('polygon', [A, B, C])
    expect(result?.geometry.type).toBe('Polygon')
    const ring = result?.geometry.coordinates[0] as [number, number][]
    expect(ring.at(0)).toEqual(ring.at(-1))
    expect(result?.perimeter).toBeCloseTo(distance(A, B) + distance(B, C) + distance(C, A), 6)
    // Triángulo rectángulo de ~8,5 km × 11,1 km: la mitad del rectángulo.
    expect(result?.area).toBeCloseTo((measureShape('rectangle', [A, C])?.area ?? 0) / 2, -5)
  })

  it('measures a rectangle from two opposite corners, in any order', () => {
    const forward = measureShape('rectangle', [A, C])
    const backward = measureShape('rectangle', [C, A])
    expect(forward?.area).toBeCloseTo(backward?.area ?? 0, 6)
    expect(forward?.area).toBeGreaterThan(9.4e7)
    expect(forward?.area).toBeLessThan(9.6e7)
  })

  it('measures a circle from its centre and a point on the edge', () => {
    const result = measureShape('circle', [A, B])
    const radius = distance(A, B)
    expect(result?.radius).toBeCloseTo(radius, 6)
    expect(result?.center).toEqual(A)
    expect(result?.area).toBeCloseTo(circleArea(radius), 6)
    expect(result?.perimeter).toBeCloseTo(2 * Math.PI * radius, -1)
  })
})

describe('buildMeasureGraphics', () => {
  const base = { completed: [], tool: null, vertices: [], cursor: null, color: '#f00' }

  it('draws nothing without measures', () => {
    expect(buildMeasureGraphics(base)).toEqual([])
  })

  it('draws completed measures solid', () => {
    const done = measureShape('line', [A, B])
    const graphics = buildMeasureGraphics({ ...base, completed: done ? [done] : [] })
    expect(graphics).toEqual([
      { id: 'done-0', geometry: done?.geometry, style: { color: '#f00', fillOpacity: 0.15 } },
    ])
  })

  it('draws the shape in progress dashed up to the cursor, with its vertices', () => {
    const graphics = buildMeasureGraphics({ ...base, tool: 'line', vertices: [A], cursor: B })
    expect(graphics.map((g) => g.id)).toEqual(['preview', 'vertex-0'])
    expect(graphics[0]?.style?.dashed).toBe(true)
    expect(graphics[0]?.geometry.coordinates).toEqual([
      [-4, 40],
      [-3.9, 40],
    ])
  })

  it('shows the open path of a polygon that is not a shape yet', () => {
    const graphics = buildMeasureGraphics({ ...base, tool: 'polygon', vertices: [A], cursor: B })
    expect(graphics[0]?.geometry.type).toBe('LineString')
  })

  it('shows only the vertex when the cursor is off the map', () => {
    const graphics = buildMeasureGraphics({ ...base, tool: 'circle', vertices: [A] })
    expect(graphics.map((g) => g.id)).toEqual(['vertex-0'])
  })
})

describe('measureQuantities', () => {
  it('lists the quantities each tool has, radius before perimeter and area', () => {
    const line = measureShape('line', [A, B])
    const circle = measureShape('circle', [A, B])
    expect(line && measureQuantities(line).map((q) => q.quantity)).toEqual(['length'])
    expect(circle && measureQuantities(circle).map((q) => q.quantity)).toEqual([
      'radius',
      'perimeter',
      'area',
    ])
  })
})
