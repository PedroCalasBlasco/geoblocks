import type { LatLng, ScreenPoint } from '@/map/types/map'
import { MINIMAP_CLICK_TOLERANCE, pointInPolygon } from '@/map/utils/minimap'
import { prefersReducedMotion } from '@/map/utils/motion'

/**
 * Puntero sobre el minimapa, común a los dos motores: arrastrar el recuadro
 * mueve el mapa principal en vivo y un clic fuera de él lo centra ahí. Cada
 * motor aporta cómo pasar de píxeles del minimapa a coordenadas y cómo
 * mover el mapa principal.
 */

/** Lo que el motor aporta al puntero. */
export interface MinimapPointerOptions {
  /** Coordenada de un píxel del minimapa. */
  toLatLng(point: ScreenPoint): LatLng
  /** Píxel del minimapa de una coordenada. */
  toPoint(latlng: LatLng): ScreenPoint
  /** Las esquinas del recuadro de la vista, en píxeles del minimapa. */
  footprint(): ScreenPoint[]
  /** Centro del mapa principal. */
  mainCenter(): LatLng
  /** Lleva el mapa principal a un centro (sin animar si se arrastra o el sistema pide reducir el movimiento). */
  moveMain(center: LatLng, isAnimated: boolean): void
  /** Al soltar el recuadro: el minimapa vuelve a centrarse en la vista. */
  onDragEnd(): void
}

/** El puntero ya conectado. */
export interface MinimapPointer {
  /** Si se está arrastrando el recuadro (el minimapa no debe recentrarse mientras). */
  isDragging(): boolean
  /** Deja de escuchar el puntero. */
  destroy(): void
}

interface PointerGesture {
  start: ScreenPoint
  /** Píxel del centro del mapa principal al empezar, si se arrastra el recuadro. */
  centerAtStart: ScreenPoint | null
  hasMoved: boolean
}

/**
 * Conecta el puntero al contenedor del minimapa.
 *
 * @param container - Contenedor del minimapa.
 * @param options - Lo que aporta el motor.
 * @returns El puntero, para saber si se arrastra y para desconectarlo.
 */
export function attachMinimapPointer(
  container: HTMLElement,
  options: MinimapPointerOptions,
): MinimapPointer {
  let gesture: PointerGesture | null = null

  function pointOf(event: PointerEvent): ScreenPoint {
    const box = container.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }

  function handlePointerDown(event: PointerEvent): void {
    if (event.button !== 0) return
    const start = pointOf(event)
    const isOnFootprint = pointInPolygon(start, options.footprint())
    gesture = {
      start,
      centerAtStart: isOnFootprint ? options.toPoint(options.mainCenter()) : null,
      hasMoved: false,
    }
    container.setPointerCapture?.(event.pointerId)
    event.preventDefault()
  }

  function handlePointerMove(event: PointerEvent): void {
    const point = pointOf(event)
    if (!gesture) {
      container.style.cursor = pointInPolygon(point, options.footprint()) ? 'grab' : 'pointer'
      return
    }
    const dx = point.x - gesture.start.x
    const dy = point.y - gesture.start.y
    if (Math.hypot(dx, dy) >= MINIMAP_CLICK_TOLERANCE) gesture.hasMoved = true
    if (!gesture.centerAtStart || !gesture.hasMoved) return
    container.style.cursor = 'grabbing'
    const { x, y } = gesture.centerAtStart
    options.moveMain(options.toLatLng({ x: x + dx, y: y + dy }), false)
  }

  function handlePointerUp(event: PointerEvent): void {
    const ended = gesture
    gesture = null
    container.releasePointerCapture?.(event.pointerId)
    if (!ended) return
    if (ended.hasMoved) {
      if (ended.centerAtStart) options.onDragEnd()
      return
    }
    options.moveMain(options.toLatLng(pointOf(event)), !prefersReducedMotion())
  }

  function handlePointerCancel(): void {
    const wasDragging = gesture?.centerAtStart && gesture.hasMoved
    gesture = null
    if (wasDragging) options.onDragEnd()
  }

  container.addEventListener('pointerdown', handlePointerDown)
  container.addEventListener('pointermove', handlePointerMove)
  container.addEventListener('pointerup', handlePointerUp)
  container.addEventListener('pointercancel', handlePointerCancel)

  return {
    isDragging: () => gesture?.centerAtStart !== null && gesture?.hasMoved === true,
    destroy: () => {
      container.removeEventListener('pointerdown', handlePointerDown)
      container.removeEventListener('pointermove', handlePointerMove)
      container.removeEventListener('pointerup', handlePointerUp)
      container.removeEventListener('pointercancel', handlePointerCancel)
      container.style.cursor = ''
    },
  }
}
