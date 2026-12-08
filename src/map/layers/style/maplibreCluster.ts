import type { Feature, FeatureCollection, GeoJSON } from 'geojson'
import type {
  ExpressionSpecification,
  GeoJSONSourceSpecification,
  LayerSpecification,
} from 'maplibre-gl'
import {
  CLUSTER_IMAGE_PREFIX,
  CLUSTER_IMAGE_SEPARATOR,
  CLUSTER_SEGMENT_SEPARATOR,
} from '@/map/utils/clusterSymbol'
import { AGGREGATE_EMPTY, CLUSTER_COUNT_STEPS, type ResolvedCluster } from './cluster'
import { labelFont } from './maplibreLabels'
import { dataValue } from './maplibreValues'

/**
 * Grupos de puntos en MapLibre: el agrupamiento nativo de la fuente GeoJSON
 * (supercluster por dentro, el mismo algoritmo que usa Leaflet), una capa
 * para el grupo y otra para su número. Sin anillo, el grupo es una capa
 * `circle`; con anillo, una imagen que se dibuja la primera vez que se pide
 * (`maplibreMarkers.ts`), como los marcadores.
 */

/** Si un elemento de la fuente es un grupo. */
export const IS_CLUSTER: ExpressionSpecification = ['has', 'point_count']
/** Si no lo es: lo que añaden al filtro las capas de los puntos sueltos. */
export const NOT_CLUSTER: ExpressionSpecification = ['!', IS_CLUSTER]
const POINT_COUNT: ExpressionSpecification = ['get', 'point_count']

/** Opciones de la fuente GeoJSON que agrupan sus puntos. */
export type ClusterSourceOptions = Pick<
  GeoJSONSourceSpecification,
  'cluster' | 'clusterRadius' | 'clusterMaxZoom' | 'clusterMinPoints' | 'clusterProperties'
>

/**
 * Opciones de la fuente para agrupar sus puntos, con los agregados y el
 * recuento de cada categoría del anillo (lo mismo que calcula Leaflet con
 * `clusterPointValues` y `mergeClusterValues`).
 *
 * @param cluster - Los grupos de la capa.
 * @returns Lo que se añade a la especificación de la fuente.
 */
export function clusterSourceOptions(cluster: ResolvedCluster): ClusterSourceOptions {
  const properties: Record<string, unknown> = {}
  for (const { name, operation, property } of cluster.aggregates) {
    const input: ExpressionSpecification = [
      'case',
      ['==', ['typeof', ['get', property]], 'number'],
      ['get', property],
      AGGREGATE_EMPTY[operation],
    ]
    properties[name] = [operation === 'sum' ? '+' : operation, input]
  }
  for (const category of cluster.donut?.categories ?? []) {
    const donutProperty = cluster.donut?.property ?? ''
    properties[category.property] = [
      '+',
      ['case', ['==', ['to-string', ['get', donutProperty]], category.key], 1, 0],
    ]
  }
  return {
    cluster: true,
    clusterRadius: cluster.radius,
    clusterMaxZoom: cluster.maxZoom,
    clusterMinPoints: cluster.minPoints,
    clusterProperties: properties,
  }
}

/**
 * Los puntos de unos datos GeoJSON, que son lo único que se agrupa (como en
 * Leaflet). Se filtran antes de dárselos a la fuente porque su `filter` no
 * sirve: evalúa el GeoJSON tal cual, donde `['geometry-type']` vale `'Feature'`.
 *
 * @param data - Datos de la capa.
 * @returns Una colección con sus elementos de tipo `Point`.
 */
export function clusterPoints(data: GeoJSON): FeatureCollection {
  const features: Feature[] =
    data.type === 'FeatureCollection' ? data.features : data.type === 'Feature' ? [data] : []
  return {
    type: 'FeatureCollection',
    features: features.filter((feature) => feature.geometry?.type === 'Point'),
  }
}

/** Dónde se pintan los grupos. */
export interface MaplibreClusterTarget {
  /** Fuente de las capas. */
  base: Record<string, string>
  /** Prefijo de los ids de las capas. */
  prefix: string
  /** Opacidad de la capa. */
  opacity: number
  /** Idioma de `Intl` del número. */
  locale: string
}

/** Las capas de los grupos y la que recibe clics. */
export interface MaplibreClusterLayers {
  layers: LayerSpecification[]
  clusterIds: string[]
}

/**
 * Capas de los grupos: el círculo (o la imagen con anillo) y el número.
 *
 * @param cluster - Los grupos de la capa.
 * @param target - Fuente, prefijo, opacidad e idioma.
 * @returns Las capas, en orden de pintado, y la que recibe clics.
 */
export function clusterLayers(
  cluster: ResolvedCluster,
  target: MaplibreClusterTarget,
): MaplibreClusterLayers {
  const id = `${target.prefix}-cluster`
  const shape = cluster.donut ? donutLayer(cluster, id, target) : circleLayer(cluster, id, target)
  const layers: LayerSpecification[] = [shape]
  if (cluster.count) {
    layers.push({
      id: `${id}-count`,
      type: 'symbol',
      ...target.base,
      filter: IS_CLUSTER,
      layout: {
        'text-field': clusterCountField(target.locale),
        'text-font': labelFont(cluster.count.bold),
        'text-size': cluster.count.size,
        'text-allow-overlap': true,
        'text-ignore-placement': true,
      },
      paint: { 'text-color': cluster.count.color, 'text-opacity': target.opacity },
    } as LayerSpecification)
  }
  return { layers, clusterIds: [id] }
}

function circleLayer(
  cluster: ResolvedCluster,
  id: string,
  target: MaplibreClusterTarget,
): LayerSpecification {
  return {
    id,
    type: 'circle',
    ...target.base,
    filter: IS_CLUSTER,
    paint: {
      'circle-radius': dataValue(cluster.size),
      'circle-color': dataValue(cluster.color),
      'circle-opacity': cluster.opacity * target.opacity,
      'circle-stroke-color': cluster.strokeColor,
      'circle-stroke-width': cluster.strokeWidth,
      'circle-stroke-opacity': target.opacity,
    },
  } as LayerSpecification
}

function donutLayer(
  cluster: ResolvedCluster,
  id: string,
  target: MaplibreClusterTarget,
): LayerSpecification {
  return {
    id,
    type: 'symbol',
    ...target.base,
    filter: IS_CLUSTER,
    layout: {
      'icon-image': donutImageId(cluster),
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
    paint: { 'icon-opacity': target.opacity },
  } as LayerSpecification
}

/**
 * El id de la imagen de un grupo con anillo, con los mismos campos que
 * `clusterImageId`: radio, color, opacidad, borde, grosor del anillo y cada
 * trozo (número y color), el último con el resto de puntos.
 */
function donutImageId(cluster: ResolvedCluster): ExpressionSpecification {
  const donut = cluster.donut
  const categories = donut?.categories ?? []
  const counts = categories.map((category): ExpressionSpecification => [
    'coalesce',
    ['get', category.property],
    0,
  ])
  const others: ExpressionSpecification = [
    'max',
    0,
    ['-', POINT_COUNT, counts.length > 0 ? ['+', 0, ...counts] : 0],
  ]
  const segments = [
    ...counts.map((count, index) => [count, categories[index]?.color ?? ''] as const),
    [others, donut?.otherColor ?? ''] as const,
  ]
  const header: unknown[] = [
    CLUSTER_IMAGE_PREFIX,
    ['to-string', dataValue(cluster.size)],
    ['to-string', dataValue(cluster.color)],
    String(cluster.opacity),
    cluster.strokeColor,
    String(cluster.strokeWidth),
    String(donut?.width ?? 0),
  ]
  const parts: unknown[] = header.flatMap((field, index) =>
    index === 0 ? [field] : [CLUSTER_IMAGE_SEPARATOR, field],
  )
  for (const [count, color] of segments) {
    parts.push(
      CLUSTER_IMAGE_SEPARATOR,
      ['to-string', count],
      `${CLUSTER_SEGMENT_SEPARATOR}${color}`,
    )
  }
  return ['concat', ...parts] as ExpressionSpecification
}

/**
 * El número de un grupo, corto y en el idioma de la capa (`clusterCountText`
 * en Leaflet): tal cual hasta 1000, en miles con un decimal hasta 10 000 y
 * sin decimales desde ahí.
 *
 * @param locale - Idioma de `Intl`.
 * @returns La expresión de `text-field`.
 */
export function clusterCountField(locale: string): ExpressionSpecification {
  const { thousands, tenThousands } = CLUSTER_COUNT_STEPS
  const inThousands: ExpressionSpecification = ['/', POINT_COUNT, thousands]
  // `number-format` descarta `'max-fraction-digits': 0` (lo toma por falso y deja
  // tres decimales): sin decimales se redondea antes de formatear.
  return [
    'case',
    ['<', POINT_COUNT, thousands],
    ['number-format', ['round', POINT_COUNT], { locale }],
    ['<', POINT_COUNT, tenThousands],
    ['concat', ['number-format', inThousands, { locale, 'max-fraction-digits': 1 }], 'k'],
    ['concat', ['number-format', ['round', inThousands], { locale }], 'k'],
  ]
}
