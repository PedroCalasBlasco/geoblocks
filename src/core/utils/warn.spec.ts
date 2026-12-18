import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { en } from '@/core/i18n/messages'
import { resetWarnings, setWarningLocale, warnOnce } from './warn'

describe('warnOnce', () => {
  let warn: MockInstance<typeof console.warn>

  beforeEach(() => {
    resetWarnings()
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warn.mockRestore()
  })

  it('warns in Spanish by default, with the [GeoBlocks] prefix and the parameters', () => {
    warnOnce('warn.iconUnresolved', { icon: 'mdi:waves' })
    expect(warn).toHaveBeenCalledOnce()
    expect(warn.mock.calls[0]?.[0]).toMatch(/^\[GeoBlocks\] GBIcon: el icono «mdi:waves»/)
  })

  it('warns only once for the same key and parameters', () => {
    warnOnce('warn.choroplethNoData')
    warnOnce('warn.choroplethNoData')
    warnOnce('warn.iconUnresolved', { icon: 'a' })
    warnOnce('warn.iconUnresolved', { icon: 'a' })
    expect(warn).toHaveBeenCalledTimes(2)
  })

  it('warns again when the parameters change', () => {
    warnOnce('warn.iconUnresolved', { icon: 'a' })
    warnOnce('warn.iconUnresolved', { icon: 'b' })
    expect(warn).toHaveBeenCalledTimes(2)
  })

  it('follows the locale set with setWarningLocale', () => {
    setWarningLocale(en, 'en-GB')
    warnOnce('warn.tooManyCategories', { count: 12, first: 9 })
    expect(warn.mock.calls[0]?.[0]).toBe(
      '[GeoBlocks] styleByCategory has 12 categories; from the 9th onwards they go to "Other".',
    )
  })

  it('goes back to Spanish and forgets past warnings with resetWarnings', () => {
    setWarningLocale(en, 'en-GB')
    warnOnce('warn.choroplethNoData')
    resetWarnings()
    warnOnce('warn.choroplethNoData')
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn.mock.calls[1]?.[0]).toContain('se pinta una sola clase')
  })
})
