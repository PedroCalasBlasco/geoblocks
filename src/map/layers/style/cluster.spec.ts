import { describe, expect, it } from 'vitest'
import type { LayerStyle } from '@/map/types/style'
import {
  AGGREGATE_EMPTY,
  CLUSTER_DEFAULTS,
  clusterCountText,
  clusterPointValues,
  clusterSymbolOf,
  donutSegments,
  mergeClusterValues,
  resolveCluster,
  type ResolvedCluster,
} from './cluster'

/** Resolución de colores que se ve en el resultado. */
function marked(color: string): string {
  return `resolved(${color})`
}

function resolved(style: LayerStyle): ResolvedCluster {
  const cluster = resolveCluster(style, marked, '#000000')
  if (!cluster) throw new Error('Sin grupos')
  return cluster
}

/** Agrupa puntos como supercluster: `map` de cada uno y `reduce` en orden. */
function aggregate(
  cluster: ResolvedCluster,
  points: Record<string, unknown>[],
): Record<string, number> {
  const [first, ...rest] = points.map((point) => clusterPointValues(cluster, point))
  const accumulated = { ...first }
  for (const other of rest) mergeClusterValues(cluster, accumulated, other)
  return accumulated
}

describe('resolveCluster', () => {
  it('returns null when the layer does not cluster', () => {
    expect(resolveCluster({}, marked, '#000000')).toBeNull()
    expect(resolveCluster({ cluster: false }, marked, '#000000')).toBeNull()
  })

  it('uses the defaults with cluster: true', () => {
    const cluster = resolved({ cluster: true })
    expect(cluster).toMatchObject({
      radius: CLUSTER_DEFAULTS.radius,
      maxZoom: CLUSTER_DEFAULTS.maxZoom,
      minPoints: CLUSTER_DEFAULTS.minPoints,
      zoomOnClick: true,
      opacity: CLUSTER_DEFAULTS.opacity,
      strokeColor: marked(CLUSTER_DEFAULTS.strokeColor),
      strokeWidth: CLUSTER_DEFAULTS.strokeWidth,
      count: { color: marked(CLUSTER_DEFAULTS.countColor), size: 12, bold: true },
      aggregates: [],
      donut: null,
    })
    expect(cluster.size).toMatchObject({ property: 'point_count' })
  })

  it('takes the circle color from the layer color, else from the fallback', () => {
    expect(resolved({ color: 'red', cluster: true }).color).toBe(marked('red'))
    expect(resolved({ cluster: true }).color).toBe(marked('#000000'))
    expect(resolved({ color: 'red', cluster: { color: 'blue' } }).color).toBe(marked('blue'))
  })

  it('resolves the colors of a data-driven circle color', () => {
    const cluster = resolved({
      cluster: { color: { property: 'peor', steps: [[2, 'red']], default: 'green' } },
    })
    expect(cluster.color).toEqual({
      property: 'peor',
      steps: [[2, marked('red')]],
      default: marked('green'),
    })
  })

  it('hides the count with count: false', () => {
    expect(resolved({ cluster: { count: false } }).count).toBeNull()
  })

  it('numbers the internal properties of the donut categories in order', () => {
    const cluster = resolved({
      cluster: { donut: { property: 'tipo', colors: { aforo: 'blue', embalse: 'green' } } },
    })
    expect(cluster.donut).toEqual({
      property: 'tipo',
      categories: [
        { key: 'aforo', color: marked('blue'), property: 'gb_donut_0' },
        { key: 'embalse', color: marked('green'), property: 'gb_donut_1' },
      ],
      otherColor: marked(CLUSTER_DEFAULTS.donutOtherColor),
      width: CLUSTER_DEFAULTS.donutWidth,
    })
  })

  it('throws when the size or the color depends on the zoom', () => {
    expect(() => resolved({ cluster: { size: { zoom: [[5, 10]] } } })).toThrow(/zoom/)
    expect(() => resolved({ cluster: { color: { zoom: [[5, 'red']] } } })).toThrow(/zoom/)
  })

  it.each(['point_count', 'cluster', 'cluster_id', 'point_count_abbreviated', 'gb_donut_0'])(
    'throws when an aggregate is named %s',
    (name) => {
      expect(() => resolved({ cluster: { aggregate: { [name]: ['sum', 'q'] } } })).toThrow(
        /reservado/,
      )
    },
  )
})

describe('cluster aggregates', () => {
  const cluster = resolved({
    cluster: {
      aggregate: { total: ['sum', 'q'], peor: ['max', 'nivel'], mejor: ['min', 'nivel'] },
      donut: { property: 'tipo', colors: { aforo: 'blue', '3': 'green' } },
    },
  })

  it('sums, takes the max and the min of the numbers of the points', () => {
    const values = aggregate(cluster, [
      { q: 10, nivel: 1 },
      { q: 5, nivel: 3 },
      { q: 2.5, nivel: 2 },
    ])
    expect(values).toMatchObject({ total: 17.5, peor: 3, mejor: 1 })
  })

  it('ignores the values that are not numbers', () => {
    const values = aggregate(cluster, [{ q: '10', nivel: null }, { q: 4 }, { q: Number.NaN }])
    expect(values).toMatchObject({
      total: 4,
      peor: AGGREGATE_EMPTY.max,
      mejor: AGGREGATE_EMPTY.min,
    })
  })

  it('counts the points of each donut category, comparing as text', () => {
    const values = aggregate(cluster, [
      { tipo: 'aforo' },
      { tipo: 'aforo' },
      { tipo: 3 },
      { tipo: 'otro' },
      {},
    ])
    // Las claves numéricas van primero en un objeto de JS: '3' es la categoría 0.
    expect(values).toMatchObject({ gb_donut_0: 1, gb_donut_1: 2 })
  })

  it('merges clusters of clusters as if they were points', () => {
    const left = aggregate(cluster, [{ q: 1, nivel: 4 }, { q: 2 }])
    const right = aggregate(cluster, [{ q: 3, nivel: 1 }])
    mergeClusterValues(cluster, left, right)
    expect(left).toMatchObject({ total: 6, peor: 4, mejor: 1 })
  })
})

describe('clusterCountText', () => {
  it.each([
    [1, 'es-ES', '1'],
    [999, 'es-ES', '999'],
    [1000, 'es-ES', '1k'],
    [1540, 'es-ES', '1,5k'],
    [1540, 'en-GB', '1.5k'],
    [9999, 'es-ES', '10k'],
    [10_000, 'es-ES', '10k'],
    [15_400, 'es-ES', '15k'],
  ])('writes %i in %s as %s', (count, locale, text) => {
    expect(clusterCountText(count, locale)).toBe(text)
  })
})

describe('donutSegments', () => {
  const cluster = resolved({
    cluster: { donut: { property: 'tipo', colors: { aforo: 'blue', embalse: 'green' } } },
  })
  const donut = cluster.donut ?? null

  it('gives a segment per category and the rest of points at the end', () => {
    if (!donut) throw new Error('Sin anillo')
    expect(donutSegments(donut, { point_count: 10, gb_donut_0: 6, gb_donut_1: 3 })).toEqual([
      { count: 6, color: marked('blue') },
      { count: 3, color: marked('green') },
      { count: 1, color: marked(CLUSTER_DEFAULTS.donutOtherColor) },
    ])
  })

  it('never gives a negative rest', () => {
    if (!donut) throw new Error('Sin anillo')
    const segments = donutSegments(donut, { point_count: 2, gb_donut_0: 6 })
    expect(segments.at(-1)?.count).toBe(0)
  })
})

describe('clusterSymbolOf', () => {
  it('evaluates the size and the color with the properties of the cluster', () => {
    const cluster = resolved({
      cluster: { color: { property: 'peor', steps: [[3, 'red']], default: 'green' } },
    })
    expect(clusterSymbolOf(cluster, { point_count: 5, peor: 3 })).toEqual({
      radius: 14,
      color: marked('red'),
      opacity: CLUSTER_DEFAULTS.opacity,
      strokeColor: marked(CLUSTER_DEFAULTS.strokeColor),
      strokeWidth: CLUSTER_DEFAULTS.strokeWidth,
      ring: null,
    })
    expect(clusterSymbolOf(cluster, { point_count: 150 }).radius).toBe(24)
  })

  it('adds the ring with the donut', () => {
    const cluster = resolved({ cluster: { donut: { property: 'tipo', colors: { a: 'blue' } } } })
    const symbol = clusterSymbolOf(cluster, { point_count: 4, gb_donut_0: 3 })
    expect(symbol.ring).toEqual({
      width: CLUSTER_DEFAULTS.donutWidth,
      segments: [
        { count: 3, color: marked('blue') },
        { count: 1, color: marked(CLUSTER_DEFAULTS.donutOtherColor) },
      ],
    })
  })
})
