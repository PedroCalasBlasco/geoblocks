import type { CanvasSource, MapLibreMap } from 'maplibre-gl'
import type { AnimationClock } from '@/map/utils/animationClock'
import type { ParticleView } from '@/map/utils/particles'
import { fromMercator, toMercator } from '@/map/utils/vectorField'
import type { FieldPainter } from './fieldPainter'
import type { ResolvedLayerAnimation } from './style/resolve'

/**
 * El canvas de una capa `'vectorfield'` (partículas o crestas) en MapLibre: el canvas común es
 * una fuente `canvas` que pinta una capa `raster`. Así va en su sitio entre
 * las demás capas, la recorta `maplibreClip` y sale en las exportaciones sin
 * nada propio. El canvas cubre el rectángulo de Mercator de la vista (el que
 * envuelve sus cuatro esquinas, también con el mapa girado o inclinado) y se
 * recoloca al acabar cada movimiento; mientras dura, MapLibre lo estira con el
 * mapa.
 *
 * MapLibre solo sube el canvas a la GPU mientras la fuente «reproduce», y
 * entonces repinta el mapa en cada fotograma del navegador. Para ir al ritmo
 * del reloj, cada fotograma pintado se sube con `play()` + `pause()` (que
 * sube en el acto); tras recolocarlo, la fuente reproduce hasta el siguiente
 * repintado, porque hasta entonces no tiene dónde subirlo.
 */

/** Píxeles del mundo entero con zoom 0 en MapLibre (teselas de 512). */
const WORLD_SIZE = 512
/**
 * Lado más largo del canvas, en veces el lado más largo del mapa: con el mapa
 * muy inclinado la vista abarca medio mundo, y no hace falta tanto detalle.
 */
const MAX_CANVAS_SCALE = 2

/** Opciones de {@link createMaplibreVectorField}. */
export interface MaplibreVectorFieldOptions {
  /** Id de la fuente `canvas` y prefijo de su capa. */
  sourceId: string
  /** Id de la capa `raster` que la pinta. */
  layerId: string
  /** Crea el pintor del efecto (partículas o crestas) sobre el canvas de la capa. */
  createPainter: (canvas: HTMLCanvasElement) => FieldPainter
  /** El control de animación de la capa. */
  animation: () => ResolvedLayerAnimation
  /** El reloj del mapa; sin él, las partículas se quedan en su versión quieta. */
  clock?: AnimationClock
  /** Opacidad de la capa, de 0 a 1. */
  opacity: number
  /** Atribución de los datos. */
  attribution?: string
}

/** Las partículas de una capa ya creadas. */
export interface MaplibreVectorFieldHandle {
  /** Vuelve a leer las partículas (tema) y repinta. */
  restyle: () => void
  /** Repinta la versión quieta si nadie va a pedir otro fotograma (p. ej. tras cambiar de instante). */
  refresh: () => void
  /** Cambia la opacidad de la capa `raster`, de 0 a 1. */
  setOpacity: (opacity: number) => void
  /** Quita la capa y la fuente, deja de moverlas y suelta los listeners del mapa. */
  remove: () => void
}

/** Lo que cubre el canvas y las esquinas de la fuente (`[lng, lat]`, desde el noroeste). */
export interface MaplibreParticleView {
  view: ParticleView
  coordinates: [[number, number], [number, number], [number, number], [number, number]]
}

/**
 * El rectángulo de Mercator que envuelve la vista del mapa y el tamaño del
 * canvas que lo cubre, a la escala del mapa (con un tope).
 *
 * @param map - El mapa.
 * @returns La vista de las partículas y las esquinas de la fuente.
 */
export function maplibreParticleView(map: MapLibreMap): MaplibreParticleView {
  const bounds = map.getBounds()
  const start = toMercator(bounds.getWest(), bounds.getNorth())
  const end = toMercator(bounds.getEast(), bounds.getSouth())
  const worldSize = WORLD_SIZE * 2 ** map.getZoom()
  const container = map.getContainer()
  const maxSide = MAX_CANVAS_SCALE * Math.max(container.clientWidth, container.clientHeight, 1)
  const width = (end.x - start.x) * worldSize
  const height = (end.y - start.y) * worldSize
  const scale = Math.min(1, maxSide / Math.max(width, height, 1))
  const [west, north] = fromMercator(start)
  const [east, south] = fromMercator(end)
  return {
    view: {
      x0: start.x,
      y0: start.y,
      x1: end.x,
      y1: end.y,
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
    },
    coordinates: [
      [west, north],
      [east, north],
      [east, south],
      [west, south],
    ],
  }
}

/**
 * Crea las partículas de una capa: la fuente `canvas` y la capa `raster`.
 *
 * @param map - El mapa, con el estilo ya cargado.
 * @param options - Ids, campo, estilo, reloj y opacidad.
 * @returns Cómo repintarlas y quitarlas.
 */
export function createMaplibreVectorField(
  map: MapLibreMap,
  options: MaplibreVectorFieldOptions,
): MaplibreVectorFieldHandle {
  const canvas = document.createElement('canvas')
  const painter = options.createPainter(canvas)
  const initial = maplibreParticleView(map)
  painter.setView(initial.view)
  map.addSource(options.sourceId, {
    type: 'canvas',
    canvas,
    coordinates: initial.coordinates,
    animate: false,
  })
  // La especificación de una fuente `canvas` no tiene `attribution`, pero el control de
  // atribución la lee de cada fuente: se pone en la fuente ya creada.
  const created = source()
  if (created && options.attribution) {
    ;(created as { attribution?: string }).attribution = options.attribution
  }
  map.addLayer({
    id: options.layerId,
    type: 'raster',
    source: options.sourceId,
    paint: { 'raster-opacity': options.opacity, 'raster-fade-duration': 0 },
  })
  let isWaitingForRender = false
  paintStillIfNeeded()
  map.on('moveend', handleMoveEnd)
  const unsubscribe = options.clock?.subscribe({
    frame: (frame) => {
      if (painter.frame(frame)) upload()
    },
  })

  function source(): CanvasSource | undefined {
    return map.getSource<CanvasSource>(options.sourceId)
  }

  /** Sube el canvas ya, si la fuente tiene dónde (ver el comentario del módulo). */
  function upload(): void {
    if (isWaitingForRender) return
    const canvasSource = source()
    canvasSource?.play()
    canvasSource?.pause()
  }

  /** Reproduce hasta el siguiente repintado: tras recolocarla, la fuente aún no tiene dónde subirlo. */
  function uploadOnNextRender(): void {
    const canvasSource = source()
    if (!canvasSource) return
    canvasSource.play()
    if (isWaitingForRender) return
    isWaitingForRender = true
    map.once('render', () => {
      isWaitingForRender = false
      source()?.pause()
    })
  }

  function isStill(): boolean {
    return !options.clock || options.clock.isStill() || options.animation().isPaused
  }

  function paintStillIfNeeded(): void {
    if (isStill()) painter.frame({ time: 0, isStill: true })
    uploadOnNextRender()
  }

  function handleMoveEnd(): void {
    const next = maplibreParticleView(map)
    painter.setView(next.view)
    source()?.setCoordinates(next.coordinates)
    paintStillIfNeeded()
  }

  return {
    restyle: () => {
      painter.restyle()
      paintStillIfNeeded()
    },
    refresh: paintStillIfNeeded,
    setOpacity: (opacity) => {
      if (map.getLayer(options.layerId)) {
        map.setPaintProperty(options.layerId, 'raster-opacity', opacity)
      }
    },
    remove: () => {
      map.off('moveend', handleMoveEnd)
      unsubscribe?.()
      if (map.getLayer(options.layerId)) map.removeLayer(options.layerId)
      if (map.getSource(options.sourceId)) map.removeSource(options.sourceId)
    },
  }
}
