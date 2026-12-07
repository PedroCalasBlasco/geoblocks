import type * as L from 'leaflet'
import type { GeoJsonFeature } from '@/map/types/layers'
import { LABEL_FONT_FAMILIES } from '@/map/utils/labelText'
import {
  LABEL_LINE_HEIGHT,
  lineLabelAnchor,
  placeLabels,
  pointLabelBox,
  poleOfInaccessibility,
  rotatedLabelBox,
  type LabelBox,
  type PixelPoint,
} from '@/map/utils/labelPlacement'
import type { LeafletLabelStyle } from './style/leaflet'

/**
 * Etiquetas de una capa vectorial en Leaflet: texto HTML en un pane propio
 * (`<id de la capa>-labels`), por encima de los marcadores. Se recolocan al
 * terminar cada movimiento del mapa, con las que caen en pantalla y sin las
 * que chocan (ver `placeLabels`), y se ocultan durante la animación del zoom.
 */

/** Clase de cada etiqueta. */
export const LABEL_CLASS = 'gb-feature-label'

/** Por encima de los marcadores (600) y por debajo de los tooltips (650). */
const LABEL_PANE_Z_INDEX = '625'

/** Eventos tras los que se recolocan las etiquetas. */
const PLACE_EVENTS = 'moveend resize'

/** Grosor de la letra sin y con negrita. */
const FONT_WEIGHT = { normal: 400, bold: 700 }

/** Familias CSS de las etiquetas (las mismas que `text-font` en MapLibre). */
const FONT_FAMILY = [...LABEL_FONT_FAMILIES.map(quoteFamily), 'sans-serif'].join(', ')

/** Ancho aproximado de un carácter respecto al tamaño de letra, sin canvas para medir. */
const FALLBACK_CHAR_WIDTH = 0.6

/** Direcciones del contorno hecho con sombras: más con contornos gruesos para que no se vean huecos. */
const HALO_STEPS = { thin: 8, thick: 16 }
const THICK_HALO = 2

/** Dónde va una etiqueta de un elemento: un punto, el centro de una línea o el polo de un polígono. */
type LabelAnchor =
  | { kind: 'point' | 'polygon'; latlng: L.LatLngLiteral }
  | { kind: 'line'; latlng: L.LatLngLiteral; angle: number }

/** Una etiqueta que cabe en pantalla, antes de decidir si choca. */
interface LabelItem {
  box: LabelBox
  allowOverlap: boolean
  style: LeafletLabelStyle
  anchor: LabelAnchor
  /** Centro del anclaje, en píxeles del contenedor. */
  center: PixelPoint
}

/** Opciones de {@link createLeafletLabels}. */
export interface LeafletLabelsOptions {
  /** Id de la capa (`LayerConfig.id`), del que sale el del pane. */
  layerId: string
  /** Elementos de la capa, en orden de prioridad. */
  features: GeoJsonFeature[]
  /** Etiqueta de cada elemento con el zoom actual (`LeafletStyler.label`). */
  label: (feature: GeoJsonFeature, zoom: number) => LeafletLabelStyle | null
  /** Opacidad de la capa. */
  opacity: number
}

/** Las etiquetas de una capa ya pintadas. */
export interface LeafletLabels {
  /** Vuelve a pintarlas (p. ej. con el estilo o el idioma nuevos). */
  update: () => void
  setVisible: (isVisible: boolean) => void
  /** Las quita y suelta los listeners del mapa. */
  remove: () => void
}

/**
 * Nombre del pane de las etiquetas de una capa: el recorte de la capa
 * (`leafletClip.ts`) también lo recorta.
 */
export function labelPaneName(layerId: string): string {
  return `${layerId}-labels`
}

/**
 * Pinta las etiquetas de una capa y las mantiene colocadas mientras se mueve el mapa.
 *
 * @param map - El mapa.
 * @param options - Elementos, estilo de cada etiqueta y opacidad.
 */
export function createLeafletLabels(map: L.Map, options: LeafletLabelsOptions): LeafletLabels {
  const container = document.createElement('div')
  container.style.opacity = String(options.opacity)
  labelPane(map, options.layerId).appendChild(container)
  const anchors = new WeakMap<GeoJsonFeature, LabelAnchor[]>()
  const measure = createTextMeasurer()
  let isVisible = true

  function render(): void {
    container.replaceChildren()
    container.hidden = false
    if (!isVisible) return
    const items = visibleItems()
    const placed = placeLabels(items)
    const origin = map.containerPointToLayerPoint([0, 0])
    items.forEach((item, index) => {
      if (placed[index]) container.appendChild(labelElement(item, [origin.x, origin.y]))
    })
  }
  function visibleItems(): LabelItem[] {
    const zoom = map.getZoom()
    const size = map.getSize()
    const view: LabelBox = { x: 0, y: 0, width: size.x, height: size.y }
    const items: LabelItem[] = []
    for (const feature of options.features) {
      const style = options.label(feature, zoom)
      if (!style) continue
      const textSize = measure(style)
      for (const anchor of anchorsOf(feature)) {
        const point = map.latLngToContainerPoint(anchor.latlng)
        const center: PixelPoint = [point.x, point.y]
        const box = labelBox(anchor, center, textSize, style)
        if (intersects(box, view)) {
          items.push({ box, allowOverlap: style.allowOverlap, style, anchor, center })
        }
      }
    }
    return items
  }
  function anchorsOf(feature: GeoJsonFeature): LabelAnchor[] {
    const cached = anchors.get(feature)
    if (cached) return cached
    const computed = featureAnchors(map, feature)
    anchors.set(feature, computed)
    return computed
  }
  function hide(): void {
    container.hidden = true
  }

  map.on(PLACE_EVENTS, render)
  map.on('zoomstart', hide)
  render()
  return {
    update: render,
    setVisible: (next) => {
      isVisible = next
      render()
    },
    remove: () => {
      map.off(PLACE_EVENTS, render)
      map.off('zoomstart', hide)
      container.remove()
    },
  }
}

function labelPane(map: L.Map, layerId: string): HTMLElement {
  const name = labelPaneName(layerId)
  const existing = map.getPane(name)
  if (existing) return existing
  const pane = map.createPane(name)
  pane.style.zIndex = LABEL_PANE_Z_INDEX
  pane.style.pointerEvents = 'none'
  return pane
}

function labelBox(
  anchor: LabelAnchor,
  center: PixelPoint,
  size: { width: number; height: number },
  style: LeafletLabelStyle,
): LabelBox {
  if (anchor.kind === 'line') return rotatedLabelBox(center, size, anchor.angle)
  if (anchor.kind === 'polygon') return pointLabelBox(center, size, 'center', 0)
  return pointLabelBox(center, size, style.position, style.offset)
}

function intersects(a: LabelBox, b: LabelBox): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

/** El elemento de una etiqueta, en coordenadas de capa (se mueve con el pane al desplazar el mapa). */
function labelElement(item: LabelItem, origin: PixelPoint): HTMLElement {
  const { style } = item
  const element = document.createElement('span')
  element.className = LABEL_CLASS
  element.textContent = style.text
  Object.assign(element.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    whiteSpace: 'nowrap',
    font: cssFont(style),
    lineHeight: String(LABEL_LINE_HEIGHT),
    color: style.color,
    textShadow: haloShadow(style.haloColor, style.haloWidth),
    // La del atenuado: la de la capa ya va en el contenedor.
    opacity: String(style.opacity),
  })
  if (item.anchor.kind === 'line') {
    const [x, y] = [item.center[0] + origin[0], item.center[1] + origin[1]]
    element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${item.anchor.angle}deg)`
  } else {
    element.style.transform = `translate(${item.box.x + origin[0]}px, ${item.box.y + origin[1]}px)`
  }
  return element
}

function cssFont(style: LeafletLabelStyle): string {
  const weight = style.bold ? FONT_WEIGHT.bold : FONT_WEIGHT.normal
  return `${weight} ${style.size}px ${FONT_FAMILY}`
}

function quoteFamily(family: string): string {
  return family.includes(' ') ? `'${family}'` : family
}

/**
 * Contorno del texto con sombras sin difuminar alrededor (como el halo de
 * MapLibre), que funciona en todos los navegadores.
 *
 * @param color - Color del contorno.
 * @param width - Grosor, en píxeles; `0` sin contorno.
 */
export function haloShadow(color: string, width: number): string {
  if (width <= 0) return 'none'
  const steps = width > THICK_HALO ? HALO_STEPS.thick : HALO_STEPS.thin
  return Array.from({ length: steps }, (_, index) => {
    const angle = (index / steps) * 2 * Math.PI
    const dx = Math.round(Math.cos(angle) * width * 100) / 100
    const dy = Math.round(Math.sin(angle) * width * 100) / 100
    return `${dx}px ${dy}px 0 ${color}`
  }).join(', ')
}

/** Mide el texto con un canvas (sin tocar el DOM) o, si no hay, lo estima. */
function createTextMeasurer(): (style: LeafletLabelStyle) => { width: number; height: number } {
  let context: CanvasRenderingContext2D | null | undefined
  return (style) => {
    context ??= document.createElement('canvas').getContext('2d')
    const height = style.size * LABEL_LINE_HEIGHT
    if (!context) return { width: style.text.length * style.size * FALLBACK_CHAR_WIDTH, height }
    context.font = cssFont(style)
    return { width: context.measureText(style.text).width, height }
  }
}

/** Dónde van las etiquetas de un elemento: una por punto, por línea y por polígono. */
function featureAnchors(map: L.Map, feature: GeoJsonFeature): LabelAnchor[] {
  const geometry = feature.geometry
  if (!geometry) return []
  const coordinates = geometry.coordinates
  switch (geometry.type) {
    case 'Point':
      return [{ kind: 'point', latlng: toLatLng(coordinates as number[]) }]
    case 'MultiPoint':
      return (coordinates as number[][]).map((point) => ({
        kind: 'point',
        latlng: toLatLng(point),
      }))
    case 'LineString':
      return lineAnchors(map, [coordinates as number[][]])
    case 'MultiLineString':
      return lineAnchors(map, coordinates as number[][][])
    case 'Polygon':
      return polygonAnchors(map, [coordinates as number[][][]])
    case 'MultiPolygon':
      return polygonAnchors(map, coordinates as number[][][][])
    default:
      return []
  }
}

function toLatLng(position: number[]): L.LatLngLiteral {
  return { lat: position[1] ?? 0, lng: position[0] ?? 0 }
}

/**
 * Las cuentas se hacen en píxeles del zoom 0: la proyección conserva los
 * ángulos y escala igual en todos los zooms, así que el centro y el giro
 * valen para cualquiera.
 */
function toPixels(map: L.Map, positions: number[][]): PixelPoint[] {
  return positions.map((position) => {
    const point = map.project(toLatLng(position), 0)
    return [point.x, point.y]
  })
}

function fromPixels(map: L.Map, point: PixelPoint): L.LatLngLiteral {
  const latlng = map.unproject(point, 0)
  return { lat: latlng.lat, lng: latlng.lng }
}

function lineAnchors(map: L.Map, lines: number[][][]): LabelAnchor[] {
  return lines.flatMap((line) => {
    const anchor = lineLabelAnchor(toPixels(map, line))
    if (!anchor) return []
    return [{ kind: 'line' as const, latlng: fromPixels(map, anchor.point), angle: anchor.angle }]
  })
}

/** Precisión del polo respecto al tamaño del polígono: un 1 % basta para colocar un texto. */
const POLE_PRECISION_RATIO = 0.01

function polygonAnchors(map: L.Map, polygons: number[][][][]): LabelAnchor[] {
  return polygons.flatMap((rings) => {
    const pixels = rings.map((ring) => toPixels(map, ring))
    const outer = pixels[0] ?? []
    const xs = outer.map(([x]) => x)
    const ys = outer.map(([, y]) => y)
    const extent = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
    const pole = poleOfInaccessibility(pixels, extent * POLE_PRECISION_RATIO)
    return pole ? [{ kind: 'polygon' as const, latlng: fromPixels(map, pole) }] : []
  })
}
