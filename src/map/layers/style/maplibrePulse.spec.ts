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
import { CYCLE_STILL_PHASE } from '@/map/utils/animationPhase'
import { pulseShape } from '@/map/utils/pointPulse'
import { createLeafletStyler } from './leaflet'
import { toMaplibreLayers } from './maplibre'
import { resolveLayerStyle, type FeatureState } from './resolve'

/**
 * Paridad del pulso de los puntos: la capa `-pulse` de MapLibre, evaluada con
 * su evaluador real en cada fase, frente a lo que pinta Leaflet
 * (`LeafletStyler.pointPulse` con `pulseShape`) para el mismo punto, zoom y estado.
 */

type Layer = LayerSpecification & { paint: Record<string, unknown> }

const STYLE: LayerStyle = {
  point: {
    radius: {
      zoom: [
        [6, 4],
        [14, 10],
      ],
    },
    color: { property: 'nivel', match: { rojo: '#dc2626' }, default: '#2563eb' },
    opacity: 0.9,
    pulse: { radius: 16 },
  },
  states: { dimmed: true },
}

const MARKER_STYLE: LayerStyle = {
  point: {
    type: 'marker',
    size: { property: 'nivel', match: { rojo: 36 }, default: 28 },
    pulse: { color: '#f59e0b', period: 1 },
  },
}

const FEATURES: GeoJsonFeature[] = [
  { type: 'Feature', properties: { nivel: 'rojo' }, geometry: point() },
  { type: 'Feature', properties: { nivel: 'normal' }, geometry: point() },
]

const STATES: { state: FeatureState; selected: boolean; hover: boolean; isDimming: boolean }[] = [
  { state: 'normal', selected: false, hover: false, isDimming: false },
  { state: 'hover', selected: false, hover: true, isDimming: false },
  { state: 'selected', selected: true, hover: false, isDimming: true },
  { state: 'dimmed', selected: false, hover: false, isDimming: true },
]

const ZOOMS = [5, 10, 15]
const PHASES = [0, 0.25, CYCLE_STILL_PHASE, 0.875]

function point(): GeoJsonFeature['geometry'] {
  return { type: 'Point', coordinates: [0, 0] }
}

function keep(color: string): string {
  return color
}

function build(style: LayerStyle, isDimming = false) {
  const resolved = resolveLayerStyle(style, keep)
  return toMaplibreLayers(resolved, { sourceId: 'capa', opacity: 0.8, isDimming })
}

/** La capa del pulso pintada en una fase. */
function pulseAt(style: LayerStyle, phase: number, isDimming = false): Layer {
  const built = build(style, isDimming)
  const layer = built.layers.find((candidate) => candidate.id === 'capa-pulse') as Layer
  return { ...layer, paint: { ...layer.paint, ...built.pulses[0]!.paint(phase) } } as Layer
}

/** Una propiedad de la capa evaluada por MapLibre. */
function evaluate(
  layer: Layer,
  property: string,
  options: { zoom: number; properties: Record<string, unknown>; featureState: object },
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
    { zoom: options.zoom } as never,
    { type: 1, properties: options.properties } as never,
    options.featureState as never,
  )
}

describe('point pulse · MapLibre layer', () => {
  it('adds a circle layer under every other layer of the group, without clicks', () => {
    const built = build({ point: { pulse: true }, line: { width: 2 } })
    expect(built.layers[0]?.id).toBe('capa-pulse')
    expect(built.layers[0]?.type).toBe('circle')
    expect(built.interactiveIds).not.toContain('capa-pulse')
    expect(built.pulses.map(({ layerId, period }) => [layerId, period])).toEqual([
      ['capa-pulse', 1.5],
    ])
  })

  it('adds one layer per rule with pulse, and none without it', () => {
    const built = build({
      point: { radius: 4 },
      rules: [
        { label: 'Rojo', filter: ['==', 'nivel', 'rojo'], style: { point: { pulse: true } } },
      ],
    })
    expect(built.pulses.map(({ layerId }) => layerId)).toEqual(['capa-rule-0-pulse'])
    expect(build({ point: { radius: 4 } }).pulses).toEqual([])
  })

  it.each([
    ['circles with a zoom radius', STYLE],
    ['markers', MARKER_STYLE],
  ])('is a valid MapLibre style in every phase, for %s', (_name, style) => {
    for (const phase of PHASES) {
      const document = {
        version: 8,
        sources: { capa: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
        layers: [pulseAt(style, phase)],
      }
      expect(validateStyleMin(document as never)).toEqual([])
    }
  })

  it('turns off the fade between frames', () => {
    const layer = pulseAt(STYLE, 0)
    expect(layer.paint['circle-radius-transition']).toEqual({ duration: 0, delay: 0 })
    expect(layer.paint['circle-opacity-transition']).toEqual({ duration: 0, delay: 0 })
  })
})

describe('point pulse · parity between MapLibre and Leaflet', () => {
  describe.each([
    ['circles', STYLE],
    ['markers', MARKER_STYLE],
  ])('%s', (_name, style) => {
    const styler = createLeafletStyler(resolveLayerStyle(style, keep), 0.8)

    it.each(STATES)('draws the same disc in the $state state', (entry) => {
      for (const phase of PHASES) {
        const layer = pulseAt(style, phase, entry.isDimming)
        for (const feature of FEATURES) {
          for (const zoom of ZOOMS) {
            const leaflet = styler.pointPulse(feature, zoom, entry.state)
            if (!leaflet) throw new Error('Sin pulso en Leaflet')
            const { growth, fade } = pulseShape(phase, leaflet.growth)
            const options = {
              zoom,
              properties: feature.properties ?? {},
              featureState: { selected: entry.selected, hover: entry.hover },
            }
            expect(evaluate(layer, 'circle-radius', options)).toBeCloseTo(
              leaflet.radius + growth,
              5,
            )
            expect(evaluate(layer, 'circle-opacity', options)).toBeCloseTo(
              leaflet.opacity * fade,
              5,
            )
          }
        }
      }
    })
  })

  it('paints the disc with the color of the point or its own', () => {
    const circles = createLeafletStyler(resolveLayerStyle(STYLE, keep), 1)
    expect(circles.pointPulse(FEATURES[0]!, 10)?.color).toBe('#dc2626')
    const markers = createLeafletStyler(resolveLayerStyle(MARKER_STYLE, keep), 1)
    expect(markers.pointPulse(FEATURES[0]!, 10)?.color).toBe('#f59e0b')
  })

  it('has no pulse for lines or for points without it', () => {
    const styler = createLeafletStyler(resolveLayerStyle({ point: { radius: 3 } }, keep), 1)
    expect(styler.pointPulse(FEATURES[0]!, 10)).toBeNull()
    const pulsing = createLeafletStyler(resolveLayerStyle(STYLE, keep), 1)
    const river: GeoJsonFeature = {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: [
          [0, 0],
          [1, 1],
        ],
      },
    }
    expect(pulsing.pointPulse(river, 10)).toBeNull()
  })
})
