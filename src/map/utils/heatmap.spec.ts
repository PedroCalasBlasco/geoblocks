import { describe, expect, it } from 'vitest'
import {
  accumulateHeatmap,
  colorizeHeatmap,
  HEATMAP_GAUSS_COEF,
  HEATMAP_PALETTE_SIZE,
  HEATMAP_ZERO,
  heatmapExtent,
  heatmapKernel,
  heatmapPalette,
} from './heatmap'

function paletteAt(palette: Uint8ClampedArray, index: number): number[] {
  return [...palette.slice(index * 4, index * 4 + 4)]
}

describe('heatmapKernel', () => {
  it('gives weight × the gaussian coefficient at the point itself', () => {
    expect(heatmapKernel(0, 20, 1)).toBeCloseTo(HEATMAP_GAUSS_COEF)
    expect(heatmapKernel(0, 20, 2)).toBeCloseTo(2 * HEATMAP_GAUSS_COEF)
  })

  it('falls with the distance as exp(-4.5 d²), with d in radii', () => {
    expect(heatmapKernel(10, 20, 1)).toBeCloseTo(HEATMAP_GAUSS_COEF * Math.exp(-4.5 * 0.25))
  })

  it.each([
    [0, 1],
    [20, 0],
    [20, -1],
  ])('gives nothing with radius %d and weight %d', (radius, weight) => {
    expect(heatmapKernel(0, radius, weight)).toBe(0)
  })

  it('gives nothing beyond the extent of the point', () => {
    const extent = heatmapExtent(20, 1)
    expect(heatmapKernel(extent + 0.01, 20, 1)).toBe(0)
  })
})

describe('heatmapExtent', () => {
  it('is where the contribution falls to the MapLibre threshold', () => {
    const extent = heatmapExtent(20, 1)
    expect(heatmapKernel(extent - 1e-9, 20, 1)).toBeCloseTo(HEATMAP_ZERO, 8)
  })

  it('reaches farther with more weight and scales with the radius', () => {
    expect(heatmapExtent(20, 4)).toBeGreaterThan(heatmapExtent(20, 1))
    expect(heatmapExtent(40, 1)).toBeCloseTo(2 * heatmapExtent(20, 1))
  })

  it('is 0 for a weight too small to show', () => {
    expect(heatmapExtent(20, HEATMAP_ZERO / 2)).toBe(0)
  })
})

describe('accumulateHeatmap', () => {
  const size = 41

  it('adds a symmetric bell centered on the point', () => {
    const density = new Float32Array(size * size)
    accumulateHeatmap(density, size, size, [{ x: 20.5, y: 20.5, weight: 1 }], 10)
    const at = (x: number, y: number) => density[y * size + x] ?? 0
    expect(at(20, 20)).toBeCloseTo(HEATMAP_GAUSS_COEF)
    expect(at(15, 20)).toBeCloseTo(at(25, 20))
    expect(at(20, 15)).toBeCloseTo(at(15, 20))
    expect(at(0, 0)).toBe(0)
  })

  it('gives each pixel the kernel at the distance from its center to the point', () => {
    const density = new Float32Array(size * size)
    accumulateHeatmap(density, size, size, [{ x: 20.5, y: 20.5, weight: 2 }], 10)
    for (const [x, y] of [
      [26, 20],
      [24, 23],
      [20, 31],
    ] as const) {
      const distance = Math.hypot(x - 20, y - 20)
      expect(density[y * size + x]).toBeCloseTo(heatmapKernel(distance, 10, 2), 6)
    }
  })

  it('sums the points that overlap', () => {
    const one = new Float32Array(size * size)
    const two = new Float32Array(size * size)
    const point = { x: 20.5, y: 20.5, weight: 1 }
    accumulateHeatmap(one, size, size, [point], 10)
    accumulateHeatmap(two, size, size, [point, point], 10)
    expect(two[20 * size + 20]).toBeCloseTo(2 * (one[20 * size + 20] ?? 0))
  })

  it('draws the part of a point near the edge that falls inside', () => {
    const density = new Float32Array(size * size)
    accumulateHeatmap(density, size, size, [{ x: -2, y: 20, weight: 1 }], 10)
    expect(density[20 * size]).toBeGreaterThan(0)
  })
})

describe('heatmapPalette', () => {
  it('has the 256 colors MapLibre samples, from the first stop to the last', () => {
    const palette = heatmapPalette([
      [0, 'rgba(0, 0, 0, 0)'],
      [1, '#ff0000'],
    ])
    expect(palette).toHaveLength(HEATMAP_PALETTE_SIZE * 4)
    expect(paletteAt(palette, 0)[3]).toBe(0)
    expect(paletteAt(palette, HEATMAP_PALETTE_SIZE - 1)).toEqual([255, 0, 0, 255])
  })

  it('mixes the channels straight, as MapLibre interpolates colors', () => {
    const palette = heatmapPalette([
      [0, 'rgba(0, 0, 0, 0)'],
      [1, '#ff0000'],
    ])
    const [r, g, b, a] = paletteAt(palette, 128)
    expect(r).toBeCloseTo(128, -1)
    expect([g, b]).toEqual([0, 0])
    expect(a).toBeCloseTo(128, -1)
  })

  it('holds the end colors outside the stops', () => {
    const palette = heatmapPalette([
      [0.5, '#0000ff'],
      [1, '#ff0000'],
    ])
    expect(paletteAt(palette, 0)).toEqual([0, 0, 255, 255])
  })
})

describe('colorizeHeatmap', () => {
  it('paints each pixel with the color of its density, clamped between 0 and 1', () => {
    const palette = heatmapPalette([
      [0, '#000000'],
      [1, '#ffffff'],
    ])
    const density = new Float32Array([0, 0.5, 3, -1])
    const pixels = new Uint8ClampedArray(16)
    colorizeHeatmap(density, palette, pixels)
    expect([...pixels.slice(0, 4)]).toEqual([0, 0, 0, 255])
    expect(pixels[4]).toBeCloseTo(128, -1)
    expect([...pixels.slice(8, 12)]).toEqual([255, 255, 255, 255])
    expect([...pixels.slice(12, 16)]).toEqual([0, 0, 0, 255])
  })
})
