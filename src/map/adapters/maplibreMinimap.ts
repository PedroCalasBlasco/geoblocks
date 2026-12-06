import type {
  GeoJSONSource,
  LayerSpecification,
  MapLibreMap,
  MapOptions,
  StyleSpecification,
} from 'maplibre-gl'
import type { LatLng, MinimapHandle } from '@/map/types/map'
import { footprintRing, minimapZoom } from '@/map/utils/minimap'
import { buildRasterStyle, type ResolvedBaseLayer } from './basemap'
import { attachMinimapPointer } from './minimapPointer'
import type { ResolvedMinimapOptions } from './types'

/** Constructor del mapa de MapLibre (el `Map` del módulo cargado con `import()`). */
export type MaplibreMapConstructor = new (options: MapOptions) => MapLibreMap

const FOOTPRINT_SOURCE = 'gb-minimap-footprint'
const FOOTPRINT_FILL = 'gb-minimap-footprint-fill'
const FOOTPRINT_LINE = 'gb-minimap-footprint-line'
const DASH_PATTERN = [2, 2]

/**
 * Minimapa de MapLibre: un segundo mapa, sin interacción propia ni
 * controles, con la capa base y el recuadro de la vista del mapa principal.
 * El minimapa no gira: si el principal está girado (o inclinado), el
 * recuadro es el cuadrilátero que ocupa la vista sobre el terreno.
 *
 * @param main - El mapa principal.
 * @param MapClass - El constructor `Map` de MapLibre.
 * @param container - Dónde crear el minimapa.
 * @param options - Zoom, capa base y aspecto del recuadro.
 * @param baseLayer - Capa base del mapa principal (si el minimapa no trae una propia).
 * @returns El minimapa.
 */
export function createMaplibreMinimap(
  main: MapLibreMap,
  MapClass: MaplibreMapConstructor,
  container: HTMLElement,
  options: ResolvedMinimapOptions,
  baseLayer: ResolvedBaseLayer,
): MinimapHandle {
  const mini = new MapClass({
    container,
    style: minimapStyle(options, baseLayer),
    center: main.getCenter(),
    zoom: zoomFor(main, options),
    interactive: false,
    attributionControl: false,
  })
  let isReady = false
  mini.once('load', () => {
    isReady = true
    mini.addSource(FOOTPRINT_SOURCE, { type: 'geojson', data: footprintData(main) })
    for (const layer of footprintLayers(options)) mini.addLayer(layer)
  })

  const pointer = attachMinimapPointer(container, {
    toLatLng: ({ x, y }) => toLatLng(mini.unproject([x, y])),
    toPoint: ({ lat, lng }) => mini.project([lng, lat]),
    footprint: () => footprintCorners(main).map(({ lat, lng }) => mini.project([lng, lat])),
    mainCenter: () => toLatLng(main.getCenter()),
    moveMain: ({ lat, lng }, isAnimated) =>
      isAnimated ? main.easeTo({ center: [lng, lat] }) : main.jumpTo({ center: [lng, lat] }),
    onDragEnd: sync,
  })

  function sync(): void {
    if (isReady)
      (mini.getSource(FOOTPRINT_SOURCE) as GeoJSONSource | undefined)?.setData(footprintData(main))
    if (pointer.isDragging()) return
    mini.jumpTo({ center: main.getCenter(), zoom: zoomFor(main, options) })
  }

  main.on('move', sync)
  main.on('resize', sync)

  return {
    resize: () => {
      mini.resize()
      sync()
    },
    destroy: () => {
      main.off('move', sync)
      main.off('resize', sync)
      pointer.destroy()
      mini.remove()
    },
  }
}

/** Estilo del minimapa: el de su capa base propia, si trae estilo o teselas; si no, el del mapa. */
function minimapStyle(
  options: ResolvedMinimapOptions,
  baseLayer: ResolvedBaseLayer,
): StyleSpecification | string {
  const own = options.baseLayer
  if (own?.style) return own.style as StyleSpecification | string
  if (own?.tileLayer) return rasterStyle(own.tileLayer, own.attribution ?? '')
  if (baseLayer.style) return baseLayer.style as StyleSpecification | string
  return rasterStyle(baseLayer.tileLayer, baseLayer.attribution)
}

function rasterStyle(tiles: string, attribution: string): StyleSpecification {
  // El estilo ráster es un objeto plano; MapLibre lo valida al cargarlo.
  return buildRasterStyle(tiles, attribution) as unknown as StyleSpecification
}

function zoomFor(main: MapLibreMap, options: ResolvedMinimapOptions): number {
  return minimapZoom(main.getZoom(), options.zoomOffset, options.minZoom, options.maxZoom)
}

/** Esquinas de la vista sobre el terreno (vale con la vista girada o inclinada). */
function footprintCorners(main: MapLibreMap): LatLng[] {
  const canvas = main.getCanvas()
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  const pixels: [number, number][] = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ]
  return pixels.map((pixel) => toLatLng(main.unproject(pixel)))
}

function footprintData(main: MapLibreMap): GeoJSON.Feature {
  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'Polygon', coordinates: [footprintRing(footprintCorners(main))] },
  }
}

function footprintLayers(options: ResolvedMinimapOptions): LayerSpecification[] {
  const { footprint: style } = options
  return [
    {
      id: FOOTPRINT_FILL,
      type: 'fill',
      source: FOOTPRINT_SOURCE,
      paint: { 'fill-color': style.fillColor, 'fill-opacity': style.fillOpacity },
    },
    {
      id: FOOTPRINT_LINE,
      type: 'line',
      source: FOOTPRINT_SOURCE,
      paint: {
        'line-color': style.color,
        'line-width': style.weight,
        ...(style.dashed ? { 'line-dasharray': DASH_PATTERN } : {}),
      },
    },
  ]
}

function toLatLng(latlng: { lat: number; lng: number }): LatLng {
  return { lat: latlng.lat, lng: latlng.lng }
}
