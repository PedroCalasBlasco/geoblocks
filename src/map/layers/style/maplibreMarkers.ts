import type { MapLibreMap } from 'maplibre-gl'
import {
  MARKER_IMAGE_PREFIX,
  drawMarker,
  markerGeometry,
  parseMarkerImageId,
  type MarkerSymbol,
} from '@/map/utils/markerSymbol'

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
  if (!id.startsWith(MARKER_IMAGE_PREFIX) || map.hasImage(id)) return
  const symbol = parseMarkerImageId(id, (key) => icons.get(key))
  if (!symbol) return
  const pixelRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
  const image = renderMarkerImage(symbol, pixelRatio)
  if (image) map.addImage(id, image, { pixelRatio })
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
