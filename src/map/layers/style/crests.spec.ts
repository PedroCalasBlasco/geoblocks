import { describe, expect, it } from 'vitest'
import { parseVectorField } from '@/map/utils/vectorField'
import { assertCrestBands, CRESTS_DEFAULTS, resolveCrests } from './crests'

function identity(color: string): string {
  return color
}

const FIELD = parseVectorField({
  bbox: [0, 0, 1, 1],
  width: 2,
  height: 2,
  u: [1, 1, 1, 1],
  v: [0, 0, 0, 0],
  values: { hs: [2, 2, 2, 2], tp: [9, 9, 9, 9] },
})

describe('resolveCrests', () => {
  it('fills every default but the shallow band, which comes from the mask', () => {
    expect(resolveCrests({}, identity)).toEqual({
      ...CRESTS_DEFAULTS,
      colorBy: 'speed',
      shallow: undefined,
    })
  })

  it('keeps the given values', () => {
    const crests = resolveCrests(
      {
        mode: 'lines',
        height: 'hs',
        period: 'tp',
        spacing: 4,
        speed: 0,
        shallow: 5000,
        foam: false,
        width: 2,
      },
      identity,
    )
    expect(crests).toMatchObject({
      mode: 'lines',
      height: 'hs',
      period: 'tp',
      spacing: 4,
      speed: 0,
      shallow: 5000,
      foam: false,
      width: 2,
    })
  })

  it('resolves the colors for the theme and keeps the band the color depends on', () => {
    const color = {
      property: 'hs',
      steps: [[2, 'var(--gb-a)']] as [number, string][],
      default: 'var(--gb-b)',
    }
    const crests = resolveCrests({ color }, (value) => value.toUpperCase())
    expect(crests.colorBy).toBe('hs')
    expect(crests.color).toEqual({
      property: 'hs',
      steps: [[2, 'VAR(--GB-A)']],
      default: 'VAR(--GB-B)',
    })
  })

  it('rejects an unknown mode', () => {
    expect(() => resolveCrests({ mode: 'foam' as never }, identity)).toThrow('crests.mode')
  })

  it.each([
    ['spacing', { spacing: 0 }],
    ['width', { width: -1 }],
    ['period', { period: 0 }],
    ['shallow', { shallow: Number.NaN }],
  ])('rejects a %s that is not greater than 0', (name, crests) => {
    expect(() => resolveCrests(crests, identity)).toThrow(`crests.${name}`)
  })

  it('rejects a negative speed', () => {
    expect(() => resolveCrests({ speed: -1 }, identity)).toThrow('crests.speed')
  })

  it('rejects a color that depends on the zoom', () => {
    const color = { zoom: [[5, '#000']], default: '#fff' } as never
    expect(() => resolveCrests({ color }, identity)).toThrow('zoom')
  })
})

describe('assertCrestBands', () => {
  it('accepts bands that are in the field, and speed', () => {
    expect(() =>
      assertCrestBands(resolveCrests({ height: 'hs', period: 'tp' }, identity), FIELD),
    ).not.toThrow()
    expect(() => assertCrestBands(resolveCrests({}, identity), FIELD)).not.toThrow()
  })

  it('names the missing height band and the bands there are', () => {
    expect(() => assertCrestBands(resolveCrests({ height: 'swh' }, identity), FIELD)).toThrow(
      "'swh', que no está en el campo (hay: speed, hs, tp)",
    )
  })

  it('checks the period only when it is a band', () => {
    expect(() => assertCrestBands(resolveCrests({ period: 'mwp' }, identity), FIELD)).toThrow(
      'crests.period',
    )
    expect(() => assertCrestBands(resolveCrests({ period: 12 }, identity), FIELD)).not.toThrow()
  })

  it('checks the band of the color', () => {
    const color = { property: 'dir', steps: [[1, '#000']] as [number, string][], default: '#fff' }
    expect(() => assertCrestBands(resolveCrests({ color }, identity), FIELD)).toThrow('color')
  })
})
