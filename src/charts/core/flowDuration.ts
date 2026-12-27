import { percentile } from './seasonal'
import type { HydroPoint } from '@/charts/types/HydrographProps'

/** Punto de una curva de caudales clasificados: `[% del tiempo en que se supera, caudal]`. */
export type FlowDurationPoint = [exceedance: number, flow: number]

const MAX_EXCEEDANCE = 100
/** Paso de la curva en su tramo central, en % del tiempo. */
const CENTRAL_STEP = 1
/**
 * Pasos más finos en los extremos: ahí la curva cambia deprisa (las avenidas
 * en el 0–1 %, el estiaje en el 99–100 %) y un paso de 1 % la aplanaría.
 */
const EXTREME_STEPS = [0, 0.1, 0.2, 0.5] as const

/** Los % del tiempo en que se calcula la curva, de 0 a 100. */
export const EXCEEDANCE_STEPS: readonly number[] = buildSteps()

/**
 * Caudal que se supera durante un `exceedance` % del tiempo (Qₚ): Q10 es un
 * caudal alto, que solo se supera el 10 % del tiempo; Q50, la mediana; Q90,
 * un caudal de estiaje. Es el percentil `100 − p` de los valores, con
 * interpolación lineal (tipo 7). Los valores nulos no cuentan.
 *
 * @param values - Serie de caudales (o los valores sueltos), en cualquier orden.
 * @param exceedance - % del tiempo, de 0 a 100.
 * @returns El caudal, o `null` si no hay valores.
 *
 * @example
 * ```ts
 * flowQuantile(caudalesDiarios, 90) // Q90: el caudal que se supera el 90 % de los días
 * ```
 */
export function flowQuantile(
  values: readonly HydroPoint[] | readonly (number | null)[],
  exceedance: number,
): number | null {
  const sorted = sortedFlows(values)
  return sorted.length ? percentile(sorted, MAX_EXCEEDANCE - exceedance) : null
}

/**
 * Curva de caudales clasificados: para cada % del tiempo (de 0 a 100, más
 * fino en los extremos), el caudal que se supera durante ese tiempo. Cada
 * valor pesa lo mismo, así que la serie debería ser regular (p. ej. la
 * media diaria); los nulos no cuentan.
 *
 * @param values - Serie de caudales (o los valores sueltos), en cualquier orden.
 * @returns Los puntos `[% del tiempo, caudal]`, de 0 a 100; vacía sin valores.
 *
 * @example
 * ```ts
 * flowDurationCurve([[d1, 12], [d2, 3], [d3, 7]]) // [[0, 12], [0.1, 11.99], ... [100, 3]]
 * ```
 */
export function flowDurationCurve(
  values: readonly HydroPoint[] | readonly (number | null)[],
): FlowDurationPoint[] {
  const sorted = sortedFlows(values)
  if (!sorted.length) return []
  return EXCEEDANCE_STEPS.map((p) => [p, percentile(sorted, MAX_EXCEEDANCE - p)])
}

/** Los caudales válidos, de menor a mayor. */
function sortedFlows(values: readonly HydroPoint[] | readonly (number | null)[]): number[] {
  return values
    .map((value) => (Array.isArray(value) ? value[1] : value))
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
    .sort((a, b) => a - b)
}

function buildSteps(): number[] {
  const central: number[] = []
  for (let p = CENTRAL_STEP; p < MAX_EXCEEDANCE; p += CENTRAL_STEP) central.push(p)
  const high = EXTREME_STEPS.map((p) => MAX_EXCEEDANCE - p).reverse()
  return [...EXTREME_STEPS, ...central, ...high]
}
