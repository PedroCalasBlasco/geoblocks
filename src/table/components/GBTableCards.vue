<template>
  <div class="gb-table-cards">
    <div v-if="hasCheckboxes || sortOptions.length" class="gb-table-cards__bar">
      <GBCheckbox
        v-if="hasCheckboxes"
        :model-value="props.allState === 'all'"
        :indeterminate="props.allState === 'some'"
        :disabled="props.rows.length === 0"
        :label="t('table.selectAll')"
        @update:model-value="emit('toggle-all')"
      />
      <div v-if="sortOptions.length" class="gb-table-cards__sort">
        <span class="gb-table-cards__sort-label" aria-hidden="true">{{ t('table.sortBy') }}</span>
        <GBSelect
          class="gb-table-cards__sort-select"
          :model-value="sortKey(props.sort)"
          :options="sortOptions"
          :label="t('table.sortBy')"
          hide-label
          size="sm"
          :theme="props.theme"
          @update:model-value="handleSortChange"
        />
      </div>
    </div>
    <ul class="gb-table-cards__list" :aria-label="props.label" @mouseleave="emit('hover', null)">
      <li
        v-for="row in props.rows"
        :key="props.rowKey(row)"
        class="gb-table-cards__card"
        :class="{
          'gb-table-cards__card--selected': isSelected(row),
          'gb-table-cards__card--clickable': props.clickable,
        }"
        @click="handleCardClick(row)"
        @mouseenter="emit('hover', row)"
      >
        <div class="gb-table-cards__head">
          <GBCheckbox
            v-if="hasCheckboxes"
            :model-value="isSelected(row)"
            @click.stop
            @update:model-value="emit('toggle', row)"
          >
            <span class="gb-table-cards__sr-only">
              {{ t('table.selectRow', { row: titleText(row) }) }}
            </span>
          </GBCheckbox>
          <component
            :is="props.clickable ? 'button' : 'span'"
            :type="props.clickable ? 'button' : undefined"
            class="gb-table-cards__title"
            :aria-pressed="props.selectionMode === 'single' ? isSelected(row) : undefined"
            @click.stop="handleCardClick(row)"
          >
            <slot
              v-if="layout.title"
              :name="`cell-${layout.title.id}`"
              v-bind="cellSlotProps(row, layout.title, locale)"
            >
              <GBTableCell v-if="isRichCell(layout.title)" :row="row" :column="layout.title" />
              <template v-else>{{ titleText(row) }}</template>
            </slot>
          </component>
        </div>
        <dl v-if="layout.fields.length" class="gb-table-cards__fields">
          <div v-for="column in layout.fields" :key="column.id" class="gb-table-cards__field">
            <dt class="gb-table-cards__label">{{ column.label }}</dt>
            <dd class="gb-table-cards__value">
              <slot :name="`cell-${column.id}`" v-bind="cellSlotProps(row, column, locale)">
                <GBTableCell v-if="isRichCell(column)" :row="row" :column="column" />
                <template v-else>{{
                  formatCell(cellValue(row, column), column.format, locale)
                }}</template>
              </slot>
            </dd>
          </div>
        </dl>
        <div v-if="layout.actions.length" class="gb-table-cards__actions">
          <template v-for="column in layout.actions" :key="column.id">
            <slot :name="`cell-${column.id}`" v-bind="cellSlotProps(row, column, locale)">
              <GBTableCell :row="row" :column="column" />
            </slot>
          </template>
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts" generic="Row extends object">
import { computed } from 'vue'
import GBCheckbox from '@/forms/components/GBCheckbox.vue'
import GBSelect from '@/forms/components/GBSelect.vue'
import GBTableCell from './GBTableCell.vue'
import { useLocale } from '@/core/composables/useLocale'
import type { SelectOption, SelectValue } from '@/forms/types/common'
import type { TableCardsEmits, TableCardsProps } from '@/table/types/TableCardsProps'
import type { TableCellSlotProps } from '@/table/types/TableProps'
import { UNSORTED_KEY, cardLayout, sortFromKey, sortKey } from '@/table/utils/cards'
import { cellSlotProps, cellValue, formatCell } from '@/table/utils/cells'
import { isRichCell } from '@/table/utils/richCells'

/**
 * Las filas de `GBTable` como tarjetas, para contenedores estrechos: la
 * primera columna es el título y el resto, pares etiqueta–valor en el orden
 * de su `priority`, con las acciones al pie. Encima, la casilla de "todas" (en selección múltiple) y
 * un selector de orden, porque no hay cabecera que pulsar. Con selección
 * simple o filas pulsables, el título es un botón y la tarjeta entera se
 * puede pulsar. Pieza interna de la tabla; no se exporta.
 *
 * @example
 * ```vue
 * <GBTableCards :rows="filas" :columns="columnas" :row-key="(f) => f.id" :selected-keys="new Set()"
 *   selection-mode="none" all-state="none" :clickable="false" :sort="null" theme="light" />
 * ```
 */
const props = defineProps<TableCardsProps<Row>>()
const emit = defineEmits<TableCardsEmits<Row>>()

defineSlots<{
  /** Valor a medida de la columna `<id>`. */
  [key: `cell-${string}`]: ((props: TableCellSlotProps<Row>) => unknown) | undefined
}>()

const locale = useLocale()
const { t } = locale

const layout = computed(() => cardLayout(props.columns))
const hasCheckboxes = computed(() => props.selectionMode === 'multiple')
/** "Sin ordenar" y cada columna ordenable en los dos sentidos; nada si no hay ninguna. */
const sortOptions = computed<SelectOption[]>(() => {
  const sortable = props.columns.filter((column) => column.sortable)
  if (sortable.length === 0) return []
  return [
    { value: UNSORTED_KEY, label: t('table.unsorted') },
    ...sortable.flatMap((column) => [
      sortOption(column.id, column.label, 'asc'),
      sortOption(column.id, column.label, 'desc'),
    ]),
  ]
})

function isSelected(row: Row): boolean {
  return props.selectedKeys.has(props.rowKey(row))
}
function titleText(row: Row): string {
  const title = layout.value.title
  return title ? formatCell(cellValue(row, title), title.format, locale) : ''
}
function sortOption(column: string, label: string, direction: 'asc' | 'desc'): SelectOption {
  const key = direction === 'asc' ? 'table.sortAscending' : 'table.sortDescending'
  return { value: sortKey({ column, direction }), label: t(key, { column: label }) }
}

function handleCardClick(row: Row): void {
  if (props.clickable) emit('click', row)
}
function handleSortChange(value: SelectValue | SelectValue[] | null): void {
  emit('sort', typeof value === 'string' ? sortFromKey(value) : null)
}
</script>

<style scoped lang="scss">
.gb-table-cards {
  &__bar {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--gb-space-2, 8px) var(--gb-space-4, 16px);
    padding: var(--gb-space-2, 8px) var(--gb-space-4, 16px);
    border-bottom: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));
    background: var(--gb-color-surface-muted, light-dark(#f1f5f9, #334155));
  }

  &__sort {
    display: flex;
    align-items: center;
    gap: var(--gb-space-2, 8px);
    margin-inline-start: auto;
  }

  &__sort-label {
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
    white-space: nowrap;
  }

  &__sort-select {
    min-width: 10rem;
  }

  &__list {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__card {
    position: relative;
    padding: var(--gb-space-3, 12px) var(--gb-space-4, 16px);
    border-bottom: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));

    &:last-child {
      border-bottom: none;
    }

    &:hover {
      background: var(--gb-color-surface-muted, light-dark(#f1f5f9, #334155));
    }

    &--clickable {
      cursor: pointer;
    }

    &--selected,
    &--selected:hover {
      background: color-mix(
        in srgb,
        var(--gb-color-primary, #2563eb) 14%,
        var(--gb-color-surface, light-dark(#ffffff, #1e293b))
      );
    }
  }

  &__head {
    display: flex;
    align-items: center;
    gap: var(--gb-space-2, 8px);
  }

  &__title {
    min-width: 0;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: var(--gb-font-weight-semibold, 600);
    text-align: start;
    overflow-wrap: anywhere;

    &:is(button) {
      cursor: pointer;
    }

    &:focus-visible {
      outline: none;
      border-radius: var(--gb-radius-sm, 4px);
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }

  &__fields {
    display: grid;
    grid-template-columns: minmax(6rem, max-content) 1fr;
    gap: var(--gb-space-1, 4px) var(--gb-space-4, 16px);
    margin: var(--gb-space-2, 8px) 0 0;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--gb-space-2, 8px);
    margin-block-start: var(--gb-space-2, 8px);
  }

  /* Cada par es una fila de la rejilla: la etiqueta y el valor quedan alineados entre campos. */
  &__field {
    display: contents;
  }

  &__label {
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
  }

  &__value {
    margin: 0;
    overflow-wrap: anywhere;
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
