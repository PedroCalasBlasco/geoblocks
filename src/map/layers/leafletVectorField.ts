import type * as L from 'leaflet'
import type { AnimationClock } from '@/map/utils/animationClock'
import { toMercator, type VectorField } from '@/map/utils/vectorField'
import { createParticleCanvas } from './particleCanvas'
import type { ResolvedParticles } from './style/particles'
import type { ResolvedLayerAnimation } from './style/resolve'

/**
 * Las partículas de una capa `'vectorfield'` en Leaflet: un canvas del tamaño
 * del mapa dentro del pane de la capa. Al arrastrar se mueve con el pane, así
 * que las partículas siguen en su sitio; al acabar cada movimiento se vuelve a
 * colocar en la esquina de la vista y se siembra de nuevo. Mientras dura la
 * animación del zoom se oculta (`leaflet-zoom-hide`): Leaflet no escala los
 * panes propios.
 *
 * Al ir en el pane de la capa, el recorte (`leafletClip`) y la exportación
 * (`leafletCapture`, que dibuja los `<canvas>` del mapa) lo tratan como a
 * cualquier otra capa ráster.
 */

/** Eventos tras los que la vista ha cambiado y hay que recolocar el canvas. */
const VIEW_EVENTS = 'moveend resize viewreset'
/** Clase con que Leaflet oculta un elemento durante la animación del zoom. */
const ZOOM_HIDE_CLASS = 'leaflet-zoom-hide'

/** Opciones de {@link createLeafletParticles}. */
export interface LeafletParticlesOptions {
  /** El pane de la capa, donde va el canvas. */
  pane: HTMLElement
  /** El campo que siguen las partículas. */
  field: VectorField
  /** Las partículas resueltas de ahora. */
  particles: () => ResolvedParticles
  /** El control de animación de la capa. */
  animation: () => ResolvedLayerAnimation
  /** El reloj del mapa; sin él, las partículas se quedan en su versión quieta. */
  clock?: AnimationClock
  /** Opacidad de la capa, de 0 a 1. */
  opacity: number
}

/** Las partículas de una capa ya creadas. */
export interface LeafletParticlesHandle {
  /** El canvas donde se pintan (el `instance` del evento de carga). */
  canvas: HTMLCanvasElement
  /** Vuelve a leer las partículas (tema) y repinta. */
  restyle: () => void
  /** Quita el canvas, deja de moverlo y suelta los listeners del mapa. */
  remove: () => void
}

/**
 * Crea las partículas de una capa en su pane.
 *
 * @param map - El mapa.
 * @param options - El pane, el campo, el estilo, el reloj y la opacidad.
 * @returns El canvas y cómo repintarlo y quitarlo.
 */
export function createLeafletParticles(
  map: L.Map,
  options: LeafletParticlesOptions,
): LeafletParticlesHandle {
  const canvas = document.createElement('canvas')
  canvas.className = `gb-vectorfield ${ZOOM_HIDE_CLASS}`
  canvas.style.position = 'absolute'
  canvas.style.pointerEvents = 'none'
  canvas.style.opacity = String(options.opacity)
  options.pane.appendChild(canvas)
  const painter = createParticleCanvas({
    canvas,
    field: options.field,
    particles: options.particles,
    animation: options.animation,
  })

  /** Si nadie va a pedir otro fotograma: hay que pintar la versión quieta a mano. */
  function isStill(): boolean {
    return !options.clock || options.clock.isStill() || options.animation().isPaused
  }

  function paintStillIfNeeded(): void {
    if (isStill()) painter.frame({ time: 0, isStill: true })
  }

  function handleViewChange(): void {
    const size = map.getSize()
    const origin = map.containerPointToLayerPoint([0, 0])
    canvas.style.transform = `translate3d(${origin.x}px, ${origin.y}px, 0)`
    canvas.style.width = `${size.x}px`
    canvas.style.height = `${size.y}px`
    const northWest = map.containerPointToLatLng([0, 0])
    const southEast = map.containerPointToLatLng([size.x, size.y])
    const start = toMercator(northWest.lng, northWest.lat)
    const end = toMercator(southEast.lng, southEast.lat)
    painter.setView({
      x0: start.x,
      y0: start.y,
      x1: end.x,
      y1: end.y,
      width: size.x,
      height: size.y,
    })
    paintStillIfNeeded()
  }

  handleViewChange()
  map.on(VIEW_EVENTS, handleViewChange)
  const unsubscribe = options.clock?.subscribe({ frame: (frame) => painter.frame(frame) })

  return {
    canvas,
    restyle: () => {
      painter.restyle()
      paintStillIfNeeded()
    },
    remove: () => {
      map.off(VIEW_EVENTS, handleViewChange)
      unsubscribe?.()
      canvas.remove()
    },
  }
}
