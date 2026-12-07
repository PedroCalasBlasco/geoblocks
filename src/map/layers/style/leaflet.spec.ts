import { describe, expect, it } from 'vitest'
import type { GeoJsonFeature } from '@/map/types/layers'
import type { LayerStyle } from '@/map/types/style'
import { resolveLayerStyle } from './resolve'
import {
  createLeafletStyler,
  featureStateOf,
  STYLED_FEATURE_CLASS,
  vectorTileGeometry,
} from './leaflet'

function styler(style: LayerStyle | undefined, opacity = 1) {
  return createLeafletStyler(
    resolveLayerStyle(style, (color) => color),
    opacity,
  )
}

function feature(type: string, properties: Record<string, unknown> = {}): GeoJsonFeature {
  return { type: 'Feature', geometry: { type, coordinates: [] }, properties }
}

describe('createLeafletStyler', () => {
  describe('featureStyle', () => {
    it('draws points as circles', () => {
      expect(styler({ color: 'red' }).featureStyle(feature('Point'), 10)).toEqual({
        className: STYLED_FEATURE_CLASS,
        radius: 5,
        fill: true,
        fillColor: 'red',
        fillOpacity: 1,
        stroke: false,
        color: '#ffffff',
        weight: 0,
        opacity: 1,
        glow: '',
      })
    })

    it('draws lines without fill, with their ends and dash in pixels', () => {
      const style = styler({ line: { color: 'blue', width: 3, dash: [2, 1], cap: 'butt' } })
      expect(style.featureStyle(feature('MultiLineString'), 10)).toMatchObject({
        fill: false,
        color: 'blue',
        weight: 3,
        dashArray: '6 3',
        lineCap: 'butt',
        lineJoin: 'round',
      })
    })

    it('draws polygons with fill and outline', () => {
      const style = styler({ polygon: { fill: 'green', fillOpacity: 0.5, stroke: { width: 1 } } })
      expect(style.featureStyle(feature('Polygon'), 10)).toMatchObject({
        fill: true,
        fillColor: 'green',
        fillOpacity: 0.5,
        stroke: true,
        color: 'green',
        weight: 1,
      })
    })

    it('multiplies every opacity by the layer opacity', () => {
      const style = styler({ polygon: { fillOpacity: 0.4, stroke: { opacity: 0.8 } } }, 0.5)
      expect(style.featureStyle(feature('Polygon'), 10)).toMatchObject({
        fillOpacity: 0.2,
        opacity: 0.4,
      })
    })

    it('evaluates data-driven values with the properties and zoom', () => {
      const style = styler({
        point: {
          color: { property: 'nivel', match: { rojo: 'red' }, default: 'grey' },
          radius: {
            zoom: [
              [0, 2],
              [10, 12],
            ],
          },
        },
      })
      expect(style.featureStyle(feature('Point', { nivel: 'rojo' }), 5)).toMatchObject({
        fillColor: 'red',
        radius: 7,
      })
    })

    it('grows the selected feature as MapLibre does', () => {
      const style = styler({ point: { stroke: { width: 1, color: 'black' } } })
      expect(style.featureStyle(feature('Point'), 10, 'selected')).toMatchObject({
        radius: 7,
        stroke: true,
        color: '#ffffff',
        weight: 2,
      })
      expect(style.featureStyle(feature('LineString'), 10, 'selected')).toMatchObject({ weight: 4 })
      expect(style.featureStyle(feature('Polygon'), 10, 'selected')).toMatchObject({
        weight: 4,
        fillOpacity: 0.5,
      })
    })

    it('uses the first rule a feature matches, and the base style otherwise', () => {
      const style = styler({
        color: 'grey',
        rules: [
          { label: 'Rojo', filter: ['==', 'nivel', 'rojo'], style: { color: 'red' } },
          { label: 'Alto', filter: ['>', 'q', 10], style: { color: 'orange' } },
        ],
      })
      expect(style.featureStyle(feature('Point', { nivel: 'rojo', q: 50 }), 10).fillColor).toBe(
        'red',
      )
      expect(style.featureStyle(feature('Point', { q: 50 }), 10).fillColor).toBe('orange')
      expect(style.featureStyle(feature('Point', { q: 1 }), 10).fillColor).toBe('grey')
    })

    it('treats features without geometry as polygons', () => {
      const empty: GeoJsonFeature = { type: 'Feature', geometry: null, properties: {} }
      expect(styler(undefined).featureStyle(empty, 10)).toMatchObject({ fill: true })
    })
  })

  describe('pointSymbol', () => {
    const ICON = 'M12 2L2 22h20z'

    it('keeps circles as circles, with the same style as featureStyle', () => {
      const style = styler({ color: 'red' })
      expect(style.pointSymbol(feature('Point'), 10)).toEqual({
        type: 'circle',
        style: style.featureStyle(feature('Point'), 10),
      })
    })

    it('composes the marker of each feature from its properties', () => {
      const symbol = styler(
        {
          point: {
            type: 'marker',
            color: { property: 'nivel', match: { rojo: 'red' }, default: 'gray' },
            icon: ICON,
            rotation: { property: 'dir', steps: [[0, 0]], default: 0 },
            opacity: 0.8,
          },
        },
        0.5,
      ).pointSymbol(feature('Point', { nivel: 'rojo', dir: 45 }), 10)
      expect(symbol).toEqual({
        type: 'marker',
        marker: {
          symbol: {
            shape: 'pin',
            size: 28,
            color: 'red',
            strokeColor: '#ffffff',
            strokeWidth: 1.5,
            icon: ICON,
            iconColor: '#ffffff',
            anchor: 'bottom',
            glow: '',
          },
          scale: 1,
          rotation: 0,
          opacity: 0.4,
        },
      })
    })

    it('grows the selected marker, with a white stroke and the theme glow', () => {
      const style = createLeafletStyler(
        resolveLayerStyle({ point: { type: 'marker', size: 20.4 } }, (color) =>
          color.startsWith('var(') ? 'blue' : color,
        ),
        1,
      )
      const symbol = style.pointSymbol(feature('Point'), 10, 'selected')
      if (symbol.type !== 'marker') throw new Error('Se esperaba un marcador')
      expect(symbol.marker.symbol).toMatchObject({
        size: 24,
        strokeColor: '#ffffff',
        strokeWidth: 2,
        glow: 'blue',
      })
    })

    it('composes a marker sized by zoom at its largest size and scales it', () => {
      const style = styler({
        point: {
          type: 'icon',
          icon: ICON,
          size: {
            zoom: [
              [4, 10],
              [12, 30],
            ],
          },
        },
      })
      const symbol = style.pointSymbol(feature('Point'), 8)
      if (symbol.type !== 'marker') throw new Error('Se esperaba un marcador')
      expect(symbol.marker.symbol.size).toBe(30)
      expect(symbol.marker.scale).toBeCloseTo(20 / 30, 5)
    })

    it('approximates markers with a circle of their width where only circles exist', () => {
      const style = styler({ point: { type: 'marker', size: 20, color: 'red' } })
      expect(style.featureStyle(feature('Point'), 10)).toMatchObject({
        radius: 10,
        fillColor: 'red',
      })
      expect(style.vectorTileStyle({}, 10, 'point')).toMatchObject({ radius: 10, fillColor: 'red' })
    })
  })

  describe('label', () => {
    const style: LayerStyle = {
      label: {
        text: '{nombre} {q} m',
        size: {
          zoom: [
            [4, 10],
            [12, 18],
          ],
        },
        minZoom: 6,
      },
      rules: [{ label: 'Sin', filter: ['has', 'oculta'], style: { label: false } }],
    }

    it('writes the text with the properties and evaluates the style at the zoom', () => {
      const label = styler(style).label(feature('Point', { nombre: 'Ejea', q: 1500.5 }), 8)
      expect(label).toMatchObject({ text: 'Ejea 1500,5 m', size: 14, position: 'bottom' })
    })

    it('writes the numbers in the locale of the styler', () => {
      const english = createLeafletStyler(
        resolveLayerStyle(style, (color) => color),
        1,
        'en-GB',
      )
      expect(english.label(feature('Point', { nombre: 'Ejea', q: 1500.5 }), 8)?.text).toBe(
        'Ejea 1,500.5 m',
      )
    })

    it('has no label below minZoom, in a rule without one or with an empty text', () => {
      expect(styler(style).label(feature('Point', { nombre: 'Ejea' }), 5)).toBeNull()
      expect(styler(style).label(feature('Point', { nombre: 'Ejea', oculta: 1 }), 8)).toBeNull()
      expect(styler({ label: { text: '{nombre}' } }).label(feature('Point'), 8)).toBeNull()
      expect(styler({}).label(feature('Point', { nombre: 'Ejea' }), 8)).toBeNull()
    })

    it('converts the offset from ems of each size to pixels', () => {
      const label = styler({ label: { text: 'a', offset: 10, size: 20 } }).label(
        feature('Point'),
        8,
      )
      expect(label?.offset).toBeCloseTo(10, 5)
    })
  })

  describe('vectorTileStyle', () => {
    it.each([
      ['point', { radius: 5, fill: true }],
      ['line', { fill: false, weight: 2 }],
      ['polygon', { fill: true, fillOpacity: 0.35 }],
    ] as const)('styles a tile feature of a %s source layer', (geometry, expected) => {
      expect(styler(undefined).vectorTileStyle({}, 10, geometry)).toMatchObject(expected)
    })

    it('applies the rules to tile features too', () => {
      const style = styler({
        rules: [{ label: 'Rojo', filter: ['==', 'nivel', 'rojo'], style: { color: 'red' } }],
      })
      expect(style.vectorTileStyle({ nivel: 'rojo' }, 10, 'polygon').fillColor).toBe('red')
    })
  })
})

describe('vectorTileGeometry', () => {
  it.each<[string, LayerStyle | undefined, string]>([
    ['no style', undefined, 'polygon'],
    ['only a color', { color: 'red' }, 'polygon'],
    ['only points', { point: { radius: 3 } }, 'point'],
    ['only lines', { line: { width: 3 } }, 'line'],
    [
      'lines in a rule',
      { rules: [{ label: 'R', filter: ['has', 'x'], style: { line: { width: 1 } } }] },
      'line',
    ],
    ['points and lines', { point: {}, line: {} }, 'polygon'],
    ['polygons', { polygon: { fillOpacity: 1 } }, 'polygon'],
  ])('takes the geometry the style defines: %s', (_case, style, expected) => {
    expect(vectorTileGeometry(style)).toBe(expected)
  })
})

describe('featureStateOf', () => {
  const NONE = { isSelected: false, isHovered: false, isDimming: false }
  const states = (style: LayerStyle) => resolveLayerStyle(style, (color) => color).states

  it.each([
    ['nothing', NONE, 'normal'],
    ['selected', { ...NONE, isSelected: true }, 'selected'],
    ['hovered', { ...NONE, isHovered: true }, 'hover'],
    ['selected and hovered', { ...NONE, isSelected: true, isHovered: true }, 'selected'],
    ['another one selected', { ...NONE, isDimming: true }, 'dimmed'],
    [
      'hovered while another one is selected',
      { ...NONE, isHovered: true, isDimming: true },
      'hover',
    ],
  ] as const)('gives the state of a feature: %s', (_case, flags, expected) => {
    expect(featureStateOf(states({ states: { dimmed: true } }), flags)).toBe(expected)
  })

  it('does not dim without the dimmed state', () => {
    expect(featureStateOf(states({}), { ...NONE, isDimming: true })).toBe('normal')
  })

  it('dims a hovered feature when the layer has no hover state', () => {
    const flags = { ...NONE, isHovered: true, isDimming: true }
    expect(featureStateOf(states({ states: { hover: false, dimmed: true } }), flags)).toBe('dimmed')
  })
})
