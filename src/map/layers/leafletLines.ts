import type * as L from 'leaflet'
import type { GeoJsonFeature } from '@/map/types/layers'
import { arrowSvg, placeAlongLine, type PixelPoint } from '@/map/utils/lineArrow'
import { splitByProgress } from '@/map/utils/lineProgress'
import { lineGradientColorAt } from './style/line'
import type { LeafletFeatureStyle, LeafletLineDecoration } from './style/leaflet'

/**
 * Borde, flechas y degradado de las líneas de una capa en Leaflet, que no
 * los tiene:
 *
 * - El borde es otro trazado más ancho, debajo de la línea.
 * - El degradado son trozos de la línea, cada uno de su color, debajo de su
 *   trazado (que queda transparente y es el que recibe los clics).
 * - Las flechas son marcadores en un pane propio, repartidos en píxeles de
 *   pantalla como en MapLibre (`symbol-spacing`): se vuelven a colocar con
 *   cada movimiento, y solo las que caen cerca de la vista.
 *
 * Bordes y trozos van en un grupo que la capa añade al mapa antes que sus
 * trazados, en el mismo pane (`overlayPane`, ver `setLayerAttached`): así
 * quedan debajo sin crear otro renderer.
 */

/** Trozos en que se parte cada línea con degradado. */
const GRADIENT_PIECES = 32
/** Sobre los trazados (`overlayPane`, 400) y bajo los marcadores (600) y las etiquetas. */
const ARROW_PANE_Z_INDEX = '450'
/** Margen alrededor de la vista en que también se colocan flechas, en fracción de su tamaño. */
const VIEW_PADDING = 0.25
/** Eventos tras los que se vuelven a colocar las flechas. */
const ARROW_EVENTS = 'moveend zoomend viewreset'
/** Clase del icono de cada flecha (sustituye al fondo de `leaflet-div-icon`). */
export const LINE_ARROW_CLASS = 'gb-line-arrow'

/** Grupo de bordes y trozos de degradado de cada capa `L.GeoJSON`, para recortarlo con ella. */
const decorationGroups = new WeakMap<object, L.FeatureGroup>()

/**
 * Nombre del pane de las flechas de una capa: el recorte de la capa
 * (`leafletClip.ts`) también lo recorta.
 */
export function lineArrowPaneName(layerId: string): string {
  return `${layerId}-arrows`
}

/**
 * El grupo de bordes y degradados de una capa `L.GeoJSON`, si lo tiene.
 *
 * @param instance - La capa de Leaflet (`event.instance`).
 */
export function lineDecorationGroupOf(instance: unknown): L.FeatureGroup | undefined {
  return typeof instance === 'object' && instance !== null
    ? decorationGroups.get(instance)
    : undefined
}

/** Opciones de {@link createLeafletLineDecorations}. */
export interface LeafletLineDecorationsOptions {
  /** Id de la capa, para el nombre del pane de las flechas. */
  layerId: string
  /** La capa `L.GeoJSON` de las líneas, con la que se recorta el grupo. */
  owner: object
  /** Elementos de la capa: solo cuentan las líneas con borde, flechas o degradado. */
  features: GeoJsonFeature[]
  /** Borde, flechas y degradado de un elemento con el zoom y el estado de ahora. */
  decoration: (feature: GeoJsonFeature, zoom: number) => LeafletLineDecoration | null
  /** Pone o quita el brillo de un trazado (el de los trozos del degradado). */
  setGlow: (element: Element | undefined, color: string) => void
}

/** Las decoraciones de las líneas de una capa ya creadas. */
export interface LeafletLineDecorations {
  /** Si alguna línea tiene algo que pintar. */
  isEmpty: boolean
  /** Las muestra u oculta. Se muestran antes que los trazados de la capa, para quedar debajo. */
  setVisible: (visible: boolean) => void
  /** Vuelve a pintar las de un elemento (cambio de estado) o, sin él, todas (zoom, tema). */
  update: (feature?: GeoJsonFeature) => void
  /** Sube el borde y el degradado de un elemento sobre los demás (el seleccionado). */
  bringToFront: (feature: GeoJsonFeature) => void
  /** Las quita y suelta los listeners del mapa. */
  remove: () => void
}

/** Lo pintado de un elemento. */
interface DecoratedLine {
  feature: GeoJsonFeature
  /** Partes de la línea, en latitud/longitud. */
  parts: L.LatLng[][]
  casing: L.Polyline | null
  pieces: { path: L.Polyline; progress: number }[]
  /** Flechas colocadas ahora. */
  arrows: L.Marker[]
}

/**
 * Crea el borde, las flechas y el degradado de las líneas de una capa,
 * ocultos hasta `setVisible(true)`.
 *
 * @param Leaflet - El espacio de nombres de Leaflet.
 * @param map - El mapa.
 * @param options - Elementos, cómo decorar cada uno y la capa a la que pertenecen.
 * @returns Cómo mostrarlas, repintarlas y quitarlas.
 */
export function createLeafletLineDecorations(
  Leaflet: typeof L,
  map: L.Map,
  options: LeafletLineDecorationsOptions,
): LeafletLineDecorations {
  const group = Leaflet.featureGroup()
  const arrows = Leaflet.layerGroup()
  const pane = arrowPane(map, options.layerId)
  const lines = createLines()
  const byFeature = new Map(lines.map((line) => [line.feature, line]))
  let isVisible = false
  decorationGroups.set(options.owner, group)

  /** Todos los bordes primero y luego todos los trozos: como en MapLibre, cada cosa en su capa. */
  function createLines(): DecoratedLine[] {
    const zoom = map.getZoom()
    const decorated = options.features.flatMap((feature) => {
      const decoration = options.decoration(feature, zoom)
      return decoration ? [{ feature, decoration, parts: lineParts(Leaflet, feature) }] : []
    })
    const result = decorated.map(({ feature, decoration, parts }) => ({
      feature,
      parts,
      casing: decoration.casing ? pathOf(parts, decoration.casing) : null,
      pieces: [] as DecoratedLine['pieces'],
      arrows: [] as L.Marker[],
    }))
    decorated.forEach(({ decoration, parts }, index) => {
      const line = result[index]
      if (decoration.gradient && line) line.pieces = gradientPieces(parts)
    })
    return result
  }
  function pathOf(latlngs: L.LatLng[][], style: LeafletFeatureStyle): L.Polyline {
    const path = Leaflet.polyline(latlngs, { ...style, interactive: false })
    group.addLayer(path)
    return path
  }
  function gradientPieces(parts: L.LatLng[][]): DecoratedLine['pieces'] {
    const crs = map.options.crs ?? Leaflet.CRS.EPSG3857
    return parts.flatMap((part) =>
      splitByProgress(
        part.map((latlng) => crs.project(latlng)),
        GRADIENT_PIECES,
      ).map((piece) => ({
        path: pathOf([piece.points.map((point) => crs.unproject(Leaflet.point(point)))], {}),
        progress: piece.progress,
      })),
    )
  }
  /** El elemento decorado: el mismo objeto o, si lo tiene, el mismo `id`. */
  function find(feature: GeoJsonFeature): DecoratedLine | undefined {
    const own = byFeature.get(feature)
    if (own || feature.id === undefined) return own
    return lines.find((line) => line.feature.id === feature.id)
  }
  function updateLine(line: DecoratedLine): void {
    const decoration = options.decoration(line.feature, map.getZoom())
    if (decoration?.casing) line.casing?.setStyle(decoration.casing)
    placeLineArrows(line, decoration?.arrows ?? null)
    const gradient = decoration?.gradient
    if (!gradient) return
    for (const piece of line.pieces) {
      piece.path.setStyle({
        ...gradient.style,
        color: lineGradientColorAt(gradient.stops, piece.progress),
        dashArray: undefined,
      })
      options.setGlow(piece.path.getElement(), gradient.style.glow ?? '')
    }
  }
  /** Vuelve a colocar las flechas de todas las líneas (tras un movimiento). */
  function placeArrows(): void {
    const zoom = map.getZoom()
    for (const line of lines)
      placeLineArrows(line, options.decoration(line.feature, zoom)?.arrows ?? null)
  }
  /** Las flechas de una línea que caen cerca de la vista, o ninguna si está oculta. */
  function placeLineArrows(line: DecoratedLine, style: LeafletLineDecoration['arrows']): void {
    for (const marker of line.arrows) arrows.removeLayer(marker)
    line.arrows = []
    if (!isVisible || !style) return
    const zoom = map.getZoom()
    const view = map.getPixelBounds().pad(VIEW_PADDING)
    for (const part of line.parts) {
      const points = part.map((latlng) => map.project(latlng, zoom))
      for (const placement of placeAlongLine(points, style.spacing)) {
        if (!view.contains(Leaflet.point(placement.x, placement.y))) continue
        line.arrows.push(arrowMarker(placement, style.reverse ? 180 : 0, style, zoom))
      }
    }
    for (const marker of line.arrows) arrows.addLayer(marker)
  }
  function arrowMarker(
    placement: PixelPoint & { angle: number },
    turn: number,
    style: NonNullable<LeafletLineDecoration['arrows']>,
    zoom: number,
  ): L.Marker {
    const { size } = style
    return Leaflet.marker(map.unproject(Leaflet.point(placement.x, placement.y), zoom), {
      icon: Leaflet.divIcon({
        html: arrowSvg(style.color, size, placement.angle + turn),
        className: LINE_ARROW_CLASS,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      }),
      pane,
      opacity: style.opacity,
      interactive: false,
      keyboard: false,
    })
  }
  function setVisible(visible: boolean): void {
    isVisible = visible
    setAttached(group, visible)
    setAttached(arrows, visible)
    // Oculta, `updateLine` solo quita las flechas.
    for (const line of lines) updateLine(line)
  }
  function setAttached(layer: L.Layer, attached: boolean): void {
    const isAttached = map.hasLayer(layer)
    if (attached && !isAttached) layer.addTo(map)
    else if (!attached && isAttached) map.removeLayer(layer)
  }

  map.on(ARROW_EVENTS, placeArrows)
  return {
    isEmpty: lines.length === 0,
    setVisible,
    update: (feature) => {
      if (!feature) {
        for (const line of lines) updateLine(line)
        return
      }
      const line = find(feature)
      if (line) updateLine(line)
    },
    bringToFront: (feature) => {
      const line = find(feature)
      line?.casing?.bringToFront()
      for (const piece of line?.pieces ?? []) piece.path.bringToFront()
    },
    remove: () => {
      map.off(ARROW_EVENTS, placeArrows)
      group.remove()
      arrows.remove()
      decorationGroups.delete(options.owner)
    },
  }
}

/** Las partes de una línea o de una multilínea, en latitud/longitud (también para su flujo). */
export function lineParts(Leaflet: typeof L, feature: GeoJsonFeature): L.LatLng[][] {
  const geometry = feature.geometry
  const coordinates: unknown = geometry && 'coordinates' in geometry ? geometry.coordinates : null
  const parts = geometry?.type === 'LineString' ? [coordinates] : coordinates
  if (!Array.isArray(parts)) return []
  return parts.map((part: unknown) =>
    (Array.isArray(part) ? part : []).flatMap((position: unknown) => {
      if (!Array.isArray(position)) return []
      const [lng, lat] = position as unknown[]
      return typeof lng === 'number' && typeof lat === 'number' ? [Leaflet.latLng(lat, lng)] : []
    }),
  )
}

function arrowPane(map: L.Map, layerId: string): string {
  const name = lineArrowPaneName(layerId)
  if (map.getPane(name)) return name
  const pane = map.createPane(name)
  pane.style.zIndex = ARROW_PANE_Z_INDEX
  pane.style.pointerEvents = 'none'
  return name
}
