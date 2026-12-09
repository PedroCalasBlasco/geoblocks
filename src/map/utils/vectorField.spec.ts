import { describe, expect, it } from 'vitest'
import type { VectorFieldGrid, VectorFieldRecord } from '@/map/types/layers'
import {
  decodeVectorFieldImage,
  fromMercator,
  hasFieldBand,
  parseVectorField,
  sampleFieldBand,
  sampleVectorField,
  toMercator,
  vectorFieldSettings,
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
      { header: { ...header, parameterNumber: 3 }, data: GRID.v ?? [] },
      { header: { ...header, parameterNumber: 2 }, data: GRID.u ?? [] },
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

describe('bands, direction and threshold', () => {
  /** Oleaje del oeste (270°, «de dónde viene») con la altura creciendo hacia el este. */
  const WAVES: VectorFieldGrid = {
    bbox: [-10, 36, 0, 44],
    width: 3,
    height: 2,
    values: { dir: [270, 270, 270, 270, 270, 270], hs: [1, 2, 3, 1, 2, null] },
  }

  it('keeps the bands and their ranges, with speed from 0 to the top speed', () => {
    const field = parseVectorField({ ...GRID, values: { hs: [1, 2, 3, 4, 5, 6] } })
    expect(field.ranges).toEqual({ hs: [1, 6], speed: [0, field.maxSpeed] })
    expect(hasFieldBand(field, 'hs')).toBe(true)
    expect(hasFieldBand(field, 'speed')).toBe(true)
    expect(hasFieldBand(field, 'tp')).toBe(false)
  })

  it('builds u and v from a band of degrees and a magnitude', () => {
    const field = parseVectorField(WAVES, {
      direction: { band: 'dir', convention: 'from', magnitude: 'hs' },
    })
    // Del oeste, hacia el este: u positivo y v nulo, del tamaño de la altura.
    const [u, v] = sampleVectorField(field, -5, 44) ?? [NaN, NaN]
    expect(u).toBeCloseTo(2)
    expect(v).toBeCloseTo(0)
    expect(sampleVectorField(field, 0, 36)).toBeNull()
  })

  it('rejects a grid without u and v unless the direction comes from a band', () => {
    expect(() => parseVectorField(WAVES)).toThrow('`direction`')
  })

  it('builds u and v as the gradient of a band, towards its lower values', () => {
    // El nivel baja hacia el este: el agua va hacia el este.
    const head = parseVectorField(
      { ...WAVES, values: { head: [30, 20, 10, 30, 20, 10] } },
      { gradient: { band: 'head', scale: 1000 } },
    )
    const [u, v] = sampleVectorField(head, -5, 40) ?? [NaN, NaN]
    expect(u).toBeGreaterThan(0)
    expect(v).toBeCloseTo(0)
    expect(head.maxSpeed).toBeGreaterThan(0)
  })

  it('takes the reading settings from the options of the layer', () => {
    const direction = { band: 'dir', convention: 'from' } as const
    expect(
      vectorFieldSettings({
        direction,
        gradient: { band: 'h' },
        mask: { threshold: { band: 'd', min: 1 } },
      }),
    ).toEqual({ direction, gradient: { band: 'h' }, threshold: { band: 'd', min: 1 } })
  })

  it('refuses a direction and a gradient at once', () => {
    expect(() =>
      parseVectorField(WAVES, {
        direction: { band: 'dir', convention: 'from' },
        gradient: { band: 'hs' },
      }),
    ).toThrow('no de las dos')
  })

  it('takes a grid with only values as a grid, not as an unknown format', () => {
    expect(() => parseVectorField(WAVES)).not.toThrow('grib2json')
  })

  it('leaves the cells that fail the threshold without data', () => {
    const field = parseVectorField(
      { ...GRID, values: { depth: [0, 0.5, 1, 0, 0.5, 1] } },
      { threshold: { band: 'depth', min: 0.05 } },
    )
    expect(Number.isNaN(field.u[0])).toBe(true)
    expect(field.u[1]).toBe(2)
    expect(field.maxSpeed).toBeCloseTo(5)
  })
})

describe('sampleFieldBand', () => {
  const field = parseVectorField({ ...GRID, values: { hs: [1, 2, 3, 1, 2, null] } })

  it('interpolates a band between its cells', () => {
    expect(sampleFieldBand(field, 'hs', -7.5, 44)).toBeCloseTo(1.5)
  })

  it('gives the speed from u and v', () => {
    expect(sampleFieldBand(field, 'speed', -10, 44)).toBeCloseTo(1)
  })

  it('has no value without data, outside the grid or for an unknown band', () => {
    expect(sampleFieldBand(field, 'hs', -1, 37)).toBeNull()
    expect(sampleFieldBand(field, 'hs', 5, 40)).toBeNull()
    expect(sampleFieldBand(field, 'tp', -5, 40)).toBeNull()
  })
})

describe('decodeVectorFieldImage', () => {
  it('reads the blue channel as a band when asked', () => {
    const pixels = [0, 0, 255, 255, 0, 0, 0, 255, 0, 0, 51, 255, 0, 0, 255, 0]
    const field = decodeVectorFieldImage(pixels, 2, 2, {
      bbox: [0, 0, 1, 1],
      u: [-1, 1],
      v: [-1, 1],
      blue: { band: 'hs', range: [0, 10] },
    })
    expect(Array.from(field.bands.hs?.slice(0, 3) ?? [])).toEqual([10, 0, 2])
    expect(Number.isNaN(field.bands.hs?.[3])).toBe(true)
  })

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
