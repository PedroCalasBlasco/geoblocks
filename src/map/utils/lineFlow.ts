import type { NumberValue } from '@/map/types/style'
import { isStyleInterpolate, isStyleMatch, isStyleSteps } from './styleExpressions'

/**
 * Cuentas del flujo animado de las líneas (`LineStyle.flow`), comunes a los
 * dos motores para que avancen igual:
 *
 * - El patrón (trazo + hueco) avanza a saltos: `FLOW_PHASE_STEPS` posiciones
 *   por patrón. MapLibre cambia `line-dasharray` en cada salto, y con saltos
 *   pequeños el movimiento se ve continuo.
 * - La velocidad según los datos se reparte en como mucho `FLOW_SPEED_LEVELS`
 *   niveles: `line-dasharray` admite una expresión por elemento, pero no puede
 *   construir el patrón desplazado, así que cada nivel lleva el suyo ya hecho.
 */

/** Posiciones del patrón en cada vuelta. */
export const FLOW_PHASE_STEPS = 16
/** Niveles de velocidad, como mucho, cuando depende de los datos. */
export const FLOW_SPEED_LEVELS = 8

/** Patrón desplazado: siempre cuatro valores (trazo, hueco, trazo, hueco), en múltiplos del grosor. */
export type FlowDashArray = [number, number, number, number]

/**
 * El patrón `[trazo, hueco]` desplazado hacia delante una fracción de su
 * largo, con el mismo periodo: así una línea discontinua estática parece
 * avanzar al cambiar de fracción.
 *
 * @param dash - Largo del trazo y del hueco.
 * @param fraction - Desplazamiento, de 0 a 1 del periodo.
 * @returns Cuatro valores que suman el periodo.
 */
export function shiftedDash([dash, gap]: [number, number], fraction: number): FlowDashArray {
  const period = dash + gap
  const offset = (((fraction % 1) + 1) % 1) * period
  // Desplazamiento dentro del hueco: primero lo que queda de hueco, después el trazo entero.
  if (offset <= gap) return [0, offset, dash, gap - offset]
  // Si no, el principio es el final de un trazo partido en dos.
  const tail = offset - gap
  return [tail, gap, dash - tail, 0]
}

/**
 * El `stroke-dashoffset` que desplaza el patrón `[trazo, hueco]` lo mismo que
 * {@link shiftedDash}: avanzar el patrón una fracción es empezar a leerlo
 * desde lo que le falta para dar la vuelta. Así Leaflet solo cambia un
 * atributo, sin tocar `stroke-dasharray`.
 *
 * @param period - Largo del patrón (trazo + hueco).
 * @param step - Posición del patrón (`flowPhaseStep`).
 * @returns El desplazamiento, de `0` a menos de `period`.
 */
export function flowDashOffset(period: number, step: number): number {
  const steps =
    (((FLOW_PHASE_STEPS - step) % FLOW_PHASE_STEPS) + FLOW_PHASE_STEPS) % FLOW_PHASE_STEPS
  return (steps / FLOW_PHASE_STEPS) * period
}

/**
 * La posición del patrón (de `0` a `FLOW_PHASE_STEPS - 1`) en un instante.
 *
 * @param time - Segundos de animación.
 * @param speed - Patrones por segundo.
 * @param isReverse - Si avanza hacia el primer vértice.
 * @returns La posición.
 */
export function flowPhaseStep(time: number, speed: number, isReverse = false): number {
  const turns = time * speed
  const step = Math.floor((turns - Math.floor(turns)) * FLOW_PHASE_STEPS) % FLOW_PHASE_STEPS
  return isReverse ? (FLOW_PHASE_STEPS - step) % FLOW_PHASE_STEPS : step
}

/**
 * Los niveles de velocidad de un valor: el propio valor si es fijo; las
 * salidas de un `match` o un `steps`; y, en una rampa, niveles repartidos
 * entre su mínimo y su máximo. Como mucho {@link FLOW_SPEED_LEVELS}.
 *
 * @param value - La velocidad del estilo (sin zoom).
 * @returns Los niveles, de menor a mayor y sin repetir.
 */
export function flowSpeedLevels(value: NumberValue): number[] {
  const outputs = speedOutputs(value)
  const distinct = [...new Set(outputs)].sort((a, b) => a - b)
  if (distinct.length <= FLOW_SPEED_LEVELS && !isStyleInterpolate(value)) return distinct
  return spread(distinct[0] ?? 0, distinct[distinct.length - 1] ?? 0)
}

/**
 * El nivel más cercano a una velocidad.
 *
 * @param levels - Los niveles, de menor a mayor.
 * @param speed - La velocidad de un elemento.
 * @returns El índice del nivel.
 */
export function nearestSpeedLevel(levels: readonly number[], speed: number): number {
  let best = 0
  levels.forEach((level, index) => {
    // `<=`: en el punto medio exacto gana el de arriba, como en el `step` de MapLibre.
    if (Math.abs(level - speed) <= Math.abs((levels[best] ?? 0) - speed)) best = index
  })
  return best
}

/**
 * Los umbrales entre niveles (el punto medio entre cada dos), para elegir el
 * nivel de un elemento con un `step`: el mismo reparto que {@link nearestSpeedLevel}.
 *
 * @param levels - Los niveles, de menor a mayor.
 * @returns Un umbral menos que niveles.
 */
export function speedLevelThresholds(levels: readonly number[]): number[] {
  return levels.slice(1).map((level, index) => ((levels[index] ?? level) + level) / 2)
}

function speedOutputs(value: NumberValue): number[] {
  if (typeof value === 'number') return [value]
  if (isStyleMatch(value)) return [...Object.values(value.match), value.default]
  if (isStyleSteps(value)) return [value.default, ...value.steps.map(([, output]) => output)]
  if (isStyleInterpolate(value)) return value.interpolate.map(([, output]) => output)
  return []
}

function spread(min: number, max: number): number[] {
  if (min === max) return [min]
  return Array.from(
    { length: FLOW_SPEED_LEVELS },
    (_, index) => min + ((max - min) * index) / (FLOW_SPEED_LEVELS - 1),
  )
}
