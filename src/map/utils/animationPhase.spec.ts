import { describe, expect, it } from 'vitest'
import { CYCLE_PHASE_STEPS, CYCLE_STILL_PHASE, cycleFramePhase, cyclePhase } from './animationPhase'

describe('cyclePhase', () => {
  it.each([
    [0, 0],
    [0.75, 0.5],
    [1.5, 0],
    [2.25, 0.5],
  ])('is %s s into a 1.5 s cycle → phase %s', (time, phase) => {
    expect(cyclePhase(time, 1.5)).toBeCloseTo(phase)
  })

  it('moves in steps, always below 1', () => {
    for (let time = 0; time < 3; time += 0.013) {
      const phase = cyclePhase(time, 1)
      expect(phase).toBeGreaterThanOrEqual(0)
      expect(phase).toBeLessThan(1)
      expect(Number.isInteger(Math.round(phase * CYCLE_PHASE_STEPS * 1e6) / 1e6)).toBe(true)
    }
  })

  it('goes faster with the speed factor', () => {
    expect(cyclePhase(0.25, 1, 2)).toBe(cyclePhase(0.5, 1))
  })
})

describe('cycleFramePhase', () => {
  it('follows the clock while it runs', () => {
    expect(cycleFramePhase({ time: 0.25, isStill: false }, 1, 1)).toBe(0.25)
  })

  it.each([
    ['the clock holds', { time: 0.25, isStill: true }, 1],
    ['the speed is 0', { time: 0.25, isStill: false }, 0],
  ])('is the still phase when %s', (_name, frame, speed) => {
    expect(cycleFramePhase(frame, 1, speed)).toBe(CYCLE_STILL_PHASE)
  })
})
