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
import { ARROW_BOX, parseArrowImageId } from '@/map/utils/lineArrow'
import { parseColor } from '@/map/utils/styleExpressions'
import { createLeafletStyler } from './leaflet'
import {
  FLOW_PHASE_STEPS,
  flowPhaseStep,
  nearestSpeedLevel,
  shiftedDash,
} from '@/map/utils/lineFlow'
import { lineGradientColorAt } from './line'
import { flowDashArray } from './maplibreLines'
import { toMaplibreLayers, type MaplibreStyleTarget } from './maplibre'
import { resolveLayerStyle, type FeatureState } from './resolve'

/**
 * Paridad del borde, las flechas y el degradado de las líneas: las capas de
 * MapLibre se evalúan con su evaluador real y se comparan con lo que pinta
 * Leaflet (`LeafletStyler.lineDecoration`) para el mismo elemento, zoom y estado.
 */

type Layer = LayerSpecification & {
  paint: Record<string, unknown>
  layout?: Record<string, unknown>
}

const STYLE: LayerStyle = {
  line: {
    color: {
      property: 'tipo',
      match: { rio: '#2563eb', canal: '#0891b2' },
      default: '#64748b',
    },
    width: {
      zoom: [
        [6, 2],
        [14, 6],
      ],
    },
    opacity: 0.9,
    casing: { color: '#0f172a', width: 1.5 },
    arrows: {
      size: {
        property: 'caudal',
        interpolate: [
          [0, 8],
          [100, 16],
        ],
      },
      spacing: 60,
    },
  },
  states: { dimmed: true },
}

const GRADIENT_STYLE: LayerStyle = {
  line: {
    width: 5,
    gradient: [
      [0, '#22c55e'],
      [0.5, '#eab308'],
      [1, 'rgba(220, 38, 38, 0.5)'],
    ],
  },
}

const FEATURES: GeoJsonFeature[] = [
  { type: 'Feature', properties: { tipo: 'rio', caudal: 30 }, geometry: line() },
  { type: 'Feature', properties: { tipo: 'canal', caudal: 120 }, geometry: line() },
  { type: 'Feature', properties: {}, geometry: line() },
]

const STATES: { state: FeatureState; selected: boolean; hover: boolean; isDimming: boolean }[] = [
  { state: 'normal', selected: false, hover: false, isDimming: false },
  { state: 'hover', selected: false, hover: true, isDimming: false },
  { state: 'selected', selected: true, hover: false, isDimming: true },
  { state: 'dimmed', selected: false, hover: false, isDimming: true },
]

const ZOOMS = [5, 9, 15]

function line(): GeoJsonFeature['geometry'] {
  return {
    type: 'LineString',
    coordinates: [
      [0, 0],
      [1, 1],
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

/** Una propiedad de la capa evaluada por MapLibre. */
function evaluate(
  layer: Layer,
  kind: 'paint' | 'layout',
  property: string,
  options: {
    zoom?: number
    properties?: Record<string, unknown>
    featureState?: Record<string, boolean>
    lineProgress?: number
  } = {},
): unknown {
  const specs = latest as unknown as Record<string, Record<string, StylePropertySpecification>>
  const spec = specs[`${kind}_${layer.type}`]?.[property]
  if (!spec) throw new Error(`Sin especificación para ${property}`)
  const value = (kind === 'paint' ? layer.paint : layer.layout)?.[property]
  const expression = normalizePropertyExpression(value as never, `layers[0].${property}`, spec)
  return expression.evaluate(
    { zoom: options.zoom ?? 10, lineProgress: options.lineProgress } as never,
    { type: 2, properties: options.properties ?? {} } as never,
    (options.featureState ?? {}) as never,
  )
}

function rgba(color: unknown): number[] {
  const parsed = parseColor(String(color))
  if (!parsed) throw new Error(`Color ilegible: ${String(color)}`)
  return [parsed.r, parsed.g, parsed.b, parsed.a]
}

function expectSameColor(maplibre: unknown, leaflet: string): void {
  const [r, g, b, a] = rgba(maplibre)
  const expected = rgba(leaflet)
  ;[r, g, b].forEach((channel, index) =>
    expect(Math.abs(Number(channel) - Number(expected[index]))).toBeLessThanOrEqual(1),
  )
  expect(a).toBeCloseTo(expected[3] ?? 1, 2)
}

describe('line decorations · MapLibre style validator', () => {
  it.each([
    ['casing and arrows', STYLE],
    ['gradient', GRADIENT_STYLE],
  ])('accepts the layers of %s', (_name, style) => {
    const errors = validateStyleMin({
      version: 8,
      sources: {
        capa: {
          type: 'geojson',
          lineMetrics: true,
          data: { type: 'FeatureCollection', features: [] },
        },
      },
      layers: translate(style, { hasLineMetrics: true, isDimming: true }),
    } as never)
    expect(errors.map((error) => error.message)).toEqual([])
  })
})

describe('line decorations · layers', () => {
  it('puts the casing between the glow and the line, and the arrows over every line', () => {
    const style: LayerStyle = {
      ...STYLE,
      label: { text: '{tipo}' },
      rules: [{ label: 'Ríos', filter: ['==', 'tipo', 'rio'], style: { color: '#1d4ed8' } }],
    }
    const ids = translate(style).map((layer) => layer.id)
    const index = (id: string): number => ids.indexOf(id)
    expect(index('capa-rule-0-line-glow')).toBeLessThan(index('capa-rule-0-casing'))
    expect(index('capa-rule-0-casing')).toBeLessThan(index('capa-rule-0-line'))
    expect(index('capa-line')).toBeLessThan(index('capa-rule-0-arrows'))
    expect(index('capa-arrows')).toBeLessThan(ids.findIndex((id) => id.includes('label')))
  })

  it('lets the casing receive clicks', () => {
    const resolved = resolveLayerStyle(STYLE, keep)
    const { interactiveIds } = toMaplibreLayers(resolved, { sourceId: 'capa', opacity: 1 })
    expect(interactiveIds).toContain('capa-casing')
    expect(interactiveIds).not.toContain('capa-arrows')
  })

  it('adds no layers to a line without decorations', () => {
    const ids = translate({ line: { width: 3 } }).map((layer) => layer.id)
    expect(ids.some((id) => id.endsWith('-casing') || id.endsWith('-arrows'))).toBe(false)
  })

  it('uses a fixed image id when the arrow color is fixed', () => {
    const layer = layerById(translate({ line: { color: '#ff0000', arrows: true } }), 'capa-arrows')
    expect(layer.layout?.['icon-image']).toBe('gb-line-arrow|#ff0000')
  })

  it('reverses the arrows', () => {
    const layer = layerById(translate({ line: { arrows: { reverse: true } } }), 'capa-arrows')
    expect(evaluate(layer, 'layout', 'icon-rotate')).toBe(180)
  })
})

describe('line decorations · MapLibre and Leaflet parity', () => {
  const resolved = resolveLayerStyle(STYLE, keep)
  const styler = createLeafletStyler(resolved, 0.8)

  describe.each(STATES)('in state $state', ({ state, selected, hover, isDimming }) => {
    const layers = translate(STYLE, { isDimming })
    const featureState = { selected, hover }

    it.each(ZOOMS)('paints the same casing at zoom %d', (zoom) => {
      const casing = layerById(layers, 'capa-casing')
      for (const feature of FEATURES) {
        const leaflet = styler.lineDecoration(feature, zoom, state)?.casing
        const options = { zoom, properties: feature.properties ?? {}, featureState }
        expect(evaluate(casing, 'paint', 'line-width', options)).toBeCloseTo(leaflet?.weight ?? NaN)
        expect(evaluate(casing, 'paint', 'line-opacity', options)).toBeCloseTo(
          leaflet?.opacity ?? NaN,
        )
        expectSameColor(evaluate(casing, 'paint', 'line-color', options), leaflet?.color ?? '')
      }
    })

    it('paints the same arrows', () => {
      const arrows = layerById(layers, 'capa-arrows')
      for (const feature of FEATURES) {
        const leaflet = styler.lineDecoration(feature, 10, state)?.arrows
        const options = { properties: feature.properties ?? {}, featureState }
        const image = parseArrowImageId(String(evaluate(arrows, 'layout', 'icon-image', options)))
        expectSameColor(image, leaflet?.color ?? '')
        expect(Number(evaluate(arrows, 'layout', 'icon-size', options)) * ARROW_BOX).toBeCloseTo(
          leaflet?.size ?? NaN,
        )
        expect(evaluate(arrows, 'paint', 'icon-opacity', options)).toBeCloseTo(
          leaflet?.opacity ?? NaN,
        )
        expect(evaluate(arrows, 'layout', 'symbol-spacing')).toBe(leaflet?.spacing)
      }
    })
  })

  it.each([0, 0.1, 0.25, 0.5, 0.8, 1])('paints the same gradient color at %s', (progress) => {
    const layer = layerById(translate(GRADIENT_STYLE, { hasLineMetrics: true }), 'capa-line')
    const stops = resolveLayerStyle(GRADIENT_STYLE, keep).base.line.gradient ?? []
    expectSameColor(
      evaluate(layer, 'paint', 'line-gradient', { lineProgress: progress }),
      lineGradientColorAt(stops, progress),
    )
  })

  it('paints the gradient line transparent in Leaflet, under which go the gradient pieces', () => {
    const gradientStyler = createLeafletStyler(resolveLayerStyle(GRADIENT_STYLE, keep), 1)
    const feature = FEATURES[0] as GeoJsonFeature
    expect(gradientStyler.featureStyle(feature, 10).opacity).toBe(0)
    expect(gradientStyler.lineDecoration(feature, 10)?.gradient?.style.opacity).toBe(1)
  })

  it('paints the line with its color where there are no line metrics (MVT)', () => {
    const layer = layerById(translate(GRADIENT_STYLE), 'capa-line')
    expect(layer.paint['line-gradient']).toBeUndefined()
    expect(
      createLeafletStyler(resolveLayerStyle(GRADIENT_STYLE, keep), 1).vectorTileStyle(
        {},
        10,
        'line',
      ).opacity,
    ).toBe(1)
  })

  it('has no decoration for points or plain lines', () => {
    const point: GeoJsonFeature = {
      type: 'Feature',
      properties: {},
      geometry: { type: 'Point', coordinates: [0, 0] },
    }
    expect(styler.lineDecoration(point, 10)).toBeNull()
    const plain = createLeafletStyler(resolveLayerStyle({ line: { width: 2 } }, keep), 1)
    expect(plain.lineDecoration(FEATURES[0] as GeoJsonFeature, 10)).toBeNull()
  })
})

describe('line flow · MapLibre', () => {
  const FLOW_STYLE: LayerStyle = {
    line: {
      width: 4,
      opacity: 0.9,
      flow: {
        color: '#ffffff',
        speed: {
          property: 'caudal',
          interpolate: [
            [0, 0.5],
            [100, 2],
          ],
        },
        dash: [2, 3],
      },
    },
  }

  function flowOf(style: LayerStyle) {
    const resolved = resolveLayerStyle(style, keep)
    return toMaplibreLayers(resolved, { sourceId: 'capa', opacity: 1 })
  }

  it('adds a thinner dashed line above the line and below the arrows, without clicks', () => {
    const built = flowOf({ line: { ...FLOW_STYLE.line, arrows: true } })
    const ids = built.layers.map((layer) => layer.id)
    expect(ids.indexOf('capa-flow')).toBeGreaterThan(ids.indexOf('capa-line'))
    expect(ids.indexOf('capa-flow')).toBeLessThan(ids.indexOf('capa-arrows'))
    expect(built.interactiveIds).not.toContain('capa-flow')
    expect(built.flows.map(({ layerId }) => layerId)).toEqual(['capa-flow'])
    const flow = layerById(built.layers as Layer[], 'capa-flow')
    expect(evaluate(flow, 'paint', 'line-width')).toBe(2)
    expect(flow.paint['line-dasharray-transition']).toEqual({ duration: 0, delay: 0 })
  })

  it('is a valid MapLibre style, also with every frame of a data-driven speed', () => {
    const built = flowOf(FLOW_STYLE)
    const flowLayer = layerById(built.layers as Layer[], 'capa-flow')
    const flow = built.flows[0]!.flow
    for (const time of [0, 0.13, 0.4, 1.7]) {
      const paint = {
        ...flowLayer.paint,
        'line-dasharray': flowDashArray(flow, { time, isStill: false }, 1),
      }
      const style = {
        version: 8,
        sources: { capa: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
        layers: [{ ...flowLayer, paint }],
      }
      expect(validateStyleMin(style as never)).toEqual([])
    }
  })

  it.each([
    [0, 0.5],
    [30, 0.95],
    [50, 1.25],
    [100, 2],
  ])(
    'moves the pattern of a line with caudal %s at the speed of its level (%s)',
    (caudal, speed) => {
      const built = flowOf(FLOW_STYLE)
      const flowLayer = layerById(built.layers as Layer[], 'capa-flow')
      const flow = built.flows[0]!.flow
      const level = flow.speedLevels[nearestSpeedLevel(flow.speedLevels, speed)]!
      for (const time of [0.1, 0.37, 2.2]) {
        const layer = {
          ...flowLayer,
          paint: { 'line-dasharray': flowDashArray(flow, { time, isStill: false }, 1) },
        } as Layer
        const step = flowPhaseStep(time, level)
        expect(evaluate(layer, 'paint', 'line-dasharray', { properties: { caudal } })).toEqual(
          shiftedDash([2, 3], step / FLOW_PHASE_STEPS),
        )
      }
    },
  )

  it('keeps the plain pattern on every level when still', () => {
    const flow = flowOf(FLOW_STYLE).flows[0]!.flow
    const still = flowDashArray(flow, { time: 3.3, isStill: true }, 1) as unknown[]
    const patterns = still.filter(
      (part): part is ['literal', number[]] => Array.isArray(part) && part[0] === 'literal',
    )
    expect(patterns).toHaveLength(flow.speedLevels.length)
    expect(patterns.every(([, pattern]) => pattern.join() === '0,0,2,3')).toBe(true)
  })

  it('applies the speed factor of the layer and the reverse direction', () => {
    const flow = { ...flowOf({ line: { flow: true } }).flows[0]!.flow }
    expect(flowDashArray(flow, { time: 0.25, isStill: false }, 2)).toEqual([
      'literal',
      shiftedDash([2, 3], flowPhaseStep(0.5, 1) / FLOW_PHASE_STEPS),
    ])
    expect(flowDashArray({ ...flow, reverse: true }, { time: 0.25, isStill: false }, 1)).toEqual([
      'literal',
      shiftedDash([2, 3], flowPhaseStep(0.25, 1, true) / FLOW_PHASE_STEPS),
    ])
  })
})
