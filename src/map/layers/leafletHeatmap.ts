import type * as L from 'leaflet'
import type { GeoJsonFeature } from '@/map/types/layers'
import {
  accumulateHeatmap,
  colorizeHeatmap,
  heatmapPalette,
  type HeatmapPoint,
} from '@/map/utils/heatmap'
import { evaluateStyleValue } from '@/map/utils/styleExpressions'
import type { ResolvedHeatmap } from './style/heatmap'

/**
 * Mapa de calor en Leaflet: un canvas en un pane propio que se vuelve a
 * calcular al terminar cada movimiento, con la misma densidad y la misma
 * rampa que la capa `heatmap` de MapLibre (`utils/heatmap.ts`).
 */

/** Por encima de las teselas y por debajo de las capas vectoriales (`overlayPane`, 400). */
const HEATMAP_PANE_Z_INDEX = '390'
/** Eventos tras los que se vuelve a calcular el mapa de calor. */
const REDRAW_EVENTS = 'moveend zoomend resize viewreset'

/** Nombre del pane del mapa de calor de una capa. */
export function heatmapPaneName(layerId: string): string {
  return `${layerId}-heatmap`
}

/** Opciones de {@link createLeafletHeatmap}. */
export interface LeafletHeatmapOptions {
  /** Id de la capa, para el nombre del pane. */
  layerId: string
  /** Puntos de la capa (el resto de geometrías no cuentan). */
  points: GeoJsonFeature[]
  /** El mapa de calor resuelto de ahora (cambia al repintar con otro tema). */
  heatmap: () => ResolvedHeatmap
  /** Opacidad de la capa, que multiplica la del mapa de calor. */
  opacity: number
}

/** El mapa de calor de una capa de Leaflet. */
export interface LeafletHeatmap {
  /** Lo muestra (y lo calcula) o lo oculta. */
  setVisible: (visible: boolean) => void
  /** Lo vuelve a calcular, p. ej. tras cambiar el tema. */
  redraw: () => void
  /** Lo quita del mapa y deja de seguirlo. */
  remove: () => void
}

/**
 * Crea el mapa de calor de una capa, oculto hasta `setVisible(true)`.
 *
 * @param Leaflet - El espacio de nombres de Leaflet.
 * @param map - El mapa.
 * @param options - Puntos, estilo y opacidad.
 * @returns Cómo mostrarlo, repintarlo y quitarlo.
 */
export function createLeafletHeatmap(
  Leaflet: typeof L,
  map: L.Map,
  options: LeafletHeatmapOptions,
): LeafletHeatmap {
  const pane = heatmapPane(map, options.layerId)
  const canvas = document.createElement('canvas')
  canvas.className = 'gb-feature-heatmap'
  Object.assign(canvas.style, { position: 'absolute', pointerEvents: 'none', display: 'none' })
  pane.appendChild(canvas)
  let isVisible = false

  function redraw(): void {
    if (!isVisible) return
    const size = map.getSize()
    canvas.width = size.x
    canvas.height = size.y
    Leaflet.DomUtil.setPosition(canvas, map.containerPointToLayerPoint([0, 0]))
    const heatmap = options.heatmap()
    const zoom = map.getZoom()
    const opacity = evaluateStyleValue(heatmap.opacity, {}, zoom) * options.opacity
    canvas.style.opacity = String(Math.max(0, Math.min(1, opacity)))
    canvas.style.display = ''
    drawHeatmap(canvas, projectPoints(map, options.points, heatmap, zoom), heatmap, zoom)
  }
  // Durante la animación del zoom el canvas ya no coincide: se oculta hasta recalcularlo.
  function hide(): void {
    canvas.style.display = 'none'
  }

  map.on(REDRAW_EVENTS, redraw)
  map.on('zoomstart', hide)
  return {
    setVisible: (visible) => {
      if (visible === isVisible) return
      isVisible = visible
      if (visible) redraw()
      else hide()
    },
    redraw,
    remove: () => {
      map.off(REDRAW_EVENTS, redraw)
      map.off('zoomstart', hide)
      canvas.remove()
    },
  }
}

function heatmapPane(map: L.Map, layerId: string): HTMLElement {
  const name = heatmapPaneName(layerId)
  const existing = map.getPane(name)
  if (existing) return existing
  const pane = map.createPane(name)
  pane.style.zIndex = HEATMAP_PANE_Z_INDEX
  pane.style.pointerEvents = 'none'
  return pane
}

/** Los puntos con peso, en píxeles del contenedor, por la intensidad del zoom actual. */
function projectPoints(
  map: L.Map,
  points: GeoJsonFeature[],
  heatmap: ResolvedHeatmap,
  zoom: number,
): HeatmapPoint[] {
  const intensity = evaluateStyleValue(heatmap.intensity, {}, zoom)
  const projected: HeatmapPoint[] = []
  for (const feature of points) {
    if (feature.geometry?.type !== 'Point') continue
    const [lng, lat] = pointCoordinates(feature.geometry)
    if (lng === undefined || lat === undefined) continue
    const weight = evaluateStyleValue(heatmap.weight, feature.properties ?? {}, zoom) * intensity
    if (!(weight > 0)) continue
    const { x, y } = map.latLngToContainerPoint([lat, lng])
    projected.push({ x, y, weight })
  }
  return projected
}

function pointCoordinates(geometry: unknown): (number | undefined)[] {
  const coordinates = (geometry as { coordinates?: unknown }).coordinates
  return Array.isArray(coordinates) ? coordinates.map((value) => Number(value)) : []
}

function drawHeatmap(
  canvas: HTMLCanvasElement,
  points: HeatmapPoint[],
  heatmap: ResolvedHeatmap,
  zoom: number,
): void {
  const context = canvas.getContext('2d')
  if (!context || canvas.width === 0 || canvas.height === 0) return
  const { width, height } = canvas
  const density = new Float32Array(width * height)
  accumulateHeatmap(density, width, height, points, evaluateStyleValue(heatmap.radius, {}, zoom))
  const image = context.createImageData(width, height)
  colorizeHeatmap(density, heatmapPalette(heatmap.colors), image.data)
  context.putImageData(image, 0, 0)
}
