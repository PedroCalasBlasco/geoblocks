import { describe, expect, it } from 'vitest'
import type { ColorValue } from '@/map/types/style'
import {
  LINE_DECORATION_DEFAULTS,
  lineGradientColorAt,
  resolveLineArrows,
  resolveLineCasing,
  resolveLineFlow,
  resolveLineWaves,
  resolveLineGradient,
} from './line'
import { resolveLayerStyle } from './resolve'

function upper(value: ColorValue): ColorValue {
  return typeof value === 'string' ? value.toUpperCase() : value
}

function keep(color: string): string {
  return color
}

describe('resolveLineCasing', () => {
  it('returns null without casing', () => {
    expect(resolveLineCasing(undefined, upper)).toBeNull()
    expect(resolveLineCasing(false, upper)).toBeNull()
  })

  it('uses the defaults with true', () => {
    expect(resolveLineCasing(true, upper)).toEqual({
      color: LINE_DECORATION_DEFAULTS.casingColor.toUpperCase(),
      width: LINE_DECORATION_DEFAULTS.casingWidth,
    })
  })

  it('resolves its own color and keeps its width', () => {
    expect(resolveLineCasing({ color: '#abc', width: 0 }, upper)).toEqual({
      color: '#ABC',
      width: 0,
    })
  })

  it('throws with a negative width', () => {
    expect(() => resolveLineCasing({ width: -1 }, upper)).toThrow(/casing\.width/)
  })
})

describe('resolveLineArrows', () => {
  it('returns null without arrows', () => {
    expect(resolveLineArrows(undefined, '#111111', upper)).toBeNull()
  })

  it('takes the line color and the defaults with true', () => {
    expect(resolveLineArrows(true, '#111111', upper)).toEqual({
      color: '#111111',
      size: LINE_DECORATION_DEFAULTS.arrowSize,
      spacing: LINE_DECORATION_DEFAULTS.arrowSpacing,
      reverse: false,
    })
  })

  it('resolves its own values', () => {
    const size = { property: 'flow', interpolate: [[0, 8] as [number, number]] }
    expect(
      resolveLineArrows({ color: '#fff', size, spacing: 40, reverse: true }, '#111111', upper),
    ).toEqual({ color: '#FFF', size, spacing: 40, reverse: true })
  })

  it('throws when the color, own or from the line, depends on the zoom', () => {
    const byZoom = { zoom: [[5, '#000000'] as [number, string]] }
    expect(() => resolveLineArrows({ color: byZoom }, '#111111', upper)).toThrow(/zoom/)
    expect(() => resolveLineArrows(true, byZoom, upper)).toThrow(/zoom/)
  })

  it.each([0, -10])('throws with a spacing of %d', (spacing) => {
    expect(() => resolveLineArrows({ spacing }, '#111111', upper)).toThrow(/arrows\.spacing/)
  })
})

describe('resolveLineGradient', () => {
  it('returns null without stops', () => {
    expect(resolveLineGradient(undefined, null, keep)).toBeNull()
    expect(resolveLineGradient([], null, keep)).toBeNull()
  })

  it('resolves the colors of each stop', () => {
    expect(
      resolveLineGradient(
        [
          [0, 'red'],
          [1, 'blue'],
        ],
        null,
        (color) => `resolved-${color}`,
      ),
    ).toEqual([
      [0, 'resolved-red'],
      [1, 'resolved-blue'],
    ])
  })

  it('throws on a dashed line', () => {
    expect(() => resolveLineGradient([[0, 'red']], [2, 2], keep)).toThrow(/dash/)
  })

  it.each([
    ['out of range', [[-0.1, 'red']]],
    ['above 1', [[1.2, 'red']]],
    [
      'not ascending',
      [
        [0.5, 'red'],
        [0.2, 'blue'],
      ],
    ],
    [
      'repeated',
      [
        [0.5, 'red'],
        [0.5, 'blue'],
      ],
    ],
  ] as const)('throws when the positions are %s', (_case, stops) => {
    expect(() =>
      resolveLineGradient(
        stops.map(([p, c]) => [p, c]),
        null,
        keep,
      ),
    ).toThrow(/orden estrictamente creciente/)
  })
})

describe('lineGradientColorAt', () => {
  const stops: [number, string][] = [
    [0.2, '#000000'],
    [0.6, '#ffffff'],
  ]

  it('clamps to the first and last stops', () => {
    expect(lineGradientColorAt(stops, 0)).toBe('#000000')
    expect(lineGradientColorAt(stops, 0.2)).toBe('#000000')
    expect(lineGradientColorAt(stops, 0.9)).toBe('#ffffff')
  })

  it('interpolates between the two stops around the progress', () => {
    expect(lineGradientColorAt(stops, 0.4)).toBe('rgb(128, 128, 128)')
    expect(lineGradientColorAt(stops, 0.3)).toBe('rgb(64, 64, 64)')
  })

  it('keeps the previous color when one cannot be read', () => {
    expect(
      lineGradientColorAt(
        [
          [0, 'var(--x)'],
          [1, '#fff'],
        ],
        0.5,
      ),
    ).toBe('var(--x)')
  })

  it('is transparent without stops', () => {
    expect(lineGradientColorAt([], 0.5)).toBe('transparent')
  })
})

describe('resolveLayerStyle with line decorations', () => {
  it('resolves casing, arrows and gradient with the theme colors', () => {
    const resolved = resolveLayerStyle(
      {
        color: 'var(--gb-color-primary)',
        line: { casing: true, arrows: true, gradient: [[0, 'var(--a)']] },
      },
      (color) => `[${color}]`,
    )
    expect(resolved.base.line.casing?.color).toBe(`[${LINE_DECORATION_DEFAULTS.casingColor}]`)
    expect(resolved.base.line.arrows?.color).toBe('[var(--gb-color-primary)]')
    expect(resolved.base.line.gradient).toEqual([[0, '[var(--a)]']])
  })

  it('has no decorations by default', () => {
    const { line } = resolveLayerStyle(undefined, keep).base
    expect([line.casing, line.arrows, line.gradient]).toEqual([null, null, null])
  })

  it('makes the arrows follow the color of a rule', () => {
    const resolved = resolveLayerStyle(
      {
        line: { color: '#111111', arrows: true },
        rules: [{ label: 'X', filter: ['has', 'x'], style: { color: '#222222' } }],
      },
      keep,
    )
    expect(resolved.rules[0]?.symbolizer.line.arrows?.color).toBe('#222222')
  })

  it('marks the style as zoom-dependent when the arrow size uses zoom', () => {
    const style = {
      line: {
        arrows: {
          size: {
            zoom: [
              [5, 8],
              [10, 16],
            ] as [number, number][],
          },
        },
      },
    }
    expect(resolveLayerStyle(style, keep).usesZoom).toBe(true)
    expect(resolveLayerStyle({ line: { arrows: true } }, keep).usesZoom).toBe(false)
  })
})

describe('resolveLineFlow', () => {
  const keep = (value: ColorValue) => value

  it('has no flow without it', () => {
    expect(resolveLineFlow(undefined, keep)).toBeNull()
    expect(resolveLineFlow(false, keep)).toBeNull()
  })

  it('fills in the defaults with true', () => {
    expect(resolveLineFlow(true, keep)).toEqual({
      color: 'var(--gb-color-surface, #ffffff)',
      speed: 1,
      speedLevels: [1],
      dash: [2, 3],
      width: 0.5,
      reverse: false,
    })
  })

  it('spreads a speed that depends on the data in levels', () => {
    const flow = resolveLineFlow(
      {
        speed: {
          property: 'q',
          interpolate: [
            [0, 0],
            [100, 2],
          ],
        },
        reverse: true,
      },
      keep,
    )
    expect(flow?.speedLevels).toHaveLength(8)
    expect(flow?.reverse).toBe(true)
  })

  it.each<[Parameters<typeof resolveLineFlow>[0], RegExp]>([
    [
      {
        speed: {
          zoom: [
            [5, 1],
            [10, 2],
          ],
        },
      },
      /flow\.speed.*zoom/,
    ],
    [{ speed: -1 }, /flow\.speed.*negativa/],
    [{ dash: [2, 0] }, /flow\.dash/],
    [{ width: 0 }, /flow\.width/],
  ])('rejects %o', (flow, message) => {
    expect(() => resolveLineFlow(flow, keep)).toThrow(message)
  })
})

describe('resolveLineWaves', () => {
  function upper(value: ColorValue): ColorValue {
    return typeof value === 'string' ? value.toUpperCase() : value
  }

  it('has no waves when they are missing or false', () => {
    expect(resolveLineWaves(undefined, '#000', upper)).toBeNull()
    expect(resolveLineWaves(false, '#000', upper)).toBeNull()
  })

  it('uses the defaults and the color of the line with true', () => {
    expect(resolveLineWaves(true, '#2563eb', upper)).toEqual({
      color: '#2563eb',
      count: 3,
      spacing: 6,
      width: 1.5,
      period: 2,
      side: 1,
    })
  })

  it('resolves its own values, with the left side as a negative offset', () => {
    expect(
      resolveLineWaves(
        { color: '#0ea5e9', count: 5, spacing: 4, width: 1, period: 3, side: 'left' },
        '#000',
        upper,
      ),
    ).toEqual({ color: '#0EA5E9', count: 5, spacing: 4, width: 1, period: 3, side: -1 })
  })

  it.each([
    [{ count: 0 }, 'waves.count'],
    [{ count: 2.5 }, 'waves.count'],
    [{ spacing: 0 }, 'waves.spacing'],
    [{ width: -1 }, 'waves.width'],
    [{ period: Number.NaN }, 'waves.period'],
  ])('rejects %o', (waves, message) => {
    expect(() => resolveLineWaves(waves, '#000', upper)).toThrow(message)
  })
})
