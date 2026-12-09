import { describe, expect, it } from 'vitest'
import type { ColorValue } from '@/map/types/style'
import { parseVectorField } from '@/map/utils/vectorField'
import {
  PARTICLE_COLOR_BUCKETS,
  PARTICLES_DEFAULTS,
  assertParticleBand,
  particleColorScale,
  resolveParticles,
} from './particles'

function upper(color: string): string {
  return color.toUpperCase()
}

const SPEED_RAMP: ColorValue = {
  property: 'speed',
  interpolate: [
    [0, '#000000'],
    [16, '#ffffff'],
  ],
}

describe('resolveParticles', () => {
  it('uses the defaults without a style', () => {
    expect(resolveParticles(undefined, (color) => color)).toEqual({
      ...PARTICLES_DEFAULTS,
      colorBy: 'speed',
    })
  })

  it('keeps its own values and resolves the color', () => {
    expect(
      resolveParticles({ color: '#2563eb', width: 2, density: 10, trail: 0, speed: 0 }, upper),
    ).toEqual({ color: '#2563EB', colorBy: 'speed', width: 2, density: 10, trail: 0, speed: 0 })
  })

  it('resolves every color of a ramp by speed', () => {
    const { color } = resolveParticles({ color: SPEED_RAMP }, upper)
    expect(color).toEqual({
      property: 'speed',
      interpolate: [
        [0, '#000000'],
        [16, '#FFFFFF'],
      ],
    })
  })

  it.each([
    [{ width: 0 }, 'particles.width'],
    [{ density: -1 }, 'particles.density'],
    [{ density: Number.POSITIVE_INFINITY }, 'particles.density'],
    [{ trail: 1 }, 'particles.trail'],
    [{ trail: -0.1 }, 'particles.trail'],
    [{ speed: -1 }, 'particles.speed'],
  ])('rejects %o', (particles, message) => {
    expect(() => resolveParticles(particles, upper)).toThrow(message)
  })

  it('rejects a color that depends on the zoom', () => {
    const byZoom: ColorValue = { zoom: [[0, '#000']] }
    expect(() => resolveParticles({ color: byZoom }, upper)).toThrow('no del zoom')
  })

  it('accepts a color that depends on a band and says which one', () => {
    const byHeight: ColorValue = { property: 'hs', steps: [[2, '#fff']], default: '#000' }
    expect(resolveParticles({ color: byHeight }, upper).colorBy).toBe('hs')
  })
})

describe('assertParticleBand', () => {
  const field = parseVectorField({
    bbox: [0, 0, 1, 1],
    width: 2,
    height: 2,
    u: [1, 1, 1, 1],
    v: [0, 0, 0, 0],
    values: { hs: [1, 2, 3, 4] },
  })

  it.each(['speed', 'hs'])('accepts a color by %s, which the field has', (band) => {
    const particles = resolveParticles(
      { color: { property: band, steps: [[1, '#fff']], default: '#000' } },
      upper,
    )
    expect(() => assertParticleBand(particles, field)).not.toThrow()
  })

  it('rejects a band the field does not have, listing the ones it has', () => {
    const particles = resolveParticles(
      { color: { property: 'tp', steps: [[1, '#fff']], default: '#000' } },
      upper,
    )
    expect(() => assertParticleBand(particles, field)).toThrow("'tp'")
    expect(() => assertParticleBand(particles, field)).toThrow('hay: speed, hs')
  })
})

describe('particleColorScale', () => {
  it('has a single bucket for a fixed color', () => {
    const scale = particleColorScale({ color: '#2563eb', colorBy: 'speed' }, [0, 20])
    expect(scale.colors).toEqual(['#2563eb'])
    expect(scale.bucketOf(15)).toBe(0)
  })

  it('splits a ramp into buckets from 0 to the top speed', () => {
    const scale = particleColorScale({ color: SPEED_RAMP, colorBy: 'speed' }, [0, 16])
    expect(scale.colors).toHaveLength(PARTICLE_COLOR_BUCKETS)
    expect(scale.colors[0]).not.toBe(scale.colors[PARTICLE_COLOR_BUCKETS - 1])
  })

  it.each([
    [0, 0],
    [0.99, 0],
    [1, 1],
    [8, 8],
    [16, PARTICLE_COLOR_BUCKETS - 1],
    [40, PARTICLE_COLOR_BUCKETS - 1],
  ])('puts speed %d in bucket %d', (speed, bucket) => {
    expect(
      particleColorScale({ color: SPEED_RAMP, colorBy: 'speed' }, [0, 16]).bucketOf(speed),
    ).toBe(bucket)
  })

  it('spreads the buckets from the minimum of the range, not from 0', () => {
    const ramp: ColorValue = {
      property: 'hs',
      interpolate: [
        [1, '#000000'],
        [5, '#ffffff'],
      ],
    }
    const scale = particleColorScale({ color: ramp, colorBy: 'hs' }, [1, 5])
    expect(scale.bucketOf(1)).toBe(0)
    expect(scale.bucketOf(3)).toBe(PARTICLE_COLOR_BUCKETS / 2)
    expect(scale.bucketOf(0)).toBe(0)
  })

  it('leaves values without data out of every bucket', () => {
    expect(particleColorScale({ color: SPEED_RAMP, colorBy: 'speed' }, [0, 16]).bucketOf(NaN)).toBe(
      -1,
    )
    expect(particleColorScale({ color: '#000', colorBy: 'speed' }, [0, 16]).bucketOf(NaN)).toBe(-1)
  })

  it('has a single bucket over a field without wind', () => {
    expect(particleColorScale({ color: SPEED_RAMP, colorBy: 'speed' }, [0, 0]).colors).toHaveLength(
      1,
    )
  })
})
