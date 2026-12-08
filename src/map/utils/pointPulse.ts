/**
 * Cuentas del pulso animado de los puntos (`PointStyle.pulse`), comunes a los
 * dos motores para que latan igual: un disco que sale del borde del símbolo,
 * crece `radius` píxeles y se desvanece a la vez. La fase del pulso es la de
 * `animationPhase.ts`.
 */

/** Opacidad del disco al salir del símbolo (con la del punto); al final del pulso, 0. */
export const PULSE_MAX_OPACITY = 0.5

/** Cómo se ve el disco en una fase del pulso. */
export interface PulseShape {
  /** Píxeles que sobresale del borde del símbolo. */
  growth: number
  /** Factor de la opacidad del punto. */
  fade: number
}

/**
 * El disco en una fase: crece de forma lineal y se desvanece a la vez.
 *
 * @param phase - Fase del pulso (`cyclePhase`).
 * @param radius - Píxeles que crece a lo largo del pulso.
 * @returns Lo que sobresale y el factor de su opacidad.
 */
export function pulseShape(phase: number, radius: number): PulseShape {
  return { growth: phase * radius, fade: PULSE_MAX_OPACITY * (1 - phase) }
}
