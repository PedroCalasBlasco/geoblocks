import { describe, expect, it } from 'vitest'
import { parseVectorField } from '@/map/utils/vectorField'
import {
  PRECIPITATION_COLORS,
  assertPrecipitationBands,
  resolvePrecipitation,
} from './precipitation'

function identity(color: string): string {
  return color
}

const FIELD = parseVectorField({
  bbox: [0, 0, 1, 1],
  width: 2,
  height: 2,
  u: [1, 1, 1, 1],
  v: [0, 0, 0, 0],
  values: { rate: [0, 2, 10, 30], t2m: [5, 3, -1, -4] },
})

describe('resolvePrecipitation', () => {
  it('rains by default, with a colour for each look', () => {
    expect(resolvePrecipitation({}, identity)).toEqual({
      look: 'rain',
      band: null,
      range: null,
      snow: null,
      colors: { ...PRECIPITATION_COLORS },
      density: 1,
      speed: 1,
    })
  })

  it('keeps what the style gives and uses one colour for both looks', () => {
    const resolved = resolvePrecipitation(
      {
        look: 'snow',
        band: 'rate',
        range: [0.1, 20],
        snow: { band: 't2m', below: 1 },
        color: 'var(--ink)',
        density: 2,
        speed: 0,
      },
      (color) => (color === 'var(--ink)' ? '#111111' : color),
    )
    expect(resolved).toEqual({
      look: 'snow',
      band: 'rate',
      range: [0.1, 20],
      snow: { band: 't2m', below: 1 },
      colors: { rain: '#111111', snow: '#111111' },
      density: 2,
      speed: 0,
    })
  })

  it('resolves the default colours for the theme', () => {
    const resolved = resolvePrecipitation({}, (color) =>
      color.startsWith('var(') ? '#0000ff' : color,
    )
    expect(resolved.colors).toEqual({ rain: '#0000ff', snow: '#ffffff' })
  })

  it.each([
    [{ look: 'hail' as never }, 'precipitation.look'],
    [{ density: 0 }, 'precipitation.density'],
    [{ speed: -1 }, 'precipitation.speed'],
    [{ range: [5, 1] as [number, number] }, 'precipitation.range'],
    [{ snow: { band: 't2m', below: Number.NaN } }, 'precipitation.snow'],
  ])('rejects %o', (style, message) => {
    expect(() => resolvePrecipitation(style, identity)).toThrow(message)
  })
})

describe('assertPrecipitationBands', () => {
  it('accepts no band and the bands of the field', () => {
    expect(() => assertPrecipitationBands(resolvePrecipitation({}, identity), FIELD)).not.toThrow()
    const both = resolvePrecipitation({ band: 'rate', snow: { band: 't2m', below: 1 } }, identity)
    expect(() => assertPrecipitationBands(both, FIELD)).not.toThrow()
  })

  it('names a missing intensity band', () => {
    const style = resolvePrecipitation({ band: 'mmh' }, identity)
    expect(() => assertPrecipitationBands(style, FIELD)).toThrow(
      "La intensidad (`precipitation.band`) usa la banda 'mmh', que no está en el campo (hay: speed, rate, t2m)",
    )
  })

  it('names a missing snow line band', () => {
    const style = resolvePrecipitation({ snow: { band: 'temp', below: 0 } }, identity)
    expect(() => assertPrecipitationBands(style, FIELD)).toThrow(
      "cota de nieve (`precipitation.snow.band`) usa la banda 'temp'",
    )
  })
})
