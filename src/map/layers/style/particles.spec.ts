import { describe, expect, it } from 'vitest'
import type { ColorValue } from '@/map/types/style'
import {
  PARTICLE_COLOR_BUCKETS,
  PARTICLES_DEFAULTS,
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
    expect(resolveParticles(undefined, (color) => color)).toEqual(PARTICLES_DEFAULTS)
  })

  it('keeps its own values and resolves the color', () => {
    expect(
      resolveParticles({ color: '#2563eb', width: 2, density: 10, trail: 0, speed: 0 }, upper),
    ).toEqual({ color: '#2563EB', width: 2, density: 10, trail: 0, speed: 0 })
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

  it('rejects a color that depends on something other than the speed', () => {
    const byZoom: ColorValue = { zoom: [[0, '#000']] }
    const byName: ColorValue = { property: 'name', match: {}, default: '#000' }
    expect(() => resolveParticles({ color: byZoom }, upper)).toThrow("no de 'zoom'")
    expect(() => resolveParticles({ color: byName }, upper)).toThrow("no de 'name'")
  })
})

describe('particleColorScale', () => {
  it('has a single bucket for a fixed color', () => {
    const scale = particleColorScale('#2563eb', 20)
    expect(scale.colors).toEqual(['#2563eb'])
    expect(scale.bucketOf(15)).toBe(0)
  })

  it('splits a ramp into buckets from 0 to the top speed', () => {
    const scale = particleColorScale(SPEED_RAMP, 16)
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
    expect(particleColorScale(SPEED_RAMP, 16).bucketOf(speed)).toBe(bucket)
  })

  it('has a single bucket over a field without wind', () => {
    expect(particleColorScale(SPEED_RAMP, 0).colors).toHaveLength(1)
  })
})
