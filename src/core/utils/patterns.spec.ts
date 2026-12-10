import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  drawPattern,
  PATTERN_KINDS,
  PATTERN_SIZE,
  patternDataUrl,
  patternShapes,
  patternSvg,
  patternTile,
} from './patterns'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const colors = { background: 'rgba(0, 0, 255, 1)', stroke: '#ffffff' }

/** Contexto 2D que apunta cada llamada como `método(nº de argumentos)`. */
function fakeContext() {
  const calls: string[] = []
  const target: Record<string, unknown> = { calls }
  return new Proxy(target, {
    get(object, key: string) {
      if (key in object) return object[key]
      return (...args: unknown[]) => {
        calls.push(`${key}(${args.length})`)
      }
    },
    set(object, key: string, value) {
      object[key] = value
      return true
    },
  }) as unknown as CanvasRenderingContext2D & { calls: string[] }
}

function mockCanvas() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => fakeContext() as never,
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAA')
}

describe('drawPattern', () => {
  it.each(PATTERN_KINDS)('paints the background and then the "%s" pattern', (kind) => {
    const ctx = fakeContext()
    drawPattern(ctx, kind, colors)
    expect(ctx.calls.slice(0, 2)).toEqual(['clearRect(4)', 'fillRect(4)'])
    expect(ctx.calls.length).toBeGreaterThan(2)
    expect(ctx.strokeStyle).toBe('#ffffff')
  })

  it('draws the diagonals with their corner pieces, so the tile matches its neighbours', () => {
    const ctx = fakeContext()
    drawPattern(ctx, 'diagonal', colors)
    expect(ctx.calls.filter((call) => call === 'stroke(0)')).toHaveLength(3)
  })

  it('draws the dots as a filled circle', () => {
    const ctx = fakeContext()
    drawPattern(ctx, 'dots', colors)
    expect(ctx.calls).toContain('arc(5)')
    expect(ctx.calls).toContain('fill(0)')
  })
})

describe('patternShapes', () => {
  it.each(PATTERN_KINDS)('draws something for "%s"', (kind) => {
    const { lines, dots } = patternShapes(kind)
    expect(lines.length + dots.length).toBeGreaterThan(0)
  })

  it('matches the calls of drawPattern', () => {
    for (const kind of PATTERN_KINDS) {
      const ctx = fakeContext()
      drawPattern(ctx, kind, colors)
      const { lines, dots } = patternShapes(kind)
      expect(ctx.calls.filter((call) => call === 'stroke(0)')).toHaveLength(lines.length)
      expect(ctx.calls.filter((call) => call === 'arc(5)')).toHaveLength(dots.length)
    }
  })
})

describe('patternSvg', () => {
  it('draws the same tile as a pattern element', () => {
    const svg = patternSvg('p1', 'grid', colors)
    expect(svg).toContain(
      `<pattern id="p1" patternUnits="userSpaceOnUse" width="${PATTERN_SIZE}" height="${PATTERN_SIZE}">`,
    )
    expect(svg).toContain('fill="rgba(0, 0, 255, 1)"')
    expect(svg.match(/<line /g)).toHaveLength(patternShapes('grid').lines.length)
    expect(svg).toContain('stroke="#ffffff"')
  })

  it('draws the dots as circles', () => {
    expect(patternSvg('p2', 'dots', colors)).toContain(
      '<circle cx="5" cy="5" r="1.8" fill="#ffffff"/>',
    )
  })

  it('parses as SVG', () => {
    const doc = new DOMParser().parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg"><defs>${patternSvg('p3', 'diagonal', colors)}</defs></svg>`,
      'image/svg+xml',
    )
    expect(doc.querySelector('parsererror')).toBeNull()
    expect(doc.querySelectorAll('pattern line')).toHaveLength(3)
  })

  it('escapes the colors', () => {
    expect(patternSvg('p4', 'dots', { background: '"><x', stroke: '#000' })).not.toContain('"><x')
  })
})

describe('patternTile', () => {
  it('draws the scaled tile and reuses it', () => {
    mockCanvas()
    const tile = patternTile('grid', { ...colors, stroke: '#010101' }, 2)
    expect(tile).toBeInstanceOf(HTMLCanvasElement)
    expect(tile?.width).toBe(20)
    expect(patternTile('grid', { ...colors, stroke: '#010101' }, 2)).toBe(tile)
  })

  it('returns null without canvas (and the engine fills with the plain color)', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(patternTile('vertical', { ...colors, stroke: '#020202' })).toBeNull()
    expect(patternDataUrl('vertical', { ...colors, stroke: '#020202' })).toBeNull()
  })

  it('also returns null when creating the canvas fails', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('sin canvas')
    })
    expect(patternTile('horizontal', { ...colors, stroke: '#030303' })).toBeNull()
  })

  it('returns the tile as a PNG data URL', () => {
    mockCanvas()
    expect(patternDataUrl('dots', { ...colors, stroke: '#040404' })).toBe(
      'data:image/png;base64,AAA',
    )
  })
})
