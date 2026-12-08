import { describe, expect, it, vi } from 'vitest'
import {
  clusterBoxSize,
  clusterImageId,
  clusterSvg,
  drawCluster,
  parseClusterImageId,
  type ClusterSymbol,
} from './clusterSymbol'

const PLAIN: ClusterSymbol = {
  radius: 18,
  color: '#2563eb',
  opacity: 0.9,
  strokeColor: '#ffffff',
  strokeWidth: 2,
  ring: null,
}

const DONUT: ClusterSymbol = {
  ...PLAIN,
  ring: {
    width: 5,
    segments: [
      { count: 3, color: 'rgb(255, 0, 0)' },
      { count: 0, color: '#00ff00' },
      { count: 1, color: '#888888' },
    ],
  },
}

function fakeContext() {
  return {
    arc: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
  }
}

describe('clusterBoxSize', () => {
  it('fits the circle, half the stroke and a margin', () => {
    expect(clusterBoxSize(PLAIN)).toBe(2 * (18 + 1 + 1))
    expect(clusterBoxSize({ ...PLAIN, strokeWidth: 3 })).toBe(Math.ceil(2 * (18 + 1.5 + 1)))
  })
})

describe('clusterSvg', () => {
  it('draws the circle with its opacity and the stroke', () => {
    const svg = clusterSvg(PLAIN)
    expect(svg).toContain('r="18" fill="#2563eb" fill-opacity="0.9"')
    expect(svg).toContain('stroke="#ffffff" stroke-width="2"')
    expect(svg).not.toContain('<path')
  })

  it('leaves out the stroke when its width is 0', () => {
    expect(clusterSvg({ ...PLAIN, strokeWidth: 0 })).not.toContain('stroke=')
  })

  it('draws a ring sector per category with points', () => {
    const svg = clusterSvg(DONUT)
    expect(svg.match(/<path/g)).toHaveLength(2)
    expect(svg).toContain('r="13"')
    expect(svg).not.toContain('#00ff00')
  })

  it('splits a full-turn sector in two halves, which SVG can draw', () => {
    const full = clusterSvg({
      ...DONUT,
      ring: { width: 5, segments: [{ count: 4, color: 'red' }] },
    })
    expect(full.match(/M/g)).toHaveLength(2)
  })

  it('escapes the colors', () => {
    expect(clusterSvg({ ...PLAIN, color: '"><script>' })).not.toContain('<script>')
  })
})

describe('drawCluster', () => {
  it('draws the circle, a sector per category with points and the stroke', () => {
    const context = fakeContext()
    drawCluster(context as unknown as CanvasRenderingContext2D, DONUT, 2)
    // Círculo + dos arcos por cada uno de los dos trozos + borde.
    expect(context.arc).toHaveBeenCalledTimes(1 + 2 * 2 + 1)
    expect(context.fill).toHaveBeenCalledTimes(3)
    expect(context.stroke).toHaveBeenCalledOnce()
    expect(context.lineWidth).toBe(4)
  })

  it('starts the ring at the top', () => {
    const context = fakeContext()
    drawCluster(context as unknown as CanvasRenderingContext2D, DONUT, 1)
    const [, , , start] = context.arc.mock.calls[1] ?? []
    expect(start).toBeCloseTo(-Math.PI / 2)
  })

  it('does not stroke without a stroke width', () => {
    const context = fakeContext()
    drawCluster(context as unknown as CanvasRenderingContext2D, { ...PLAIN, strokeWidth: 0 }, 1)
    expect(context.stroke).not.toHaveBeenCalled()
  })
})

describe('clusterImageId', () => {
  it.each([
    ['without ring', PLAIN],
    ['with ring', DONUT],
  ])('reads back the symbol it encodes (%s)', (_name, symbol) => {
    expect(parseClusterImageId(clusterImageId(symbol))).toEqual(symbol)
  })

  it.each(['gb-marker|1', 'gb-cluster|x|red|1|white|2|0', 'gb-cluster|18', 'otra'])(
    'rejects %s',
    (id) => {
      expect(parseClusterImageId(id)).toBeNull()
    },
  )
})
