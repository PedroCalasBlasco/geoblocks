import type { StreamlinePoint } from './streamlines'

/**
 * Las ráfagas que recorren las líneas de corriente (`streamlines.flow`):
 * cada punto de una línea tiene un «tiempo de viaje» acumulado, que avanza
 * poco donde el campo es fuerte, y una ráfaga es el tramo que está justo
 * detrás de una cabeza que avanza a ritmo fijo en ese tiempo. Así va más
 * deprisa donde el campo es más fuerte sin recalcular las líneas.
 */

/** Píxeles de tiempo de viaje que avanza una ráfaga por segundo (a velocidad 1). */
export const FLOW_PIXELS_PER_SECOND = 60
/** Tiempo de viaje entre dos ráfagas de la misma línea. */
export const FLOW_PERIOD = 140
/** Largo de la estela de una ráfaga, en tiempo de viaje. */
export const FLOW_TAIL = 70
/** Opacidades distintas de la estela: cada una es un trazo por color y grosor. */
export const FLOW_ALPHA_STEPS = 8
/**
 * Fracción mínima de la velocidad máxima con que se cuenta el tiempo de
 * viaje: en las calmas, la ráfaga se frena pero no se queda parada.
 */
const MIN_SPEED_RATIO = 0.15
/** Desfase entre líneas seguidas, en vueltas: la razón áurea las reparte sin patrón. */
const GOLDEN_RATIO = 0.618034

/**
 * Tiempo de viaje acumulado en cada punto de una línea.
 *
 * @param line - Los puntos de la línea, con la velocidad en `value`.
 * @param maxSpeed - La velocidad máxima del campo.
 * @returns Un valor por punto, 0 en el primero y creciente.
 */
export function travelTimes(line: readonly StreamlinePoint[], maxSpeed: number): number[] {
  const times: number[] = []
  let travel = 0
  line.forEach((point, index) => {
    const previous = line[index - 1]
    if (previous) {
      const ratio = maxSpeed > 0 ? point.value / maxSpeed : 1
      travel +=
        Math.hypot(point.x - previous.x, point.y - previous.y) / Math.max(MIN_SPEED_RATIO, ratio)
    }
    times.push(travel)
  })
  return times
}

/**
 * Desfase de la línea `index`, para que no lleven las ráfagas a la vez.
 *
 * @param index - Posición de la línea entre las de la vista.
 * @returns Un tiempo de viaje entre 0 y {@link FLOW_PERIOD}.
 */
export function lineOffset(index: number): number {
  return ((index * GOLDEN_RATIO) % 1) * FLOW_PERIOD
}

/**
 * Opacidad de la ráfaga en un punto: 1 en la cabeza, que baja a 0 al final
 * de la estela, en {@link FLOW_ALPHA_STEPS} escalones.
 *
 * @param travel - Tiempo de viaje del punto.
 * @param head - Dónde va la cabeza de la ráfaga, en tiempo de viaje (crece con el reloj).
 * @returns De 0 (fuera de toda ráfaga) a 1.
 */
export function gustAlpha(travel: number, head: number): number {
  const behind = (((head - travel) % FLOW_PERIOD) + FLOW_PERIOD) % FLOW_PERIOD
  if (behind > FLOW_TAIL) return 0
  return Math.ceil((1 - behind / FLOW_TAIL) * FLOW_ALPHA_STEPS) / FLOW_ALPHA_STEPS
}
