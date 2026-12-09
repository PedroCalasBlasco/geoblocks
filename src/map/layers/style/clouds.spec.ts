import { describe, expect, it } from 'vitest'
import { parseVectorField } from '@/map/utils/vectorField'
import { CLOUDS_LOOK_DEFAULTS, assertCloudsBand, resolveClouds } from './clouds'

function identity(color: string): string {
  return color
}

const FIELD = parseVectorField({
  bbox: [0, 0, 1, 1],
  width: 2,
  height: 2,
  u: [1, 1, 1, 1],
  v: [0, 0, 0, 0],
  values: { cover: [0, 50, 80, 100] },
})

describe('resolveClouds', () => {
  it.each(['clouds', 'haze'] as const)('fills the defaults of the %s look', (look) => {
    expect(resolveClouds({ look }, identity)).toEqual({
      look,
      band: null,
      range: null,
      speed: 1,
      ...CLOUDS_LOOK_DEFAULTS[look],
    })
  })

  it('looks like clouds by default', () => {
    expect(resolveClouds({}, identity).look).toBe('clouds')
  })

  it('keeps what the style gives and resolves the color for the theme', () => {
    const clouds = resolveClouds(
      {
        look: 'haze',
        band: 'cover',
        range: [10, 90],
        color: 'var(--ash)',
        opacity: 0.4,
        scale: 60,
        speed: 0,
        shadow: true,
      },
      (color) => (color === 'var(--ash)' ? '#777777' : color),
    )
    expect(clouds).toEqual({
      look: 'haze',
      band: 'cover',
      range: [10, 90],
      color: '#777777',
      opacity: 0.4,
      scale: 60,
      speed: 0,
      shadow: true,
    })
  })

  it.each([
    [{ look: 'fog' as never }, 'clouds.look'],
    [{ opacity: 1.2 }, 'clouds.opacity'],
    [{ opacity: Number.NaN }, 'clouds.opacity'],
    [{ scale: 2 }, 'clouds.scale'],
    [{ speed: -1 }, 'clouds.speed'],
    [{ range: [50, 10] as [number, number] }, 'clouds.range'],
    [{ range: [0, Number.NaN] as [number, number] }, 'clouds.range'],
  ])('rejects %o', (clouds, message) => {
    expect(() => resolveClouds(clouds, identity)).toThrow(message)
  })
})

describe('assertCloudsBand', () => {
  it('accepts no band, speed and the bands of the field', () => {
    expect(() => assertCloudsBand(resolveClouds({}, identity), FIELD)).not.toThrow()
    expect(() => assertCloudsBand(resolveClouds({ band: 'speed' }, identity), FIELD)).not.toThrow()
    expect(() => assertCloudsBand(resolveClouds({ band: 'cover' }, identity), FIELD)).not.toThrow()
  })

  it('names the missing band and the bands there are', () => {
    expect(() => assertCloudsBand(resolveClouds({ band: 'dust' }, identity), FIELD)).toThrow(
      "'dust', que no está en el campo (hay: speed, cover)",
    )
  })
})
