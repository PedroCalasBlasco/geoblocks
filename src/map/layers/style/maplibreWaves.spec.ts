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
import { waveRings } from '@/map/utils/lineWaves'
import { createLeafletStyler } from './leaflet'
import { toMaplibreLayers } from './maplibre'
import { resolveLayerStyle, type FeatureState } from './resolve'

/**
 * Paridad del oleaje: las capas `-wave-N` de MapLibre, evaluadas con su
 * evaluador real en cada fase, frente a lo que desplaza y pinta Leaflet
 * (`LeafletStyler.lineWaves` con `waveRings`) para la misma línea, zoom y estado.
 */

type Layer = LayerSpecification & { paint: Record<string, unknown> }

const STYLE: LayerStyle = {
  line: {
    width: {
      zoom: [
        [6, 2],
        [14, 8],
      ],
    },
    color: { property: 'aviso', match: { rojo: '#dc2626' }, default: '#f59e0b' },
    opacity: 0.9,
    waves: { count: 4, spacing: 5 },
  },
  states: { dimmed: true },
}

const LEFT_STYLE: LayerStyle = {
  line: { width: { property: 'orden', steps: [[3, 6]], default: 3 }, waves: { side: 'left' } },
}

const FEATURES: GeoJsonFeature[] = [
  { type: 'Feature', properties: { aviso: 'rojo', orden: 4 }, geometry: line() },
  { type: 'Feature', properties: { aviso: 'normal', orden: 1 }, geometry: line() },
]

const STATES: { state: FeatureState; selected: boolean; hover: boolean; isDimming: boolean }[] = [
  { state: 'normal', selected: false, hover: false, isDimming: false },
  { state: 'hover', selected: false, hover: true, isDimming: false },
  { state: 'selected', selected: true, hover: false, isDimming: true },
  { state: 'dimmed', selected: false, hover: false, isDimming: true },
]

const ZOOMS = [5, 10, 15]
const PHASES = [0, 0.25, CYCLE_STILL_PHASE, 0.875]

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

function build(style: LayerStyle, isDimming = false) {
  const resolved = resolveLayerStyle(style, keep)
  return toMaplibreLayers(resolved, { sourceId: 'capa', opacity: 0.8, isDimming })
}

/** Las capas de las ondas pintadas en una fase. */
function wavesAt(style: LayerStyle, phase: number, isDimming = false): Layer[] {
  const built = build(style, isDimming)
  return built.cycles
    .filter(({ layerId }) => layerId.includes('-wave-'))
    .map((cycle) => {
      const layer = built.layers.find((candidate) => candidate.id === cycle.layerId) as Layer
      return { ...layer, paint: { ...layer.paint, ...cycle.paint(phase) } } as Layer
    })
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
    { type: 2, properties: options.properties } as never,
    options.featureState as never,
  )
}

describe('line waves · MapLibre layers', () => {
  it('adds one line layer per wave under the lines of the layer, without clicks', () => {
    const built = build({ line: { waves: true }, point: { pulse: true } })
    const ids = built.layers.map((layer) => layer.id)
    expect(ids.slice(0, 3)).toEqual(['capa-wave-0', 'capa-wave-1', 'capa-wave-2'])
    expect(ids.indexOf('capa-wave-2')).toBeLessThan(ids.indexOf('capa-line'))
    expect(built.interactiveIds.some((id) => id.includes('-wave-'))).toBe(false)
    expect(
      built.cycles.filter(({ layerId }) => layerId.includes('-wave-')).map(({ period }) => period),
    ).toEqual([2, 2, 2])
  })

  it('adds the waves only to the rule that asks for them', () => {
    const built = build({
      line: { width: 2 },
      rules: [{ label: 'Rojo', filter: ['==', 'aviso', 'rojo'], style: { line: { waves: true } } }],
    })
    expect(built.cycles.map(({ layerId }) => layerId)).toEqual([
      'capa-rule-0-wave-0',
      'capa-rule-0-wave-1',
      'capa-rule-0-wave-2',
    ])
    expect(build({ line: { width: 2 } }).cycles).toEqual([])
  })

  it.each([
    ['a zoom width', STYLE],
    ['a data width on the left', LEFT_STYLE],
  ])('is a valid MapLibre style in every phase, with %s', (_name, style) => {
    for (const phase of PHASES) {
      const document = {
        version: 8,
        sources: { capa: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
        layers: wavesAt(style, phase),
      }
      expect(validateStyleMin(document as never)).toEqual([])
    }
  })
})

describe('line waves · parity between MapLibre and Leaflet', () => {
  describe.each([
    ['right side', STYLE],
    ['left side', LEFT_STYLE],
  ])('%s', (_name, style) => {
    const styler = createLeafletStyler(resolveLayerStyle(style, keep), 0.8)

    it.each(STATES)('moves and fades every wave the same in the $state state', (entry) => {
      for (const phase of PHASES) {
        const layers = wavesAt(style, phase, entry.isDimming)
        for (const feature of FEATURES) {
          for (const zoom of ZOOMS) {
            const leaflet = styler.lineWaves(feature, zoom, entry.state)
            if (!leaflet) throw new Error('Sin oleaje en Leaflet')
            const rings = waveRings(phase, leaflet.count, leaflet.spacing)
            const options = {
              zoom,
              properties: feature.properties ?? {},
              featureState: { selected: entry.selected, hover: entry.hover },
            }
            expect(layers).toHaveLength(rings.length)
            rings.forEach((ring, index) => {
              const layer = layers[index]!
              expect(evaluate(layer, 'line-offset', options)).toBeCloseTo(
                leaflet.side * (leaflet.edge + ring.distance),
                5,
              )
              expect(evaluate(layer, 'line-opacity', options)).toBeCloseTo(
                leaflet.opacity * ring.fade,
                5,
              )
            })
          }
        }
      }
    })
  })

  it('paints the waves with the color of the line or their own', () => {
    const own = createLeafletStyler(resolveLayerStyle(STYLE, keep), 1)
    expect(own.lineWaves(FEATURES[0]!, 10)?.color).toBe('#dc2626')
    const colored = createLeafletStyler(
      resolveLayerStyle({ line: { color: '#000000', waves: { color: '#0ea5e9' } } }, keep),
      1,
    )
    expect(colored.lineWaves(FEATURES[0]!, 10)?.color).toBe('#0ea5e9')
  })

  it('has no waves for points or for lines without them', () => {
    const plain = createLeafletStyler(resolveLayerStyle({ line: { width: 3 } }, keep), 1)
    expect(plain.lineWaves(FEATURES[0]!, 10)).toBeNull()
    const waving = createLeafletStyler(resolveLayerStyle(STYLE, keep), 1)
    const station: GeoJsonFeature = {
      type: 'Feature',
      properties: {},
      geometry: { type: 'Point', coordinates: [0, 0] },
    }
    expect(waving.lineWaves(station, 10)).toBeNull()
  })
})
