import type { TableRowKey, TableSelectionMode } from '@/table/types/table'

/**
 * Selección tras pulsar una fila: en `'single'` queda solo ella (o ninguna,
 * si ya lo estaba); en `'multiple'` se añade o se quita; en `'none'` no cambia.
 *
 * @param selection - Las claves seleccionadas.
 * @param key - La clave de la fila pulsada.
 * @param mode - El modo de selección de la tabla.
 * @returns Un array nuevo con la selección.
 */
export function toggleRowSelection(
  selection: readonly TableRowKey[],
  key: TableRowKey,
  mode: TableSelectionMode,
): TableRowKey[] {
  if (mode === 'none') return [...selection]
  const isSelected = selection.includes(key)
  if (mode === 'single') return isSelected ? [] : [key]
  return isSelected ? selection.filter((selected) => selected !== key) : [...selection, key]
}

/**
 * Selección tras pulsar "seleccionar todas": si ya lo están todas las
 * visibles, se quitan; si no, se añaden las que falten. Las seleccionadas
 * que no están a la vista (otra página, un filtro) se conservan.
 *
 * @param selection - Las claves seleccionadas.
 * @param visibleKeys - Las claves de las filas a la vista.
 * @returns Un array nuevo con la selección.
 */
export function toggleAllSelection(
  selection: readonly TableRowKey[],
  visibleKeys: readonly TableRowKey[],
): TableRowKey[] {
  // Con conjuntos: con miles de filas, `includes` en cada una sería cuadrático.
  if (selectionState(selection, visibleKeys) === 'all') {
    const visible = new Set(visibleKeys)
    return selection.filter((key) => !visible.has(key))
  }
  const selected = new Set(selection)
  return [...selection, ...visibleKeys.filter((key) => !selected.has(key))]
}

/** Cuántas filas visibles están seleccionadas, para la casilla de la cabecera. */
export type SelectionState = 'none' | 'some' | 'all'

/**
 * Estado de la casilla "seleccionar todas": ninguna, algunas (guion) o todas.
 *
 * @param selection - Las claves seleccionadas.
 * @param visibleKeys - Las claves de las filas a la vista.
 * @returns `'none'`, `'some'` o `'all'` (sin filas, `'none'`).
 */
export function selectionState(
  selection: readonly TableRowKey[],
  visibleKeys: readonly TableRowKey[],
): SelectionState {
  const selected = new Set(selection)
  const count = visibleKeys.filter((key) => selected.has(key)).length
  if (count === 0) return 'none'
  return count === visibleKeys.length ? 'all' : 'some'
}
