import type * as L from 'leaflet'
import type { LatLng, MinimapHandle } from '@/map/types/map'
import { boundsCorners, minimapZoom } from '@/map/utils/minimap'
import type { ResolvedBaseLayer } from './basemap'
import { TILE_CROSS_ORIGIN } from './capture'
import { attachMinimapPointer } from './minimapPointer'
import type { ResolvedMinimapOptions } from './types'

/** Eventos del mapa principal tras los que el minimapa se pone al día. */
const SYNC_EVENTS = 'move zoom viewreset resize'
const MAX_TILE_ZOOM = 19

/**
 * Minimapa de Leaflet: un segundo `L.Map`, sin controles ni interacción
 * propia, con la capa base y el recuadro de la vista del mapa principal.
 *
 * @param main - El mapa principal.
 * @param Leaflet - El espacio de nombres de Leaflet.
 * @param container - Dónde crear el minimapa.
 * @param options - Zoom, capa base y aspecto del recuadro.
 * @param baseLayer - Capa base del mapa principal (si el minimapa no trae una propia).
 * @returns El minimapa.
 */
export function createLeafletMinimap(
  main: L.Map,
  Leaflet: typeof L,
  container: HTMLElement,
  options: ResolvedMinimapOptions,
  baseLayer: ResolvedBaseLayer,
): MinimapHandle {
  const mini = Leaflet.map(container, {
    center: main.getCenter(),
    zoom: zoomFor(main, options),
    zoomControl: false,
    attributionControl: false,
    dragging: false,
    touchZoom: false,
    scrollWheelZoom: false,
    doubleClickZoom: false,
    boxZoom: false,
    keyboard: false,
  })
  Leaflet.tileLayer(options.baseLayer?.tileLayer ?? baseLayer.tileLayer, {
    maxZoom: MAX_TILE_ZOOM,
    crossOrigin: TILE_CROSS_ORIGIN,
  }).addTo(mini)
  const { footprint: style } = options
  const footprint = Leaflet.polygon(footprintLatLngs(main), {
    interactive: false,
    color: style.color,
    weight: style.weight,
    fillColor: style.fillColor,
    fillOpacity: style.fillOpacity,
    dashArray: style.dashed ? '6 6' : undefined,
  }).addTo(mini)

  const pointer = attachMinimapPointer(container, {
    toLatLng: ({ x, y }) => toLatLng(mini.containerPointToLatLng([x, y])),
    toPoint: ({ lat, lng }) => mini.latLngToContainerPoint([lat, lng]),
    footprint: () => footprintLatLngs(main).map((latlng) => mini.latLngToContainerPoint(latlng)),
    mainCenter: () => toLatLng(main.getCenter()),
    moveMain: ({ lat, lng }, isAnimated) =>
      isAnimated
        ? main.panTo([lat, lng])
        : main.setView([lat, lng], main.getZoom(), { animate: false }),
    onDragEnd: sync,
  })

  function sync(): void {
    footprint.setLatLngs(footprintLatLngs(main))
    if (pointer.isDragging()) return
    mini.setView(main.getCenter(), zoomFor(main, options), { animate: false })
  }

  main.on(SYNC_EVENTS, sync)

  return {
    resize: () => {
      mini.invalidateSize({ animate: false })
      sync()
    },
    destroy: () => {
      main.off(SYNC_EVENTS, sync)
      pointer.destroy()
      mini.remove()
    },
  }
}

function zoomFor(main: L.Map, options: ResolvedMinimapOptions): number {
  return minimapZoom(main.getZoom(), options.zoomOffset, options.minZoom, options.maxZoom)
}

function footprintLatLngs(main: L.Map): L.LatLngTuple[] {
  const bounds = main.getBounds()
  const corners = boundsCorners({
    north: bounds.getNorth(),
    south: bounds.getSouth(),
    east: bounds.getEast(),
    west: bounds.getWest(),
  })
  return corners.map(({ lat, lng }) => [lat, lng])
}

function toLatLng(latlng: L.LatLng): LatLng {
  return { lat: latlng.lat, lng: latlng.lng }
}
