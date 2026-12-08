import { describe, expect, it } from 'vitest'
import type { NumberValue } from '@/map/types/style'
import {
  FLOW_PHASE_STEPS,
  FLOW_SPEED_LEVELS,
  flowDashOffset,
  flowPhaseStep,
  flowSpeedLevels,
  nearestSpeedLevel,
  shiftedDash,
  speedLevelThresholds,
} from './lineFlow'

/** Si el punto `x` de la línea cae en un trazo, según un patrón que se repite. */
function isDash(pattern: number[], x: number): boolean {
  const period = pattern.reduce((sum, length) => sum + length, 0)
  let position = ((x % period) + period) % period
  for (let index = 0; index < pattern.length; index++) {
    const length = pattern[index]!
    if (position < length) return index % 2 === 0
    position -= length
  }
  return false
}

describe('shiftedDash', () => {
  it('is the plain pattern without shift', () => {
    expect(shiftedDash([2, 3], 0)).toEqual([0, 0, 2, 3])
  })

  it.each([0, 0.1, 0.3, 0.5, 0.6, 0.75, 0.99])(
    'moves the pattern forward by %s of its period, keeping the period',
    (fraction) => {
      const pattern = shiftedDash([2, 3], fraction)
      expect(pattern.reduce((sum, length) => sum + length, 0)).toBeCloseTo(5)
      expect(pattern.every((length) => length >= 0)).toBe(true)
      // Cada punto del patrón desplazado es el del original `fraction · periodo` más atrás.
      for (let x = 0.05; x < 10; x += 0.1) {
        expect(isDash(pattern, x)).toBe(isDash([2, 3], x - fraction * 5))
      }
    },
  )

  it('wraps fractions outside 0..1', () => {
    expect(shiftedDash([2, 3], 1.2)).toEqual(shiftedDash([2, 3], 0.2))
    expect(shiftedDash([2, 3], -0.2)).toEqual(shiftedDash([2, 3], 0.8))
  })
})

describe('flowDashOffset', () => {
  it('is zero for the unshifted pattern', () => {
    expect(flowDashOffset(5, 0)).toBe(0)
  })

  it('stays within one period', () => {
    for (let step = 0; step < FLOW_PHASE_STEPS; step++) {
      const offset = flowDashOffset(5, step)
      expect(offset).toBeGreaterThanOrEqual(0)
      expect(offset).toBeLessThan(5)
    }
  })

  // Leaflet mueve el patrón con `stroke-dashoffset` y MapLibre con el patrón
  // desplazado: tienen que pintar los mismos puntos de la línea.
  it.each(Array.from({ length: FLOW_PHASE_STEPS }, (_, step) => step))(
    'draws the same dashes as the shifted pattern at step %i',
    (step) => {
      const offset = flowDashOffset(5, step)
      const shifted = shiftedDash([2, 3], step / FLOW_PHASE_STEPS)
      for (let x = 0.05; x < 10; x += 0.1) {
        expect(isDash([2, 3], x + offset)).toBe(isDash(shifted, x))
      }
    },
  )
})

describe('flowPhaseStep', () => {
  it.each([
    [0, 1, 0],
    [0.5, 1, FLOW_PHASE_STEPS / 2],
    [0.25, 2, FLOW_PHASE_STEPS / 2],
    [1, 1, 0],
    [10.999, 1, FLOW_PHASE_STEPS - 1],
  ])('is at step %s after %s s at %s patterns per second', (time, speed, step) => {
    expect(flowPhaseStep(time, speed)).toBe(step)
  })

  it('stays still with speed 0', () => {
    expect(flowPhaseStep(12.3, 0)).toBe(0)
  })

  it('goes backwards in reverse', () => {
    expect(flowPhaseStep(0.25, 1, true)).toBe(FLOW_PHASE_STEPS - FLOW_PHASE_STEPS / 4)
    expect(flowPhaseStep(0, 1, true)).toBe(0)
  })
})

describe('flowSpeedLevels', () => {
  it.each<[string, NumberValue, number[]]>([
    ['a fixed speed', 1.5, [1.5]],
    [
      'the outputs of a match',
      { property: 'tipo', match: { canal: 2, rio: 1 }, default: 1 },
      [1, 2],
    ],
    [
      'the outputs of steps',
      {
        property: 'q',
        steps: [
          [10, 1],
          [100, 3],
        ],
        default: 0.5,
      },
      [0.5, 1, 3],
    ],
  ])('keeps %s', (_, value, levels) => {
    expect(flowSpeedLevels(value)).toEqual(levels)
  })

  it('spreads a ramp in evenly spaced levels between its ends', () => {
    const levels = flowSpeedLevels({
      property: 'q',
      interpolate: [
        [0, 0.2],
        [500, 2],
      ],
    })
    expect(levels).toHaveLength(FLOW_SPEED_LEVELS)
    expect(levels[0]).toBeCloseTo(0.2)
    expect(levels[FLOW_SPEED_LEVELS - 1]).toBeCloseTo(2)
  })

  it('spreads more categories than levels', () => {
    const match = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`c${i}`, i]))
    expect(flowSpeedLevels({ property: 'c', match, default: 0 })).toHaveLength(FLOW_SPEED_LEVELS)
  })
})

describe('nearestSpeedLevel and speedLevelThresholds', () => {
  const levels = [0.5, 1, 3]

  it.each([
    [0, 0],
    [0.7, 0],
    [0.75, 1],
    [1.9, 1],
    [2, 2],
    [10, 2],
  ])('puts speed %s in level %s, as the thresholds do', (speed, level) => {
    expect(nearestSpeedLevel(levels, speed)).toBe(level)
    const thresholds = speedLevelThresholds(levels)
    expect(thresholds.filter((threshold) => speed >= threshold)).toHaveLength(level)
  })
})
