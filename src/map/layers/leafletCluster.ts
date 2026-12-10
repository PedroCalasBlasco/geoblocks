import type * as L from 'leaflet'
import type Supercluster from 'supercluster'
import type { PointFeature } from 'supercluster'
import { resolveNamespace } from '@/core/utils/resolveNamespace'
import type { GeoJsonFeature } from '@/map/types/layers'
import { clusterBoxSize, clusterSvg } from '@/map/utils/clusterSymbol'
import { LABEL_FONT_FAMILIES } from '@/map/utils/labelText'
import { prefersReducedMotion } from '@/map/utils/motion'
import {
  clusterCountText,
  clusterPointValues,
  clusterSymbolOf,
  mergeClusterValues,
  type ResolvedCluster,
} from './style/cluster'

/**
 * Grupos de puntos en Leaflet, con supercluster: el mismo algoritmo que usa
 * MapLibre en sus fuentes GeoJSON, así los grupos salen iguales. Al terminar
 * cada movimiento se piden los grupos y puntos sueltos de la vista y se
 * vuelven a poner en la capa `L.GeoJSON`.
 */

type SuperclusterConstructor = typeof Supercluster
type PointValues = Record<string, number>

/**
 * Lado de las teselas de Leaflet. supercluster mide el radio en unidades de
 * una tesela de este lado: así el radio queda en píxeles, como en MapLibre
 * (que lo mide sobre sus teselas de 512 px).
 */
const TILE_SIZE = 256
/** Margen alrededor de la vista en que también se piden grupos, para no verlos aparecer al mover. */
const VIEW_PADDING = 0.25
/** Clase del icono de un grupo. */
export const CLUSTER_ICON_CLASS = 'gb-feature-cluster'

/** Carga supercluster (dependencia opcional, solo para las capas con grupos en Leaflet). */
export async function loadSupercluster(): Promise<SuperclusterConstructor> {
  const mod = await import('supercluster')
  return resolveNamespace<SuperclusterConstructor>(mod)
}

/** Si un elemento de la capa es un grupo. */
export function isClusterFeature(feature: GeoJsonFeature | undefined): boolean {
  return feature?.properties?.cluster === true
}

/** Opciones de {@link createLeafletClusterer}. */
export interface LeafletClustererOptions {
  cluster: ResolvedCluster
  /** Los puntos de la capa. */
  points: GeoJsonFeature[]
  /** Se llama tras poner los grupos de la vista (para los estados y las etiquetas). */
  onRender: () => void
}

/** Los grupos de una capa de Leaflet. */
export interface LeafletClusterer {
  /** Si un punto se ve suelto ahora (no está dentro de un grupo ni fuera de la vista). */
  isShown: (feature: GeoJsonFeature) => boolean
  /** Acerca el mapa hasta que el grupo se separa. */
  zoomInto: (feature: GeoJsonFeature, latlng: L.LatLng) => void
  /** Deja de seguir el mapa. */
  remove: () => void
}

/**
 * Agrupa los puntos de una capa y los mantiene al día con la vista.
 *
 * @param Index - El constructor de supercluster.
 * @param map - El mapa.
 * @param geoJsonLayer - Capa en que se ponen los grupos y los puntos sueltos.
 * @param options - Grupos, puntos y qué hacer tras cada cambio.
 * @returns Cómo consultar y soltar los grupos.
 */
export function createLeafletClusterer(
  Index: SuperclusterConstructor,
  map: L.Map,
  geoJsonLayer: L.GeoJSON,
  options: LeafletClustererOptions,
): LeafletClusterer {
  const { cluster } = options
  const index = new Index<Record<string, unknown>, PointValues>({
    radius: cluster.radius,
    maxZoom: cluster.maxZoom,
    minPoints: cluster.minPoints,
    extent: TILE_SIZE,
    map: (properties) => clusterPointValues(cluster, properties ?? {}),
    reduce: (accumulated, properties) => mergeClusterValues(cluster, accumulated, properties),
  })
  index.load(options.points as PointFeature<Record<string, unknown>>[])
  // supercluster devuelve cada punto suelto como un objeto nuevo, con el mismo
  // `properties` y el mismo `id` que el original: se reconoce por ellos.
  let shown = new Set<unknown>()

  function update(): void {
    const bounds = map.getBounds().pad(VIEW_PADDING)
    const bbox: [number, number, number, number] = [
      bounds.getWest(),
      bounds.getSouth(),
      bounds.getEast(),
      bounds.getNorth(),
    ]
    const features = index.getClusters(bbox, Math.floor(map.getZoom())) as GeoJsonFeature[]
    geoJsonLayer.clearLayers()
    geoJsonLayer.addData({ type: 'FeatureCollection', features } as GeoJSON.FeatureCollection)
    shown = new Set(features.filter((feature) => !isClusterFeature(feature)).flatMap(shownKeys))
    options.onRender()
  }

  map.on('moveend', update)
  update()
  return {
    isShown: (feature) => shownKeys(feature).some((key) => shown.has(key)),
    zoomInto: (feature, latlng) => {
      const clusterId = feature.properties?.cluster_id
      if (typeof clusterId !== 'number') return
      const zoom = Math.min(index.getClusterExpansionZoom(clusterId), map.getMaxZoom())
      map.setView(latlng, zoom, { animate: !prefersReducedMotion() })
    },
    remove: () => map.off('moveend', update),
  }
}

/**
 * El icono de un grupo: el SVG del círculo (y del anillo) con el número
 * encima, centrado en el punto.
 *
 * @param Leaflet - El espacio de nombres de Leaflet.
 * @param cluster - Los grupos de la capa.
 * @param properties - Propiedades del grupo.
 * @param locale - Idioma de `Intl` del número.
 * @returns El icono, para `L.marker`.
 */
export function clusterIcon(
  Leaflet: typeof L,
  cluster: ResolvedCluster,
  properties: Record<string, unknown>,
  locale: string,
): L.DivIcon {
  const symbol = clusterSymbolOf(cluster, properties)
  const size = clusterBoxSize(symbol)
  const count = typeof properties.point_count === 'number' ? properties.point_count : 0
  return Leaflet.divIcon({
    html: clusterSvg(symbol) + countHtml(cluster, count, locale),
    className: CLUSTER_ICON_CLASS,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

/** El número del centro, como HTML centrado sobre el SVG. */
function countHtml(cluster: ResolvedCluster, count: number, locale: string): string {
  if (!cluster.count) return ''
  const element = document.createElement('span')
  element.textContent = clusterCountText(count, locale)
  Object.assign(element.style, {
    position: 'absolute',
    inset: '0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: cluster.count.color,
    font: `${cluster.count.bold ? 'bold' : 'normal'} ${cluster.count.size}px ${LABEL_FONT_FAMILIES.join(', ')}`,
    lineHeight: '1',
    pointerEvents: 'none',
  })
  return element.outerHTML
}

/** Por qué se reconoce un punto suelto: su objeto `properties` y, si lo tiene, su `id`. */
function shownKeys(feature: GeoJsonFeature): unknown[] {
  const keys: unknown[] = []
  if (feature.properties) keys.push(feature.properties)
  if (feature.id !== undefined) keys.push(`id:${String(feature.id)}`)
  return keys
}
