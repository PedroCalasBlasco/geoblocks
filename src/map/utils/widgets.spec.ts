import { describe, expect, it, vi } from 'vitest'
import { flyOptionsFor, resolveAccentColor } from './widgets'

// jsdom no resuelve `var()` al calcular un color: se simula la lectura del token.
const readTokenColor = vi.hoisted(() => vi.fn((_element: Element, _name: string) => ''))
vi.mock('@/core/utils/readTokens', () => ({ readTokenColor }))

describe('flyOptionsFor', () => {
  it('flies for the given duration with flyTo', () => {
    expect(flyOptionsFor('flyTo', 1500)).toEqual({ duration: 1500 })
  })

  it('jumps without animation with goTo, ignoring the duration', () => {
    expect(flyOptionsFor('goTo', 1500)).toEqual({ animate: false })
  })
})

describe('resolveAccentColor', () => {
  it('uses the widget color when given', () => {
    expect(resolveAccentColor(document.body, '#ff0000')).toBe('#ff0000')
  })

  it('falls back to the primary token of the element theme', () => {
    const element = document.createElement('div')
    readTokenColor.mockReturnValueOnce('rgb(1, 2, 3)')
    expect(resolveAccentColor(element)).toBe('rgb(1, 2, 3)')
    expect(readTokenColor).toHaveBeenCalledWith(element, 'color-primary')
  })

  it('falls back to a fixed blue without element or token', () => {
    expect(resolveAccentColor(null)).toBe('#2563eb')
    expect(resolveAccentColor(document.createElement('div'))).toBe('#2563eb')
  })
})
