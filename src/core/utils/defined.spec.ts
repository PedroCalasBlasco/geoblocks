import { describe, expect, it } from 'vitest'
import { defined } from './defined'

describe('defined', () => {
  it.each([0, '', false, Number.NaN, [], {}])(
    'returns falsy and empty values unchanged: %j',
    (value) => {
      expect(defined(value)).toBe(value)
    },
  )

  it('returns an in-bounds indexed value', () => {
    const xs = [10, 20, 30]
    expect(defined(xs[2])).toBe(30)
  })

  it.each([undefined, null])('throws when the value is %s', (value) => {
    expect(() => defined(value)).toThrow('GeoBlocks: falta un valor que debía existir.')
  })

  it('names the missing value in the error message', () => {
    expect(() => defined([1][5], 'eje Y de la serie')).toThrow('falta un eje Y de la serie')
  })
})
