import { describe, expect, it } from 'vitest'
import { coastDistanceField, prepareFieldMask, rasterizeFieldMask } from './fieldMask'
import type { ParticleView } from './particles'
import { parseVectorField, toMercator } from './vectorField'
import {
  breakingWidth,
  buildCrestGrid,
  crestAmplitude,
  crestPhase,
  crestProfile,
  crestSegments,
  crestTravelTimes,
  depthOf,
  foamNoise,
  FULL_HEIGHT,
  type CrestGrid,
} from './waveCrests'

/** Rejilla de celdas de 1 px con dato en todas, dirección y distancia a la costa a mano. */
function gridOf(
  columns: number,
  rows: number,
  direction: [number, number] | null,
  distance: ((column: number, row: number) => number) | null = null,
): CrestGrid {
  const size = columns * rows
  return {
    columns,
    rows,
    cell: 1,
    hasData: new Uint8Array(size).fill(1),
    height: new Float32Array(size).fill(2),
    colorValue: new Float32Array(size).fill(1),
    distance: distance
      ? Float32Array.from({ length: size }, (_, index) =>
          distance(index % columns, Math.floor(index / columns)),
        )
      : null,
    direction,
    period: 10,
  }
}

function at(grid: CrestGrid, values: Float32Array, column: number, row: number): number {
  return values[row * grid.columns + column] ?? Number.NaN
}

/** Gradiente del tiempo de llegada en una celda, por diferencias centradas. */
function gradient(grid: CrestGrid, travel: Float32Array, column: number, row: number) {
  return {
    x: (at(grid, travel, column + 1, row) - at(grid, travel, column - 1, row)) / 2,
    y: (at(grid, travel, column, row + 1) - at(grid, travel, column, row - 1)) / 2,
  }
}

const DIAGONAL: [number, number] = [Math.SQRT1_2, Math.SQRT1_2]
/** Costa vertical en el borde derecho de una rejilla de 80 columnas. */
function eastCoast(column: number): number {
  return 79.5 - column
}

describe('crestTravelTimes', () => {
  it('has no fronts without a direction', () => {
    expect(crestTravelTimes(gridOf(4, 4, null), 10)).toBeNull()
  })

  it('makes straight fronts along the direction without a coast', () => {
    const grid = gridOf(10, 6, [0.6, 0.8])
    const travel = crestTravelTimes(grid, 10)
    expect(travel).not.toBeNull()
    if (!travel) return
    for (const [column, row] of [
      [0, 0],
      [3, 2],
      [9, 5],
    ] as const) {
      expect(at(grid, travel, column, row)).toBeCloseTo(column * 0.6 + row * 0.8, 5)
    }
  })

  it('keeps the fronts straight in deep water, far from the coast', () => {
    const grid = gridOf(80, 40, DIAGONAL, eastCoast)
    const travel = crestTravelTimes(grid, 20)
    if (!travel) throw new Error('sin frentes')
    const deep = gradient(grid, travel, 20, 20)
    expect(deep.x).toBeCloseTo(Math.SQRT1_2, 3)
    expect(deep.y).toBeCloseTo(Math.SQRT1_2, 3)
  })

  it('turns the crests to face the coast in shallow water (refraction)', () => {
    const grid = gridOf(80, 40, DIAGONAL, eastCoast)
    const travel = crestTravelTimes(grid, 20)
    if (!travel) throw new Error('sin frentes')
    const near = gradient(grid, travel, 76, 30)
    // El frente avanza más hacia la costa (x) que a lo largo de ella (y).
    expect(Math.abs(near.y / near.x)).toBeLessThan(0.6)
  })

  it('packs the crests closer near the coast, as the waves slow down', () => {
    const grid = gridOf(80, 40, DIAGONAL, eastCoast)
    const travel = crestTravelTimes(grid, 20)
    if (!travel) throw new Error('sin frentes')
    const deep = gradient(grid, travel, 20, 30)
    const near = gradient(grid, travel, 77, 30)
    expect(Math.hypot(near.x, near.y)).toBeGreaterThan(1.5 * Math.hypot(deep.x, deep.y))
  })

  it('still reaches every cell when the whole view is shallow', () => {
    const grid = gridOf(20, 10, [1, 0], (column) => 20 - column)
    const travel = crestTravelTimes(grid, 100)
    if (!travel) throw new Error('sin frentes')
    expect(Array.from(travel).every(Number.isFinite)).toBe(true)
  })
})

describe('crestPhase', () => {
  it.each([
    [0, 0, 10, 0],
    [3, 0, 10, 0.7],
    [0, 25, 10, 0.5],
    [12, 12, 4, 0],
  ])('travel %d with shift %d and spacing %d is phase %d', (travel, shift, spacing, phase) => {
    expect(crestPhase(travel, shift, spacing)).toBeCloseTo(phase, 9)
  })
})

describe('crestProfile', () => {
  it('peaks at the crest, fades along the back and rises again before the next one', () => {
    expect(crestProfile(0)).toBeCloseTo(1, 9)
    expect(crestProfile(0.5)).toBeLessThan(0.05)
    expect(crestProfile(0.99)).toBeGreaterThan(crestProfile(0.8))
    expect(crestProfile(0.3)).toBeLessThan(crestProfile(0.1))
  })
})

describe('crestAmplitude', () => {
  it.each([
    [0, 1, 0.12],
    [3, 1, 0.57],
    [1, 0.5, 0.375],
    [FULL_HEIGHT, 1, 1],
    [3, 0, 1],
    [-2, 1, 0.12],
  ])('a wave of %d m at depth %d paints with %d', (height, depth, amplitude) => {
    expect(crestAmplitude(height, depth)).toBeCloseTo(amplitude, 9)
  })

  it('grows towards the shore', () => {
    expect(crestAmplitude(1, 0)).toBeGreaterThan(crestAmplitude(1, 0.5))
    expect(crestAmplitude(1, 2)).toBe(crestAmplitude(1, 1))
  })
})

describe('breakingWidth', () => {
  it.each([
    [0, 6],
    [2, 14.8],
    [-1, 6],
  ])('a wave of %d m breaks %d px from the shore', (height, width) => {
    expect(breakingWidth(height)).toBeCloseTo(width, 9)
  })
})

describe('depthOf', () => {
  it('is deep everywhere without a coast', () => {
    expect(depthOf(gridOf(2, 2, [1, 0]), 0, 10)).toBe(1)
  })

  it('goes from 0 at the shore to 1 at the end of the shallow band', () => {
    const grid = gridOf(30, 1, [1, 0], (column) => column)
    expect(depthOf(grid, 0, 20)).toBe(0)
    expect(depthOf(grid, 10, 20)).toBe(0.5)
    expect(depthOf(grid, 25, 20)).toBe(1)
  })
})

describe('crestSegments', () => {
  it('draws the crests as the isolines of the travel time that match a crest now', () => {
    const grid = gridOf(20, 6, [1, 0])
    const travel = crestTravelTimes(grid, 10)
    if (!travel) throw new Error('sin frentes')
    const segments = crestSegments(grid, travel, 1, 4, 10)
    expect(segments.length).toBeGreaterThan(0)
    const xs = new Set(segments.flatMap(({ x0, x1 }) => [x0, x1]))
    // Celdas 1, 5, 9, 13 y 17 (las crestas con un desplazamiento de 1), en su centro.
    expect([...xs].sort((a, b) => a - b)).toEqual([1.5, 5.5, 9.5, 13.5, 17.5])
    expect(segments.every(({ x0, x1, near }) => x0 === x1 && near === 0)).toBe(true)
  })

  it('moves the crests with the shift', () => {
    const grid = gridOf(20, 6, [1, 0])
    const travel = crestTravelTimes(grid, 10)
    if (!travel) throw new Error('sin frentes')
    const xs = crestSegments(grid, travel, 2, 4, 10).map(({ x0 }) => x0)
    expect(Math.min(...xs)).toBe(2.5)
  })

  it('leaves out the cells without data', () => {
    const grid = gridOf(20, 6, [1, 0])
    const travel = crestTravelTimes(grid, 10)
    if (!travel) throw new Error('sin frentes')
    grid.hasData.fill(0)
    expect(crestSegments(grid, travel, 1, 4, 10)).toEqual([])
  })

  it('says how near the coast each piece is', () => {
    const grid = gridOf(40, 6, [1, 0], (column) => 39.5 - column)
    const travel = crestTravelTimes(grid, 20)
    if (!travel) throw new Error('sin frentes')
    const segments = crestSegments(grid, travel, 0.5, 4, 20)
    const nearest = segments.reduce((a, b) => (b.x0 > a.x0 ? b : a))
    const farthest = segments.reduce((a, b) => (b.x0 < a.x0 ? b : a))
    expect(nearest.near).toBeGreaterThan(0.7)
    expect(farthest.near).toBe(0)
  })
})

describe('buildCrestGrid', () => {
  function viewOf(width: number, height: number): ParticleView {
    const northWest = toMercator(-1, 1)
    const southEast = toMercator(1, -1)
    return { x0: northWest.x, y0: northWest.y, x1: southEast.x, y1: southEast.y, width, height }
  }

  const options = {
    cell: 4,
    mask: null,
    coastDistance: null,
    height: 'hs',
    period: 'tp',
    colorBy: 'hs',
  }

  it('samples the bands and averages the period over the view', () => {
    const field = parseVectorField({
      bbox: [-1, -1, 1, 1],
      width: 2,
      height: 2,
      u: [1, 1, 1, 1],
      v: [0, 0, 0, 0],
      values: { hs: [1, 3, 1, 3], tp: [8, 12, 8, 12] },
    })
    const grid = buildCrestGrid(field, viewOf(40, 40), options)
    expect(grid.columns).toBe(10)
    expect(grid.rows).toBe(10)
    expect(Array.from(grid.hasData).every((value) => value === 1)).toBe(true)
    expect(grid.period).toBeCloseTo(10, 1)
    expect(grid.height[0]).toBeLessThan(grid.height[9] ?? 0)
    expect(grid.colorValue[9]).toBe(grid.height[9])
  })

  it('points the direction on screen, with y towards the south', () => {
    const north = parseVectorField({
      bbox: [-1, -1, 1, 1],
      width: 2,
      height: 2,
      u: [0, 0, 0, 0],
      v: [2, 2, 2, 2],
    })
    const grid = buildCrestGrid(north, viewOf(20, 20), { ...options, height: 'speed', period: 8 })
    expect(grid.direction?.[0]).toBeCloseTo(0, 9)
    expect(grid.direction?.[1]).toBeCloseTo(-1, 9)
    expect(grid.period).toBe(8)
  })

  it('weighs the mean direction by the height of the waves', () => {
    const field = parseVectorField({
      bbox: [-1, -1, 1, 1],
      width: 2,
      height: 2,
      u: [1, 0, 1, 0],
      v: [0, -1, 0, -1],
      values: { hs: [0.1, 5, 0.1, 5] },
    })
    const grid = buildCrestGrid(field, viewOf(40, 40), { ...options, period: 10 })
    const [dx = 0, dy = 0] = grid.direction ?? []
    expect(dy).toBeGreaterThan(dx)
  })

  it('leaves out what the mask hides and what the field does not cover', () => {
    const field = parseVectorField({
      bbox: [-1, -1, 0, 1],
      width: 2,
      height: 2,
      u: [1, 1, 1, 1],
      v: [0, 0, 0, 0],
    })
    const prepared = prepareFieldMask({
      outside: {
        type: 'Polygon',
        coordinates: [
          [
            [-1, 0],
            [0, 0],
            [0, 1],
            [-1, 1],
            [-1, 0],
          ],
        ],
      },
    })
    const view = viewOf(40, 40)
    const grid = buildCrestGrid(field, view, {
      ...options,
      height: 'speed',
      period: 10,
      mask: rasterizeFieldMask(prepared, view),
      coastDistance: coastDistanceField(prepared, view, 4, 10),
    })
    // Fuera del campo (este) y dentro del polígono (noroeste), sin dato; en el suroeste, sí.
    expect(grid.hasData[9]).toBe(0)
    expect(grid.hasData[11]).toBe(0)
    expect(grid.hasData[90]).toBe(1)
    expect(grid.distance).toBeNull()
  })
})

describe('foamNoise', () => {
  it('gives a value from 0 to 1 per cell', () => {
    let seed = 0.3
    const noise = foamNoise(30, 20, () => (seed = (seed * 9301 + 0.4927) % 1))
    expect(noise).toHaveLength(600)
    expect(Array.from(noise).every((value) => value >= 0 && value <= 1)).toBe(true)
    expect(new Set(noise).size).toBeGreaterThan(100)
  })

  it('is flat when every random number is the same', () => {
    const noise = foamNoise(10, 10, () => 0.5)
    expect(Array.from(noise).every((value) => Math.abs(value - 0.5) < 1e-6)).toBe(true)
  })
})
