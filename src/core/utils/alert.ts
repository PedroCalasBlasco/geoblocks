import type { AlertLevel } from '@/core/types/theme'

/** Niveles de aviso de menor a mayor gravedad. */
export const ALERT_LEVELS: readonly AlertLevel[] = ['normal', 'amarillo', 'naranja', 'rojo']

/**
 * El valor es un nivel de aviso (`'normal'`, `'amarillo'`, `'naranja'` o `'rojo'`).
 *
 * @param value - Cualquier valor.
 * @returns `true` si es uno de los niveles.
 */
export function isAlertLevel(value: unknown): value is AlertLevel {
  return typeof value === 'string' && (ALERT_LEVELS as readonly string[]).includes(value)
}
