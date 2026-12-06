import type { ScreenRect } from '@/map/types/map'
import type { SwipeOrientation } from '@/map/types/SwipeProps'

/**
 * Lógica pura de `GBMapSwipe`: los rectángulos de cada lado de la barra y
 * cómo se mueve con el puntero y el teclado.
 */

/** Paso de las flechas. */
export const SWIPE_STEP = 0.05
/** Paso de RePág y AvPág. */
export const SWIPE_PAGE_STEP = 0.25

/** Tamaño del mapa en píxeles. */
export interface SwipeSize {
  width: number
  height: number
}

/** La parte del mapa de cada lado de la barra. */
export interface SwipeRects {
  /** Izquierda (o arriba, en horizontal). */
  left: ScreenRect
  /** Derecha (o abajo, en horizontal). */
  right: ScreenRect
}

/**
 * Deja una posición entre 0 y 1 (un valor no numérico cuenta como 0,5).
 *
 * @param value - La posición.
 * @returns La posición, entre 0 y 1.
 */
export function clampPosition(value: number): number {
  if (Number.isNaN(value)) return 0.5
  return Math.min(1, Math.max(0, value))
}

/**
 * Los rectángulos de cada lado de la barra, en píxeles del mapa.
 *
 * @param size - Tamaño del mapa.
 * @param position - Posición de la barra (0 a 1).
 * @param orientation - Hacia dónde corre la barra.
 * @returns El rectángulo de cada lado.
 */
export function swipeRects(
  size: SwipeSize,
  position: number,
  orientation: SwipeOrientation,
): SwipeRects {
  const { width, height } = size
  const ratio = clampPosition(position)
  if (orientation === 'horizontal') {
    const y = height * ratio
    return {
      left: { x: 0, y: 0, width, height: y },
      right: { x: 0, y, width, height: height - y },
    }
  }
  const x = width * ratio
  return {
    left: { x: 0, y: 0, width: x, height },
    right: { x, y: 0, width: width - x, height },
  }
}

/**
 * La posición de la barra bajo el puntero.
 *
 * @param box - Caja del mapa en la página (`getBoundingClientRect()`).
 * @param point - El puntero (`clientX`, `clientY`).
 * @param orientation - Hacia dónde corre la barra.
 * @returns La posición, entre 0 y 1.
 */
export function positionFromPointer(
  box: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  point: { clientX: number; clientY: number },
  orientation: SwipeOrientation,
): number {
  if (orientation === 'horizontal') {
    return box.height > 0 ? clampPosition((point.clientY - box.top) / box.height) : 0.5
  }
  return box.width > 0 ? clampPosition((point.clientX - box.left) / box.width) : 0.5
}

/**
 * La posición tras pulsar una tecla, o `null` si la tecla no mueve la barra.
 * Izquierda y derecha mueven la barra hacia su lado. Arriba y abajo, en
 * horizontal, también; en vertical, como en cualquier `slider`, arriba suma
 * y abajo resta. Inicio y Fin la llevan a 0 y a 1.
 *
 * @param key - `KeyboardEvent.key`.
 * @param position - La posición actual.
 * @param orientation - Hacia dónde corre la barra.
 * @returns La nueva posición, o `null`.
 */
export function positionFromKey(
  key: string,
  position: number,
  orientation: SwipeOrientation,
): number | null {
  const up = orientation === 'horizontal' ? -SWIPE_STEP : SWIPE_STEP
  const steps: Record<string, number> = {
    ArrowLeft: -SWIPE_STEP,
    ArrowRight: SWIPE_STEP,
    ArrowUp: up,
    ArrowDown: -up,
    PageUp: -SWIPE_PAGE_STEP,
    PageDown: SWIPE_PAGE_STEP,
  }
  if (key === 'Home') return 0
  if (key === 'End') return 1
  const step = steps[key]
  if (step === undefined) return null
  // Redondeo a centésimas: sumar 0,05 muchas veces deja restos como 0,30000000000000004.
  return clampPosition(Math.round((position + step) * 100) / 100)
}
