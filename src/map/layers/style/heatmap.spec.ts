import { describe, expect, it } from 'vitest'
import type { LayerStyle } from '@/map/types/style'
import { DEFAULT_HEATMAP_COLORS, HEATMAP_DEFAULTS, resolveHeatmap } from './heatmap'

function marked(color: string): string {
  return `resolved(${color})`
}

describe('resolveHeatmap', () => {
  it('returns null without a heatmap', () => {
    expect(resolveHeatmap({}, marked)).toBeNull()
    expect(resolveHeatmap({ heatmap: false }, marked)).toBeNull()
  })

  it('uses the defaults with heatmap: true, resolving the theme colors', () => {
    expect(resolveHeatmap({ heatmap: true }, marked)).toEqual({
      radius: HEATMAP_DEFAULTS.radius,
      weight: HEATMAP_DEFAULTS.weight,
      intensity: HEATMAP_DEFAULTS.intensity,
      opacity: HEATMAP_DEFAULTS.opacity,
      colors: [
        [0, 'rgba(0, 0, 0, 0)'],
        ...DEFAULT_HEATMAP_COLORS.map(([density, color]) => [density, marked(color)]),
      ],
      maxZoom: null,
    })
  })

  it('starts the default ramp with its first color, transparent', () => {
    const heatmap = resolveHeatmap({ heatmap: true }, () => 'rgb(158, 197, 244)')
    expect(heatmap?.colors.slice(0, 2)).toEqual([
      [0, 'rgba(158, 197, 244, 0)'],
      [0.15, 'rgb(158, 197, 244)'],
    ])
  })

  it('keeps the values of the style and sorts the color stops', () => {
    const style: LayerStyle = {
      heatmap: {
        radius: { zoom: [[6, 10]] },
        weight: { property: 'lluvia', interpolate: [[0, 0]] },
        maxZoom: 12,
        colors: [
          [1, 'red'],
          [0, 'white'],
        ],
      },
    }
    expect(resolveHeatmap(style, marked)).toMatchObject({
      radius: { zoom: [[6, 10]] },
      weight: { property: 'lluvia' },
      maxZoom: 12,
      colors: [
        [0, marked('white')],
        [1, marked('red')],
      ],
    })
  })

  it('throws when combined with clusters', () => {
    expect(() => resolveHeatmap({ heatmap: true, cluster: true }, marked)).toThrow(/grupos/)
  })

  it.each(['radius', 'intensity', 'opacity'] as const)(
    'throws when %s depends on the data',
    (field) => {
      const style: LayerStyle = {
        heatmap: { [field]: { property: 'q', steps: [[1, 2]], default: 1 } },
      }
      expect(() => resolveHeatmap(style, marked)).toThrow(/zoom/)
    },
  )

  it.each([
    ['a single stop', [[0, 'red']]],
    [
      'a density above 1',
      [
        [0, 'red'],
        [1.5, 'blue'],
      ],
    ],
    [
      'a negative density',
      [
        [-0.1, 'red'],
        [1, 'blue'],
      ],
    ],
  ] as const)('throws with %s', (_name, colors) => {
    const style = { heatmap: { colors } } as unknown as LayerStyle
    expect(() => resolveHeatmap(style, marked)).toThrow(/rampa/)
  })
})
