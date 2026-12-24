<template>
  <th
    scope="col"
    class="gb-table-header-cell"
    :class="[`gb-table-header-cell--${align}`, ...cellClasses(props.layout, BLOCK)]"
    :style="style"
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
    <GBTableColumnResizer
      v-if="props.resizable"
      :label="props.column.label"
      :width="props.layout?.size ?? 0"
      :min-width="props.column.minWidth ?? MIN_WIDTH"
      @resize="emit('resize', $event)"
    />
  </th>
</template>

<script setup lang="ts" generic="Row extends object">
import { computed } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import GBTableColumnResizer from './GBTableColumnResizer.vue'
import type { TableHeaderCellEmits, TableHeaderCellProps } from '@/table/types/TableHeaderCellProps'
import { columnAlign, columnWidth } from '@/table/utils/cells'
import { cellClasses, cellStyle } from '@/table/utils/columns'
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
/** Bloque BEM de la celda, para las clases de colocación. */
const BLOCK = 'gb-table-header-cell'
/** Ancho mínimo de una columna al redimensionar, si no dice otro. */
const MIN_WIDTH = 64

const props = defineProps<TableHeaderCellProps<Row>>()
const emit = defineEmits<TableHeaderCellEmits>()

const align = computed(() => columnAlign(props.column))
const style = computed(() =>
  props.layout ? cellStyle(props.layout) : { width: columnWidth(props.column.width) },
)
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

  &--pinned {
    z-index: 2;
  }
  /* Borde de las fijas: transparente hasta que pasa algo por debajo (así no mueve nada). */
  &--pin-edge-start {
    border-inline-end: 1px solid transparent;
  }
  &--pin-edge-end {
    border-inline-start: 1px solid transparent;
  }
  &--exact {
    overflow: hidden;
    text-overflow: ellipsis;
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

:global(.gb-table--scrolled-start) .gb-table-header-cell--pin-edge-start,
:global(.gb-table--more-end) .gb-table-header-cell--pin-edge-end {
  border-inline-color: var(--gb-color-border, light-dark(#cbd5e1, #475569));
}

@media (prefers-reduced-motion: reduce) {
  .gb-table-header-cell__arrow {
    transition: none;
  }
}
</style>
