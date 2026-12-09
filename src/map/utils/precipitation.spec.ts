import { describe, expect, it } from 'vitest'
import {
  DRIFT_PIXELS_PER_SECOND,
  DROP_ALPHA_STEPS,
  MAX_DROPS,
  PRECIPITATION_CELL,
  DROPS_PER_PIXEL,
  dropAlpha,
  dropCount,
  dropLife,
  dropVelocity,
  flakeRadius,
  rainStreak,
  spawnWeight,
  strengthOf,
  windDrift,
} from './precipitation'

describe('strengthOf', () => {
  it('maps the range to 0..1 and clips above it', () => {
    expect(strengthOf(15, [0, 30])).toBe(0.5)
    expect(strengthOf(45, [0, 30])).toBe(1)
  })

  it('has nothing at or below the start of the range, or without a value', () => {
    expect(strengthOf(0, [0, 30])).toBe(0)
    expect(strengthOf(-1, [0, 30])).toBe(0)
    expect(strengthOf(Number.NaN, [0, 30])).toBe(0)
  })
})

describe('spawnWeight', () => {
  it('is 0 without precipitation', () => {
    expect(spawnWeight(0, 'rain')).toBe(0)
    expect(spawnWeight(0.005, 'snow')).toBe(0)
  })

  it('shows the drizzle and grows with the intensity', () => {
    const weights = [0.02, 0.25, 0.5, 1].map((strength) => spawnWeight(strength, 'rain'))
    expect(weights[0]).toBeGreaterThan(0.12)
    for (let index = 1; index < weights.length; index++) {
      expect(weights[index]).toBeGreaterThan(weights[index - 1] ?? 0)
    }
    expect(spawnWeight(1, 'rain')).toBe(1)
  })

  it('has fewer flakes than drops for the same intensity', () => {
    expect(spawnWeight(0.5, 'snow')).toBeLessThan(spawnWeight(0.5, 'rain'))
  })
})

describe('dropCount', () => {
  it('puts DROPS_PER_PIXEL drops in each pixel of a cell at full weight', () => {
    expect(dropCount(10, 1)).toBe(Math.round(10 * PRECIPITATION_CELL ** 2 * DROPS_PER_PIXEL))
    expect(dropCount(10, 2)).toBe(Math.round(20 * PRECIPITATION_CELL ** 2 * DROPS_PER_PIXEL))
  })

  it('stops at MAX_DROPS', () => {
    expect(dropCount(1e9, 1)).toBe(MAX_DROPS)
  })
})

describe('windDrift', () => {
  it('pushes east and up the screen with a wind to the north-east', () => {
    expect(windDrift(10, 10, 20)).toEqual([
      DRIFT_PIXELS_PER_SECOND / 2,
      -DRIFT_PIXELS_PER_SECOND / 2,
    ])
  })

  it('does not push in a field without speed', () => {
    const [x, y] = windDrift(4, 2, 0)
    expect(Math.abs(x) + Math.abs(y)).toBe(0)
  })
})

describe('dropVelocity', () => {
  it('makes rain fall fast and slant with the wind', () => {
    const [vx, vy] = dropVelocity('rain', [10, 0], 0, 0)
    expect(vx).toBeGreaterThan(10)
    expect(vy).toBeGreaterThan(50)
  })

  it('makes snow fall slowly and sway', () => {
    const still = dropVelocity('snow', [0, 0], 0, 0)
    const swaying = dropVelocity('snow', [0, 0], 1, 0)
    expect(still[1]).toBeLessThan(dropVelocity('rain', [0, 0], 0, 0)[1] / 2)
    expect(swaying[0]).not.toBe(still[0])
    expect(dropVelocity('rain', [0, 0], 1, 0)[0]).toBe(0)
  })
})

describe('rainStreak', () => {
  it('points back along the velocity and grows with the intensity', () => {
    const [dx, dy] = rainStreak([0, 70], 0)
    expect(dx).toBe(0)
    expect(dy).toBeGreaterThan(0)
    expect(Math.hypot(...rainStreak([30, 40], 1))).toBeGreaterThan(Math.hypot(dx, dy))
  })
})

describe('dropAlpha', () => {
  it('fades in and out, in steps', () => {
    expect(dropAlpha('snow', 0, 2, 1)).toBe(0)
    expect(dropAlpha('snow', 1, 2, 1)).toBe(1)
    expect(dropAlpha('snow', 2, 2, 1)).toBe(0)
    const alpha = dropAlpha('rain', 0.05, 0.4, 0.4)
    expect(alpha * DROP_ALPHA_STEPS).toBeCloseTo(Math.round(alpha * DROP_ALPHA_STEPS))
  })

  it('makes heavy rain more opaque than light rain', () => {
    expect(dropAlpha('rain', 0.2, 0.4, 1)).toBeGreaterThan(dropAlpha('rain', 0.2, 0.4, 0))
  })

  it('is 0 without a life', () => {
    expect(dropAlpha('rain', 0, 0, 1)).toBe(0)
  })
})

describe('dropLife and flakeRadius', () => {
  it('lets snow live longer than rain', () => {
    expect(dropLife('snow', 0)).toBeGreaterThan(dropLife('rain', 1))
  })

  it('makes flakes bigger where it snows more', () => {
    expect(flakeRadius(1, 0.5)).toBeGreaterThan(flakeRadius(0, 0.5))
  })
})
