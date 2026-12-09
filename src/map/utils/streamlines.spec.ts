import { describe, expect, it } from 'vitest'
import { traceStreamlines, type StreamlinePoint, type StreamlineSampler } from './streamlines'

const SIZE = { width: 200, height: 120 }

/** La menor distancia entre puntos de dos líneas distintas. */
function closestBetweenLines(lines: StreamlinePoint[][]): number {
  let closest = Number.POSITIVE_INFINITY
  lines.forEach((line, index) => {
    for (const other of lines.slice(index + 1)) {
      for (const a of line) {
        for (const b of other) closest = Math.min(closest, Math.hypot(a.x - b.x, a.y - b.y))
      }
    }
  })
  return closest
}

const EAST: StreamlineSampler = () => [1, 0, 2]

describe('traceStreamlines', () => {
  it('draws parallel lines along a uniform field, one spacing apart', () => {
    const lines = traceStreamlines(EAST, { ...SIZE, spacing: 20 })
    expect(lines.length).toBeGreaterThanOrEqual(5)
    expect(lines.length).toBeLessThanOrEqual(7)
    for (const line of lines) {
      const ys = line.map((point) => point.y)
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(1e-9)
      // De lado a lado de la vista.
      expect(line[0]?.x).toBeLessThan(2)
      expect(line.at(-1)?.x).toBeGreaterThan(SIZE.width - 2)
    }
    const rows = lines.map((line) => line[0]?.y ?? 0).sort((a, b) => a - b)
    rows.slice(1).forEach((y, index) => expect(y - (rows[index] ?? 0)).toBeCloseTo(20, 0))
  })

  it('goes the way of the field and keeps its value at each point', () => {
    const [line] = traceStreamlines(EAST, { ...SIZE, spacing: 30 })
    const xs = line?.map((point) => point.x) ?? []
    expect(xs).toEqual([...xs].sort((a, b) => a - b))
    expect(line?.every((point) => point.value === 2)).toBe(true)
  })

  it('stops a line half a spacing before it meets another', () => {
    // Un sumidero: todas las líneas van hacia el centro y se juntarían sin la parada.
    const sink: StreamlineSampler = (x, y) => {
      const dx = x - 100
      const dy = y - 60
      const r = Math.hypot(dx, dy)
      return r < 1 ? null : [-dx / r, -dy / r, 1]
    }
    const lines = traceStreamlines(sink, { ...SIZE, spacing: 16 })
    expect(lines.length).toBeGreaterThan(5)
    // Medio espaciado, menos lo que puede avanzar un paso antes de comprobarlo.
    expect(closestBetweenLines(lines)).toBeGreaterThanOrEqual(16 * 0.5 - 1.5)
  })

  it('closes a loop instead of going round forever', () => {
    const vortex: StreamlineSampler = (x, y) => {
      const dx = x - 100
      const dy = y - 60
      const r = Math.hypot(dx, dy)
      return r < 1 ? null : [-dy / r, dx / r, 1]
    }
    const lines = traceStreamlines(vortex, { ...SIZE, spacing: 16 })
    // Una vuelta de radio 50 son ~314 px, unos 210 pasos: ninguna línea da muchas.
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThan(500)
  })

  it('stays inside the view and stops where there is no field', () => {
    const half: StreamlineSampler = (x) => (x < 100 ? [1, 0, 1] : null)
    const lines = traceStreamlines(half, { ...SIZE, spacing: 20 })
    expect(lines.length).toBeGreaterThan(0)
    for (const point of lines.flat()) {
      expect(point.x).toBeLessThan(101)
      expect(point.y).toBeGreaterThanOrEqual(0)
      expect(point.y).toBeLessThan(SIZE.height)
    }
  })

  it('draws nothing without a field', () => {
    expect(traceStreamlines(() => null, { ...SIZE, spacing: 20 })).toEqual([])
  })
})
