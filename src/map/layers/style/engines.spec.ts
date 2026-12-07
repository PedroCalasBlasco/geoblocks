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
import { resolveLayerStyle } from './resolve'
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

function translate(style: LayerStyle, opacity: number, locale?: string): TranslatedLayer[] {
  const resolved = resolveLayerStyle(style, resolveColor)
  const target = { sourceId: 'capa', opacity, locale }
  return toMaplibreLayers(resolved, target).layers as TranslatedLayer[]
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
  isSelected: boolean,
): number | number[] {
  const expression = normalizePropertyExpression(
    layer.paint[property] as never,
    `layers[0].paint.${property}`,
    propertySpec(layer, property),
  )
  const value = expression.evaluate({ zoom }, feature as never, { selected: isSelected })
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
      !layer.id.endsWith('-glow') &&
      featureFilter(layer.filter as FilterSpecification, `layers[0].filter`).filter(
        { zoom: 10 },
        feature as never,
      ),
  )
  expect(matching, `capas ${suffix} que pintan el elemento`).toHaveLength(1)
  return matching[0] as TranslatedLayer
}

function expectClose(maplibre: number | number[], leaflet: number | number[], label: string): void {
  if (typeof maplibre === 'number' || typeof leaflet === 'number') {
    expect(maplibre, label).toBeCloseTo(leaflet as number, 5)
    return
  }
  maplibre.forEach((channel, index) => {
    // Los canales de color, a una unidad (redondeos de cada motor); el alfa, a dos decimales.
    const tolerance = index === 3 ? 0.01 : 1
    expect(Math.abs(channel - (leaflet[index] ?? NaN)), `${label} [${index}]`).toBeLessThanOrEqual(
      tolerance,
    )
  })
}

describe('layer style · MapLibre and Leaflet parity', () => {
  describe.each(Object.entries(STYLES))('%s', (_name, style) => {
    it.each(OPACITIES)('passes the MapLibre style validator (layer opacity %s)', (opacity) => {
      const errors = validateStyleMin({
        version: 8,
        sources: { capa: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
        layers: translate(style, opacity),
      } as never)
      expect(errors.map((error) => error.message)).toEqual([])
    })

    it.each(OPACITIES)('paints every feature as Leaflet does (layer opacity %s)', (opacity) => {
      const layers = translate(style, opacity)
      const styler = createLeafletStyler(resolveLayerStyle(style, resolveColor), opacity)
      for (const geometry of GEOMETRIES) {
        for (const properties of PROPERTIES) {
          const feature = { type: GEOMETRY_TYPE[geometry], properties }
          const geoJson: GeoJsonFeature = {
            type: 'Feature',
            geometry: { type: geometry, coordinates: [] },
            properties,
          }
          for (const { suffix, paint } of PAINT_TO_LEAFLET[geometry]) {
            const layer = layerFor(layers, suffix, feature)
            for (const zoom of ZOOMS) {
              for (const isSelected of [false, true]) {
                const leaflet = styler.featureStyle(geoJson, zoom, isSelected)
                for (const [property, key] of Object.entries(paint)) {
                  const label = `${geometry} ${JSON.stringify(properties)} z${zoom} ${isSelected ? 'seleccionado' : ''} ${property}`
                  expectClose(
                    evaluatePaint(layer, property, feature, zoom, isSelected),
                    leafletValue(leaflet[key]),
                    label,
                  )
                }
              }
            }
          }
        }
      }
    })
  })
})

// ---------------------------------------------------------------- Marcadores

/** Trazados de 24 × 24 cualquiera (no hace falta que sean iconos reales). */
const ICON_A = 'M12 2L2 22h20z'
const ICON_B = 'M4 4h16v16H4z'

const MARKER_STYLES: Record<string, LayerStyle> = {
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
  isSelected: boolean,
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
  return expression.evaluate({ zoom }, feature as never, { selected: isSelected })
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
      const built = toMaplibreLayers(resolved, { sourceId: 'capa', opacity })
      const layers = built.layers as (TranslatedLayer & { layout: Record<string, unknown> })[]
      const styler = createLeafletStyler(resolved, opacity)
      for (const properties of MARKER_PROPERTIES) {
        const feature = { type: 1 as const, properties }
        const geoJson: GeoJsonFeature = {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [] },
          properties,
        }
        for (const zoom of ZOOMS) {
          for (const isSelected of [false, true]) {
            const leaflet = styler.pointSymbol(geoJson, zoom, isSelected)
            if (leaflet.type !== 'marker') continue
            const label = `${JSON.stringify(properties)} z${zoom} ${isSelected ? 'seleccionado' : ''}`
            const main = layerFor(layers, 'marker', feature) as (typeof layers)[number]
            const shown = isSelected
              ? (layers.find((layer) => layer.id === `${main.id}-selected`) as typeof main)
              : main
            const id = String(
              evaluateSymbol(shown, 'layout', 'icon-image', feature, zoom, isSelected),
            )
            const symbol = parseMarkerImageId(id, (key) => built.icons[key])
            expect(symbol, `${label} id ${id}`).not.toBeNull()
            expect(comparableSymbol(symbol as MarkerSymbol), label).toEqual(
              comparableSymbol(leaflet.marker.symbol),
            )
            const size = evaluateSymbol(main, 'layout', 'icon-size', feature, zoom, isSelected)
            expect(size, `${label} icon-size`).toBeCloseTo(leaflet.marker.scale, 5)
            const rotate = evaluateSymbol(main, 'layout', 'icon-rotate', feature, zoom, isSelected)
            expect(rotate, `${label} icon-rotate`).toBeCloseTo(leaflet.marker.rotation, 5)
            const shownOpacity = evaluateSymbol(
              shown,
              'paint',
              'icon-opacity',
              feature,
              zoom,
              isSelected,
            )
            expect(shownOpacity, `${label} icon-opacity`).toBeCloseTo(leaflet.marker.opacity, 5)
            if (isSelected) continue
            const selectedLayer = layers.find((layer) => layer.id === `${main.id}-selected`)
            const hidden = evaluateSymbol(
              selectedLayer as typeof main,
              'paint',
              'icon-opacity',
              feature,
              zoom,
              false,
            )
            expect(hidden, `${label} capa del seleccionado oculta`).toBe(0)
          }
        }
      }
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
              layer && evaluateSymbol(layer, group, property, feature, zoom, false)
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
