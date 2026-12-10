import type { MapLibreMap } from 'maplibre-gl'
import {
  MARKER_IMAGE_PREFIX,
  drawMarker,
  markerGeometry,
  parseMarkerImageId,
  type MarkerSymbol,
} from '@/map/utils/markerSymbol'
import {
  CLUSTER_IMAGE_PREFIX,
  clusterBoxSize,
  drawCluster,
  parseClusterImageId,
  type ClusterSymbol,
} from '@/map/utils/clusterSymbol'
import { drawPattern, PATTERN_SIZE } from '@/core/utils/patterns'
import {
  PATTERN_IMAGE_PREFIX,
  parsePatternImageId,
  type PatternImage,
} from '@/map/utils/fillPattern'
import { ARROW_BOX, ARROW_IMAGE_PREFIX, drawArrow, parseArrowImageId } from '@/map/utils/lineArrow'

/**
 * Imágenes de los marcadores en MapLibre. Las capas `symbol` piden cada
 * imagen por un id que lleva el marcador entero (forma, tamaño, colores,
 * borde, icono...; ver `markerImageId`), y aquí se dibuja la primera vez que
 * MapLibre la echa en falta. Así sirve cualquier color calculado (también una
 * rampa) sin componer de antemano todas las combinaciones, y la caché es la
 * del propio mapa.
 */

/** Trazado de cada clave de icono, por mapa. */
const iconsByMap = new WeakMap<MapLibreMap, Map<string, string>>()

/**
 * Registra los iconos de los marcadores de una capa y, la primera vez en cada
 * mapa, el dibujo de las imágenes que pida.
 *
 * @param map - El mapa.
 * @param icons - Trazado de cada clave de icono (`toMaplibreLayers(...).icons`).
 */
export function registerMarkerIcons(map: MapLibreMap, icons: Record<string, string>): void {
  let registry = iconsByMap.get(map)
  if (!registry) {
    const created = new Map<string, string>()
    registry = created
    iconsByMap.set(map, created)
    listenForMissingImages(map, (id) => addMissingImage(map, created, id))
  }
  for (const [key, icon] of Object.entries(icons)) registry.set(key, icon)
}

/**
 * MapLibre 6 solo acepta la imagen desde `setMissingStyleImageResolver`: ahí
 * espera a que se añada, mientras que el evento `styleimagemissing` llega
 * cuando ya la ha dado por perdida. Sin ese método, el evento sirve igual. El
 * mapa es de GBMap, así que nadie más pone un resolvedor que pisar.
 */
function listenForMissingImages(map: MapLibreMap, resolve: (id: string) => void): void {
  if (typeof map.setMissingStyleImageResolver === 'function') {
    map.setMissingStyleImageResolver(resolve)
    return
  }
  map.on('styleimagemissing', (event: { id: string }) => resolve(event.id))
}

function addMissingImage(map: MapLibreMap, icons: Map<string, string>, id: string): void {
  if (map.hasImage(id)) return
  const pixelRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
  const image = renderImage(id, icons, pixelRatio)
  if (image) map.addImage(id, image, { pixelRatio })
}

/** La imagen de un marcador, de un grupo con anillo, de una flecha o de una trama, según el prefijo de su id. */
function renderImage(id: string, icons: Map<string, string>, pixelRatio: number): ImageData | null {
  if (id.startsWith(PATTERN_IMAGE_PREFIX)) {
    const pattern = parsePatternImageId(id)
    return pattern ? renderPatternImage(pattern, pixelRatio) : null
  }
  if (id.startsWith(ARROW_IMAGE_PREFIX)) {
    const color = parseArrowImageId(id)
    return color ? renderArrowImage(color, pixelRatio) : null
  }
  if (id.startsWith(CLUSTER_IMAGE_PREFIX)) {
    const cluster = parseClusterImageId(id)
    return cluster ? renderClusterImage(cluster, pixelRatio) : null
  }
  if (!id.startsWith(MARKER_IMAGE_PREFIX)) return null
  const symbol = parseMarkerImageId(id, (key) => icons.get(key))
  return symbol ? renderMarkerImage(symbol, pixelRatio) : null
}

/** Fondo de las teselas de trama: el relleno va en su propia capa, debajo. */
const TRANSPARENT = 'rgba(0, 0, 0, 0)'

/**
 * Dibuja la tesela de una trama en un canvas, sobre fondo transparente
 * (`'none'`, vacía).
 *
 * @param pattern - La trama y su color.
 * @param pixelRatio - Píxeles físicos por píxel CSS.
 * @returns Los píxeles de la imagen, o `null` si no hay canvas (fuera del navegador).
 */
export function renderPatternImage(pattern: PatternImage, pixelRatio: number): ImageData | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(PATTERN_SIZE * pixelRatio)
  canvas.height = canvas.width
  const context = canvas.getContext('2d')
  if (!context) return null
  if (pattern.kind !== 'none') {
    context.scale(pixelRatio, pixelRatio)
    drawPattern(context, pattern.kind, { background: TRANSPARENT, stroke: pattern.color })
  }
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

/**
 * Dibuja la flecha de una línea en un canvas.
 *
 * @param color - Color de la flecha.
 * @param pixelRatio - Píxeles físicos por píxel CSS.
 * @returns Los píxeles de la imagen, o `null` si no hay canvas (fuera del navegador).
 */
export function renderArrowImage(color: string, pixelRatio: number): ImageData | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(ARROW_BOX * pixelRatio)
  canvas.height = canvas.width
  const context = canvas.getContext('2d')
  if (!context) return null
  drawArrow(context, color, pixelRatio)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

/**
 * Dibuja un grupo con anillo en un canvas.
 *
 * @param symbol - El grupo.
 * @param pixelRatio - Píxeles físicos por píxel CSS.
 * @returns Los píxeles de la imagen, o `null` si no hay canvas (fuera del navegador).
 */
export function renderClusterImage(symbol: ClusterSymbol, pixelRatio: number): ImageData | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(clusterBoxSize(symbol) * pixelRatio)
  canvas.height = canvas.width
  const context = canvas.getContext('2d')
  if (!context) return null
  drawCluster(context, symbol, pixelRatio)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

/**
 * Dibuja un marcador en un canvas.
 *
 * @param symbol - El marcador.
 * @param pixelRatio - Píxeles físicos por píxel CSS.
 * @returns Los píxeles de la imagen, o `null` si no hay canvas (fuera del navegador).
 */
export function renderMarkerImage(symbol: MarkerSymbol, pixelRatio: number): ImageData | null {
  if (typeof document === 'undefined') return null
  const geometry = markerGeometry(symbol)
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(geometry.width * pixelRatio)
  canvas.height = Math.ceil(geometry.height * pixelRatio)
  const context = canvas.getContext('2d')
  if (!context) return null
  drawMarker(context, symbol, pixelRatio)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}
