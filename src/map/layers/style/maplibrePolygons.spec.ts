import { describe, expect, it } from 'vitest'
import {
  latest,
  normalizePropertyExpression,
  validateStyleMin,
  type StylePropertySpecification,
} from '@maplibre/maplibre-gl-style-spec'
import type { LayerSpecification } from 'maplibre-gl'
import type { GeoJsonFeature } from '@/map/types/layers'
import type { LayerStyle } from '@/map/types/style'
import { parsePatternImageId } from '@/map/utils/fillPattern'
import { evaluateStyleValue, parseColor } from '@/map/utils/styleExpressions'
import { createLeafletStyler } from './leaflet'
import { toMaplibreLayers, type MaplibreStyleTarget } from './maplibre'
import { resolveLayerStyle, type FeatureState } from './resolve'

/**
 * Paridad de la trama y la extrusión de los polígonos: las capas de MapLibre
 * se evalúan con su evaluador real. La trama se compara con la tesela que
 * pinta Leaflet; la extrusión, que Leaflet no tiene, con el estilo resuelto.
 */

type Layer = LayerSpecification & { paint: Record<string, unknown> }

const PATTERN_STYLE: LayerStyle = {
  polygon: {
    fill: {
      property: 'riesgo',
      match: { alto: '#dc2626', medio: '#f59e0b' },
      default: '#64748b',
    },
    fillOpacity: 0.4,
    pattern: {
      kind: {
        property: 'riesgo',
        match: { alto: 'diagonal', medio: 'dots' },
        default: 'none',
      },
      color: { property: 'riesgo', match: { alto: '#7f1d1d' }, default: '#1e293b' },
    },
  },
  states: { dimmed: true, hover: { color: '#2563eb', fillOpacity: 0.2 } },
}

const EXTRUSION_STYLE: LayerStyle = {
  polygon: {
    fill: '#0891b2',
    extrusion: {
      height: {
        property: 'altura',
        interpolate: [
          [0, 0],
          [100, 300],
        ],
      },
      base: {
        zoom: [
          [14, 0],
          [16, 10],
        ],
      },
      opacity: 0.8,
    },
  },
  states: { dimmed: true },
}

const FEATURES: GeoJsonFeature[] = [
  { type: 'Feature', properties: { riesgo: 'alto', altura: 30 }, geometry: square() },
  { type: 'Feature', properties: { riesgo: 'medio', altura: 120 }, geometry: square() },
  { type: 'Feature', properties: {}, geometry: square() },
]

const STATES: { state: FeatureState; selected: boolean; hover: boolean; isDimming: boolean }[] = [
  { state: 'normal', selected: false, hover: false, isDimming: false },
  { state: 'hover', selected: false, hover: true, isDimming: false },
  { state: 'selected', selected: true, hover: false, isDimming: true },
  { state: 'dimmed', selected: false, hover: false, isDimming: true },
]

function square(): GeoJsonFeature['geometry'] {
  return {
    type: 'Polygon',
    coordinates: [
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
      ],
    ],
  }
}

/** Los tokens, con su color de respaldo: lo que haría el tema sin `tokens.css`. */
function keep(color: string): string {
  return /^var\(--[\w-]+,\s*(.+)\)$/.exec(color)?.[1] ?? color
}

function translate(style: LayerStyle, target: Partial<MaplibreStyleTarget> = {}): Layer[] {
  const resolved = resolveLayerStyle(style, keep)
  return toMaplibreLayers(resolved, { sourceId: 'capa', opacity: 0.8, ...target }).layers as Layer[]
}

function layerById(layers: Layer[], id: string): Layer {
  const layer = layers.find((candidate) => candidate.id === id)
  if (!layer) throw new Error(`Sin capa ${id}`)
  return layer
}

/** Un `paint` de la capa evaluado por MapLibre. */
function evaluate(
  layer: Layer,
  property: string,
  options: {
    zoom?: number
    properties?: Record<string, unknown>
    featureState?: Record<string, boolean>
  } = {},
): unknown {
  const specs = latest as unknown as Record<string, Record<string, StylePropertySpecification>>
  const spec = specs[`paint_${layer.type}`]?.[property]
  if (!spec) throw new Error(`Sin especificación para ${property}`)
  const expression = normalizePropertyExpression(
    layer.paint[property] as never,
    `layers[0].${property}`,
    spec,
  )
  return expression.evaluate(
    { zoom: options.zoom ?? 15 } as never,
    { type: 3, properties: options.properties ?? {} } as never,
    (options.featureState ?? {}) as never,
  )
}

/** El id de imagen de `fill-pattern`, que MapLibre evalúa como una imagen con nombre. */
function imageName(value: unknown): string {
  return typeof value === 'object' && value !== null && 'name' in value
    ? String(value.name)
    : String(value)
}

function rgba(color: unknown): number[] {
  const parsed = parseColor(String(color))
  if (!parsed) throw new Error(`Color ilegible: ${String(color)}`)
  return [parsed.r, parsed.g, parsed.b, parsed.a]
}

function expectSameRgb(maplibre: unknown, leaflet: string): void {
  const actual = rgba(maplibre)
  const expected = rgba(leaflet)
  ;[0, 1, 2].forEach((index) =>
    expect(Math.abs(Number(actual[index]) - Number(expected[index]))).toBeLessThanOrEqual(1),
  )
}

describe('polygon decorations · MapLibre style validator', () => {
  it.each([
    ['pattern by category', PATTERN_STYLE],
    ['fixed pattern', { polygon: { pattern: { kind: 'grid' } } } as LayerStyle],
    ['extrusion', EXTRUSION_STYLE],
  ])('accepts the layers of a %s', (_name, style) => {
    const errors = validateStyleMin({
      version: 8,
      sources: { capa: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
      layers: translate(style, { isDimming: true }),
    } as never)
    expect(errors.map((error) => error.message)).toEqual([])
  })
})

describe('polygon decorations · layers', () => {
  it('puts the pattern right over the fill, below the outline', () => {
    const ids = translate(PATTERN_STYLE).map((layer) => layer.id)
    expect(ids.slice(0, 3)).toEqual(['capa-fill', 'capa-pattern', 'capa-outline-glow'])
  })

  it('uses a fixed image id when the pattern and its color are fixed', () => {
    const layer = layerById(
      translate({ polygon: { fill: '#ff0000', pattern: { kind: 'dots' } } }),
      'capa-pattern',
    )
    expect(layer.paint['fill-pattern']).toBe('gb-pattern|dots|#ff0000')
  })

  it('replaces the fill with the extrusion, which receives clicks', () => {
    const resolved = resolveLayerStyle(EXTRUSION_STYLE, keep)
    const { layers, interactiveIds } = toMaplibreLayers(resolved, { sourceId: 'capa', opacity: 1 })
    const ids = layers.map((layer) => layer.id)
    expect(ids).toContain('capa-extrusion')
    expect(ids).not.toContain('capa-fill')
    expect(interactiveIds).toContain('capa-extrusion')
    expect(interactiveIds).not.toContain('capa-fill')
  })
})

describe('polygon decorations · MapLibre and Leaflet parity', () => {
  const styler = createLeafletStyler(resolveLayerStyle(PATTERN_STYLE, keep), 0.8)

  describe.each(STATES)('in state $state', ({ state, selected, hover, isDimming }) => {
    const layers = translate(PATTERN_STYLE, { isDimming })
    const featureState = { selected, hover }

    it('paints the fill as the background of the Leaflet tile', () => {
      const fill = layerById(layers, 'capa-fill')
      for (const feature of FEATURES) {
        const leaflet = styler.featureStyle(feature, 10, state)
        const options = { properties: feature.properties ?? {}, featureState }
        const maplibreOpacity = Number(evaluate(fill, 'fill-opacity', options))
        const background = leaflet.pattern?.colors.background
        if (!background) {
          // Sin trama, Leaflet pinta el relleno liso, como la capa de MapLibre.
          expectSameRgb(evaluate(fill, 'fill-color', options), String(leaflet.fillColor))
          expect(maplibreOpacity).toBeCloseTo(leaflet.fillOpacity ?? NaN)
          continue
        }
        expectSameRgb(evaluate(fill, 'fill-color', options), background)
        expect(maplibreOpacity).toBeCloseTo((rgba(background)[3] ?? 1) * (leaflet.fillOpacity ?? 1))
      }
    })

    it('paints the same pattern, opaque', () => {
      const pattern = layerById(layers, 'capa-pattern')
      for (const feature of FEATURES) {
        const leaflet = styler.featureStyle(feature, 10, state)
        const options = { properties: feature.properties ?? {}, featureState }
        const image = parsePatternImageId(imageName(evaluate(pattern, 'fill-pattern', options)))
        if (!leaflet.pattern) {
          expect(image?.kind).toBe('none')
          continue
        }
        expect(image?.kind).toBe(leaflet.pattern.kind)
        expectSameRgb(image?.color, leaflet.pattern.colors.stroke)
        expect(evaluate(pattern, 'fill-opacity', options)).toBeCloseTo(leaflet.fillOpacity ?? NaN)
      }
    })
  })

  it('paints the plain fill, without tile, where the pattern is none', () => {
    const style = styler.featureStyle(FEATURES[2] as GeoJsonFeature, 10)
    expect(style.pattern).toBeUndefined()
    expect(style).toMatchObject({ fillColor: '#64748b' })
    expect(style.fillOpacity).toBeCloseTo(0.4 * 0.8)
  })

  it('paints the polygon with its plain fill in vector tiles', () => {
    const style = styler.vectorTileStyle({ riesgo: 'alto' }, 10, 'polygon')
    expect(style.pattern).toBeUndefined()
    expect(style.fillOpacity).toBeCloseTo(0.4 * 0.8)
  })
})

describe('polygon extrusion · MapLibre', () => {
  const resolved = resolveLayerStyle(EXTRUSION_STYLE, keep)
  const extrusion = resolved.base.polygon.extrusion

  it.each(STATES)('follows the style in state $state', ({ selected, hover, isDimming, state }) => {
    const layer = layerById(translate(EXTRUSION_STYLE, { isDimming }), 'capa-extrusion')
    const factor = 0.8 * (state === 'dimmed' ? (resolved.states.dimmed?.opacity ?? 1) : 1)
    for (const feature of FEATURES) {
      for (const zoom of [14, 15, 16]) {
        const properties = feature.properties ?? {}
        const options = { zoom, properties, featureState: { selected, hover } }
        expect(evaluate(layer, 'fill-extrusion-height', options)).toBeCloseTo(
          evaluateStyleValue(extrusion?.height ?? 0, properties, zoom),
        )
        expect(evaluate(layer, 'fill-extrusion-base', options)).toBeCloseTo(
          evaluateStyleValue(extrusion?.base ?? 0, properties, zoom),
        )
        expect(evaluate(layer, 'fill-extrusion-opacity', options)).toBeCloseTo(0.8 * factor)
      }
    }
  })

  it('takes the color of the selected state', () => {
    const layer = layerById(translate(EXTRUSION_STYLE), 'capa-extrusion')
    const selected = resolved.states.selected?.color
    const options = { featureState: { selected: true, hover: false } }
    expectSameRgb(evaluate(layer, 'fill-extrusion-color', options), selected ?? '#0891b2')
  })

  it('stays flat in Leaflet, with its fill', () => {
    const styler = createLeafletStyler(resolved, 1)
    const style = styler.featureStyle(FEATURES[0] as GeoJsonFeature, 15)
    expect(style).toMatchObject({ fill: true, fillColor: '#0891b2', fillOpacity: 0.35 })
  })
})
