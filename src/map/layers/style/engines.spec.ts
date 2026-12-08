import { describe, expect, it } from 'vitest'
import {
  featureFilter,
  latest,
  normalizePropertyExpression,
  validateStyleMin,
  type FilterSpecification,
  type StylePropertySpecification,
} from '@maplibre/maplibre-gl-style-spec'
import type { LayerSpecification } from 'maplibre-gl'
import type { GeoJsonFeature } from '@/map/types/layers'
import type { LayerStyle } from '@/map/types/style'
import { parseMarkerImageId, type MarkerSymbol } from '@/map/utils/markerSymbol'
import { parseColor } from '@/map/utils/styleExpressions'
import { resolveLayerStyle, type FeatureState, type ResolvedLayerStyle } from './resolve'
import { toMaplibreLayers } from './maplibre'
import { createLeafletStyler, type LeafletFeatureStyle } from './leaflet'

/**
 * Paridad entre motores: la traducción a MapLibre se evalúa con el evaluador
 * real de MapLibre (`@maplibre/maplibre-gl-style-spec`) y se compara con lo
 * que pinta Leaflet para los mismos elementos, zoom y estado de selección.
 * Así una expresión mal formada o con otra semántica falla aquí, no en el mapa.
 */

type Geometry = 'Point' | 'LineString' | 'Polygon'

/** Tipo numérico de geometría con que MapLibre evalúa `['geometry-type']`. */
const GEOMETRY_TYPE: Record<Geometry, 1 | 2 | 3> = { Point: 1, LineString: 2, Polygon: 3 }

/** Qué propiedad de Leaflet corresponde a cada `paint` de MapLibre, por geometría (y capa). */
const PAINT_TO_LEAFLET: Record<
  Geometry,
  { suffix: string; paint: Record<string, keyof LeafletFeatureStyle> }[]
> = {
  Point: [
    {
      suffix: 'circle',
      paint: {
        'circle-radius': 'radius',
        'circle-color': 'fillColor',
        'circle-opacity': 'fillOpacity',
        'circle-stroke-color': 'color',
        'circle-stroke-width': 'weight',
        'circle-stroke-opacity': 'opacity',
      },
    },
  ],
  LineString: [
    {
      suffix: 'line',
      paint: { 'line-color': 'color', 'line-width': 'weight', 'line-opacity': 'opacity' },
    },
  ],
  Polygon: [
    { suffix: 'fill', paint: { 'fill-color': 'fillColor', 'fill-opacity': 'fillOpacity' } },
    {
      suffix: 'outline',
      paint: { 'line-color': 'color', 'line-width': 'weight', 'line-opacity': 'opacity' },
    },
  ],
}

const STYLES: Record<string, LayerStyle> = {
  'the default style': {},
  'fixed values': {
    color: '#aa3300',
    point: { radius: 7, opacity: 0.8, stroke: { color: '#000000', width: 1.5, opacity: 0.5 } },
    line: { width: 3, opacity: 0.6 },
    polygon: { fill: '#00aa55', fillOpacity: 0.4, stroke: { color: '#003311', width: 1 } },
  },
  'values by category': {
    color: { property: 'nivel', match: { rojo: '#ff0000', '3': '#00ff00' }, default: '#888888' },
    point: { radius: { property: 'nivel', match: { rojo: 9 }, default: 4 } },
  },
  'values by class': {
    point: {
      radius: {
        property: 'caudal',
        steps: [
          [100, 10],
          [10, 6],
        ],
        default: 3,
      },
    },
    line: { width: { property: 'caudal', steps: [[50, 5]], default: 1 } },
    polygon: {
      fill: { property: 'caudal', steps: [[50, '#0000ff']], default: '#ffff00' },
    },
  },
  ramps: {
    point: {
      radius: {
        property: 'caudal',
        interpolate: [
          [0, 2],
          [200, 12],
        ],
      },
      color: {
        property: 'caudal',
        interpolate: [
          [0, '#000000'],
          [200, '#ffffff'],
        ],
      },
    },
    polygon: {
      fillOpacity: {
        property: 'caudal',
        interpolate: [
          [0, 0.1],
          [200, 0.9],
        ],
      },
    },
  },
  'values by zoom': {
    point: {
      radius: {
        zoom: [
          [4, 2],
          [12, 10],
        ],
      },
    },
    line: {
      width: {
        zoom: [
          [4, 1],
          [12, 5],
        ],
      },
    },
    polygon: {
      stroke: {
        width: {
          zoom: [
            [4, 0.5],
            [12, 3],
          ],
        },
      },
    },
  },
  rules: {
    color: '#444444',
    rules: [
      { label: 'Rojo', filter: ['==', 'nivel', 'rojo'], style: { color: '#ff0000' } },
      {
        label: 'Caudal alto',
        filter: ['all', ['>', 'caudal', 50], ['!in', 'nivel', ['verde']]],
        style: { point: { radius: 11 }, line: { width: 6 } },
      },
      { label: 'Con aforo', filter: ['has', 'aforo'], style: { polygon: { fillOpacity: 0.9 } } },
    ],
  },
}

const STATE_STYLES: Record<string, LayerStyle> = {
  'custom states': {
    point: { radius: { property: 'caudal', steps: [[50, 9]], default: 4 } },
    polygon: { fillOpacity: 0.9 },
    states: {
      hover: { color: '#ff00ff', grow: 3, opacity: 0.8, glow: '#00ff00', fillOpacity: 0.3 },
      selected: { grow: 0, strokeColor: '#000000', strokeWidth: 4, glow: false },
      dimmed: { opacity: 0.2, color: '#999999', glow: true },
    },
  },
  'states turned off, dimming on': {
    states: { hover: false, selected: false, dimmed: true },
  },
}

const PROPERTIES: Record<string, unknown>[] = [
  {},
  { nivel: 'rojo', caudal: 120 },
  { nivel: 3, caudal: 10 },
  { nivel: 'verde', caudal: 75, aforo: null },
  { caudal: '40' },
  { caudal: -5, aforo: 'sí' },
]

const OPACITIES = [1, 0.5]

/** Como `GBMap`: los tokens del tema llegan resueltos a un color que entiende el motor. */
function resolveColor(color: string): string {
  return color.startsWith('var(') ? '#2563eb' : color
}
const ZOOMS = [3, 8, 14]
const GEOMETRIES: Geometry[] = ['Point', 'LineString', 'Polygon']

/** Las capas generadas, con su `paint` y su filtro. */
type TranslatedLayer = LayerSpecification & { paint: Record<string, unknown>; filter?: unknown }

function translate(
  style: LayerStyle,
  opacity: number,
  locale?: string,
  isDimming = false,
): TranslatedLayer[] {
  const resolved = resolveLayerStyle(style, resolveColor)
  const target = { sourceId: 'capa', opacity, locale, isDimming }
  return toMaplibreLayers(resolved, target).layers as TranslatedLayer[]
}

/** El `feature-state` de un elemento en MapLibre. */
interface FeatureStateFlags {
  selected: boolean
  hover: boolean
}

/** Un caso de estado: el `feature-state` del elemento y si la capa atenúa. */
interface StateCase {
  name: string
  flags: FeatureStateFlags
  isDimming: boolean
}

const STATE_CASES: StateCase[] = [
  { name: 'normal', flags: { selected: false, hover: false }, isDimming: false },
  { name: 'hover', flags: { selected: false, hover: true }, isDimming: false },
  { name: 'selected', flags: { selected: true, hover: false }, isDimming: false },
  { name: 'selected and hovered', flags: { selected: true, hover: true }, isDimming: false },
  { name: 'dimmed', flags: { selected: false, hover: false }, isDimming: true },
  { name: 'hovered while dimming', flags: { selected: false, hover: true }, isDimming: true },
  { name: 'selected while dimming', flags: { selected: true, hover: false }, isDimming: true },
]

/** El estado que le toca en Leaflet, con la prioridad que deciden las capas. */
function leafletState(resolved: ResolvedLayerStyle, state: StateCase): FeatureState {
  if (state.flags.selected) return 'selected'
  if (state.flags.hover && resolved.states.hover) return 'hover'
  if (state.isDimming && resolved.states.dimmed) return 'dimmed'
  return 'normal'
}

function propertySpec(layer: TranslatedLayer, property: string): StylePropertySpecification {
  const group = (latest as unknown as Record<string, Record<string, StylePropertySpecification>>)[
    `paint_${layer.type}`
  ]
  const spec = group?.[property]
  if (!spec) throw new Error(`Sin especificación para ${property}`)
  return spec
}

/** Valor de un `paint` evaluado por MapLibre, como número o como color `[r, g, b, a]`. */
function evaluatePaint(
  layer: TranslatedLayer,
  property: string,
  feature: { type: 1 | 2 | 3; properties: Record<string, unknown> },
  zoom: number,
  flags: FeatureStateFlags,
): number | number[] {
  const expression = normalizePropertyExpression(
    layer.paint[property] as never,
    `layers[0].paint.${property}`,
    propertySpec(layer, property),
  )
  const value = expression.evaluate({ zoom }, feature as never, { ...flags })
  if (typeof value === 'number') return value
  const color = value as { toString(): string }
  return toRgba(color.toString())
}

function toRgba(color: string): number[] {
  const parsed = parseColor(color)
  if (!parsed) throw new Error(`Color ilegible: ${color}`)
  return [parsed.r, parsed.g, parsed.b, parsed.a]
}

function leafletValue(value: unknown): number | number[] {
  return typeof value === 'string' ? toRgba(value) : (value as number)
}

/** La capa de MapLibre que pinta un elemento: la primera de su tipo cuyo filtro cumple. */
function layerFor(
  layers: TranslatedLayer[],
  suffix: string,
  feature: { type: 1 | 2 | 3; properties: Record<string, unknown> },
): TranslatedLayer {
  const matching = layers.filter(
    (layer) =>
      layer.id.endsWith(`-${suffix}`) &&
      (suffix.endsWith('-glow') || !layer.id.endsWith('-glow')) &&
      featureFilter(layer.filter as FilterSpecification, `layers[0].filter`).filter(
        { zoom: 10 },
        feature as never,
      ),
  )
  expect(matching, `capas ${suffix} que pintan el elemento`).toHaveLength(1)
  return matching[0] as TranslatedLayer
}

/** Si dos valores coinciden: los números a 5 decimales; los colores, por canal (redondeos de cada motor). */
function isClose(maplibre: number | number[], leaflet: number | number[]): boolean {
  if (typeof maplibre === 'number' || typeof leaflet === 'number') {
    return typeof maplibre === typeof leaflet && Math.abs(Number(maplibre) - Number(leaflet)) < 1e-5
  }
  // Los canales de color, a una unidad; el alfa, a dos decimales.
  return maplibre.every(
    (channel, index) => Math.abs(channel - (leaflet[index] ?? NaN)) <= (index === 3 ? 0.01 : 1),
  )
}

/** La capa de brillo de cada geometría y qué propiedades dan su tamaño y su color. */
const GLOW_OF: Record<Geometry, { suffix: string; size: string; color: string }> = {
  Point: { suffix: 'circle-glow', size: 'circle-radius', color: 'circle-color' },
  LineString: { suffix: 'line-glow', size: 'line-width', color: 'line-color' },
  Polygon: { suffix: 'outline-glow', size: 'line-width', color: 'line-color' },
}

describe('layer style · MapLibre and Leaflet parity', () => {
  describe.each(Object.entries({ ...STYLES, ...STATE_STYLES }))('%s', (_name, style) => {
    it.each(OPACITIES)('passes the MapLibre style validator (layer opacity %s)', (opacity) => {
      const errors = validateStyleMin({
        version: 8,
        sources: { capa: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
        layers: translate(style, opacity),
      } as never)
      expect(errors.map((error) => error.message)).toEqual([])
    })

    it.each(OPACITIES)('paints every feature as Leaflet does (layer opacity %s)', (opacity) => {
      const resolved = resolveLayerStyle(style, resolveColor)
      const styler = createLeafletStyler(resolved, opacity)
      const mismatches: string[] = []
      for (const state of STATE_CASES) {
        const layers = translate(style, opacity, undefined, state.isDimming)
        for (const geometry of GEOMETRIES) {
          for (const properties of PROPERTIES) {
            const feature = { type: GEOMETRY_TYPE[geometry], properties }
            const geoJson: GeoJsonFeature = {
              type: 'Feature',
              geometry: { type: geometry, coordinates: [] },
              properties,
            }
            for (const zoom of ZOOMS) {
              const leaflet = styler.featureStyle(geoJson, zoom, leafletState(resolved, state))
              const id = `${geometry} ${JSON.stringify(properties)} z${zoom} ${state.name}`
              for (const { suffix, paint } of PAINT_TO_LEAFLET[geometry]) {
                const layer = layerFor(layers, suffix, feature)
                for (const [property, key] of Object.entries(paint)) {
                  const maplibre = evaluatePaint(layer, property, feature, zoom, state.flags)
                  if (!isClose(maplibre, leafletValue(leaflet[key]))) {
                    mismatches.push(`${id} ${property}: ${maplibre} ≠ ${String(leaflet[key])}`)
                  }
                }
              }
              const glow = GLOW_OF[geometry]
              const glowLayer = layerFor(layers, glow.suffix, feature)
              const size = evaluatePaint(glowLayer, glow.size, feature, zoom, state.flags)
              if ((size as number) > 0 !== Boolean(leaflet.glow)) {
                mismatches.push(`${id} brillo: ${String(size)} ≠ «${leaflet.glow}»`)
              } else if (leaflet.glow) {
                const color = evaluatePaint(glowLayer, glow.color, feature, zoom, state.flags)
                if (!isClose(color, toRgba(leaflet.glow))) {
                  mismatches.push(`${id} color del brillo: ${String(color)} ≠ ${leaflet.glow}`)
                }
              }
            }
          }
        }
      }
      // Una sola comprobación: miles de `expect` hacen el test muy lento.
      expect(mismatches).toEqual([])
    })
  })
})

// ---------------------------------------------------------------- Marcadores

/** Trazados de 24 × 24 cualquiera (no hace falta que sean iconos reales). */
const ICON_A = 'M12 2L2 22h20z'
const ICON_B = 'M4 4h16v16H4z'

const MARKER_STYLES: Record<string, LayerStyle> = {
  'pins with custom states': {
    point: { type: 'marker', size: 24, icon: ICON_A, opacity: 0.9 },
    states: {
      hover: { color: '#ff00ff', grow: 1, strokeWidth: 3 },
      selected: { glow: '#00ff00', opacity: 0.5 },
      dimmed: { opacity: 0.3, color: '#999999' },
    },
  },
  'icons without hover nor selected look, dimming on': {
    point: { type: 'icon', icon: ICON_B, color: '#123456' },
    states: { hover: false, selected: false, dimmed: true },
  },
  'pins by category, with an icon per type and rotation': {
    point: {
      type: 'marker',
      size: 30,
      color: { property: 'nivel', match: { rojo: '#ff0000', '3': '#00ff00' }, default: '#888888' },
      icon: { property: 'tipo', match: { aforo: ICON_A }, default: ICON_B },
      rotation: {
        property: 'dir',
        interpolate: [
          [0, 0],
          [360, 360],
        ],
      },
    },
  },
  'square markers with a color ramp, sizes by class and a data stroke': {
    point: {
      type: 'marker',
      shape: 'square',
      anchor: 'bottom',
      color: {
        property: 'caudal',
        interpolate: [
          [0, '#000000'],
          [200, '#ffffff'],
        ],
      },
      size: { property: 'caudal', steps: [[50, 36]], default: 22.4 },
      stroke: { color: '#003311', width: { property: 'nivel', match: { rojo: 3 }, default: 0 } },
      iconColor: { property: 'nivel', match: { rojo: '#ffff00' }, default: '#ffffff' },
      icon: ICON_A,
      opacity: { property: 'caudal', steps: [[100, 0.5]], default: 0.9 },
    },
  },
  'bare icons sized and faded by zoom': {
    point: {
      type: 'icon',
      icon: ICON_B,
      color: '#aa3300',
      stroke: { color: '#ffffff', width: 1 },
      size: {
        zoom: [
          [4, 12],
          [12, 32],
        ],
      },
      opacity: {
        zoom: [
          [4, 0.4],
          [12, 1],
        ],
      },
    },
  },
  'circles with a marker rule': {
    color: '#444444',
    rules: [
      {
        label: 'Aforos',
        filter: ['==', 'tipo', 'aforo'],
        style: { point: { type: 'marker', shape: 'diamond', icon: ICON_A } },
      },
    ],
  },
}

const MARKER_PROPERTIES: Record<string, unknown>[] = [
  {},
  { nivel: 'rojo', caudal: 120, tipo: 'aforo', dir: 90 },
  { nivel: 3, caudal: 10, tipo: 'embalse', dir: 400 },
  { caudal: '40', tipo: 'aforo', dir: 'norte' },
  { caudal: 60, dir: -30 },
]

/** Valor de un `layout` o `paint` de una capa `symbol`, evaluado por MapLibre. */
function evaluateSymbol(
  layer: TranslatedLayer & { layout: Record<string, unknown> },
  group: 'layout' | 'paint',
  property: string,
  feature: { type: 1 | 2 | 3; properties: Record<string, unknown> },
  zoom: number,
  flags: FeatureStateFlags = { selected: false, hover: false },
): unknown {
  const specs = (latest as unknown as Record<string, Record<string, StylePropertySpecification>>)[
    `${group}_symbol`
  ]
  const spec = specs?.[property]
  if (!spec) throw new Error(`Sin especificación para ${property}`)
  const value = layer[group][property]
  if (value === undefined) return spec.default
  const expression = normalizePropertyExpression(
    value as never,
    `layers[0].${group}.${property}`,
    spec,
  )
  return expression.evaluate({ zoom }, feature as never, { ...flags })
}

/** Los colores del marcador como `[r, g, b, a]`, para comparar formatos distintos del mismo color. */
function comparableSymbol(symbol: MarkerSymbol): Record<string, unknown> {
  return {
    ...symbol,
    color: toRgba(symbol.color),
    strokeColor: toRgba(symbol.strokeColor),
    iconColor: toRgba(symbol.iconColor),
    glow: symbol.glow ? toRgba(symbol.glow) : '',
  }
}

describe('layer style markers · MapLibre and Leaflet parity', () => {
  describe.each(Object.entries(MARKER_STYLES))('%s', (_name, style) => {
    it('passes the MapLibre style validator', () => {
      const errors = validateStyleMin({
        version: 8,
        sources: { capa: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
        layers: translate(style, 0.5),
      } as never)
      expect(errors.map((error) => error.message)).toEqual([])
    })

    it('composes the same marker image, size, rotation and opacity as Leaflet', () => {
      const opacity = 0.5
      const resolved = resolveLayerStyle(style, resolveColor)
      const styler = createLeafletStyler(resolved, opacity)
      const mismatches: string[] = []
      for (const state of STATE_CASES) {
        const built = toMaplibreLayers(resolved, {
          sourceId: 'capa',
          opacity,
          isDimming: state.isDimming,
        })
        const layers = built.layers as (TranslatedLayer & { layout: Record<string, unknown> })[]
        for (const properties of MARKER_PROPERTIES) {
          const feature = { type: 1 as const, properties }
          const geoJson: GeoJsonFeature = {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [] },
            properties,
          }
          for (const zoom of ZOOMS) {
            const leaflet = styler.pointSymbol(geoJson, zoom, leafletState(resolved, state))
            if (leaflet.type !== 'marker') continue
            const id = `${JSON.stringify(properties)} z${zoom} ${state.name}`
            const main = layerFor(layers, 'marker', feature) as (typeof layers)[number]
            const overlays = layers.filter((layer) => layer.id.startsWith(`${main.id}-`))
            const evaluate = (layer: typeof main, group: 'layout' | 'paint', property: string) =>
              evaluateSymbol(layer, group, property, feature, zoom, state.flags)
            // El marcador que se ve: la capa de encima con opacidad, o la principal.
            const visible = overlays.filter(
              (layer) => Number(evaluate(layer, 'paint', 'icon-opacity')) > 0,
            )
            // Encima de la principal, como mucho la capa de un estado: si no, se transparentan.
            if (visible.length > 1) mismatches.push(`${id}: ${visible.length} capas a la vez`)
            const shown = visible.at(-1) ?? main
            const image = String(evaluate(shown, 'layout', 'icon-image'))
            const symbol = parseMarkerImageId(image, (key) => built.icons[key])
            const actual = {
              symbol: symbol && comparableSymbol(symbol),
              scale: round(Number(evaluate(main, 'layout', 'icon-size'))),
              rotation: round(Number(evaluate(main, 'layout', 'icon-rotate'))),
              opacity: round(Number(evaluate(shown, 'paint', 'icon-opacity'))),
            }
            const expected = {
              symbol: comparableSymbol(leaflet.marker.symbol),
              scale: round(leaflet.marker.scale),
              rotation: round(leaflet.marker.rotation),
              opacity: round(leaflet.marker.opacity),
            }
            if (JSON.stringify(actual) !== JSON.stringify(expected)) {
              mismatches.push(`${id}: ${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`)
            }
          }
        }
      }
      expect(mismatches).toEqual([])
    })
  })

  it('only paints circles for the features that no marker rule takes', () => {
    const layers = translate(MARKER_STYLES['circles with a marker rule'] as LayerStyle, 1)
    const aforo = { type: 1 as const, properties: { tipo: 'aforo' } }
    const other = { type: 1 as const, properties: { tipo: 'embalse' } }
    expect(layerFor(layers, 'marker', aforo).id).toBe('capa-rule-0-marker')
    expect(layerFor(layers, 'circle', other).id).toBe('capa-circle')
  })
})

const LABEL_STYLES: Record<string, LayerStyle> = {
  'a default label': { label: { text: '{nombre}' } },
  'a label with values and units': {
    point: { radius: { property: 'caudal', steps: [[50, 9]], default: 4 } },
    label: {
      text: '{nombre}: {caudal} m³/s',
      size: { property: 'nivel', match: { rojo: 15 }, default: 11 },
      color: { property: 'nivel', match: { rojo: '#b00020' }, default: '#222222' },
      halo: { color: '#ffeecc', width: 2 },
      bold: true,
      position: 'right',
      decimals: 1,
      allowOverlap: true,
    },
  },
  'a label of whole numbers': { label: { text: '{caudal}', decimals: 0 } },
  'a label that grows with the zoom': {
    point: { type: 'marker', shape: 'pin' },
    label: {
      text: '{caudal}',
      size: {
        zoom: [
          [5, 10],
          [12, 16],
        ],
      },
      position: 'top',
      halo: false,
      minZoom: 8,
    },
  },
  'labels changed by rules': {
    label: { text: '{nombre}', color: '#333333' },
    rules: [
      { label: 'Rojo', filter: ['==', 'nivel', 'rojo'], style: { label: { bold: true } } },
      { label: 'Sin etiqueta', filter: ['has', 'aforo'], style: { label: false } },
      {
        label: 'Caudal',
        filter: ['>', 'caudal', 50],
        style: { label: { text: '{caudal}', halo: { width: 3 } } },
      },
    ],
  },
}

const LABEL_PROPERTIES: Record<string, unknown>[] = [
  ...PROPERTIES,
  { nombre: 'Zaragoza', caudal: 1234.567, nivel: 'rojo' },
  { nombre: 'Ejea', caudal: 0.05 },
  { nombre: 7, caudal: true },
]

const LABEL_SUFFIX: Record<Geometry, string> = {
  Point: 'point-label',
  LineString: 'line-label',
  Polygon: 'polygon-label',
}

/** `text-anchor` que corresponde a cada `position` de un punto. */
const ANCHOR_OF_POSITION: Record<string, string> = {
  center: 'center',
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
}

describe('layer style labels · MapLibre and Leaflet parity', () => {
  describe.each(Object.entries(LABEL_STYLES))('%s', (_name, style) => {
    it('passes the MapLibre style validator', () => {
      const errors = validateStyleMin({
        version: 8,
        sources: { capa: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
        layers: translate(style, 0.5),
      } as never)
      expect(errors.map((error) => error.message)).toEqual([])
    })

    it.each(['es-ES', 'en-GB'])('writes and styles every label as Leaflet does (%s)', (locale) => {
      const layers = translate(style, 1, locale)
      const styler = createLeafletStyler(resolveLayerStyle(style, resolveColor), 1, locale)
      const mismatches: string[] = []
      for (const geometry of GEOMETRIES) {
        for (const properties of LABEL_PROPERTIES) {
          const feature = { type: GEOMETRY_TYPE[geometry], properties }
          const geoJson: GeoJsonFeature = {
            type: 'Feature',
            geometry: { type: geometry, coordinates: [] },
            properties,
          }
          const layer = labelLayerFor(layers, LABEL_SUFFIX[geometry], feature)
          for (const zoom of ZOOMS) {
            const id = `${geometry} ${JSON.stringify(properties)} z${zoom}`
            const leaflet = styler.label(geoJson, zoom)
            const isShown = layer !== null && zoom >= Number(layer.minzoom ?? 0)
            const evaluate = (group: 'layout' | 'paint', property: string): unknown =>
              layer && evaluateSymbol(layer, group, property, feature, zoom)
            const text = isShown ? String(evaluate('layout', 'text-field')).trim() : ''
            if (!leaflet) {
              if (text !== '') mismatches.push(`${id}: MapLibre pinta «${text}»`)
              continue
            }
            const expected: Record<string, unknown> = {
              text: leaflet.text,
              size: leaflet.size,
              color: toRgba(leaflet.color),
              haloColor: toRgba(leaflet.haloColor),
              haloWidth: leaflet.haloWidth,
              allowOverlap: leaflet.allowOverlap,
              ...(geometry === 'Point'
                ? { anchor: ANCHOR_OF_POSITION[leaflet.position], offset: leaflet.offset }
                : {}),
            }
            const size = Number(evaluate('layout', 'text-size'))
            const actual: Record<string, unknown> = {
              text,
              size,
              color: toRgba(String(evaluate('paint', 'text-color'))),
              haloColor: toRgba(String(evaluate('paint', 'text-halo-color'))),
              haloWidth: evaluate('paint', 'text-halo-width'),
              allowOverlap: evaluate('layout', 'text-allow-overlap'),
              ...(geometry === 'Point'
                ? {
                    anchor: evaluate('layout', 'text-anchor'),
                    offset:
                      Math.round(Number(evaluate('layout', 'text-radial-offset')) * size * 1000) /
                      1000,
                  }
                : {}),
            }
            if (geometry === 'Point') expected.offset = Math.round(leaflet.offset * 1000) / 1000
            if (JSON.stringify(actual) !== JSON.stringify(expected)) {
              mismatches.push(`${id}: ${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`)
            }
          }
        }
      }
      // Una sola comprobación: miles de `expect` hacen el test muy lento.
      expect(mismatches).toEqual([])
    })
  })

  it('draws the labels above every geometry of the layer', () => {
    const layers = translate(LABEL_STYLES['labels changed by rules'] as LayerStyle, 1)
    const firstLabel = layers.findIndex((layer) => layer.id.endsWith('-label'))
    const lastGeometry = layers.map((layer) => layer.id.endsWith('-label')).lastIndexOf(false)
    expect(firstLabel).toBeGreaterThan(lastGeometry)
  })
})

/** La capa de etiquetas que pinta un elemento, o `null` si ninguna (su regla no tiene etiqueta). */
function labelLayerFor(
  layers: TranslatedLayer[],
  suffix: string,
  feature: { type: 1 | 2 | 3; properties: Record<string, unknown> },
): (TranslatedLayer & { layout: Record<string, unknown>; minzoom?: number }) | null {
  const matching = layers.filter(
    (layer) =>
      layer.id.endsWith(`-${suffix}`) &&
      featureFilter(layer.filter as FilterSpecification, `layers[0].filter`).filter(
        { zoom: 10 },
        feature as never,
      ),
  )
  expect(matching.length, `capas ${suffix} que pintan el elemento`).toBeLessThanOrEqual(1)
  return (
    (matching[0] as (TranslatedLayer & { layout: Record<string, unknown> }) | undefined) ?? null
  )
}

function round(value: number): number {
  return Math.round(value * 1e5) / 1e5
}
