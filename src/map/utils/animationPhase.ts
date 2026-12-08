import type { AnimationFrame } from './animationClock'

/**
 * Fase de los efectos que se repiten en ciclo (el pulso de los puntos y el
 * oleaje de las líneas), común a los dos motores para que vayan a la par.
 *
 * El ciclo avanza a saltos (`CYCLE_PHASE_STEPS` por vuelta): MapLibre repinta
 * el mapa entero con cada cambio de `paint`, y con saltos pequeños el
 * movimiento se ve continuo.
 */

/** Posiciones de cada vuelta. */
export const CYCLE_PHASE_STEPS = 24
/**
 * Fase de la versión quieta (movimiento reducido, pausa, exportación): a
 * media vuelta, que sigue señalando el efecto sin moverse.
 */
export const CYCLE_STILL_PHASE = 0.5

/**
 * La fase del ciclo (de `0` a menos de `1`, a saltos) en un instante.
 *
 * @param time - Segundos de animación.
 * @param period - Segundos de cada vuelta.
 * @param speed - Multiplicador de la velocidad (`LayerStyle.animation.speed`).
 * @returns La fase.
 */
export function cyclePhase(time: number, period: number, speed = 1): number {
  const turns = (time * speed) / period
  const step = Math.floor((turns - Math.floor(turns)) * CYCLE_PHASE_STEPS) % CYCLE_PHASE_STEPS
  return step / CYCLE_PHASE_STEPS
}

/**
 * La fase que toca en un fotograma: la quieta si el reloj está parado
 * (`isStill`), si la capa está en pausa o si su velocidad es 0.
 *
 * @param frame - Instante y si va quieto.
 * @param period - Segundos de cada vuelta.
 * @param speed - `LayerStyle.animation.speed`, o 0 en pausa.
 * @returns La fase.
 */
export function cycleFramePhase(frame: AnimationFrame, period: number, speed: number): number {
  if (frame.isStill || speed === 0) return CYCLE_STILL_PHASE
  return cyclePhase(frame.time, period, speed)
}
