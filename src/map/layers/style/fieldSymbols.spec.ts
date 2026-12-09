import { describe, expect, it } from 'vitest'
import { parseVectorField } from '@/map/utils/vectorField'
import {
  ARROWS_DEFAULTS,
  BARBS_DEFAULTS,
  MIN_SYMBOL_SPACING,
  STREAMLINES_DEFAULTS,
  assertSymbolBand,
  resolveArrows,
  resolveBarbs,
  resolveStreamlines,
  symbolColorOf,
} from './fieldSymbols'

function identity(color: string): string {
  return color
}

const FIELD = parseVectorField({
  bbox: [0, 0, 1, 1],
  width: 2,
  height: 2,
  u: [1, 1, 1, 1],
  v: [0, 0, 0, 0],
  values: { hs: [2, 2, 2, 2] },
})
const BY_HS = { property: 'hs', steps: [[2, '#000']] as [number, string][], default: '#fff' }

describe('resolveArrows', () => {
  it('fills the defaults, with the color of the text', () => {
    expect(resolveArrows({}, identity)).toEqual({ ...ARROWS_DEFAULTS, colorBy: 'speed' })
  })

  it('keeps a fixed length and the band of the color', () => {
    expect(resolveArrows({ length: 12, color: BY_HS }, identity)).toMatchObject({
      length: 12,
      colorBy: 'hs',
    })
  })

  it('resolves the colors for the theme', () => {
    expect(resolveArrows({ color: 'var(--gb-a)' }, (c) => c.toUpperCase()).color).toBe(
      'VAR(--GB-A)',
    )
  })

  it.each([
    ['arrows.spacing', { spacing: MIN_SYMBOL_SPACING - 1 }],
    ['arrows.width', { width: 0 }],
    ['arrows.length', { length: -3 }],
  ])('rejects an invalid %s', (name, arrows) => {
    expect(() => resolveArrows(arrows, identity)).toThrow(name)
  })

  it('rejects a color that depends on the zoom', () => {
    const color = { zoom: [[5, '#000']] } as never
    expect(() => resolveArrows({ color }, identity)).toThrow('zoom')
  })
})

describe('resolveBarbs', () => {
  it('fills the defaults: data in m/s', () => {
    expect(resolveBarbs({}, identity)).toEqual({ ...BARBS_DEFAULTS, colorBy: 'speed' })
  })

  it('rejects unknown units and a too small spacing', () => {
    expect(() => resolveBarbs({ units: 'mph' as never }, identity)).toThrow('barbs.units')
    expect(() => resolveBarbs({ spacing: 2 }, identity)).toThrow('barbs.spacing')
  })
})

describe('resolveStreamlines', () => {
  it('fills the defaults, with arrow heads', () => {
    expect(resolveStreamlines({}, identity)).toEqual({
      ...STREAMLINES_DEFAULTS,
      colorBy: 'speed',
      flow: null,
    })
  })

  it('moves with the default speed when flow is true, and keeps a given speed', () => {
    expect(resolveStreamlines({ flow: true }, identity).flow).toEqual({ speed: 1 })
    expect(resolveStreamlines({ flow: { speed: 0.5 } }, identity).flow).toEqual({ speed: 0.5 })
    expect(resolveStreamlines({ flow: false }, identity).flow).toBeNull()
  })

  it('rejects a flow speed that is not positive', () => {
    expect(() => resolveStreamlines({ flow: { speed: 0 } }, identity)).toThrow(
      'streamlines.flow.speed',
    )
  })

  it('keeps the lines without heads', () => {
    expect(resolveStreamlines({ arrows: false }, identity).arrows).toBe(false)
  })

  it('rejects an invalid width', () => {
    expect(() => resolveStreamlines({ width: Number.NaN }, identity)).toThrow('streamlines.width')
  })
})

describe('assertSymbolBand', () => {
  it('accepts speed and the bands of the field', () => {
    const arrows = resolveArrows({ color: BY_HS }, identity)
    expect(() => assertSymbolBand({ kind: 'arrows', arrows }, FIELD)).not.toThrow()
    const barbs = resolveBarbs({}, identity)
    expect(() => assertSymbolBand({ kind: 'barbs', barbs }, FIELD)).not.toThrow()
  })

  it('names the missing band and the bands there are', () => {
    const color = { ...BY_HS, property: 'tp' }
    const streamlines = resolveStreamlines({ color }, identity)
    expect(() => assertSymbolBand({ kind: 'streamlines', streamlines }, FIELD)).toThrow(
      "'tp', que no es una banda del campo (hay: speed, hs)",
    )
  })
})

describe('symbolColorOf', () => {
  it('gives the color of whichever symbol it is', () => {
    const barbs = resolveBarbs({ color: '#123456' }, identity)
    expect(symbolColorOf({ kind: 'barbs', barbs })).toMatchObject({ color: '#123456' })
  })
})
