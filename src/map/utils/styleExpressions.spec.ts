import { describe, expect, it } from 'vitest'
import type { ColorValue, NumberValue, StyleFilter } from '@/map/types/style'
import {
  categoryKey,
  evaluateStyleValue,
  interpolateColor,
  mapStyleValue,
  matchesFilter,
  parseColor,
  usesZoom,
} from './styleExpressions'

describe('evaluateStyleValue', () => {
  it('returns a fixed value as is', () => {
    expect(evaluateStyleValue(4, {}, 10)).toBe(4)
    expect(evaluateStyleValue('#ff0000', {}, 10)).toBe('#ff0000')
  })

  describe('match', () => {
    const color: ColorValue = {
      property: 'tipo',
      match: { embalse: 'blue', '3': 'green', true: 'gold' },
      default: 'grey',
    }

    it.each([
      ['a listed category', { tipo: 'embalse' }, 'blue'],
      ['a number, looked up as text', { tipo: 3 }, 'green'],
      ['a boolean, looked up as text', { tipo: true }, 'gold'],
      ['an unlisted category', { tipo: 'presa' }, 'grey'],
      ['a missing property', {}, 'grey'],
      ['a null property', { tipo: null }, 'grey'],
    ])('gives %s its value', (_case, properties, expected) => {
      expect(evaluateStyleValue(color, properties, 10)).toBe(expected)
    })
  })

  describe('steps', () => {
    const radius: NumberValue = {
      property: 'caudal',
      steps: [
        [100, 8],
        [10, 6],
      ],
      default: 4,
    }

    it.each([
      [5, 4],
      [10, 6],
      [99.9, 6],
      [100, 8],
      [5000, 8],
    ])('gives %s the class it falls in (thresholds included, in any order)', (value, expected) => {
      expect(evaluateStyleValue(radius, { caudal: value }, 10)).toBe(expected)
    })

    it.each([[{}], [{ caudal: '50' }], [{ caudal: Number.NaN }]])(
      'uses the default when the property is not a number: %o',
      (properties) => {
        expect(evaluateStyleValue(radius, properties, 10)).toBe(4)
      },
    )
  })

  describe('interpolate', () => {
    const width: NumberValue = {
      property: 'caudal',
      interpolate: [
        [0, 1],
        [100, 5],
      ],
    }

    it.each([
      [-10, 1],
      [0, 1],
      [25, 2],
      [100, 5],
      [500, 5],
    ])('interpolates %s linearly, clamped to the ends', (value, expected) => {
      expect(evaluateStyleValue(width, { caudal: value }, 10)).toBe(expected)
    })

    it('uses the first stop when the property is missing', () => {
      expect(evaluateStyleValue(width, {}, 10)).toBe(1)
    })

    it('interpolates colors in RGB', () => {
      const color: ColorValue = {
        property: 'v',
        interpolate: [
          [0, '#000000'],
          [10, '#ffffff'],
        ],
      }
      expect(evaluateStyleValue(color, { v: 5 }, 10)).toBe('rgb(128, 128, 128)')
    })

    it('steps between colors it cannot read', () => {
      const color: ColorValue = {
        property: 'v',
        interpolate: [
          [0, 'red'],
          [10, 'blue'],
        ],
      }
      expect(evaluateStyleValue(color, { v: 5 }, 10)).toBe('red')
      expect(evaluateStyleValue(color, { v: 10 }, 10)).toBe('blue')
    })

    it('throws a clear error without stops', () => {
      expect(() => evaluateStyleValue({ property: 'v', interpolate: [] }, { v: 1 }, 10)).toThrow(
        'al menos una parada',
      )
    })
  })

  it('interpolates by zoom', () => {
    const radius: NumberValue = {
      zoom: [
        [14, 8],
        [6, 2],
      ],
    }
    expect(evaluateStyleValue(radius, {}, 4)).toBe(2)
    expect(evaluateStyleValue(radius, {}, 10)).toBe(5)
    expect(evaluateStyleValue(radius, {}, 18)).toBe(8)
  })
})

describe('mapStyleValue', () => {
  const upper = (color: string) => color.toUpperCase()

  it('transforms every output and keeps the shape', () => {
    expect(mapStyleValue('red', upper)).toBe('RED')
    expect(mapStyleValue({ property: 'p', match: { a: 'red' }, default: 'blue' }, upper)).toEqual({
      property: 'p',
      match: { a: 'RED' },
      default: 'BLUE',
    })
    expect(mapStyleValue({ zoom: [[5, 'red']] }, upper)).toEqual({ zoom: [[5, 'RED']] })
  })

  it('sorts the stops of steps and ramps', () => {
    expect(
      mapStyleValue(
        {
          property: 'p',
          steps: [
            [10, 'b'],
            [1, 'a'],
          ],
          default: 'z',
        },
        upper,
      ),
    ).toEqual({
      property: 'p',
      steps: [
        [1, 'A'],
        [10, 'B'],
      ],
      default: 'Z',
    })
    expect(
      mapStyleValue(
        {
          property: 'p',
          interpolate: [
            [10, 'b'],
            [1, 'a'],
          ],
        },
        upper,
      ),
    ).toEqual({
      property: 'p',
      interpolate: [
        [1, 'A'],
        [10, 'B'],
      ],
    })
  })
})

describe('usesZoom', () => {
  it('is true only for zoom values', () => {
    expect(usesZoom({ zoom: [[5, 1]] })).toBe(true)
    expect(usesZoom({ property: 'p', interpolate: [[5, 1]] })).toBe(false)
    expect(usesZoom(3)).toBe(false)
    expect(usesZoom(undefined)).toBe(false)
  })
})

describe('categoryKey', () => {
  it('turns values into the text MapLibre matches against', () => {
    expect(categoryKey(3)).toBe('3')
    expect(categoryKey(null)).toBe('')
    expect(categoryKey(undefined)).toBe('')
  })
})

describe('parseColor', () => {
  it.each([
    ['#f00', { r: 255, g: 0, b: 0, a: 1 }],
    ['#2563eb', { r: 37, g: 99, b: 235, a: 1 }],
    ['#00000080', { r: 0, g: 0, b: 0, a: 128 / 255 }],
    ['rgb(1, 2, 3)', { r: 1, g: 2, b: 3, a: 1 }],
    ['rgba(1, 2, 3, 0.5)', { r: 1, g: 2, b: 3, a: 0.5 }],
    ['rgb(1 2 3 / 50%)', { r: 1, g: 2, b: 3, a: 0.5 }],
  ])('reads %s', (color, expected) => {
    expect(parseColor(color)).toEqual(expected)
  })

  it('gives null for colors it cannot read', () => {
    expect(parseColor('red')).toBeNull()
    expect(parseColor('var(--gb-data-cat-1)')).toBeNull()
  })
})

describe('interpolateColor', () => {
  it('mixes the alpha too', () => {
    expect(interpolateColor('rgba(0, 0, 0, 0)', '#000000', 0.5)).toBe('rgba(0, 0, 0, 0.5)')
  })

  it('gives the ends at 0 and 1', () => {
    expect(interpolateColor('#ff0000', '#0000ff', 0)).toBe('rgb(255, 0, 0)')
    expect(interpolateColor('#ff0000', '#0000ff', 1)).toBe('rgb(0, 0, 255)')
  })
})

describe('matchesFilter', () => {
  const embalse = { tipo: 'embalse', caudal: 40, nivel: 'rojo', aforo: null }

  it.each<[string, StyleFilter, boolean]>([
    ['== on a match', ['==', 'tipo', 'embalse'], true],
    ['== without converting types', ['==', 'caudal', '40'], false],
    ['== null on a missing property', ['==', 'otra', null], true],
    ['!=', ['!=', 'tipo', 'embalse'], false],
    ['>', ['>', 'caudal', 39], true],
    ['>= on the limit', ['>=', 'caudal', 40], true],
    ['< on the limit', ['<', 'caudal', 40], false],
    ['<= on a text property', ['<=', 'tipo', 100], false],
    ['in', ['in', 'nivel', ['naranja', 'rojo']], true],
    ['!in', ['!in', 'nivel', ['naranja', 'rojo']], false],
    ['has, even with a null value', ['has', 'aforo'], true],
    ['!has', ['!has', 'otra'], true],
    ['all', ['all', ['==', 'tipo', 'embalse'], ['>', 'caudal', 50]], false],
    ['any', ['any', ['==', 'tipo', 'rio'], ['>', 'caudal', 10]], true],
    ['!', ['!', ['==', 'tipo', 'rio']], true],
  ])('evaluates %s', (_case, filter, expected) => {
    expect(matchesFilter(filter, embalse)).toBe(expected)
  })
})
