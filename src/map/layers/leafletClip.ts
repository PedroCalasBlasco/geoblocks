import type * as L from 'leaflet'
import type { ScreenRect } from '@/map/types/map'
import type { ApplyLayerClip } from './clip'
import { heatmapPaneName } from './leafletHeatmap'
import { labelPaneName } from './leafletLabels'
import { lineFlowGroupOf } from './leafletFlow'
import { pointPulseGroupOf } from './leafletPulse'
import { lineWavesGroupOf } from './leafletWaves'
import { lineArrowPaneName, lineDecorationGroupOf } from './leafletLines'

/** Eventos del mapa tras los que hay que recolocar el recorte (cambia el origen de las capas). */
const REPOSITION_EVENTS = 'move zoom zoomend viewreset resize'
const SVG_NS = 'http://www.w3.org/2000/svg'

/** Una pieza de una capa vectorial: un trazo SVG o un marcador con su icono. */
interface ClippableSublayer {
  _path?: SVGElement
  _renderer?: { _container?: Element }
  getElement?: () => HTMLElement | undefined
  _shadow?: HTMLElement
}

/** Una capa vectorial: un grupo (`L.GeoJSON`) que avisa al volver a añadirse. */
interface ClippableGroup {
  eachLayer: (fn: (layer: L.Layer) => void) => unknown
  on: (event: string, fn: () => void) => unknown
  off: (event: string, fn: () => void) => unknown
}

let clipPathCount = 0

/**
 * Recorte de una capa en Leaflet.
 *
 * - Las capas con pane propio (WMS, Tiles, WMTS, COG y MVT, `pane: layer.id`)
 *   recortan el pane entero con `clip-path`.
 * - Las vectoriales (GeoJSON, TopoJSON, KML, WFS) no tienen pane propio (ver
 *   `setLayerAttached` en `leaflet.ts`): sus trazos comparten el SVG del mapa
 *   con las demás capas. Se recortan uno a uno con un `<clipPath>` dentro de
 *   ese SVG, y los iconos de los marcadores, con `clip-path` en cada uno. Sus
 *   etiquetas, su mapa de calor y las flechas de sus líneas, que sí tienen
 *   pane propio (`labelPaneName`, `heatmapPaneName`, `lineArrowPaneName`),
 *   con el pane; y el grupo del borde y el degradado de sus líneas
 *   (`lineDecorationGroupOf`), el de su flujo (`lineFlowGroupOf`) y el del
 *   pulso de sus puntos (`pointPulseGroupOf`) y el de su oleaje
 *   (`lineWavesGroupOf`), elemento a elemento como la capa.
 *
 * El recorte llega en píxeles del contenedor; los panes y el SVG van en
 * coordenadas de capa, que se desplazan al mover el mapa: por eso se recoloca
 * con cada movimiento.
 *
 * @param map - El mapa.
 * @param layerId - Id de la capa (`LayerConfig.id`), que es el de su pane si lo tiene.
 * @param instance - La capa de Leaflet (`event.instance`).
 * @returns Cómo aplicar o quitar el recorte, o `undefined` si la capa no se puede recortar.
 */
export function createLeafletLayerClip(
  map: L.Map,
  layerId: string,
  instance: unknown,
): ApplyLayerClip | undefined {
  const pane = map.getPane(layerId)
  if (pane) return followMap(map, (rect) => clipPane(map, pane, rect))
  if (!isGroup(instance)) return undefined
  // Borde, degradado, flujo, pulso y oleaje van en otros grupos, en el mismo pane que los trazados.
  const extras = [
    lineDecorationGroupOf(instance),
    lineFlowGroupOf(instance),
    pointPulseGroupOf(instance),
    lineWavesGroupOf(instance),
  ].flatMap((group) => (group ? [group] : []))
  const groups = [instance, ...extras].map((group) => clipGroup(map, group))
  // Las etiquetas, el mapa de calor y las flechas sí tienen pane propio: se recorta entero.
  const panes = [labelPaneName(layerId), heatmapPaneName(layerId), lineArrowPaneName(layerId)]
  const paneClips = panes.flatMap((name) => {
    const own = map.getPane(name)
    return own ? [followMap(map, (rect) => clipPane(map, own, rect))] : []
  })
  const clips = [...groups, ...paneClips]
  if (clips.length === 1) return clips[0]
  return (rect) => {
    for (const clip of clips) clip(rect)
  }
}

/** Aplica el recorte ahora y con cada movimiento del mapa, hasta quitarlo. */
function followMap(map: L.Map, apply: (rect: ScreenRect | null) => void): ApplyLayerClip {
  let rect: ScreenRect | null = null
  function update(): void {
    apply(rect)
  }
  return (next) => {
    if (next && !rect) map.on(REPOSITION_EVENTS, update)
    if (!next && rect) map.off(REPOSITION_EVENTS, update)
    rect = next
    apply(next)
  }
}

function clipPane(map: L.Map, pane: HTMLElement, rect: ScreenRect | null): void {
  // El origen del pane es el (0, 0) de las coordenadas de capa.
  pane.style.clipPath = rect ? polygonAt(rect, map.layerPointToContainerPoint([0, 0])) : ''
}

function clipGroup(map: L.Map, group: ClippableGroup): ApplyLayerClip {
  const clipId = `gb-layer-clip-${++clipPathCount}`
  let rect: ScreenRect | null = null
  function update(): void {
    group.eachLayer((layer) => clipSublayer(map, layer as ClippableSublayer, clipId, rect))
  }
  const follow = followMap(map, (next) => {
    rect = next
    update()
  })
  return (next) => {
    // Al volver a mostrarse, Leaflet crea trazos e iconos nuevos: hay que recortarlos otra vez.
    if (next && !rect) group.on('add', update)
    if (!next && rect) group.off('add', update)
    follow(next)
  }
}

function clipSublayer(
  map: L.Map,
  layer: ClippableSublayer,
  clipId: string,
  rect: ScreenRect | null,
): void {
  if (layer._path) clipPath(map, layer, clipId, rect)
  const icon = layer.getElement?.()
  if (icon && !layer._path) clipElement(map, icon, rect)
  if (layer._shadow) clipElement(map, layer._shadow, rect)
}

/** Un trazo SVG: el `<clipPath>` vive en el SVG de su renderer, en coordenadas de capa. */
function clipPath(
  map: L.Map,
  layer: ClippableSublayer,
  clipId: string,
  rect: ScreenRect | null,
): void {
  const path = layer._path
  const svg = layer._renderer?._container
  if (!path || !svg || svg.namespaceURI !== SVG_NS) return
  if (!rect) {
    path.removeAttribute('clip-path')
    svg.querySelector(`#${clipId}`)?.remove()
    return
  }
  const clipRect = ensureClipRect(svg, clipId)
  const origin = map.containerPointToLayerPoint([rect.x, rect.y])
  clipRect.setAttribute('x', String(origin.x))
  clipRect.setAttribute('y', String(origin.y))
  clipRect.setAttribute('width', String(Math.max(0, rect.width)))
  clipRect.setAttribute('height', String(Math.max(0, rect.height)))
  path.setAttribute('clip-path', `url(#${clipId})`)
}

function ensureClipRect(svg: Element, clipId: string): SVGRectElement {
  const existing = svg.querySelector<SVGRectElement>(`#${clipId} rect`)
  if (existing) return existing
  const clip = document.createElementNS(SVG_NS, 'clipPath')
  clip.setAttribute('id', clipId)
  clip.setAttribute('clipPathUnits', 'userSpaceOnUse')
  const clipRect = document.createElementNS(SVG_NS, 'rect')
  clip.appendChild(clipRect)
  svg.insertBefore(clip, svg.firstChild)
  return clipRect
}

/** Un icono (marcador o su sombra): `clip-path` en sus propias coordenadas. */
function clipElement(map: L.Map, element: HTMLElement, rect: ScreenRect | null): void {
  if (!rect) {
    element.style.clipPath = ''
    return
  }
  const box = element.getBoundingClientRect()
  const container = map.getContainer().getBoundingClientRect()
  element.style.clipPath = polygonAt(rect, {
    x: box.left - container.left,
    y: box.top - container.top,
  })
}

/** `clip-path` de un rectángulo del contenedor, para un elemento cuya esquina superior izquierda está en `origin` (en píxeles del contenedor). */
function polygonAt(rect: ScreenRect, origin: { x: number; y: number }): string {
  const left = rect.x - origin.x
  const top = rect.y - origin.y
  const right = left + Math.max(0, rect.width)
  const bottom = top + Math.max(0, rect.height)
  return `polygon(${left}px ${top}px, ${right}px ${top}px, ${right}px ${bottom}px, ${left}px ${bottom}px)`
}

function isGroup(value: unknown): value is ClippableGroup {
  return (
    typeof value === 'object' &&
    value !== null &&
    'eachLayer' in value &&
    typeof value.eachLayer === 'function'
  )
}
