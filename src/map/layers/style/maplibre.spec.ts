import { describe, expect, it, vi } from 'vitest'
import type { LayerSpecification, MapLibreMap } from 'maplibre-gl'
import type { LayerStyle, StyleFilter } from '@/map/types/style'
import { resolveLayerStyle } from './resolve'
import {
  applyMaplibrePaint,
  toMaplibreFilter,
  toMaplibreLayers,
  toMaplibreValue,
  type MaplibreStyleTarget,
} from './maplibre'

const IS_SELECTED = ['boolean', ['feature-state', 'selected'], false]
const IS_HOVERED = ['boolean', ['feature-state', 'hover'], false]
const IS_POLYGON = ['==', ['geometry-type'], 'Polygon']
const TARGET: MaplibreStyleTarget = { sourceId: 'rios', opacity: 1 }

/** Traduce un estilo con los colores sin resolver (tal cual). */
function translate(style: LayerStyle | undefined, target: MaplibreStyleTarget = TARGET) {
  return toMaplibreLayers(
    resolveLayerStyle(style, (color) => color),
    target,
  )
}

function layer(layers: LayerSpecification[], id: string) {
  const found = layers.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`No hay capa ${id}`)
  return found as LayerSpecification & {
    paint: Record<string, unknown>
    layout?: Record<string, unknown>
    filter?: unknown
  }
}

describe('toMaplibreLayers', () => {
  describe('without rules', () => {
    const { layers, interactiveIds } = translate(undefined)

    it('adds fill, outline, line and circle, each glow under its shape', () => {
      expect(layers.map((spec) => spec.id)).toEqual([
        'rios-fill',
        'rios-outline-glow',
        'rios-outline',
        'rios-line-glow',
        'rios-line',
        'rios-circle-glow',
        'rios-circle',
      ])
    })

    it('only lets the shapes, not the glows, receive clicks', () => {
      expect(interactiveIds).toEqual(['rios-fill', 'rios-outline', 'rios-line', 'rios-circle'])
    })

    it('filters each layer by geometry only', () => {
      expect(layer(layers, 'rios-fill').filter).toEqual(IS_POLYGON)
      expect(layer(layers, 'rios-line').filter).toEqual(['==', ['geometry-type'], 'LineString'])
    })

    it('grows the selected and the hovered feature, and shows the glow only when selected', () => {
      expect(layer(layers, 'rios-circle').paint['circle-radius']).toEqual([
        'case',
        IS_SELECTED,
        ['+', 5, 2],
        IS_HOVERED,
        ['+', 5, 1],
        5,
      ])
      expect(layer(layers, 'rios-circle-glow').paint['circle-radius']).toEqual([
        'case',
        IS_SELECTED,
        ['+', 5, 10],
        IS_HOVERED,
        0,
        0,
      ])
    })

    it('leaves out the case when every state gives the same value', () => {
      expect(layer(layers, 'rios-circle').paint['circle-stroke-color']).toBe('#ffffff')
    })
  })

  it('multiplies every opacity by the layer opacity', () => {
    const { layers } = translate({ line: { opacity: 0.8 } }, { ...TARGET, opacity: 0.5 })
    expect(layer(layers, 'rios-line').paint['line-opacity']).toEqual(['*', 0.8, 0.5])
    expect(layer(layers, 'rios-fill').paint['fill-opacity']).toEqual([
      'case',
      IS_SELECTED,
      ['*', ['min', 1, ['+', 0.35, 0.15]], 0.5],
      IS_HOVERED,
      ['*', ['min', 1, ['+', 0.35, 0.1]], 0.5],
      ['*', 0.35, 0.5],
    ])
  })

  it('adds the dash and the line ends only when set', () => {
    const solid = translate(undefined).layers
    expect(layer(solid, 'rios-line').paint['line-dasharray']).toBeUndefined()
    const dashed = translate({ line: { dash: [2, 1], cap: 'butt' } }).layers
    expect(layer(dashed, 'rios-line').paint['line-dasharray']).toEqual([2, 1])
    expect(layer(dashed, 'rios-line').layout).toMatchObject({ 'line-cap': 'butt' })
    const outline = translate({ polygon: { stroke: { dash: [3, 3] } } }).layers
    expect(layer(outline, 'rios-outline').paint['line-dasharray']).toEqual([3, 3])
  })

  it('points every layer to the source layer of a vector tile source', () => {
    const { layers } = translate(undefined, { ...TARGET, sourceLayer: 'water' })
    expect(layers.every((spec) => 'source-layer' in spec && spec['source-layer'] === 'water')).toBe(
      true,
    )
  })

  describe('rules', () => {
    const embalse: StyleFilter = ['==', 'tipo', 'embalse']
    const grande: StyleFilter = ['>', 'caudal', 100]
    const { layers, interactiveIds } = translate({
      rules: [
        { label: 'Embalses', filter: embalse, style: { color: 'blue' } },
        { label: 'Grandes', filter: grande, style: { color: 'red' } },
      ],
    })
    const embalseExpr = toMaplibreFilter(embalse)
    const grandeExpr = toMaplibreFilter(grande)

    it('adds a group per rule, then one for the rest', () => {
      expect(layers).toHaveLength(21)
      expect(interactiveIds).toContain('rios-rule-1-circle')
      expect(layers[0]?.id).toBe('rios-rule-0-fill')
      expect(layers[20]?.id).toBe('rios-circle')
    })

    it('gives each feature to the first rule it matches', () => {
      expect(layer(layers, 'rios-rule-0-fill').filter).toEqual(['all', IS_POLYGON, embalseExpr])
      expect(layer(layers, 'rios-rule-1-fill').filter).toEqual([
        'all',
        IS_POLYGON,
        ['all', grandeExpr, ['!', embalseExpr]],
      ])
      expect(layer(layers, 'rios-fill').filter).toEqual([
        'all',
        IS_POLYGON,
        ['all', ['!', embalseExpr], ['!', grandeExpr]],
      ])
    })

    it('paints each group with its own style', () => {
      expect(layer(layers, 'rios-rule-0-fill').paint['fill-color']).toBe('blue')
      expect(layer(layers, 'rios-rule-1-fill').paint['fill-color']).toBe('red')
    })
  })
})

describe('toMaplibreValue', () => {
  it('leaves fixed values as they are', () => {
    expect(toMaplibreValue(3)).toBe(3)
    expect(toMaplibreValue('red')).toBe('red')
  })

  it('matches categories as text, like the Leaflet evaluation', () => {
    expect(
      toMaplibreValue({ property: 'tipo', match: { a: 'red', '3': 'blue' }, default: 'grey' }),
    ).toEqual(['match', ['to-string', ['get', 'tipo']], '3', 'blue', 'a', 'red', 'grey'])
  })

  it('uses the default of an empty match', () => {
    expect(toMaplibreValue({ property: 'tipo', match: {}, default: 'grey' })).toBe('grey')
  })

  it('steps on numbers and falls back to the default otherwise', () => {
    expect(toMaplibreValue({ property: 'q', steps: [[10, 6]], default: 4 })).toEqual([
      'case',
      ['==', ['typeof', ['get', 'q']], 'number'],
      ['step', ['get', 'q'], 4, 10, 6],
      4,
    ])
  })

  it('interpolates on numbers and falls back to the first stop otherwise', () => {
    expect(
      toMaplibreValue({
        property: 'q',
        interpolate: [
          [0, 1],
          [10, 5],
        ],
      }),
    ).toEqual([
      'case',
      ['==', ['typeof', ['get', 'q']], 'number'],
      ['interpolate', ['linear'], ['get', 'q'], 0, 1, 10, 5],
      1,
    ])
  })

  it('keeps zoom at the top and applies the transform to each stop', () => {
    const double = (value: unknown) => ['*', value, 2] as never
    expect(
      toMaplibreValue(
        {
          zoom: [
            [5, 1],
            [10, 4],
          ],
        },
        double,
      ),
    ).toEqual(['interpolate', ['linear'], ['zoom'], 5, ['*', 1, 2], 10, ['*', 4, 2]])
  })
})

describe('toMaplibreFilter', () => {
  it.each<[StyleFilter, unknown]>([
    [
      ['==', 'tipo', 'embalse'],
      ['==', ['get', 'tipo'], 'embalse'],
    ],
    [
      ['!=', 'tipo', null],
      ['!=', ['get', 'tipo'], null],
    ],
    [
      ['>', 'q', 5],
      ['all', ['==', ['typeof', ['get', 'q']], 'number'], ['>', ['get', 'q'], 5]],
    ],
    [
      ['in', 'nivel', ['rojo']],
      ['in', ['get', 'nivel'], ['literal', ['rojo']]],
    ],
    [
      ['!in', 'nivel', ['rojo']],
      ['!', ['in', ['get', 'nivel'], ['literal', ['rojo']]]],
    ],
    [
      ['has', 'x'],
      ['has', 'x'],
    ],
    [
      ['!has', 'x'],
      ['!', ['has', 'x']],
    ],
    [
      ['all', ['has', 'x'], ['!', ['has', 'y']]],
      ['all', ['has', 'x'], ['!', ['has', 'y']]],
    ],
    [
      ['any', ['has', 'x']],
      ['any', ['has', 'x']],
    ],
  ])('translates %j', (filter, expected) => {
    expect(toMaplibreFilter(filter)).toEqual(expected)
  })
})

describe('toMaplibreLayers · markers', () => {
  const ICON = 'M12 2L2 22h20z'
  const style: LayerStyle = { point: { type: 'marker', icon: ICON } }

  it('replaces the circle layers with a symbol layer and one per state, on top', () => {
    const { layers, interactiveIds } = translate(style)
    const ids = layers.map((candidate) => candidate.id)
    expect(ids).not.toContain('rios-circle')
    expect(ids).not.toContain('rios-circle-glow')
    expect(ids.slice(-3)).toEqual(['rios-marker', 'rios-marker-hover', 'rios-marker-selected'])
    expect(interactiveIds).toContain('rios-marker')
    expect(interactiveIds).not.toContain('rios-marker-hover')
    expect(interactiveIds).not.toContain('rios-marker-selected')
  })

  it('keeps markers on top of each other and of the map, without collisions', () => {
    const marker = layer(translate(style).layers, 'rios-marker')
    expect(marker.type).toBe('symbol')
    expect(marker.layout).toMatchObject({
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-rotation-alignment': 'map',
      'icon-size': 1,
      'icon-rotate': 0,
    })
  })

  it('lists the icon of each key, for drawing the images later', () => {
    const { icons } = translate({
      point: {
        type: 'marker',
        icon: { property: 'tipo', match: { a: ICON }, default: 'M0 0h24v24z' },
      },
    })
    expect(Object.values(icons).sort()).toEqual(['M0 0h24v24z', ICON].sort())
  })

  it('shows the selected layer only on the selected feature', () => {
    const selectedLayer = layer(
      translate(style, { ...TARGET, opacity: 0.5 }).layers,
      'rios-marker-selected',
    )
    expect(selectedLayer.paint['icon-opacity']).toEqual(['case', IS_SELECTED, ['*', 1, 0.5], 0])
  })

  it('has no icons when the points are circles', () => {
    expect(translate({ point: { color: 'red' } }).icons).toEqual({})
  })
})

describe('applyMaplibrePaint', () => {
  it('sets every paint and layout property of the layers still on the map', () => {
    const map = {
      getLayer: vi.fn((id: string) => (id === 'rios-line' ? {} : undefined)),
      setPaintProperty: vi.fn(),
      setLayoutProperty: vi.fn(),
    }
    const { layers } = translate({ line: { color: 'green', cap: 'butt' } })
    applyMaplibrePaint(map as unknown as MapLibreMap, layers)
    const touched = new Set(map.setPaintProperty.mock.calls.map(([id]) => id))
    expect([...touched]).toEqual(['rios-line'])
    expect(map.setPaintProperty).toHaveBeenCalledWith('rios-line', 'line-color', 'green')
    expect(map.setLayoutProperty).toHaveBeenCalledWith('rios-line', 'line-cap', 'butt')
    expect(map.setLayoutProperty.mock.calls.map(([, name]) => name)).not.toContain('visibility')
  })
})
