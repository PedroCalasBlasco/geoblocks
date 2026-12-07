import type { ExpressionSpecification } from 'maplibre-gl'
import type { StyleValue } from '@/map/types/style'
import type { ResolvedFeatureState, ResolvedFeatureStates } from './resolve'
import { toMaplibreValue, type PaintValue } from './maplibreValues'

/**
 * Estados de los elementos en MapLibre: el seleccionado y el que está bajo el
 * puntero son `feature-state` (`selected` y `hover`) y el atenuado es una
 * constante de la capa (`isDimming`), porque afecta a todos los demás
 * elementos a la vez: al cambiar, la capa vuelve a aplicar su `paint`.
 */

/** Nombre del feature-state del elemento seleccionado. */
export const SELECTED_STATE = 'selected'
/** Nombre del feature-state del elemento bajo el puntero o señalado desde fuera. */
export const HOVER_STATE = 'hover'

/** Si el elemento está seleccionado (feature-state que pone `setSelected`). */
export const IS_SELECTED: ExpressionSpecification = [
  'boolean',
  ['feature-state', SELECTED_STATE],
  false,
]

/** Si el elemento está bajo el puntero o señalado desde fuera (feature-state que pone `setHovered`). */
export const IS_HOVERED: ExpressionSpecification = [
  'boolean',
  ['feature-state', HOVER_STATE],
  false,
]

/** Los estados de la capa y si ahora atenúa al resto (tiene un elemento seleccionado). */
export interface StateContext {
  states: ResolvedFeatureStates
  isDimming: boolean
}

/** El aspecto de un estado: `null` es el normal. */
type StateOutput = (state: ResolvedFeatureState | null) => unknown

/**
 * Un valor según el estado del elemento, con la misma prioridad que en
 * Leaflet: seleccionado, bajo el puntero y, si no, atenuado (si la capa
 * atenúa) o normal. Un estado sin aspecto (`false`) se pinta como el normal,
 * pero el seleccionado nunca se atenúa.
 *
 * @param context - Estados de la capa y si atenúa.
 * @param output - El valor en cada estado.
 */
export function byState(context: StateContext, output: StateOutput): PaintValue {
  const { states } = context
  const dimmed = context.isDimming ? states.dimmed : null
  const branches: unknown[] = []
  if (states.selected || dimmed) branches.push(IS_SELECTED, output(states.selected))
  if (states.hover) branches.push(IS_HOVERED, output(states.hover))
  const otherwise = output(dimmed)
  if (branches.length === 0 || allSame(branches, otherwise)) return otherwise as PaintValue
  return ['case', ...branches, otherwise] as ExpressionSpecification
}

/** Si todos los estados dan el mismo valor: el `case` sobra. */
function allSame(branches: unknown[], otherwise: unknown): boolean {
  const reference = JSON.stringify(otherwise)
  return branches.every((item, index) => index % 2 === 0 || JSON.stringify(item) === reference)
}

/**
 * Un valor del estilo según el estado. Con valores por zoom, el `case` va en
 * cada parada (el zoom solo puede ir en el primer nivel).
 *
 * @param value - Valor del estilo.
 * @param context - Estados de la capa y si atenúa.
 * @param output - El valor en cada estado, a partir del del estilo.
 */
export function stateValue<T extends number | string>(
  value: StyleValue<T>,
  context: StateContext,
  output: (value: PaintValue, state: ResolvedFeatureState | null) => unknown,
): PaintValue {
  return toMaplibreValue(value, (resolved) => byState(context, (state) => output(resolved, state)))
}

/** `value × factor`, sin expresión si el factor es 1. */
export function times(value: unknown, factor: number): PaintValue {
  if (factor === 1) return value as PaintValue
  return ['*', value, factor] as ExpressionSpecification
}

/** `value + amount`, sin expresión si no suma nada. */
export function plus(value: unknown, amount: number): PaintValue {
  if (amount === 0) return value as PaintValue
  return ['+', value, amount] as ExpressionSpecification
}

/** El color del brillo de un estado: el del elemento con `glow: true`, o el suyo propio. */
export function glowColor(state: ResolvedFeatureState | null, own: unknown): unknown {
  if (!state?.glow) return own
  return state.glow === true ? (state.color ?? own) : state.glow
}
