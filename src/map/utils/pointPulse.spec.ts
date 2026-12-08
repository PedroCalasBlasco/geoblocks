import { describe, expect, it } from 'vitest'
import {
  PULSE_MAX_OPACITY,
  PULSE_PHASE_STEPS,
  PULSE_STILL_PHASE,
  pulseFramePhase,
  pulsePhase,
  pulseShape,
} from './pointPulse'

describe('pulsePhase', () => {
  it.each([
    [0, 0],
    [0.75, 0.5],
    [1.5, 0],
    [2.25, 0.5],
  ])('is %s s into a 1.5 s pulse → phase %s', (time, phase) => {
    expect(pulsePhase(time, 1.5)).toBeCloseTo(phase)
  })

  it('moves in steps, always below 1', () => {
    for (let time = 0; time < 3; time += 0.013) {
      const phase = pulsePhase(time, 1)
      expect(phase).toBeGreaterThanOrEqual(0)
      expect(phase).toBeLessThan(1)
      expect(Number.isInteger(Math.round(phase * PULSE_PHASE_STEPS * 1e6) / 1e6)).toBe(true)
    }
  })

  it('goes faster with the speed factor', () => {
    expect(pulsePhase(0.25, 1, 2)).toBe(pulsePhase(0.5, 1))
  })
})

describe('pulseFramePhase', () => {
  it('follows the clock while it runs', () => {
    expect(pulseFramePhase({ time: 0.25, isStill: false }, 1, 1)).toBe(0.25)
  })

  it.each([
    ['the clock holds', { time: 0.25, isStill: true }, 1],
    ['the speed is 0', { time: 0.25, isStill: false }, 0],
  ])('is the still phase when %s', (_name, frame, speed) => {
    expect(pulseFramePhase(frame, 1, speed)).toBe(PULSE_STILL_PHASE)
  })
})

describe('pulseShape', () => {
  it('starts at the edge of the symbol with the most opacity', () => {
    expect(pulseShape(0, 12)).toEqual({ growth: 0, fade: PULSE_MAX_OPACITY })
  })

  it('grows and fades linearly, to nothing at the end of the pulse', () => {
    expect(pulseShape(0.5, 12)).toEqual({ growth: 6, fade: PULSE_MAX_OPACITY / 2 })
    expect(pulseShape(1, 12).fade).toBe(0)
  })
})
