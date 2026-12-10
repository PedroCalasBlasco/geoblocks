import type {
  ImageSource,
  MapLibreMap,
  RasterLayerSpecification,
  RasterTileSource,
} from 'maplibre-gl'
import { createFrameController, type FrameController, type ResolvedFrame } from './frames'

/**
 * Los fotogramas de una capa `'frames'` en MapLibre: una fuente y una capa
 * `raster` por hueco, con ids fijos (`<id>-frame-N` y `<id>-frame-N-raster`)
 * para que el orden y el recorte (`maplibreClip`) no cambien al avanzar. Cada
 * hueco cambia de fotograma con `setTiles` (teselas y WMS) o `updateImage`
 * (imágenes). El fundido es la transición nativa de `raster-opacity`.
 */

/** Opciones de {@link createMaplibreFrames}. */
export interface MaplibreFramesOptions {
  /** Id de la capa: prefijo de las fuentes y capas de los huecos. */
  id: string
  frames: ResolvedFrame[]
  /** Fotogramas cargados a cada lado del que se ve. */
  preload: number
  /** Opacidad de la capa, de 0 a 1. */
  opacity: number
  /** El resto del `paint` de cada capa (los ajustes de `LayerStyle.raster`). */
  paint: RasterLayerSpecification['paint']
  /** Plantilla de teselas de un fotograma de teselas o de WMS. */
  tileUrl: (frame: ResolvedFrame) => string
  attribution?: string
  minZoom?: number
  maxZoom?: number
}

/** Los fotogramas de una capa ya creados. */
export interface MaplibreFramesHandle {
  controller: FrameController
  /** Ids de las capas `raster` de los huecos, de abajo arriba. */
  layerIds: string[]
  /** Cambia la opacidad de la capa (la del hueco que se ve). */
  setOpacity: (opacity: number) => void
  /** Quita las capas y las fuentes de los huecos. */
  remove: () => void
}

/** Tamaño de las teselas de los fotogramas, como en las capas de teselas. */
const TILE_SIZE = 256

/**
 * Crea las fuentes y capas de los huecos, transparentes hasta el primer
 * `controller.show`.
 *
 * @param map - El mapa, con el estilo cargado.
 * @param options - Id, fotogramas, precarga, opacidad, `paint` y zooms.
 * @returns El controlador, los ids de las capas y cómo cambiar la opacidad o quitarlas.
 */
export function createMaplibreFrames(
  map: MapLibreMap,
  options: MaplibreFramesOptions,
): MaplibreFramesHandle {
  const first = options.frames[0]
  if (!first) throw new Error('La capa de fotogramas no tiene ningún fotograma.')
  let layerOpacity = options.opacity
  const shown = new Map<number, number>()
  const sourceIds: string[] = []
  const layerIds: string[] = []

  function setSlotOpacity(slot: number, opacity: number, fade: number): void {
    const layerId = layerIds[slot]
    if (!layerId || !map.getLayer(layerId)) return
    map.setPaintProperty(layerId, 'raster-opacity-transition', { duration: fade, delay: 0 })
    map.setPaintProperty(layerId, 'raster-opacity', opacity * layerOpacity)
  }

  function load(slot: number, frame: ResolvedFrame): void {
    const source = map.getSource(sourceIds[slot] ?? '')
    if (!source) return
    if (frame.kind === 'image') {
      ;(source as ImageSource).updateImage({ url: frame.url, coordinates: corners(frame.bbox) })
      return
    }
    ;(source as RasterTileSource).setTiles([options.tileUrl(frame)])
  }

  const controller = createFrameController(options.frames, options.preload, {
    load,
    setOpacity: (slot, opacity, fade) => {
      shown.set(slot, opacity)
      setSlotOpacity(slot, opacity, fade)
    },
  })
  for (let slot = 0; slot < controller.slotCount; slot++) {
    const sourceId = `${options.id}-frame-${slot}`
    const layerId = `${sourceId}-raster`
    // La atribución, una sola vez: si no, saldría repetida por cada hueco.
    map.addSource(sourceId, sourceOf(first, options, slot === 0 ? options.attribution : undefined))
    map.addLayer({
      id: layerId,
      type: 'raster',
      source: sourceId,
      paint: { ...options.paint, 'raster-opacity': 0, 'raster-fade-duration': 0 },
    })
    sourceIds.push(sourceId)
    layerIds.push(layerId)
  }

  return {
    controller,
    layerIds,
    setOpacity: (opacity) => {
      layerOpacity = opacity
      shown.forEach((relative, slot) => setSlotOpacity(slot, relative, 0))
    },
    remove: () => {
      for (const layerId of layerIds) if (map.getLayer(layerId)) map.removeLayer(layerId)
      for (const sourceId of sourceIds) if (map.getSource(sourceId)) map.removeSource(sourceId)
    },
  }
}

function sourceOf(
  frame: ResolvedFrame,
  options: MaplibreFramesOptions,
  attribution: string | undefined,
): Parameters<MapLibreMap['addSource']>[1] {
  const own = attribution ? { attribution } : {}
  if (frame.kind === 'image') {
    return { type: 'image', url: frame.url, coordinates: corners(frame.bbox), ...own }
  }
  return {
    type: 'raster',
    tiles: [options.tileUrl(frame)],
    tileSize: TILE_SIZE,
    minzoom: options.minZoom ?? 0,
    maxzoom: options.maxZoom ?? 19,
    ...own,
  }
}

/** Esquinas de una imagen de MapLibre (desde el noroeste, en el sentido de las agujas). */
function corners([west, south, east, north]: [number, number, number, number]): [
  [number, number],
  [number, number],
  [number, number],
  [number, number],
] {
  return [
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ]
}
