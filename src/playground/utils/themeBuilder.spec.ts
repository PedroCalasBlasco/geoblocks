import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_THEME_DRAFT,
  buildThemeCss,
  buildThemeTokens,
  primaryContrast,
} from './themeBuilder'

const tokensCss = readFileSync(resolve('src/core/styles/tokens.css'), 'utf8')

describe('buildThemeTokens', () => {
  it('has nothing to override with the library values', () => {
    expect(buildThemeTokens(DEFAULT_THEME_DRAFT)).toEqual({})
  })

  it('only returns the tokens that change', () => {
    expect(buildThemeTokens({ ...DEFAULT_THEME_DRAFT, radius: 0 })).toEqual({
      '--gb-radius': '0px',
    })
    expect(buildThemeTokens({ ...DEFAULT_THEME_DRAFT, primaryLight: '#15803d' })).toEqual({
      '--gb-color-primary': 'light-dark(#15803d, #60a5fa)',
    })
  })

  it('switches the text over the primary color when the default would not read well', () => {
    const tokens = buildThemeTokens({
      ...DEFAULT_THEME_DRAFT,
      primaryLight: '#facc15',
      primaryDark: '#1e3a8a',
    })
    expect(tokens['--gb-color-primary-contrast']).toBe('light-dark(#0f172a, #ffffff)')
  })

  it('keeps the font family inside its declaration', () => {
    const fontFamily = " 'Inter', sans-serif; } body { "
    expect(buildThemeTokens({ ...DEFAULT_THEME_DRAFT, fontFamily })['--gb-font-family']).toBe(
      "'Inter', sans-serif  body",
    )
  })
})

describe('buildThemeCss', () => {
  it('writes a :root rule, or a hint when there is nothing to change', () => {
    expect(buildThemeCss({ '--gb-radius': '4px' })).toBe(':root {\n  --gb-radius: 4px;\n}')
    expect(buildThemeCss({})).toMatch(/^\/\*.*\*\/$/)
  })
})

describe('DEFAULT_THEME_DRAFT', () => {
  it('matches tokens.css', () => {
    const { primaryLight, primaryDark, radius } = DEFAULT_THEME_DRAFT
    expect(tokensCss).toContain(`--gb-color-primary: light-dark(${primaryLight}, ${primaryDark});`)
    expect(tokensCss).toContain(`--gb-radius-md: ${radius}px;`)
  })

  it('reads well in both themes', () => {
    expect(primaryContrast(DEFAULT_THEME_DRAFT, 'light')).toBeGreaterThan(4.5)
    expect(primaryContrast(DEFAULT_THEME_DRAFT, 'dark')).toBeGreaterThan(4.5)
  })
})
