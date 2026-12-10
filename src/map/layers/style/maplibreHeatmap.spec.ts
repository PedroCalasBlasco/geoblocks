import { describe, expect, it } from 'vitest'
import {
  featureFilter,
  latest,
  normalizePropertyExpression,
  type FilterSpecification,
  type StylePropertySpecification,
} from '@maplibre/maplibre-gl-style-spec'
import type { LayerSpecification } from 'maplibre-gl'
import type { LayerStyle } from '@/map/types/style'
import { HEATMAP_PALETTE_SIZE, heatmapPalette } from '@/map/utils/heatmap'
import { evaluateStyleValue } from '@/map/utils/styleExpressions'
import type { ResolvedHeatmap } from './heatmap'
import { toMaplibreLayers } from './maplibre'
import { heatmapLayer } from './maplibreHeatmap'
import { resolveLayerStyle } from './resolve'

/**
 * Paridad del mapa de calor: la capa de MapLibre se evalúa con su evaluador
 * real y se compara con lo que usa Leaflet para calcularlo y colorearlo.
 */

type HeatmapLayer = LayerSpecification & {
  paint: Record<string, unknown>
  maxzoom?: number
  filter?: unknown
}

const STYLE: LayerStyle = {
  heatmap: {
    radius: {
      zoom: [
        [6, 10],
        [12, 40],
      ],
    },
    weight: {
      property: 'lluvia',
      interpolate: [
        [0, 0],
        [50, 1],
      ],
    },
    intensity: {
      zoom: [
        [6, 1],
        [12, 3],
      ],
    },
    opacity: 0.7,
    colors: [
      [0, 'rgba(0, 0, 0, 0)'],
      [0.3, 'rgb(37, 106, 191)'],
      [1, 'rgb(220, 38, 38)'],
    ],
  },
}

function resolved(style: LayerStyle = STYLE): ResolvedHeatmap {
  const heatmap = resolveLayerStyle(style, (color) => color).heatmap
  if (!heatmap) throw new Error('Sin mapa de calor')
  return heatmap
}

function layerOf(heatmap: ResolvedHeatmap, opacity = 1): HeatmapLayer {
  return heatmapLayer(heatmap, { base: { source: 's' }, prefix: 'capa', opacity }) as HeatmapLayer
}

/** Un `paint` de la capa evaluado por MapLibre. */
function evaluate(
  layer: HeatmapLayer,
  property: string,
  globals: { zoom: number; heatmapDensity?: number },
  properties: Record<string, unknown> = {},
): unknown {
  const specs = (latest as unknown as Record<string, Record<string, StylePropertySpecification>>)
    .paint_heatmap
  const spec = specs?.[property]
  if (!spec) throw new Error(`Sin especificación para ${property}`)
  const expression = normalizePropertyExpression(
    layer.paint[property] as never,
    `layers[0].paint.${property}`,
    spec,
  )
  return expression.evaluate(globals as never, { type: 1, properties } as never)
}

const ZOOMS = [4, 6, 9, 12, 15]
const PROPERTIES: Record<string, unknown>[] = [
  {},
  { lluvia: 0 },
  { lluvia: 25 },
  { lluvia: 80 },
  { lluvia: '10' },
]

describe('heatmapLayer · MapLibre and Leaflet parity', () => {
  const heatmap = resolved()
  const layer = layerOf(heatmap)

  it.each(ZOOMS)('uses the same radius and intensity at zoom %d', (zoom) => {
    expect(evaluate(layer, 'heatmap-radius', { zoom })).toBeCloseTo(
      evaluateStyleValue(heatmap.radius, {}, zoom),
    )
    expect(evaluate(layer, 'heatmap-intensity', { zoom })).toBeCloseTo(
      evaluateStyleValue(heatmap.intensity, {}, zoom),
    )
  })

  it.each(PROPERTIES)('gives each point the same weight (%o)', (properties) => {
    const maplibre = evaluate(layer, 'heatmap-weight', { zoom: 8 }, properties)
    expect(maplibre).toBeCloseTo(Math.max(0, evaluateStyleValue(heatmap.weight, properties, 8)))
  })

  it('counts negative weights as 0, also when they change with the zoom', () => {
    const fixed = layerOf(resolved({ heatmap: { weight: -2 } }))
    expect(evaluate(fixed, 'heatmap-weight', { zoom: 8 })).toBe(0)
    const byData = layerOf(
      resolved({ heatmap: { weight: { property: 'q', steps: [[0, 1]], default: -1 } } }),
    )
    expect(evaluate(byData, 'heatmap-weight', { zoom: 8 }, { q: -5 })).toBe(0)
    const byZoom = layerOf(
      resolved({
        heatmap: {
          weight: {
            zoom: [
              [5, -1],
              [10, 2],
            ],
          },
        },
      }),
    )
    expect(evaluate(byZoom, 'heatmap-weight', { zoom: 5 })).toBe(0)
    expect(evaluate(byZoom, 'heatmap-weight', { zoom: 10 })).toBe(2)
  })

  it('multiplies the opacity by the one of the layer', () => {
    expect(evaluate(layerOf(heatmap, 0.5), 'heatmap-opacity', { zoom: 8 })).toBeCloseTo(0.35)
    const byZoom = layerOf(
      resolved({
        heatmap: {
          opacity: {
            zoom: [
              [5, 1],
              [10, 0],
            ],
          },
        },
      }),
      0.5,
    )
    expect(evaluate(byZoom, 'heatmap-opacity', { zoom: 7.5 })).toBeCloseTo(0.25)
  })

  it('colors each density as the Leaflet palette does', () => {
    const palette = heatmapPalette(heatmap.colors)
    const last = HEATMAP_PALETTE_SIZE - 1
    const mismatches: string[] = []
    for (let index = 0; index <= last; index += 15) {
      const color = evaluate(layer, 'heatmap-color', { zoom: 8, heatmapDensity: index / last }) as {
        r: number
        g: number
        b: number
        a: number
      }
      // MapLibre guarda los colores premultiplicados y en [0, 1].
      const [r = 0, g = 0, b = 0, a = 0] = [...palette.slice(index * 4, index * 4 + 4)].map(
        (channel) => channel / 255,
      )
      const expected = [r * a, g * a, b * a, a]
      const actual = [color.r, color.g, color.b, color.a]
      if (actual.some((value, channel) => Math.abs(value - (expected[channel] ?? 0)) > 2 / 255)) {
        mismatches.push(`${index}: ${actual.join(',')} ≠ ${expected.join(',')}`)
      }
    }
    expect(mismatches).toEqual([])
  })

  it('paints only the points', () => {
    const filter = featureFilter(layer.filter as FilterSpecification, 'filter')
    expect(filter.filter({ zoom: 8 }, { type: 1, properties: {} } as never)).toBe(true)
    expect(filter.filter({ zoom: 8 }, { type: 2, properties: {} } as never)).toBe(false)
  })
})

describe('toMaplibreLayers with a heatmap', () => {
  const target = { sourceId: 'capa', opacity: 1 }

  it('paints only the heatmap without maxZoom', () => {
    const built = toMaplibreLayers(
      resolveLayerStyle({ heatmap: true }, (color) => color),
      target,
    )
    expect(built.layers.map((layer) => [layer.id, layer.type])).toEqual([
      ['capa-heatmap', 'heatmap'],
    ])
    expect(built.interactiveIds).toEqual([])
  })

  it('switches from the heatmap to the features at maxZoom', () => {
    const style: LayerStyle = {
      heatmap: { maxZoom: 11 },
      label: { text: '{nombre}', minZoom: 13 },
    }
    const built = toMaplibreLayers(
      resolveLayerStyle(style, (color) => color),
      target,
    )
    const [heat, ...rest] = built.layers as HeatmapLayer[]
    expect(heat).toMatchObject({ id: 'capa-heatmap', maxzoom: 11 })
    expect(rest.length).toBeGreaterThan(0)
    for (const layer of rest) {
      expect(layer.minzoom, layer.id).toBe(layer.id.endsWith('-label') ? 13 : 11)
    }
    expect(built.interactiveIds.length).toBeGreaterThan(0)
  })
})
