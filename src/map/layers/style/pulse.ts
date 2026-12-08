import type { ColorValue, PointPulseStyle } from '@/map/types/style'

/**
 * Resolución del pulso animado de los puntos: los valores por defecto y las
 * comprobaciones, comunes a los dos motores.
 */

/** Valores por defecto del pulso. */
export const POINT_PULSE_DEFAULTS = {
  radius: 12,
  period: 1.5,
} as const

/** El pulso de un punto, con todo resuelto. */
export interface ResolvedPointPulse {
  color: ColorValue
  /** Píxeles que crece el disco más allá del borde del símbolo. */
  radius: number
  /** Segundos de cada pulso. */
  period: number
}

/**
 * Resuelve el pulso de un punto.
 *
 * @param pulse - `PointStyle.pulse`.
 * @param pointColor - El color del punto, ya resuelto: el del disco por defecto.
 * @param color - Cómo resolver los colores (tokens del tema incluidos).
 * @returns El pulso, o `null` si no tiene.
 * @throws Si el radio o el periodo no son mayores que cero.
 */
export function resolvePointPulse(
  pulse: PointPulseStyle | boolean | undefined,
  pointColor: ColorValue,
  color: (value: ColorValue) => ColorValue,
): ResolvedPointPulse | null {
  if (!pulse) return null
  const own = pulse === true ? {} : pulse
  const radius = own.radius ?? POINT_PULSE_DEFAULTS.radius
  if (!(radius > 0 && Number.isFinite(radius))) {
    throw new Error('El radio del pulso (`pulse.radius`) tiene que ser mayor que 0.')
  }
  const period = own.period ?? POINT_PULSE_DEFAULTS.period
  if (!(period > 0 && Number.isFinite(period))) {
    throw new Error('El periodo del pulso (`pulse.period`) tiene que ser mayor que 0.')
  }
  return { color: own.color ? color(own.color) : pointColor, radius, period }
}
