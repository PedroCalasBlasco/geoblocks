import { describe, expect, it } from 'vitest'
import { formatLabelText, parseLabelTemplate } from './labelText'

const ES = { locale: 'es-ES', decimals: 2 }

describe('parseLabelTemplate', () => {
  it('splits fixed text and properties in order', () => {
    expect(parseLabelTemplate('{nombre} ({caudal} m³/s)')).toEqual([
      { property: 'nombre' },
      ' (',
      { property: 'caudal' },
      ' m³/s)',
    ])
  })

  it('trims the spaces around a property name', () => {
    expect(parseLabelTemplate('{ nombre }')).toEqual([{ property: 'nombre' }])
  })

  it('keeps unclosed and empty braces as text', () => {
    expect(parseLabelTemplate('a {b')).toEqual(['a {b'])
    expect(parseLabelTemplate('{}')).toEqual(['{}'])
  })

  it('returns no parts for an empty template', () => {
    expect(parseLabelTemplate('')).toEqual([])
  })
})

describe('formatLabelText', () => {
  const parts = parseLabelTemplate('{nombre}: {caudal} m³/s')

  it('writes numbers with the separators of the locale', () => {
    const properties = { nombre: 'Zaragoza', caudal: 12345.678 }
    expect(formatLabelText(parts, properties, ES)).toBe('Zaragoza: 12.345,68 m³/s')
    expect(formatLabelText(parts, properties, { locale: 'en-GB', decimals: 2 })).toBe(
      'Zaragoza: 12,345.68 m³/s',
    )
  })

  it.each([
    [0, '1235'],
    [1, '1234,6'],
    [3, '1234,567'],
  ])('rounds numbers to at most %i decimals', (decimals, expected) => {
    const text = formatLabelText([{ property: 'q' }], { q: 1234.567 }, { ...ES, decimals })
    expect(text).toBe(expected)
  })

  it('leaves missing, null and non-finite values empty', () => {
    expect(formatLabelText(parts, { caudal: null }, ES)).toBe(':  m³/s')
    expect(formatLabelText([{ property: 'q' }], { q: Number.NaN }, ES)).toBe('')
  })

  it('writes booleans and objects as text, as MapLibre does', () => {
    const template = parseLabelTemplate('{a} {b}')
    expect(formatLabelText(template, { a: true, b: { x: 1 } }, ES)).toBe('true {"x":1}')
  })
})
