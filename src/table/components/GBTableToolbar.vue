<template>
  <div
    class="gb-table-toolbar"
    :class="`gb-table-toolbar--${resolvedTheme}`"
    role="group"
    :aria-label="t('table.toolbar')"
  >
    <GBInput
      v-if="props.searchable"
      class="gb-table-toolbar__search"
      type="search"
      :model-value="props.search"
      :label="t('table.search')"
      hide-label
      :placeholder="t('table.search')"
      :prefix-icon="ICONS.magnify"
      clearable
      size="sm"
      :disabled="props.disabled"
      :theme="resolvedTheme"
      @update:model-value="emit('update:search', String($event ?? ''))"
    />

    <GBSelect
      v-for="filter in filterControls"
      :key="filter.id"
      class="gb-table-toolbar__filter"
      multiple
      :model-value="filter.selected"
      :options="filter.options"
      :label="t('table.filterBy', { column: filter.label })"
      hide-label
      :placeholder="filter.label"
      :max-chips="MAX_CHIPS"
      size="sm"
      :disabled="props.disabled"
      :theme="resolvedTheme"
      @update:model-value="handleFilterChange(filter.id, $event)"
    />

    <div class="gb-table-toolbar__end">
      <span v-if="props.total !== undefined" class="gb-table-toolbar__count" role="status">
        {{ t('table.rowCount', { count: props.total }) }}
      </span>
      <GBButton
        v-if="hasActiveFilters"
        variant="ghost"
        size="sm"
        :icon="ICONS.close"
        :disabled="props.disabled"
        :theme="resolvedTheme"
        @click="handleClear"
      >
        {{ t('table.clearFilters') }}
      </GBButton>
      <GBMenu
        v-if="hasColumnToggle"
        :items="columnItems"
        :label="t('table.columns')"
        :icon="ICONS.viewColumn"
        icon-only
        :badge="props.hiddenColumns.length || undefined"
        :active="props.hiddenColumns.length > 0"
        size="sm"
        align="end"
        :disabled="props.disabled"
        :theme="resolvedTheme"
        @select="handleColumnToggle($event.id)"
      />
      <GBButton
        v-if="props.exportable"
        variant="secondary"
        size="sm"
        :icon="ICONS.download"
        :disabled="props.disabled"
        :theme="resolvedTheme"
        @click="emit('export')"
      >
        {{ t('table.export') }}
      </GBButton>
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts" generic="Row extends object">
import { computed } from 'vue'
import { ICONS } from '@/core/icons/icons'
import GBButton from '@/forms/components/GBButton.vue'
import GBInput from '@/forms/components/GBInput.vue'
import GBMenu from '@/forms/components/GBMenu.vue'
import GBSelect from '@/forms/components/GBSelect.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import type { SelectOption, SelectValue } from '@/forms/types/common'
import type { MenuCheckboxItem } from '@/forms/types/MenuProps'
import type { TableFilters } from '@/table/types/table'
import type { TableToolbarEmits, TableToolbarProps } from '@/table/types/TableToolbarProps'

/**
 * Barra de herramientas de una tabla: búsqueda, un filtro de selección
 * múltiple por cada columna con `filter: 'select'`, recuento de filas
 * (anunciado al cambiar), quitar filtros, menú de columnas visibles y
 * exportar. Los controles ocupan varias líneas en pantallas estrechas.
 *
 * Es controlada: no filtra ni guarda nada; emite `update:search`,
 * `update:filters`, `update:hiddenColumns` y `export`. En el cliente,
 * `useTableState` hace el resto; con datos en un servidor, el proyecto pide
 * las filas que toquen.
 *
 * @example
 * ```vue
 * <GBTableToolbar
 *   v-model:search="search"
 *   v-model:filters="filters"
 *   v-model:hidden-columns="hiddenColumns"
 *   :columns="columns"
 *   :filter-options="filterOptions"
 *   :total="total"
 *   exportable
 *   @export="downloadCsv(toCsv(), 'estaciones')"
 * />
 * ```
 */

interface FilterControl {
  id: string
  label: string
  selected: string[]
  options: SelectOption[]
}

/** Chips visibles en cada filtro: más se resumen en "+N" para que la barra no crezca. */
const MAX_CHIPS = 2

const props = withDefaults(defineProps<TableToolbarProps<Row>>(), {
  search: '',
  filters: () => ({}),
  filterOptions: () => ({}),
  hiddenColumns: () => [],
  total: undefined,
  searchable: true,
  columnToggle: true,
  exportable: false,
  disabled: false,
  theme: undefined,
})

const emit = defineEmits<TableToolbarEmits>()

defineSlots<{
  /** Acciones propias del proyecto, al final de la barra. */
  actions?: () => unknown
}>()

const { t } = useLocale()
const resolvedTheme = useResolvedTheme(() => props.theme)

const hiddenSet = computed(() => new Set(props.hiddenColumns))
const filterControls = computed<FilterControl[]>(() =>
  props.columns
    .filter((column) => column.filter === 'select' && !hiddenSet.value.has(column.id))
    .map((column) => filterControl(column.id, column.label))
    .filter((control) => control.options.length > 0),
)
const hasActiveFilters = computed(
  () =>
    props.search.trim() !== '' || Object.values(props.filters).some((values) => values.length > 0),
)
const hasColumnToggle = computed(() => props.columnToggle && props.columns.length > 1)
const columnItems = computed<MenuCheckboxItem[]>(() => {
  const visible = props.columns.length - props.hiddenColumns.length
  return props.columns.map((column) => {
    const checked = !hiddenSet.value.has(column.id)
    // La última columna visible no se puede ocultar: la tabla quedaría vacía.
    return {
      id: column.id,
      label: column.label,
      type: 'checkbox',
      checked,
      disabled: checked && visible <= 1,
    }
  })
})

function filterControl(id: string, label: string): FilterControl {
  const selected = [...(props.filters[id] ?? [])]
  const options: SelectOption[] = (props.filterOptions[id] ?? []).map((option) => ({
    value: option.value,
    label: option.label,
    description: t('table.rowCount', { count: option.count }),
  }))
  // Un valor elegido que ya no está entre las opciones (p. ej. tras buscar) sigue
  // saliendo, para que se vea y se pueda quitar.
  const known = new Set(options.map((option) => option.value))
  for (const value of selected) {
    if (!known.has(value)) options.push({ value, label: value })
  }
  return { id, label, selected, options }
}

function handleFilterChange(id: string, value: SelectValue | SelectValue[] | null): void {
  const values = (Array.isArray(value) ? value : value === null ? [] : [value]).map(String)
  const { [id]: _previous, ...others } = props.filters
  const next: TableFilters = values.length ? { ...others, [id]: values } : others
  emit('update:filters', next)
}

function handleClear(): void {
  if (props.search) emit('update:search', '')
  if (Object.keys(props.filters).length) emit('update:filters', {})
}

function handleColumnToggle(id: string): void {
  const hidden = hiddenSet.value.has(id)
    ? props.hiddenColumns.filter((candidate) => candidate !== id)
    : [...props.hiddenColumns, id]
  emit('update:hiddenColumns', hidden)
}
</script>

<style scoped lang="scss">
.gb-table-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--gb-space-2, 8px);
  color: var(--gb-color-text, light-dark(#0f172a, #f1f5f9));
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-sm, 0.875rem);

  &--dark {
    color-scheme: dark;
  }
  &--light {
    color-scheme: light;
  }

  &__search {
    flex: 1 1 14rem;
    max-width: 24rem;
  }

  &__filter {
    flex: 0 1 12rem;
    min-width: 9rem;
  }

  &__end {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--gb-space-2, 8px);
    margin-inline-start: auto;
  }

  &__count {
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
}
</style>
