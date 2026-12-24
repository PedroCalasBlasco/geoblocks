<template>
  {{ formatCell(cellValue(props.row, props.column), props.column.format, locale) }}
</template>

<script setup lang="ts" generic="Row extends object">
import { useLocale } from '@/core/composables/useLocale'
import type { TableCellProps } from '@/table/types/TableCellProps'
import { cellValue, formatCell } from '@/table/utils/cells'

/**
 * Contenido de una celda de `GBTable` cuando el proyecto no trae el slot
 * `#cell-<id>`: el valor con el formato de su columna. Lo comparten las
 * filas y las tarjetas. Pieza interna de la tabla; no se exporta.
 *
 * @example
 * ```vue
 * <GBTableCell :row="fila" :column="columna" />
 * ```
 */
const props = defineProps<TableCellProps<Row>>()

const locale = useLocale()
</script>
