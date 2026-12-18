import { describe, expect, it } from 'vitest'
import { en, type Message } from './messages'
import { createTranslator, interpolate, selectMessage } from './translate'

const RESULTS: Message = { one: '{count} resultado', other: '{count} resultados' }

describe('selectMessage', () => {
  const spanish = new Intl.PluralRules('es-ES')

  it('returns a plain text as is, with or without count', () => {
    expect(selectMessage('Leyenda', undefined, spanish)).toBe('Leyenda')
    expect(selectMessage('Leyenda', 3, spanish)).toBe('Leyenda')
  })

  it.each([
    [0, '{count} resultados'],
    [1, '{count} resultado'],
    [2, '{count} resultados'],
    [1.5, '{count} resultados'],
    [1_000_000, '{count} resultados'],
  ])('picks the Spanish form for %s', (count, expected) => {
    expect(selectMessage(RESULTS, count, spanish)).toBe(expected)
  })

  it('falls back to other when the category has no form', () => {
    const polish = new Intl.PluralRules('pl')
    expect(polish.select(3)).toBe('few')
    expect(selectMessage(RESULTS, 3, polish)).toBe('{count} resultados')
  })

  it('uses the form of a category the language defines', () => {
    const polish = new Intl.PluralRules('pl')
    const message: Message = {
      one: '{count} wynik',
      few: '{count} wyniki',
      other: '{count} wyników',
    }
    expect(selectMessage(message, 3, polish)).toBe('{count} wyniki')
    expect(selectMessage(message, 5, polish)).toBe('{count} wyników')
  })

  it('uses other when there is no count', () => {
    expect(selectMessage(RESULTS, undefined, spanish)).toBe('{count} resultados')
  })
})

describe('interpolate', () => {
  it('replaces the given parameters and keeps the missing ones visible', () => {
    expect(interpolate('{a} y {b}', { a: 'uno' }, 'es-ES')).toBe('uno y {b}')
  })

  it.each([
    ['es-ES', 12500, '12.500'],
    ['es-ES', 1250, '1250'],
    ['en-GB', 1250, '1,250'],
  ])('formats a numeric count with %s: %s → %s', (intl, count, expected) => {
    expect(interpolate('{count}', { count }, intl)).toBe(expected)
  })

  it('leaves other numeric parameters and a text count unformatted', () => {
    expect(interpolate('{year} {count}', { year: 2026, count: '12500' }, 'en-GB')).toBe(
      '2026 12500',
    )
  })
})

describe('createTranslator', () => {
  it('translates in Spanish by default', () => {
    const t = createTranslator()
    expect(t('legend.title')).toBe('Leyenda')
    expect(t('search.results', { count: 1 })).toBe('1 resultado')
    expect(t('search.results', { count: 12500 })).toBe('12.500 resultados')
  })

  it('translates with the given messages and locale', () => {
    const t = createTranslator(en, 'en-GB')
    expect(t('search.results', { count: 1 })).toBe('1 result')
    expect(t('search.results', { count: 1250 })).toBe('1,250 results')
  })

  it('falls back to Spanish for missing keys, with the plural rules of the locale', () => {
    const t = createTranslator({ 'legend.title': 'Llegenda' }, 'ca-ES')
    expect(t('legend.title')).toBe('Llegenda')
    expect(t('search.results', { count: 1 })).toBe('1 resultado')
  })

  it('accepts a plain text where Spanish has plural forms', () => {
    const t = createTranslator({ 'search.results': '{count} resultats' }, 'ca-ES')
    expect(t('search.results', { count: 3 })).toBe('3 resultats')
  })

  it('uses the other form when no count is given', () => {
    expect(createTranslator()('search.results')).toBe('{count} resultados')
  })
})
