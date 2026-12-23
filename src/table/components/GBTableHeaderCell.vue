<template>
  <th
    scope="col"
    class="gb-table-header-cell"
    :class="`gb-table-header-cell--${align}`"
    :style="{ width: columnWidth(props.column.width) }"
    :aria-sort="ariaSort"
  >
    <button
      v-if="props.column.sortable"
      type="button"
      class="gb-table-header-cell__sort"
      @click="emit('sort', props.column.id)"
    >
      <span>{{ props.column.label }}</span>
      <GBIcon
        class="gb-table-header-cell__arrow"
        :class="direction && `gb-table-header-cell__arrow--${direction}`"
        :icon="ICONS.arrowDown"
        :size="16"
      />
    </button>
    <template v-else>{{ props.column.label }}</template>
  </th>
</template>

<script setup lang="ts" generic="Row extends object">
import { computed } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import type { TableHeaderCellEmits, TableHeaderCellProps } from '@/table/types/TableHeaderCellProps'
import { columnAlign, columnWidth } from '@/table/utils/cells'
import { ICONS } from '@/core/icons/icons'

/**
 * Cabecera de una columna de `GBTable`: su texto y, si es ordenable, un
 * botón que pide el orden siguiente, con una flecha del sentido actual y
 * `aria-sort`. Pieza interna de la tabla; no se exporta.
 *
 * @example
 * ```vue
 * <GBTableHeaderCell :column="columna" :sort="orden" @sort="ordenar" />
 * ```
 */
const props = defineProps<TableHeaderCellProps<Row>>()
const emit = defineEmits<TableHeaderCellEmits>()

const align = computed(() => columnAlign(props.column))
const direction = computed(() =>
  props.sort?.column === props.column.id ? props.sort.direction : undefined,
)
const ariaSort = computed(() => {
  if (!props.column.sortable) return undefined
  if (direction.value === 'asc') return 'ascending'
  return direction.value === 'desc' ? 'descending' : 'none'
})
</script>

<style scoped lang="scss">
.gb-table-header-cell {
  position: sticky;
  top: 0;
  z-index: 1;
  height: var(--gb-table-row-height, 44px);
  padding: 0 var(--gb-space-4, 16px);
  border-bottom: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));
  background: var(--gb-color-surface-muted, light-dark(#f1f5f9, #334155));
  font-weight: var(--gb-font-weight-semibold, 600);
  white-space: nowrap;

  &--start {
    text-align: start;
  }
  &--center {
    text-align: center;
  }
  &--end {
    text-align: end;
  }

  &__sort {
    display: inline-flex;
    align-items: center;
    gap: var(--gb-space-1, 4px);
    padding: 0;
    border: none;
    border-radius: var(--gb-radius-sm, 4px);
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }

  /* Sin orden, la flecha solo se insinúa al pasar por encima. */
  &__arrow {
    opacity: 0;
    transition: transform 0.15s ease;
  }
  &__sort:hover &__arrow,
  &__sort:focus-visible &__arrow {
    opacity: 0.5;
  }
  &__arrow--asc,
  &__arrow--desc,
  &__sort:hover &__arrow--asc,
  &__sort:hover &__arrow--desc {
    opacity: 1;
  }
  &__arrow--asc {
    transform: rotate(180deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .gb-table-header-cell__arrow {
    transition: none;
  }
}
</style>
