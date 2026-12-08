import { describe, expect, it } from 'vitest'
import { PULSE_MAX_OPACITY, pulseShape } from './pointPulse'

describe('pulseShape', () => {
  it('starts at the edge of the symbol with the most opacity', () => {
    expect(pulseShape(0, 12)).toEqual({ growth: 0, fade: PULSE_MAX_OPACITY })
  })

  it('grows and fades linearly, to nothing at the end of the pulse', () => {
    expect(pulseShape(0.5, 12)).toEqual({ growth: 6, fade: PULSE_MAX_OPACITY / 2 })
    expect(pulseShape(1, 12).fade).toBe(0)
  })
})
