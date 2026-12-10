import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MARKER_GLOW,
  createIconPathResolver,
  drawMarker,
  keepIconPath,
  legendMarker,
  markerGeometry,
  markerIconKey,
  markerImageId,
  markerSvg,
  parseMarkerImageId,
  type MarkerCanvasContext,
  type MarkerSymbol,
} from './markerSymbol'

const ICON = 'M12 2L2 22h20z'

function symbol(overrides: Partial<MarkerSymbol> = {}): MarkerSymbol {
  return {
    shape: 'pin',
    size: 20,
    color: '#ff0000',
    strokeColor: '#ffffff',
    strokeWidth: 2,
    icon: ICON,
    iconColor: '#ffffff',
    anchor: 'bottom',
    glow: '',
    ...overrides,
  }
}

/** Coordenadas numéricas de un trazado, en pares `[x, y]` (sin los parámetros de los arcos). */
function pathPoints(d: string): [number, number][] {
  const points: [number, number][] = []
  for (const [, command, args] of d.matchAll(/([MLAHVZ])([^MLAHVZ]*)/g)) {
    const numbers = (args ?? '').trim().split(/\s+/).filter(Boolean).map(Number)
    if (command === 'M' || command === 'L') points.push([numbers[0]!, numbers[1]!])
    if (command === 'A') points.push([numbers[5]!, numbers[6]!])
  }
  return points
}

describe('markerGeometry', () => {
  it('puts the tip of a bottom-anchored pin at the center of its box', () => {
    const geometry = markerGeometry(symbol())
    const [tip] = pathPoints(geometry.shape)
    expect(tip).toEqual([geometry.width / 2, geometry.height / 2])
  })

  it('puts the center of a center-anchored shape at the center of its box', () => {
    const geometry = markerGeometry(symbol({ shape: 'diamond', anchor: 'center' }))
    const xs = pathPoints(geometry.shape).map(([x]) => x)
    const ys = pathPoints(geometry.shape).map(([, y]) => y)
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(geometry.width / 2, 5)
    expect((Math.min(...ys) + Math.max(...ys)) / 2).toBeCloseTo(geometry.height / 2, 5)
  })

  it.each(['pin', 'circle', 'square', 'diamond', 'none'] as const)(
    'keeps the %s and its stroke inside a box of whole pixels',
    (shape) => {
      const geometry = markerGeometry(symbol({ shape, strokeWidth: 3 }))
      expect(Number.isInteger(geometry.width)).toBe(true)
      expect(Number.isInteger(geometry.height)).toBe(true)
      for (const [x, y] of pathPoints(geometry.shape)) {
        expect(x).toBeGreaterThanOrEqual(1.5)
        expect(x).toBeLessThanOrEqual(geometry.width - 1.5)
        expect(y).toBeGreaterThanOrEqual(1.5)
        expect(y).toBeLessThanOrEqual(geometry.height - 1.5)
      }
    },
  )

  it('makes the pin taller than wide and the other shapes as tall as wide', () => {
    const pin = markerGeometry(symbol({ anchor: 'center', strokeWidth: 0 }))
    const square = markerGeometry(symbol({ shape: 'square', anchor: 'center', strokeWidth: 0 }))
    // Alto de la forma = caja menos el margen de suavizado (1 px por lado), redondeado arriba.
    expect(pin.height).toBe(2 * Math.ceil(27 / 2 + 1))
    expect(square.height).toBe(square.width)
  })

  it('leaves room for the glow of the selected marker', () => {
    const plain = markerGeometry(symbol())
    const selected = markerGeometry(symbol({ glow: '#2563eb' }))
    expect(selected.width - plain.width).toBe(2 * MARKER_GLOW.padding)
  })

  it('fits the icon inside the shape and fills the box without a shape', () => {
    const inPin = markerGeometry(symbol()).icon
    const bare = markerGeometry(symbol({ shape: 'none', anchor: 'center', strokeWidth: 0 }))
    expect(inPin.scale).toBeCloseTo((20 * 0.6) / 24, 5)
    expect(bare.icon.scale).toBeCloseTo(20 / 24, 5)
    expect(bare.shape).toBe('')
    expect(bare.icon.x + 10).toBeCloseTo(bare.width / 2, 5)
  })
})

describe('markerSvg', () => {
  it('draws the shape with its stroke and the icon in its own color', () => {
    const svg = markerSvg(symbol())
    expect(svg).toMatch(/^<svg [^>]*overflow="visible"/)
    expect(svg).toContain('fill="#ff0000" stroke="#ffffff" stroke-width="2"')
    expect(svg).toContain(`d="${ICON}"`)
    expect(svg.match(/<path /g)).toHaveLength(2)
  })

  it('outlines a bare icon with its stroke, behind the fill', () => {
    const svg = markerSvg(symbol({ shape: 'none', strokeWidth: 1, color: '#00ff00' }))
    expect(svg.match(/<path /g)).toHaveLength(1)
    expect(svg).toContain('fill="#00ff00"')
    expect(svg).toContain('paint-order="stroke"')
  })

  it('scales the drawing and rotates it around the anchor', () => {
    const geometry = markerGeometry(symbol())
    const svg = markerSvg(symbol(), { scale: 0.5, rotation: 90 })
    expect(svg).toContain(`width="${geometry.width / 2}"`)
    expect(svg).toContain(`rotate(90 ${geometry.width / 2} ${geometry.height / 2})`)
  })

  it('escapes colors and paths that could break out of the attribute', () => {
    const svg = markerSvg(symbol({ color: '"><script>alert(1)</script>', icon: 'M0 0"/>' }))
    expect(svg).not.toContain('<script>')
    expect(svg).toContain('&quot;&gt;&lt;script&gt;')
  })
})

describe('drawMarker', () => {
  function fakeContext() {
    const calls: string[] = []
    const context = {
      save: vi.fn(() => calls.push('save')),
      restore: vi.fn(() => calls.push('restore')),
      scale: vi.fn(),
      translate: vi.fn(),
      fill: vi.fn((path: { d: string }) =>
        calls.push(`fill ${path.d === ICON ? 'icon' : 'shape'}`),
      ),
      stroke: vi.fn((path: { d: string }) =>
        calls.push(`stroke ${path.d === ICON ? 'icon' : 'shape'}`),
      ),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 0,
      lineJoin: 'miter',
      shadowColor: '',
      shadowBlur: 0,
    }
    return { context: context as unknown as MarkerCanvasContext, calls, raw: context }
  }
  const createPath = (d: string) => ({ d }) as unknown as Path2D

  it('fills and strokes the shape, then fills the icon', () => {
    const { context, calls, raw } = fakeContext()
    drawMarker(context, symbol(), 2, createPath)
    expect(raw.scale).toHaveBeenNthCalledWith(1, 2, 2)
    expect(calls).toEqual(['fill shape', 'stroke shape', 'save', 'fill icon', 'restore'])
    expect(raw.fillStyle).toBe('#ffffff')
  })

  it('draws the glow of a selected marker first, in physical pixels', () => {
    const { context, calls, raw } = fakeContext()
    const blurs: number[] = []
    raw.fill.mockImplementation((path: { d: string }) => {
      blurs.push(raw.shadowBlur)
      return calls.push(`fill ${path.d === ICON ? 'icon' : 'shape'}`)
    })
    drawMarker(context, symbol({ glow: '#2563eb' }), 2, createPath)
    expect(calls.slice(0, 6)).toEqual([
      'save',
      'fill shape',
      'restore',
      'save',
      'fill shape',
      'restore',
    ])
    expect(blurs.slice(0, 2)).toEqual([MARKER_GLOW.blur * 2, MARKER_GLOW.haloBlur * 2])
  })

  it('outlines a bare icon before filling it with the marker color', () => {
    const { context, calls, raw } = fakeContext()
    drawMarker(context, symbol({ shape: 'none', strokeWidth: 1 }), 1, createPath)
    expect(calls).toEqual(['save', 'stroke icon', 'fill icon', 'restore'])
    expect(raw.fillStyle).toBe('#ff0000')
  })
})

describe('marker image ids', () => {
  it('round-trips every field through the id', () => {
    const marker = symbol({ glow: 'rgba(37,99,235,1)', strokeWidth: 1.5 })
    const key = markerIconKey(marker.icon)
    const id = markerImageId({ ...marker, icon: key })
    expect(parseMarkerImageId(id, (candidate) => (candidate === key ? ICON : undefined))).toEqual(
      marker,
    )
  })

  it('keeps markers without an icon without a key', () => {
    expect(markerIconKey('')).toBe('')
    const id = markerImageId({ ...symbol({ icon: '' }), icon: '' })
    expect(parseMarkerImageId(id, () => undefined)?.icon).toBe('')
  })

  it('gives different icons different keys', () => {
    expect(markerIconKey(ICON)).not.toBe(markerIconKey('M4 4h16v16H4z'))
    expect(markerIconKey(ICON)).toMatch(/^i[0-9a-z]+$/)
  })

  it.each([
    ['another prefix', 'otra|pin|20|a|b|1||c|bottom|'],
    ['missing fields', 'gb-marker|pin|20'],
    ['an unknown shape', 'gb-marker|star|20|a|b|1||c|bottom|'],
    ['a size that is not a number', 'gb-marker|pin|grande|a|b|1||c|bottom|'],
    ['an unknown icon key', 'gb-marker|pin|20|a|b|1|ixyz|c|bottom|'],
  ])('rejects an id with %s', (_case, id) => {
    expect(parseMarkerImageId(id, () => undefined)).toBeNull()
  })
})

describe('icon path resolvers', () => {
  afterEach(() => vi.restoreAllMocks())

  it('keeps paths and drops names without a resolver', () => {
    expect(keepIconPath(ICON)).toBe(ICON)
    expect(keepIconPath('mdi:waves')).toBe('')
  })

  it('translates names with the provideIcons resolver', () => {
    const resolve = createIconPathResolver((name) =>
      name === 'mdi:waves' ? { path: ICON } : undefined,
    )
    expect(resolve('mdi:waves')).toBe(ICON)
    expect(resolve(ICON)).toBe(ICON)
  })

  it('warns once for a name that does not give a path', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolve = createIconPathResolver(() => ({ class: 'mdi mdi-waves' }))
    expect(resolve('mdi-waves')).toBe('')
    expect(resolve('mdi-waves')).toBe('')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]?.[0]).toContain('mdi-waves')
  })
})

describe('legendMarker', () => {
  it('anchors the marker of a legend row at its center, without glow', () => {
    expect(
      legendMarker({
        type: 'marker',
        shape: 'pin',
        color: 'red',
        size: 20,
        opacity: 1,
        icon: ICON,
      }),
    ).toEqual({
      shape: 'pin',
      size: 20,
      color: 'red',
      strokeColor: 'transparent',
      strokeWidth: 0,
      icon: ICON,
      iconColor: '#ffffff',
      anchor: 'center',
      glow: '',
    })
  })

  it('gives nothing for the other symbols', () => {
    expect(legendMarker({ type: 'circle', color: 'red', size: 10, opacity: 1 })).toBeUndefined()
    expect(legendMarker(undefined)).toBeUndefined()
  })
})
