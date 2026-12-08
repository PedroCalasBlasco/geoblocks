/**
 * Cuentas del pulso animado de los puntos (`PointStyle.pulse`), comunes a los
 * dos motores para que latan igual: un disco que sale del borde del símbolo,
 * crece `radius` píxeles y se desvanece a la vez.
 *
 * El pulso avanza a saltos (`PULSE_PHASE_STEPS` por pulso): MapLibre repinta
 * el mapa entero con cada cambio de `circle-radius`, y con saltos pequeños el
 * movimiento se ve continuo.
 */

import type { AnimationFrame } from './animationClock'

/** Posiciones de cada pulso. */
export const PULSE_PHASE_STEPS = 24
/** Opacidad del disco al salir del símbolo (con la del punto); al final del pulso, 0. */
export const PULSE_MAX_OPACITY = 0.5
/**
 * Fase de la versión quieta (movimiento reducido, pausa, exportación): un
 * halo a medio crecer, que sigue señalando el punto sin moverse.
 */
export const PULSE_STILL_PHASE = 0.5

/** Cómo se ve el disco en una fase del pulso. */
export interface PulseShape {
  /** Píxeles que sobresale del borde del símbolo. */
  growth: number
  /** Factor de la opacidad del punto. */
  fade: number
}

/**
 * La fase del pulso (de `0` a menos de `1`, a saltos) en un instante.
 *
 * @param time - Segundos de animación.
 * @param period - Segundos de cada pulso.
 * @param speed - Multiplicador de la velocidad (`LayerStyle.animation.speed`).
 * @returns La fase.
 */
export function pulsePhase(time: number, period: number, speed = 1): number {
  const turns = (time * speed) / period
  const step = Math.floor((turns - Math.floor(turns)) * PULSE_PHASE_STEPS) % PULSE_PHASE_STEPS
  return step / PULSE_PHASE_STEPS
}

/**
 * La fase que toca en un fotograma: la quieta si el reloj está parado
 * (`isStill`), si la capa está en pausa o si su velocidad es 0.
 *
 * @param frame - Instante y si va quieto.
 * @param period - Segundos de cada pulso.
 * @param speed - `LayerStyle.animation.speed`, o 0 en pausa.
 * @returns La fase.
 */
export function pulseFramePhase(frame: AnimationFrame, period: number, speed: number): number {
  if (frame.isStill || speed === 0) return PULSE_STILL_PHASE
  return pulsePhase(frame.time, period, speed)
}

/**
 * El disco en una fase: crece de forma lineal y se desvanece a la vez.
 *
 * @param phase - Fase del pulso (`pulsePhase`).
 * @param radius - Píxeles que crece a lo largo del pulso.
 * @returns Lo que sobresale y el factor de su opacidad.
 */
export function pulseShape(phase: number, radius: number): PulseShape {
  return { growth: phase * radius, fade: PULSE_MAX_OPACITY * (1 - phase) }
}
