<template>
  <thead class="gb-table-head">
    <tr :aria-rowindex="props.rowIndex">
      <th
        v-if="props.selectionMode === 'multiple'"
        scope="col"
        class="gb-table-head__select"
        :class="cellClasses(props.layouts?.select, 'gb-table-head__select')"
        :style="cellStyle(props.layouts?.select)"
      >
        <GBCheckbox
          :model-value="props.allState === 'all'"
          :indeterminate="props.allState === 'some'"
          :disabled="!props.hasRows"
          @update:model-value="emit('toggle-all')"
        >
          <span class="gb-table-head__sr-only">{{ t('table.selectAll') }}</span>
        </GBCheckbox>
      </th>
      <GBTableHeaderCell
        v-for="(column, index) in props.columns"
        :key="column.id"
        :column="column"
        :layout="props.layouts?.columns[index]"
        :resizable="column.resizable ?? props.resizable"
        :sort="props.sort"
        @sort="emit('sort', $event)"
        @resize="emit('resize', column.id, $event)"
      />
    </tr>
  </thead>
</template>

<script setup lang="ts" generic="Row extends object">
import GBCheckbox from '@/forms/components/GBCheckbox.vue'
import GBTableHeaderCell from './GBTableHeaderCell.vue'
import { useLocale } from '@/core/composables/useLocale'
import type { TableHeadEmits, TableHeadProps } from '@/table/types/TableHeadProps'
import { cellClasses, cellStyle } from '@/table/utils/columns'

/**
 * Cabecera de `GBTable`: la casilla de "seleccionar todas" (en selección
 * múltiple) y la cabecera de cada columna. Pieza interna de la tabla; no se exporta.
 *
 * @example
 * ```vue
 * <GBTableHead :columns="columnas" :sort="orden" selection-mode="none" all-state="none" has-rows />
 * ```
 */
const props = defineProps<TableHeadProps<Row>>()
const emit = defineEmits<TableHeadEmits>()

const { t } = useLocale()
</script>

<style scoped lang="scss">
.gb-table-head {
  /* La casilla de "todas", igual que las demás cabeceras (`GBTableHeaderCell`). */
  &__select {
    position: sticky;
    top: 0;
    z-index: 1;
    width: 1%;
    height: var(--gb-table-row-height, 44px);
    padding: 0 0 0 var(--gb-space-4, 16px);
    border-bottom: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));
    background: var(--gb-color-surface-muted, light-dark(#f1f5f9, #334155));

    /* La casilla es inline-flex y se apoyaría en la línea base: en flex queda centrada. */
    & :deep(.gb-checkbox__row) {
      display: flex;
    }

    &--pinned {
      z-index: 2;
    }
  }

  &__sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
