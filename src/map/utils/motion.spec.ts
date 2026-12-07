import { afterEach, describe, expect, it, vi } from 'vitest'
import { prefersReducedMotion } from './motion'

function stubMotion(isReduced: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({ matches: isReduced && query.includes('reduce') })),
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('prefersReducedMotion', () => {
  it('is true when the system asks for less motion', () => {
    stubMotion(true)
    expect(prefersReducedMotion()).toBe(true)
  })

  it('is false otherwise', () => {
    stubMotion(false)
    expect(prefersReducedMotion()).toBe(false)
  })

  it('is false without matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(prefersReducedMotion()).toBe(false)
  })
})
