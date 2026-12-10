import { formatNumber } from '@/core/utils/format'
import type { ClusterAggregate, ClusterStyle, LayerStyle, StyleValue } from '@/map/types/style'
import type { ClusterRingSegment, ClusterSymbol } from '@/map/utils/clusterSymbol'
import {
  categoryKey,
  evaluateStyleValue,
  mapStyleValue,
  usesZoom,
} from '@/map/utils/styleExpressions'

/**
 * Resolución común de `LayerStyle.cluster`: valores por defecto, colores
 * resueltos y los agregados que tienen que calcular los dos motores (MapLibre
 * con `clusterProperties` y Leaflet con supercluster) para que los grupos
 * salgan iguales.
 */

/** Valores por defecto de los grupos, los mismos en los dos motores. */
export const CLUSTER_DEFAULTS = {
  radius: 50,
  maxZoom: 14,
  minPoints: 2,
  opacity: 0.9,
  strokeColor: '#ffffff',
  strokeWidth: 2,
  countColor: '#ffffff',
  countSize: 12,
  donutOtherColor: '#888888',
  donutWidth: 5,
} as const

/** Radio del círculo según los puntos del grupo. */
const DEFAULT_CLUSTER_SIZE: StyleValue<number> = {
  property: 'point_count',
  steps: [
    [10, 18],
    [100, 24],
    [1000, 30],
  ],
  default: 14,
}

/** Propiedades que pone el agrupamiento en cada grupo: no pueden ser nombres de agregados. */
const RESERVED_PROPERTIES = ['cluster', 'cluster_id', 'point_count', 'point_count_abbreviated']

/** Prefijo de las propiedades internas con los puntos de cada categoría del anillo. */
export const DONUT_PROPERTY_PREFIX = 'gb_donut_'

/**
 * Valor de un agregado sin ningún número: el neutro de cada operación, así un
 * punto sin valor no cambia el resultado. Un grupo sin ningún número se queda
 * en él (y cae en el valor por defecto de `steps`).
 */
export const AGGREGATE_EMPTY: Record<ClusterAggregate[0], number> = {
  sum: 0,
  max: -Number.MAX_VALUE,
  min: Number.MAX_VALUE,
}

/** Un agregado: nombre, operación y propiedad de los puntos. */
export interface ResolvedAggregate {
  name: string
  operation: ClusterAggregate[0]
  property: string
}

/** Una categoría del anillo, con la propiedad interna que cuenta sus puntos. */
export interface ResolvedDonutCategory {
  key: string
  color: string
  property: string
}

/** El anillo de un grupo, resuelto. */
export interface ResolvedDonut {
  property: string
  categories: ResolvedDonutCategory[]
  otherColor: string
  width: number
}

/** Los grupos de una capa, con todo resuelto. */
export interface ResolvedCluster {
  radius: number
  maxZoom: number
  minPoints: number
  zoomOnClick: boolean
  size: StyleValue<number>
  color: StyleValue<string>
  opacity: number
  strokeColor: string
  strokeWidth: number
  /** El número del centro, o `null` sin número. */
  count: { color: string; size: number; bold: boolean } | null
  aggregates: ResolvedAggregate[]
  donut: ResolvedDonut | null
}

/**
 * Resuelve los grupos de una capa.
 *
 * @param style - Estilo de la capa.
 * @param resolveColor - Cómo convertir los colores CSS para el tema del mapa.
 * @param fallbackColor - Color del círculo si no se indica (sin resolver).
 * @returns Los grupos, o `null` si la capa no agrupa.
 * @throws Si un valor depende del zoom o un agregado usa un nombre reservado.
 */
export function resolveCluster(
  style: LayerStyle,
  resolveColor: (color: string) => string,
  fallbackColor: string,
): ResolvedCluster | null {
  if (!style.cluster) return null
  const cluster: ClusterStyle = style.cluster === true ? {} : style.cluster
  const size = cluster.size ?? DEFAULT_CLUSTER_SIZE
  const color = cluster.color ?? (typeof style.color === 'string' ? style.color : fallbackColor)
  if (usesZoom(size) || usesZoom(color)) {
    throw new Error('El tamaño y el color de los grupos no pueden depender del zoom.')
  }
  return {
    radius: cluster.radius ?? CLUSTER_DEFAULTS.radius,
    maxZoom: cluster.maxZoom ?? CLUSTER_DEFAULTS.maxZoom,
    minPoints: cluster.minPoints ?? CLUSTER_DEFAULTS.minPoints,
    zoomOnClick: cluster.zoomOnClick ?? true,
    size,
    color: mapStyleValue(color, resolveColor),
    opacity: cluster.opacity ?? CLUSTER_DEFAULTS.opacity,
    strokeColor: resolveColor(cluster.stroke?.color ?? CLUSTER_DEFAULTS.strokeColor),
    strokeWidth: cluster.stroke?.width ?? CLUSTER_DEFAULTS.strokeWidth,
    count: resolveCount(cluster, resolveColor),
    aggregates: resolveAggregates(cluster),
    donut: resolveDonut(cluster, resolveColor),
  }
}

function resolveCount(
  cluster: ClusterStyle,
  resolveColor: (color: string) => string,
): ResolvedCluster['count'] {
  if (cluster.count === false) return null
  return {
    color: resolveColor(cluster.count?.color ?? CLUSTER_DEFAULTS.countColor),
    size: cluster.count?.size ?? CLUSTER_DEFAULTS.countSize,
    bold: cluster.count?.bold ?? true,
  }
}

function resolveAggregates(cluster: ClusterStyle): ResolvedAggregate[] {
  return Object.entries(cluster.aggregate ?? {}).map(([name, [operation, property]]) => {
    if (RESERVED_PROPERTIES.includes(name) || name.startsWith(DONUT_PROPERTY_PREFIX)) {
      throw new Error(`El agregado "${name}" usa un nombre reservado de los grupos.`)
    }
    return { name, operation, property }
  })
}

function resolveDonut(
  cluster: ClusterStyle,
  resolveColor: (color: string) => string,
): ResolvedDonut | null {
  const donut = cluster.donut
  if (!donut) return null
  return {
    property: donut.property,
    categories: Object.entries(donut.colors).map(([key, color], index) => ({
      key,
      color: resolveColor(color),
      property: `${DONUT_PROPERTY_PREFIX}${index}`,
    })),
    otherColor: resolveColor(donut.default ?? CLUSTER_DEFAULTS.donutOtherColor),
    width: donut.width ?? CLUSTER_DEFAULTS.donutWidth,
  }
}

/** El número de un punto para un agregado: solo cuentan los números. */
function aggregateInput(value: unknown, operation: ClusterAggregate[0]): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : AGGREGATE_EMPTY[operation]
}

/**
 * Lo que aporta un punto a los agregados y al anillo de su grupo (el `map`
 * de supercluster). MapLibre calcula lo mismo con `clusterProperties`.
 *
 * @param cluster - Los grupos de la capa.
 * @param properties - Propiedades del punto.
 * @returns El valor de cada agregado y un 1 en la categoría del anillo del punto.
 */
export function clusterPointValues(
  cluster: ResolvedCluster,
  properties: Record<string, unknown>,
): Record<string, number> {
  const values: Record<string, number> = {}
  for (const { name, operation, property } of cluster.aggregates) {
    values[name] = aggregateInput(properties[property], operation)
  }
  if (cluster.donut) {
    const key = categoryKey(properties[cluster.donut.property])
    for (const category of cluster.donut.categories) {
      values[category.property] = category.key === key ? 1 : 0
    }
  }
  return values
}

/**
 * Junta en `accumulated` los valores de otro punto o grupo (el `reduce` de
 * supercluster).
 *
 * @param cluster - Los grupos de la capa.
 * @param accumulated - Valores del grupo, que se modifican.
 * @param other - Valores del punto o grupo que se une.
 */
export function mergeClusterValues(
  cluster: ResolvedCluster,
  accumulated: Record<string, number>,
  other: Readonly<Record<string, number>>,
): void {
  for (const { name, operation } of cluster.aggregates) {
    const a = accumulated[name] ?? AGGREGATE_EMPTY[operation]
    const b = other[name] ?? AGGREGATE_EMPTY[operation]
    accumulated[name] = operation === 'sum' ? a + b : Math[operation](a, b)
  }
  for (const category of cluster.donut?.categories ?? []) {
    accumulated[category.property] =
      (accumulated[category.property] ?? 0) + (other[category.property] ?? 0)
  }
}

/** Desde cuántos puntos el número se escribe en miles (`1,5k`). */
const THOUSANDS = 1000
/** Desde cuántos, en miles sin decimales (`15k`). */
const TEN_THOUSANDS = 10_000

/** Decimales del número en miles: uno hasta 10 000 y ninguno desde ahí. */
export const CLUSTER_COUNT_STEPS = { thousands: THOUSANDS, tenThousands: TEN_THOUSANDS }

/**
 * El número de puntos de un grupo, corto: `850`, `1,5k`, `15k`, con el
 * formato del idioma. MapLibre escribe lo mismo con `number-format`.
 *
 * @param count - Puntos del grupo.
 * @param locale - Idioma de `Intl` (`'es-ES'`, `'en-GB'`...).
 * @returns El texto del centro del grupo.
 */
export function clusterCountText(count: number, locale: string): string {
  if (count < THOUSANDS) return formatNumber(count, { locale, maximumFractionDigits: 0 })
  const decimals = count < TEN_THOUSANDS ? 1 : 0
  return `${formatNumber(count / THOUSANDS, { locale, maximumFractionDigits: decimals })}k`
}

/**
 * Los trozos del anillo de un grupo: los puntos de cada categoría y, al
 * final, los del resto.
 *
 * @param donut - El anillo de la capa.
 * @param properties - Propiedades del grupo (con `point_count`).
 * @returns Los trozos, en orden.
 */
export function donutSegments(
  donut: ResolvedDonut,
  properties: Record<string, unknown>,
): ClusterRingSegment[] {
  const counted = donut.categories.map((category) => ({
    count: numberProperty(properties, category.property),
    color: category.color,
  }))
  const inCategories = counted.reduce((sum, segment) => sum + segment.count, 0)
  const other = Math.max(0, numberProperty(properties, 'point_count') - inCategories)
  return [...counted, { count: other, color: donut.otherColor }]
}

function numberProperty(properties: Record<string, unknown>, name: string): number {
  const value = properties[name]
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

/**
 * Cómo se pinta un grupo, evaluado con sus propiedades (lo que hace Leaflet).
 *
 * @param cluster - Los grupos de la capa.
 * @param properties - Propiedades del grupo: `point_count` y los agregados.
 * @returns El símbolo del grupo.
 */
export function clusterSymbolOf(
  cluster: ResolvedCluster,
  properties: Record<string, unknown>,
): ClusterSymbol {
  return {
    radius: evaluateStyleValue(cluster.size, properties, 0),
    color: evaluateStyleValue(cluster.color, properties, 0),
    opacity: cluster.opacity,
    strokeColor: cluster.strokeColor,
    strokeWidth: cluster.strokeWidth,
    ring: cluster.donut
      ? { width: cluster.donut.width, segments: donutSegments(cluster.donut, properties) }
      : null,
  }
}
