import { describe, expect, it } from 'vitest'
import type { ViewMask } from './fieldMask'
import {
  createParticleSystem,
  PARTICLE_MAX_LIFE,
  PARTICLE_PIXELS_PER_UNIT,
  particleCount,
  STILL_STEPS,
  stillParticleSegments,
  type ParticleView,
} from './particles'
import { parseVectorField, toMercator } from './vectorField'

/** Viento uniforme hacia el este (u = 2, v = 0) sobre la península. */
const EAST = parseVectorField({
  bbox: [-10, 36, 0, 44],
  width: 2,
  height: 2,
  u: [2, 2, 2, 2],
  v: [0, 0, 0, 0],
})
/** Viento uniforme hacia el norte (u = 0, v = 3). */
const NORTH = parseVectorField({
  bbox: [-10, 36, 0, 44],
  width: 2,
  height: 2,
  u: [0, 0, 0, 0],
  v: [3, 3, 3, 3],
})
/** Sin dato en ninguna celda. */
const EMPTY = parseVectorField({
  bbox: [-10, 36, 0, 44],
  width: 2,
  height: 2,
  u: [null, null, null, null],
  v: [null, null, null, null],
})

function viewOf(west: number, south: number, east: number, north: number): ParticleView {
  const northWest = toMercator(west, north)
  const southEast = toMercator(east, south)
  return {
    x0: northWest.x,
    y0: northWest.y,
    x1: southEast.x,
    y1: southEast.y,
    width: 400,
    height: 300,
  }
}

/** Azar repetible (generador congruencial). */
function seeded(seed = 1): () => number {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

const VIEW = viewOf(-9, 37, -1, 43)

/** Una máscara de la vista que solo deja la mitad izquierda (x < 200). */
function leftHalf(view: ParticleView): ViewMask {
  const cell = 10
  const columns = view.width / cell
  const rows = view.height / cell
  const allowed = new Uint8Array(columns * rows)
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns / 2; column++) allowed[row * columns + column] = 1
  }
  return { columns, rows, cell, allowed }
}

describe('createParticleSystem with a mask and bands', () => {
  it('only moves particles where the mask allows', () => {
    const system = createParticleSystem(NORTH, VIEW, {
      count: 200,
      random: seeded(),
      mask: leftHalf(VIEW),
    })
    const segments = Array.from({ length: 10 }, () => system.step(0.05, 1)).flat()
    expect(segments.length).toBeGreaterThan(0)
    expect(segments.every((segment) => segment.x0 < 200)).toBe(true)
  })

  it('stops a particle that crosses into the masked part', () => {
    // Hacia el este, a 400 px por segundo: en medio segundo, todas cruzan la mitad.
    const system = createParticleSystem(EAST, VIEW, {
      count: 100,
      random: seeded(),
      mask: leftHalf(VIEW),
    })
    for (let index = 0; index < 50; index++) {
      for (const segment of system.step(0.1, 50)) expect(segment.x0).toBeLessThan(200)
    }
  })

  it('carries the value of the band the color depends on', () => {
    const field = parseVectorField({
      bbox: [-10, 36, 0, 44],
      width: 2,
      height: 2,
      // Velocidad 10, fuera del rango de la banda: así se ve de cuál sale el valor.
      u: [10, 10, 10, 10],
      v: [0, 0, 0, 0],
      values: { hs: [1, 3, 1, 3] },
    })
    const system = createParticleSystem(field, VIEW, {
      count: 40,
      random: seeded(),
      colorBy: 'hs',
    })
    const segments = system.step(0.05, 1)
    expect(segments.length).toBeGreaterThan(0)
    for (const segment of segments) {
      expect(segment.value).toBeGreaterThan(1)
      expect(segment.value).toBeLessThan(3)
    }
  })
})

describe('createParticleSystem', () => {
  it('creates the requested particles', () => {
    expect(createParticleSystem(EAST, VIEW, { count: 25, random: seeded() }).count).toBe(25)
  })

  it('moves each particle with the field, in pixels per second', () => {
    const system = createParticleSystem(EAST, VIEW, { count: 40, random: seeded() })
    const segments = system.step(0.05, 1)
    expect(segments.length).toBeGreaterThan(0)
    for (const segment of segments) {
      expect(segment.x1 - segment.x0).toBeCloseTo(2 * PARTICLE_PIXELS_PER_UNIT * 0.05)
      expect(segment.y1).toBeCloseTo(segment.y0)
      expect(segment.value).toBeCloseTo(2)
    }
  })

  it('moves up the canvas when v points north', () => {
    const system = createParticleSystem(NORTH, VIEW, { count: 10, random: seeded() })
    for (const segment of system.step(0.05, 1)) {
      expect(segment.y1).toBeLessThan(segment.y0)
      expect(segment.x1).toBeCloseTo(segment.x0)
    }
  })

  it('scales the displacement with the speed', () => {
    const slow = createParticleSystem(EAST, VIEW, { count: 10, random: seeded(7) }).step(0.05, 1)
    const fast = createParticleSystem(EAST, VIEW, { count: 10, random: seeded(7) }).step(0.05, 2)
    const first = (segments: typeof slow) => {
      const segment = segments[0]!
      return segment.x1 - segment.x0
    }
    expect(first(fast)).toBeCloseTo(first(slow) * 2)
  })

  it('does not move with speed 0', () => {
    const system = createParticleSystem(EAST, VIEW, { count: 10, random: seeded() })
    for (const segment of system.step(0.05, 0)) expect(segment.x1).toBe(segment.x0)
  })

  it('caps a long step, as after a hidden tab', () => {
    const system = createParticleSystem(EAST, VIEW, { count: 10, random: seeded() })
    for (const segment of system.step(5, 1)) {
      expect(segment.x1 - segment.x0).toBeCloseTo(2 * PARTICLE_PIXELS_PER_UNIT * 0.1)
    }
  })

  it('respawns the particles that grow old', () => {
    const system = createParticleSystem(EAST, VIEW, { count: 30, random: seeded() })
    let respawned = 0
    for (let frame = 0; frame < (PARTICLE_MAX_LIFE / 0.1) * 2; frame++) {
      respawned += system.count - system.step(0.1, 1).length
    }
    expect(respawned).toBeGreaterThan(system.count)
  })

  it('keeps every segment start inside the canvas', () => {
    const system = createParticleSystem(EAST, VIEW, { count: 50, random: seeded() })
    for (let frame = 0; frame < 100; frame++) {
      for (const segment of system.step(0.1, 10)) {
        expect(segment.x0).toBeGreaterThanOrEqual(0)
        expect(segment.x0).toBeLessThanOrEqual(VIEW.width)
      }
    }
  })

  it('only spawns where the field has data', () => {
    // La vista va de -20 a 0 y el campo, de -10 a 0: solo la mitad este tiene dato.
    const wide = viewOf(-20, 37, 0, 43)
    const system = createParticleSystem(EAST, wide, { count: 60, random: seeded() })
    const segments = system.step(0.05, 1)
    expect(segments.length).toBeGreaterThan(0)
    for (const segment of segments) expect(segment.x0).toBeGreaterThanOrEqual(wide.width / 2 - 1)
  })

  it('paints nothing over a field without data', () => {
    const system = createParticleSystem(EMPTY, VIEW, { count: 20, random: seeded() })
    expect(system.step(0.05, 1)).toEqual([])
  })
})

describe('stillParticleSegments', () => {
  it('advances each particle a few steps at once', () => {
    const segments = stillParticleSegments(EAST, VIEW, { count: 5, random: seeded() })
    expect(segments.length).toBeGreaterThan(0)
    expect(segments.length).toBeLessThanOrEqual(5 * STILL_STEPS)
  })

  it('is empty over a field without data', () => {
    expect(stillParticleSegments(EMPTY, VIEW, { count: 5, random: seeded() })).toEqual([])
  })
})

describe('particleCount', () => {
  it.each([
    [30, 100, 100, 30],
    [30, 400, 300, 360],
    [10, 55, 55, 3],
    [0, 400, 300, 0],
  ])('density %d in %d × %d px gives %d particles', (density, width, height, expected) => {
    expect(particleCount(density, width, height, 10_000)).toBe(expected)
  })

  it('never goes over the cap', () => {
    expect(particleCount(30, 4000, 3000, 5000)).toBe(5000)
  })
})
