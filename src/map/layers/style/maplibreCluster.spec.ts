import { describe, expect, it } from 'vitest'
import {
  createExpression,
  featureFilter,
  latest,
  normalizePropertyExpression,
  type FilterSpecification,
  type StylePropertySpecification,
} from '@maplibre/maplibre-gl-style-spec'
import type { Feature } from 'geojson'
import type { LayerSpecification } from 'maplibre-gl'
import type { LayerStyle } from '@/map/types/style'
import { clusterImageId } from '@/map/utils/clusterSymbol'
import {
  clusterCountText,
  clusterPointValues,
  clusterSymbolOf,
  resolveCluster,
  type ResolvedCluster,
} from './cluster'
import {
  clusterLayers,
  clusterPoints,
  clusterSourceOptions,
  IS_CLUSTER,
  NOT_CLUSTER,
} from './maplibreCluster'

/**
 * Paridad de los grupos: las expresiones de MapLibre se evalúan con su
 * evaluador real y se comparan con lo que calcula y pinta Leaflet.
 */

const TARGET = { base: { source: 's' }, prefix: 'capa', opacity: 1, locale: 'es-ES' }

const STYLE: LayerStyle = {
  cluster: {
    color: {
      property: 'peor',
      steps: [
        [2, '#f59e0b'],
        [3, '#dc2626'],
      ],
      default: '#16a34a',
    },
    size: {
      property: 'total',
      interpolate: [
        [0, 12],
        [100, 30],
      ],
    },
    aggregate: { total: ['sum', 'q'], peor: ['max', 'nivel'], mejor: ['min', 'nivel'] },
    donut: {
      property: 'tipo',
      colors: { aforo: '#2563eb', embalse: '#0d9488', 4: '#9333ea' },
      width: 6,
    },
  },
}

const CLUSTERS: Record<string, unknown>[] = [
  { cluster: true, point_count: 2, total: 0, peor: -Number.MAX_VALUE },
  { cluster: true, point_count: 12, total: 37.5, peor: 2, gb_donut_0: 7, gb_donut_1: 2 },
  { cluster: true, point_count: 1540, total: 250, peor: 3, gb_donut_0: 1540, gb_donut_1: 0 },
  { cluster: true, point_count: 15_400, total: 50, peor: 1, gb_donut_0: 0, gb_donut_1: 400 },
]

const POINTS: Record<string, unknown>[] = [
  {},
  { q: 3, nivel: 2, tipo: 'aforo' },
  { q: '3', nivel: null, tipo: 'embalse' },
  { q: 1.5, tipo: 4 },
]

function resolved(style: LayerStyle = STYLE): ResolvedCluster {
  const cluster = resolveCluster(style, (color) => color, '#000000')
  if (!cluster) throw new Error('Sin grupos')
  return cluster
}

type AnyLayer = LayerSpecification & {
  layout?: Record<string, unknown>
  paint?: Record<string, unknown>
  filter?: unknown
}

function layerById(layers: LayerSpecification[], id: string): AnyLayer {
  const layer = layers.find((candidate) => candidate.id === id)
  if (!layer) throw new Error(`Sin capa ${id}`)
  return layer as AnyLayer
}

/** Valor de un `layout` o `paint` evaluado por MapLibre para un grupo. */
function evaluate(
  layer: AnyLayer,
  group: 'layout' | 'paint',
  property: string,
  properties: Record<string, unknown>,
): unknown {
  const specs = (latest as unknown as Record<string, Record<string, StylePropertySpecification>>)[
    `${group}_${layer.type}`
  ]
  const spec = specs?.[property]
  if (!spec) throw new Error(`Sin especificación para ${property}`)
  const expression = normalizePropertyExpression(
    layer[group]?.[property] as never,
    `layers[0].${group}.${property}`,
    spec,
  )
  return expression.evaluate({ zoom: 10 }, { type: 1, properties } as never)
}

function passes(filter: unknown, properties: Record<string, unknown>): boolean {
  return featureFilter(filter as FilterSpecification, 'filter').filter({ zoom: 10 }, {
    type: 1,
    properties,
  } as never)
}

describe('clusterSourceOptions', () => {
  const options = clusterSourceOptions(resolved())

  it('clusters with the radius, max zoom and min points of the style', () => {
    expect(options).toMatchObject({
      cluster: true,
      clusterRadius: 50,
      clusterMaxZoom: 14,
      clusterMinPoints: 2,
    })
  })

  it('reduces each aggregate with its operation', () => {
    const properties = options.clusterProperties as Record<string, unknown[]>
    expect(properties.total?.[0]).toBe('+')
    expect(properties.peor?.[0]).toBe('max')
    expect(properties.mejor?.[0]).toBe('min')
    expect(properties.gb_donut_0?.[0]).toBe('+')
  })

  it.each(POINTS)('maps each point to the same values as Leaflet (%o)', (point) => {
    const cluster = resolved()
    const expected = clusterPointValues(cluster, point)
    const properties = options.clusterProperties as Record<string, unknown[]>
    for (const [name, [, input]] of Object.entries(properties)) {
      const parsed = createExpression(input, `sources.s.clusterProperties.${name}`)
      if (parsed.result !== 'success') throw new Error(`Expresión no válida: ${name}`)
      const value = parsed.value.evaluate({ zoom: 0 }, { type: 1, properties: point } as never)
      expect(value, name).toBe(expected[name])
    }
  })
})

describe('clusterPoints', () => {
  const point = {
    type: 'Feature',
    properties: {},
    geometry: { type: 'Point', coordinates: [0, 0] },
  } satisfies Feature
  const line = {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates: [
        [0, 0],
        [1, 1],
      ],
    },
  } satisfies Feature

  it('keeps only the points of a collection', () => {
    expect(clusterPoints({ type: 'FeatureCollection', features: [point, line] })).toEqual({
      type: 'FeatureCollection',
      features: [point],
    })
  })

  it('wraps a single point feature and drops anything else', () => {
    expect(clusterPoints(point).features).toEqual([point])
    expect(clusterPoints(line).features).toEqual([])
    expect(clusterPoints({ type: 'Point', coordinates: [0, 0] }).features).toEqual([])
  })
})

describe('clusterLayers', () => {
  it('paints the clusters with a circle layer without donut', () => {
    const { layers, clusterIds } = clusterLayers(resolved({ cluster: true }), TARGET)
    expect(clusterIds).toEqual(['capa-cluster'])
    expect(layers.map((layer) => [layer.id, layer.type])).toEqual([
      ['capa-cluster', 'circle'],
      ['capa-cluster-count', 'symbol'],
    ])
  })

  it('leaves out the count layer with count: false', () => {
    const { layers } = clusterLayers(resolved({ cluster: { count: false } }), TARGET)
    expect(layers.map((layer) => layer.id)).toEqual(['capa-cluster'])
  })

  it('multiplies the opacity of the cluster by the one of the layer', () => {
    const { layers } = clusterLayers(resolved({ cluster: true }), { ...TARGET, opacity: 0.5 })
    expect(layerById(layers, 'capa-cluster').paint).toMatchObject({
      'circle-opacity': 0.45,
      'circle-stroke-opacity': 0.5,
    })
    expect(layerById(layers, 'capa-cluster-count').paint).toMatchObject({ 'text-opacity': 0.5 })
  })

  it('paints only the clusters, and the point layers only what is not a cluster', () => {
    const { layers } = clusterLayers(resolved(), TARGET)
    for (const layer of layers as AnyLayer[]) {
      expect(passes(layer.filter, { point_count: 3 })).toBe(true)
      expect(passes(layer.filter, { q: 1 })).toBe(false)
    }
    expect(passes(NOT_CLUSTER, { q: 1 })).toBe(true)
    expect(passes(IS_CLUSTER, { q: 1 })).toBe(false)
  })
})

describe('clusters · MapLibre and Leaflet parity', () => {
  it.each(CLUSTERS)('builds the same donut image as Leaflet (%o)', (properties) => {
    const cluster = resolved()
    const { layers } = clusterLayers(cluster, TARGET)
    const image = evaluate(layerById(layers, 'capa-cluster'), 'layout', 'icon-image', properties)
    expect(String(image)).toBe(clusterImageId(clusterSymbolOf(cluster, properties)))
  })

  it.each(CLUSTERS)('paints the same circle as Leaflet without donut (%o)', (properties) => {
    const { donut: _donut, ...style } = (STYLE.cluster ?? {}) as Exclude<
      LayerStyle['cluster'],
      boolean | undefined
    >
    const cluster = resolved({ cluster: style })
    const layer = layerById(clusterLayers(cluster, TARGET).layers, 'capa-cluster')
    const symbol = clusterSymbolOf(cluster, properties)
    expect(evaluate(layer, 'paint', 'circle-radius', properties)).toBeCloseTo(symbol.radius, 5)
    const color = evaluate(layer, 'paint', 'circle-color', properties) as { toString(): string }
    const expected = String(
      evaluate({ ...layer, paint: { 'circle-color': symbol.color } }, 'paint', 'circle-color', {}),
    )
    expect(color.toString()).toBe(expected)
  })

  it.each([
    ['es-ES', 1],
    ['es-ES', 999],
    ['es-ES', 1540],
    ['en-GB', 1540],
    ['es-ES', 9999],
    ['es-ES', 15_400],
  ])('writes the same count as Leaflet (%s, %i)', (locale, count) => {
    const { layers } = clusterLayers(resolved({ cluster: true }), { ...TARGET, locale })
    const text = evaluate(layerById(layers, 'capa-cluster-count'), 'layout', 'text-field', {
      point_count: count,
    })
    expect(String(text)).toBe(clusterCountText(count, locale))
  })
})
