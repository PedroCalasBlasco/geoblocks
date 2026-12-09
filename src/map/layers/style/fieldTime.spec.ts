import { describe, expect, it } from 'vitest'
import { FIELD_TIME_DEFAULTS, resolveFieldTime } from './fieldTime'

describe('resolveFieldTime', () => {
  it('uses the default transition without a style', () => {
    expect(resolveFieldTime(undefined)).toEqual({ transition: FIELD_TIME_DEFAULTS.transition })
    expect(resolveFieldTime({})).toEqual({ transition: 1500 })
  })

  it('keeps the transition it is given, also 0 to jump', () => {
    expect(resolveFieldTime({ transition: 2000 })).toEqual({ transition: 2000 })
    expect(resolveFieldTime({ transition: 0 })).toEqual({ transition: 0 })
  })

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('refuses a transition of %s', (value) => {
    expect(() => resolveFieldTime({ transition: value })).toThrow('time.transition')
  })
})
