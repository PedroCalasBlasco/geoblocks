import { describe, expect, it } from 'vitest'
import type { VectorFieldGrid, VectorFieldRecord } from '@/map/types/layers'
import {
  decodeVectorFieldImage,
  fromMercator,
  parseVectorField,
  sampleVectorField,
  toMercator,
} from './vectorField'

/** 3 × 2 celdas sobre la península: u crece hacia el este y v hacia el sur. */
const GRID: VectorFieldGrid = {
  bbox: [-10, 36, 0, 44],
  width: 3,
  height: 2,
  u: [0, 2, 4, 0, 2, 4],
  v: [1, 1, 1, 3, 3, 3],
}

describe('parseVectorField', () => {
  it('reads the own grid format', () => {
    const field = parseVectorField(GRID)
    expect(field).toMatchObject({ west: -10, south: 36, east: 0, north: 44, width: 3, height: 2 })
    expect(field.isGlobal).toBe(false)
    expect(field.maxSpeed).toBeCloseTo(5)
  })

  it('reads the two records of grib2json', () => {
    const header = { nx: 3, ny: 2, lo1: -10, la1: 44, dx: 5, dy: 8 }
    const records: VectorFieldRecord[] = [
      { header: { ...header, parameterNumber: 3 }, data: GRID.v },
      { header: { ...header, parameterNumber: 2 }, data: GRID.u },
    ]
    const field = parseVectorField(records)
    expect(field).toMatchObject({ west: -10, south: 36, east: 0, north: 44 })
    expect(sampleVectorField(field, -5, 44)).toEqual([2, 1])
  })

  it('knows a grid that goes around the world', () => {
    const global = { ...GRID, bbox: [0, -80, 240, 80] as VectorFieldGrid['bbox'] }
    expect(parseVectorField(global).isGlobal).toBe(true)
  })

  it.each([
    ['another object', { foo: 1 }],
    ['a grid with the wrong size', { ...GRID, u: [1, 2] }],
    ['a grid of one row', { ...GRID, height: 1, u: [0, 1, 2], v: [0, 1, 2] }],
    ['an inverted bbox', { ...GRID, bbox: [0, 36, -10, 44] }],
    ['records without v', [{ header: { parameterNumber: 2 }, data: [] }]],
  ])('rejects %s', (_name, data) => {
    expect(() => parseVectorField(data)).toThrow()
  })
})

describe('sampleVectorField', () => {
  const field = parseVectorField(GRID)

  it.each([
    [-10, 44, [0, 1]],
    [0, 36, [4, 3]],
    [-5, 40, [2, 2]],
    [-7.5, 42, [1, 1.5]],
  ])('interpolates at (%s, %s)', (lng, lat, expected) => {
    const sample = sampleVectorField(field, lng, lat)
    expect(sample?.[0]).toBeCloseTo(expected[0]!)
    expect(sample?.[1]).toBeCloseTo(expected[1]!)
  })

  it('has no value outside the grid', () => {
    expect(sampleVectorField(field, -11, 40)).toBeNull()
    expect(sampleVectorField(field, -5, 45)).toBeNull()
  })

  it('has no value next to a cell without data', () => {
    const holed = parseVectorField({ ...GRID, u: [0, null, 4, 0, 2, 4] })
    expect(sampleVectorField(holed, -7, 43)).toBeNull()
    expect(sampleVectorField(holed, -1, 43)).toBeNull()
    expect(sampleVectorField(holed, -10, 36)).not.toBeNull()
  })

  it('wraps around the date line in a global grid', () => {
    const global = parseVectorField({
      bbox: [0, -60, 270, 60],
      width: 4,
      height: 2,
      u: [0, 1, 2, 4, 0, 1, 2, 4],
      v: [0, 0, 0, 0, 0, 0, 0, 0],
    })
    // Entre la última columna (270°, u = 4) y la primera (360° = 0°, u = 0).
    expect(sampleVectorField(global, 315, 0)?.[0]).toBeCloseTo(2)
    expect(sampleVectorField(global, -45, 0)?.[0]).toBeCloseTo(2)
  })
})

describe('decodeVectorFieldImage', () => {
  it('scales red to u and green to v, and leaves transparent pixels without data', () => {
    const pixels = [0, 255, 0, 255, 255, 0, 0, 255, 128, 128, 0, 0, 51, 204, 0, 255]
    const field = decodeVectorFieldImage(pixels, 2, 2, {
      bbox: [0, 0, 1, 1],
      u: [-10, 10],
      v: [-5, 5],
    })
    expect(Array.from(field.u.slice(0, 2))).toEqual([-10, 10])
    expect(Array.from(field.v.slice(0, 2))).toEqual([5, -5])
    expect(Number.isNaN(field.u[2])).toBe(true)
    expect(field.u[3]).toBeCloseTo(-6)
  })
})

describe('toMercator and fromMercator', () => {
  it.each([
    [0, 0, 0.5, 0.5],
    [-180, 0, 0, 0.5],
    [180, 0, 1, 0.5],
  ])('puts (%s, %s) at (%s, %s)', (lng, lat, x, y) => {
    const point = toMercator(lng, lat)
    expect(point.x).toBeCloseTo(x)
    expect(point.y).toBeCloseTo(y)
  })

  it('goes north as y goes down, clamped at the Mercator limit', () => {
    expect(toMercator(0, 40).y).toBeLessThan(0.5)
    expect(toMercator(0, 90).y).toBeCloseTo(0, 5)
  })

  it.each([
    [-3.7, 40.4],
    [139.7, 35.7],
    [-70, -33],
  ])('comes back to (%s, %s)', (lng, lat) => {
    const [backLng, backLat] = fromMercator(toMercator(lng, lat))
    expect(backLng).toBeCloseTo(lng, 9)
    expect(backLat).toBeCloseTo(lat, 9)
  })
})
