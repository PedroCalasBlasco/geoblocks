import { computed, inject, provide, type ComputedRef, type InjectionKey } from 'vue'
import type { TableColumn } from '@/table/types/table'
import { columnExtents, type ColumnExtent } from '@/table/utils/richCells'

/** Extensiones de las columnas que escalan con sus datos, por `id`. */
type ColumnExtents = Record<string, ColumnExtent>

const EXTENTS_KEY: InjectionKey<ComputedRef<ColumnExtents>> = Symbol('gb-table-column-extents')

/**
 * Calcula el mínimo y el máximo de las columnas de barra y de sparkline con
 * escala común (sobre todas las filas, también las no pintadas al
 * virtualizar) y se lo da a sus celdas. Uso interno de `GBTable`.
 *
 * @param rows - Las filas de la tabla.
 * @param columns - Las columnas.
 */
export function provideColumnExtents<Row extends object>(
  rows: () => readonly Row[],
  columns: () => readonly TableColumn<Row>[],
): void {
  provide(
    EXTENTS_KEY,
    computed(() => columnExtents(rows(), columns())),
  )
}

/**
 * La extensión de una columna, para escalar su barra o su sparkline. Uso
 * interno de `GBTableCell`.
 *
 * @param columnId - El `id` de la columna.
 * @returns La extensión, o `undefined` fuera de una tabla o sin valores.
 */
export function useColumnExtent(columnId: () => string): ComputedRef<ColumnExtent | undefined> {
  const extents = inject(EXTENTS_KEY, undefined)
  return computed(() => extents?.value[columnId()])
}
