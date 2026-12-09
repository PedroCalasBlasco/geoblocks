import { describe, expect, it } from 'vitest'
import {
  applyThreshold,
  bandRanges,
  parseBands,
  vectorsFromDirection,
  type FieldBands,
} from './vectorFieldBands'

function bands(values: Record<string, number[]>): FieldBands {
  return Object.fromEntries(
    Object.entries(values).map(([name, list]) => [name, Float32Array.from(list)]),
  )
}

describe('parseBands', () => {
  it('reads each band with gaps as NaN', () => {
    const parsed = parseBands({ hs: [1, null, 3, Number.NaN] }, 4)
    expect([...(parsed.hs ?? [])]).toEqual([1, Number.NaN, 3, Number.NaN])
  })

  it('has no bands without values', () => {
    expect(parseBands(undefined, 4)).toEqual({})
  })

  it('rejects a band named speed, which is reserved', () => {
    expect(() => parseBands({ speed: [1, 2, 3, 4] }, 4)).toThrow('reservada')
  })

  it('rejects a band without one value per cell', () => {
    expect(() => parseBands({ hs: [1, 2, 3] }, 4)).toThrow("'hs'")
  })
})

describe('vectorsFromDirection', () => {
  it.each([
    // grados, convención, u, v
    [0, 'to', 0, 1],
    [90, 'to', 1, 0],
    [180, 'to', 0, -1],
    [270, 'to', -1, 0],
    // Un viento del norte (0°, «de dónde viene») sopla hacia el sur.
    [0, 'from', 0, -1],
    [90, 'from', -1, 0],
    [270, 'from', 1, 0],
  ] as const)('turns %d° (%s) into u = %d, v = %d', (degrees, convention, u, v) => {
    const vectors = vectorsFromDirection(bands({ dir: [degrees] }), { band: 'dir', convention })
    expect(vectors.u[0]).toBeCloseTo(u)
    expect(vectors.v[0]).toBeCloseTo(v)
  })

  it('scales the vectors by the magnitude band', () => {
    const vectors = vectorsFromDirection(bands({ dir: [90, 0], hs: [2, 3] }), {
      band: 'dir',
      convention: 'to',
      magnitude: 'hs',
    })
    expect(vectors.u[0]).toBeCloseTo(2)
    expect(vectors.v[1]).toBeCloseTo(3)
  })

  it('leaves cells without a direction or a magnitude without data', () => {
    const vectors = vectorsFromDirection(bands({ dir: [Number.NaN, 90], hs: [1, Number.NaN] }), {
      band: 'dir',
      convention: 'to',
      magnitude: 'hs',
    })
    expect(Number.isNaN(vectors.u[0])).toBe(true)
    expect(Number.isNaN(vectors.u[1])).toBe(true)
  })

  it('names the missing band and the ones there are', () => {
    const present = bands({ dir: [0] })
    expect(() => vectorsFromDirection(present, { band: 'mwd', convention: 'from' })).toThrow(
      "'mwd', que no está en el campo (hay: dir)",
    )
    expect(() =>
      vectorsFromDirection(present, { band: 'dir', convention: 'from', magnitude: 'hs' }),
    ).toThrow('`direction.magnitude`')
    expect(() => vectorsFromDirection({}, { band: 'dir', convention: 'from' })).toThrow(
      'no tiene bandas',
    )
  })
})

describe('applyThreshold', () => {
  function apply(depth: number[], min?: number, max?: number): boolean[] {
    const u = new Float32Array(depth.length).fill(1)
    const v = new Float32Array(depth.length).fill(1)
    applyThreshold(u, v, bands({ depth }), { band: 'depth', min, max })
    return [...u].map((value, index) => !Number.isNaN(value) && !Number.isNaN(v[index] ?? NaN))
  }

  it('keeps the cells inside the range, both ends included', () => {
    expect(apply([0, 0.05, 1, 2, 3], 0.05, 2)).toEqual([false, true, true, true, false])
  })

  it('has no limit on the side without a value', () => {
    expect(apply([-5, 0, 5], 0)).toEqual([false, true, true])
    expect(apply([-5, 0, 5], undefined, 0)).toEqual([true, true, false])
  })

  it('drops the cells where the band has no data', () => {
    expect(apply([Number.NaN, 1], 0)).toEqual([false, true])
  })

  it('rejects a band the field does not have', () => {
    const u = new Float32Array(1)
    expect(() => applyThreshold(u, u, {}, { band: 'depth', min: 0 })).toThrow(
      '`mask.threshold.band`',
    )
  })
})

describe('bandRanges', () => {
  it('gives the minimum and maximum of each band, skipping the gaps', () => {
    expect(bandRanges(bands({ hs: [2, Number.NaN, 0.5, 4], tp: [8] }))).toEqual({
      hs: [0.5, 4],
      tp: [8, 8],
    })
  })

  it('gives [0, 0] for a band without data', () => {
    expect(bandRanges(bands({ hs: [Number.NaN] }))).toEqual({ hs: [0, 0] })
  })
})
