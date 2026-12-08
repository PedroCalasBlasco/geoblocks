import type * as L from 'leaflet'
import { TILE_CROSS_ORIGIN } from '@/map/adapters/capture'
import { createFrameController, type FrameController, type ResolvedFrame } from './frames'

/**
 * Los fotogramas de una capa `'frames'` en Leaflet: una capa de Leaflet por
 * hueco, todas en el pane de la capa (así el recorte, los ajustes de
 * `raster` y la exportación funcionan como en cualquier capa ráster). Cada
 * hueco cambia de fotograma con `setUrl`, `setParams({ time })` o `setUrl` +
 * `setBounds`, sin crear capas nuevas. El fundido es una transición CSS de la
 * opacidad del elemento de cada hueco.
 */

/** Opciones de {@link createLeafletFrames}. */
export interface LeafletFramesOptions {
  /** El pane de la capa (su id). */
  pane: string
  frames: ResolvedFrame[]
  /** Fotogramas cargados a cada lado del que se ve. */
  preload: number
  /** Opacidad de la capa, de 0 a 1. */
  opacity: number
  attribution?: string
  minZoom?: number
  maxZoom?: number
}

/** Los fotogramas de una capa ya creados. */
export interface LeafletFramesHandle {
  controller: FrameController
  /** Las capas de Leaflet de los huecos (el `instance` del evento de carga). */
  slots: L.Layer[]
  /** Cambia la opacidad de la capa (la del hueco que se ve). */
  setOpacity: (opacity: number) => void
  /** Quita las capas de los huecos. */
  remove: () => void
}

/** Lo que Leaflet sabe hacer con un hueco, sea del tipo que sea. */
interface Slot {
  layer: L.Layer
  load: (frame: ResolvedFrame) => void
  setOpacity: (opacity: number) => void
  element: () => HTMLElement | undefined
}

/**
 * Crea los huecos de una capa en su pane, vacíos y transparentes hasta el
 * primer `controller.show`.
 *
 * @param Leaflet - El espacio de nombres de Leaflet.
 * @param map - El mapa.
 * @param options - Pane, fotogramas, precarga, opacidad y zooms.
 * @returns El controlador, las capas de los huecos y cómo cambiar la opacidad o quitarlas.
 */
export function createLeafletFrames(
  Leaflet: typeof L,
  map: L.Map,
  options: LeafletFramesOptions,
): LeafletFramesHandle {
  const first = options.frames[0]
  if (!first) throw new Error('La capa de fotogramas no tiene ningún fotograma.')
  let layerOpacity = options.opacity
  const shown = new Map<number, number>()
  const slots: Slot[] = []
  const controller = createFrameController(options.frames, options.preload, {
    load: (index, frame) => slots[index]?.load(frame),
    setOpacity: (index, opacity, fade) => {
      const slot = slots[index]
      if (!slot) return
      const element = slot.element()
      if (element) element.style.transition = fade > 0 ? `opacity ${fade}ms linear` : ''
      shown.set(index, opacity)
      slot.setOpacity(opacity * layerOpacity)
    },
  })
  for (let index = 0; index < controller.slotCount; index++) {
    // La atribución, una sola vez: si no, saldría repetida por cada hueco.
    const slot = createSlot(Leaflet, first, options, index === 0 ? options.attribution : undefined)
    slot.layer.addTo(map)
    slots.push(slot)
  }

  return {
    controller,
    slots: slots.map(({ layer }) => layer),
    setOpacity: (opacity) => {
      layerOpacity = opacity
      shown.forEach((relative, index) => slots[index]?.setOpacity(relative * layerOpacity))
    },
    remove: () => slots.forEach(({ layer }) => layer.remove()),
  }
}

function createSlot(
  Leaflet: typeof L,
  first: ResolvedFrame,
  options: LeafletFramesOptions,
  attribution: string | undefined,
): Slot {
  const common = {
    pane: options.pane,
    opacity: 0,
    crossOrigin: TILE_CROSS_ORIGIN,
    attribution,
  } as const
  if (first.kind === 'image') {
    const overlay = Leaflet.imageOverlay(first.url, imageBounds(first.bbox), common)
    return {
      layer: overlay,
      load: (frame) => {
        if (frame.kind !== 'image') return
        overlay.setUrl(frame.url).setBounds(Leaflet.latLngBounds(imageBounds(frame.bbox)))
      },
      setOpacity: (opacity) => overlay.setOpacity(opacity),
      element: () => overlay.getElement(),
    }
  }
  const zooms = { minZoom: options.minZoom ?? 0, maxZoom: options.maxZoom ?? 19 }
  if (first.kind === 'wms') {
    const { wms } = first
    const tiles = Leaflet.tileLayer.wms(wms.url, {
      ...common,
      ...zooms,
      layers: wms.layers,
      format: wms.format ?? 'image/png',
      transparent: wms.transparent ?? true,
      version: wms.version ?? '1.3.0',
      styles: wms.style ?? '',
      time: first.time,
      ...(wms.sldBody ? { sld_body: wms.sldBody } : {}),
    } as L.WMSOptions)
    return {
      layer: tiles,
      load: (frame) => tiles.setParams({ time: frame.time } as unknown as L.WMSParams),
      setOpacity: (opacity) => tiles.setOpacity(opacity),
      element: () => tiles.getContainer() ?? undefined,
    }
  }
  const tiles = Leaflet.tileLayer(first.url, { ...common, ...zooms })
  return {
    layer: tiles,
    load: (frame) => {
      if (frame.kind === 'tiles') tiles.setUrl(frame.url)
    },
    setOpacity: (opacity) => tiles.setOpacity(opacity),
    element: () => tiles.getContainer() ?? undefined,
  }
}

/** Esquinas `[[sur, oeste], [norte, este]]` de un `bbox` `[oeste, sur, este, norte]`. */
function imageBounds([west, south, east, north]: [
  number,
  number,
  number,
  number,
]): L.LatLngBoundsLiteral {
  return [
    [south, west],
    [north, east],
  ]
}
