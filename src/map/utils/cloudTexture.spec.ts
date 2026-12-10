import { describe, expect, it } from 'vitest'
import {
  CLOUD_CYCLE,
  CLOUD_PIXELS_PER_SECOND,
  blendedNoise,
  cloudDrift,
  MIN_DENSITY,
  cloudAlpha,
  cloudNoise,
  densityOf,
  fbm,
  flowPhases,
} from './cloudTexture'

describe('flowPhases', () => {
  it('starts with the first layer fresh and hidden', () => {
    expect(flowPhases(0)).toEqual({ first: 0, second: 0.5, weight: 1 })
  })

  it('shows only the first layer when the second starts again', () => {
    const half = flowPhases(CLOUD_CYCLE / 2)
    expect(half.first).toBeCloseTo(0.5)
    expect(half.second).toBeCloseTo(0)
    expect(half.weight).toBeCloseTo(0)
  })

  it('repeats every cycle, also before 0', () => {
    expect(flowPhases(0.7 + 3 * CLOUD_CYCLE).first).toBeCloseTo(flowPhases(0.7).first)
    expect(flowPhases(-CLOUD_CYCLE / 4).first).toBeCloseTo(0.75)
  })
})

describe('fbm', () => {
  it('stays between 0 and 1 and is deterministic', () => {
    for (let index = 0; index < 200; index++) {
      const value = fbm(index * 0.37, index * -1.13, 4)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
      expect(fbm(index * 0.37, index * -1.13, 4)).toBe(value)
    }
  })

  it('varies smoothly: close points are closer than far ones', () => {
    let near = 0
    let far = 0
    for (let index = 0; index < 100; index++) {
      const x = index * 3.1
      near += Math.abs(fbm(x, 2, 3) - fbm(x + 0.05, 2, 3))
      far += Math.abs(fbm(x, 2, 3) - fbm(x + 5, 2, 3))
    }
    expect(near).toBeLessThan(far / 5)
  })

  it('works with the large coordinates of the world at high zoom', () => {
    const value = fbm(262_144 / 38, 180_000 / 38, 4)
    expect(Number.isFinite(value)).toBe(true)
  })
})

describe('cloudNoise', () => {
  const EAST: [number, number] = [1, 0]

  it('gives the two layers different textures', () => {
    let differences = 0
    for (let index = 0; index < 50; index++) {
      const point: [number, number] = [index * 13, index * 7]
      if (cloudNoise('clouds', point, 0, 38, EAST) !== cloudNoise('clouds', point, 1, 38, EAST))
        differences++
    }
    expect(differences).toBeGreaterThan(45)
  })

  it('stretches the haze along the wind', () => {
    let along = 0
    let across = 0
    for (let index = 0; index < 200; index++) {
      const point: [number, number] = [index * 41, index * 29]
      const base = cloudNoise('haze', point, 0, 34, EAST)
      along += Math.abs(base - cloudNoise('haze', [point[0] + 20, point[1]], 0, 34, EAST))
      across += Math.abs(base - cloudNoise('haze', [point[0], point[1] + 20], 0, 34, EAST))
    }
    expect(along).toBeLessThan(across * 0.7)
  })
})

describe('cloudAlpha', () => {
  it.each(['clouds', 'haze'] as const)('is 0 below the minimum density (%s)', (look) => {
    expect(cloudAlpha(look, MIN_DENSITY / 2, 1)).toBe(0)
    expect(cloudAlpha(look, Number.NaN, 1)).toBe(0)
  })

  it('covers more of the sky the denser the clouds, for the same texture', () => {
    const alphas = [0.2, 0.5, 0.8, 1].map((density) => cloudAlpha('clouds', density, 0.6))
    for (let index = 1; index < alphas.length; index++) {
      expect(alphas[index]).toBeGreaterThan(alphas[index - 1] ?? 0)
    }
    expect(cloudAlpha('clouds', 1, 0.5)).toBe(1)
  })

  it('leaves the thin parts of the texture clear when there is little cloud', () => {
    expect(cloudAlpha('clouds', 0.3, 0.3)).toBe(0)
    expect(cloudAlpha('clouds', 0.3, 0.9)).toBeGreaterThan(0)
  })

  it('makes the haze follow the density, with the texture around it', () => {
    expect(cloudAlpha('haze', 1, 0.5)).toBeCloseTo(0.9)
    expect(cloudAlpha('haze', 0.5, 0.5)).toBeCloseTo(0.45)
    expect(cloudAlpha('haze', 1, 1)).toBe(1)
  })
})

describe('densityOf', () => {
  it('maps the range to 0..1 and clips outside it', () => {
    expect(densityOf(50, [0, 100])).toBe(0.5)
    expect(densityOf(-10, [0, 100])).toBe(0)
    expect(densityOf(130, [0, 100])).toBe(1)
  })

  it('has no density without a value', () => {
    expect(densityOf(Number.NaN, [0, 100])).toBe(0)
  })

  it('handles a band with a single value', () => {
    expect(densityOf(5, [5, 5])).toBe(1)
    expect(densityOf(4, [5, 5])).toBe(0)
  })
})

describe('cloudDrift', () => {
  it('moves east and up the screen with a wind to the north-east', () => {
    expect(cloudDrift(10, 10, 20)).toEqual([
      CLOUD_PIXELS_PER_SECOND / 2,
      -CLOUD_PIXELS_PER_SECOND / 2,
    ])
  })

  it('stays put in a field without speed', () => {
    const [x, y] = cloudDrift(5, 3, 0)
    expect(Math.abs(x)).toBe(0)
    expect(Math.abs(y)).toBe(0)
  })
})

describe('blendedNoise', () => {
  const EAST: [number, number] = [1, 0]
  const DRIFT: [number, number] = [8, -4]

  it('shows only the first layer, brought from upwind, when the second starts again', () => {
    const phases = { first: 0.5, second: 0, weight: 0 }
    const upwind: [number, number] = [100 - 8 * CLOUD_CYCLE * 0.5, 50 + 4 * CLOUD_CYCLE * 0.5]
    expect(blendedNoise('clouds', [100, 50], DRIFT, phases, 38, EAST)).toBeCloseTo(
      cloudNoise('clouds', upwind, 0, 38, EAST),
    )
  })

  it('shows only the second layer when the first starts again', () => {
    const phases = { first: 0, second: 0.5, weight: 1 }
    const upwind: [number, number] = [100 - 8 * CLOUD_CYCLE * 0.5, 50 + 4 * CLOUD_CYCLE * 0.5]
    expect(blendedNoise('haze', [100, 50], DRIFT, phases, 34, EAST)).toBeCloseTo(
      cloudNoise('haze', upwind, 1, 34, EAST),
    )
  })
})
