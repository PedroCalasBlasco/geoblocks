<template>
  <tr
    class="gb-table__row"
    :class="{
      'gb-table__row--selected': props.selected,
      'gb-table__row--clickable': props.clickable,
    }"
    :aria-selected="props.selectionMode === 'none' ? undefined : props.selected"
    :aria-rowindex="props.rowIndex"
    @click="emit('click')"
    @mouseenter="emit('hover')"
  >
    <td
      v-if="props.selectionMode === 'multiple'"
      class="gb-table__select"
      :class="cellClasses(props.layouts?.select, 'gb-table__cell')"
      :style="cellStyle(props.layouts?.select)"
      @click.stop
    >
      <GBCheckbox :model-value="props.selected" @update:model-value="emit('toggle')">
        <span class="gb-table__sr-only">{{ t('table.selectRow', { row: label }) }}</span>
      </GBCheckbox>
    </td>
    <td
      v-for="(column, index) in props.columns"
      :key="column.id"
      :class="[
        `gb-table__cell--${columnAlign(column)}`,
        ...cellClasses(props.layouts?.columns[index], 'gb-table__cell'),
      ]"
      :style="cellStyle(props.layouts?.columns[index])"
    >
      <slot :name="`cell-${column.id}`" v-bind="cellSlotProps(props.row, column, locale)">
        <!-- El texto, en línea: un componente por celda encarece las tablas largas. -->
        <GBTableCell v-if="isRichCell(column)" :row="props.row" :column="column" />
        <template v-else>{{
          formatCell(cellValue(props.row, column), column.format, locale)
        }}</template>
      </slot>
    </td>
  </tr>
</template>

<script setup lang="ts" generic="Row extends object">
import { computed } from 'vue'
import GBCheckbox from '@/forms/components/GBCheckbox.vue'
import GBTableCell from './GBTableCell.vue'
import { useLocale } from '@/core/composables/useLocale'
import type { TableCellSlotProps } from '@/table/types/TableProps'
import type { TableRowEmits, TableRowProps } from '@/table/types/TableRowProps'
import { cellSlotProps, cellValue, columnAlign, formatCell } from '@/table/utils/cells'
import { cellClasses, cellStyle } from '@/table/utils/columns'
import { isRichCell } from '@/table/utils/richCells'

/**
 * Una fila del cuerpo de `GBTable`: su casilla (en selección múltiple) y sus
 * celdas formateadas, o el slot `#cell-<id>` de cada columna. Pieza interna
 * de la tabla; no se exporta.
 *
 * @example
 * ```vue
 * <GBTableRow :row="fila" :columns="columnas" selection-mode="none" :selected="false" :clickable="false" />
 * ```
 */
const props = defineProps<TableRowProps<Row>>()
const emit = defineEmits<TableRowEmits>()

defineSlots<{
  /** Celda a medida de la columna `<id>`. */
  [key: `cell-${string}`]: ((props: TableCellSlotProps<Row>) => unknown) | undefined
}>()

const locale = useLocale()
const { t } = locale

/** Nombre de la fila para su casilla: el texto de su primera columna. */
const label = computed(() => {
  const first = props.columns[0]
  return first ? formatCell(cellValue(props.row, first), first.format, locale) : ''
})
</script>

<style scoped lang="scss">
.gb-table__row {
  & td {
    height: var(--gb-table-row-height, 44px);
    /* Fondo propio: una celda fija tapa las que pasan por debajo al hacer scroll. */
    background: var(--gb-color-surface, light-dark(#ffffff, #1e293b));
    padding: 0 var(--gb-space-4, 16px);
    border-bottom: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));

    &:focus-visible {
      outline: none;
      box-shadow: inset var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }

  &:last-child td {
    border-bottom: none;
  }

  &:hover td {
    background: var(--gb-color-surface-muted, light-dark(#f1f5f9, #334155));
  }

  &--clickable {
    cursor: pointer;
  }

  /* Opaco (mezclado con la superficie): las celdas fijas tapan lo que pasa por debajo. */
  &--selected td {
    background: color-mix(
      in srgb,
      var(--gb-color-primary, #2563eb) 14%,
      var(--gb-color-surface, light-dark(#ffffff, #1e293b))
    );
  }
}

.gb-table__cell--pinned {
  position: sticky;
  z-index: 1;
}
.gb-table__cell--pin-edge-start {
  border-inline-end: 1px solid transparent;
}
.gb-table__cell--pin-edge-end {
  border-inline-start: 1px solid transparent;
}
:global(.gb-table--scrolled-start) .gb-table__cell--pin-edge-start,
:global(.gb-table--more-end) .gb-table__cell--pin-edge-end {
  border-inline-color: var(--gb-color-border, light-dark(#cbd5e1, #475569));
}
.gb-table__cell--exact {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gb-table__cell--start {
  text-align: start;
}
.gb-table__cell--center {
  text-align: center;
}
.gb-table__cell--end {
  text-align: end;
}

.gb-table__select {
  width: 1%;
  padding-inline-end: 0;

  /* La casilla es inline-flex y se apoyaría en la línea base: en flex queda centrada en la fila. */
  & :deep(.gb-checkbox__row) {
    display: flex;
  }
}

.gb-table__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
