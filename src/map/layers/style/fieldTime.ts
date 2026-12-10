import type { FieldTimeStyle } from '@/map/types/style'

/**
 * Resolución de `LayerStyle.time` (campos de vectores que cambian en el
 * tiempo): valores por defecto y comprobaciones, comunes a los dos motores.
 */

/** Valores por defecto del paso entre instantes. */
export const FIELD_TIME_DEFAULTS = { transition: 1500 } as const

/** El paso entre instantes de una capa, con todo resuelto. */
export interface ResolvedFieldTime {
  /** Duración de la transición, en milisegundos. */
  transition: number
}

/**
 * Resuelve el paso entre instantes de una capa `'vectorfield'`.
 *
 * @param time - `LayerStyle.time`.
 * @returns La transición, con su valor por defecto.
 * @throws Si la transición es negativa o no es un número.
 */
export function resolveFieldTime(time: FieldTimeStyle | undefined): ResolvedFieldTime {
  const transition = time?.transition ?? FIELD_TIME_DEFAULTS.transition
  if (!(transition >= 0) || !Number.isFinite(transition)) {
    throw new Error('La transición entre instantes (`time.transition`) no puede ser negativa.')
  }
  return { transition }
}
