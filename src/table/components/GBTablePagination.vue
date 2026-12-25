<template>
  <nav
    class="gb-table-pagination"
    :class="`gb-table-pagination--${resolvedTheme}`"
    :aria-label="t('table.pagination')"
  >
    <div v-if="sizeOptions.length" class="gb-table-pagination__size">
      <span class="gb-table-pagination__size-label" aria-hidden="true">
        {{ t('table.pageSize') }}
      </span>
      <GBSelect
        class="gb-table-pagination__size-select"
        :model-value="props.pageSize"
        :options="sizeOptions"
        :label="t('table.pageSize')"
        hide-label
        size="sm"
        :disabled="props.disabled"
        :theme="resolvedTheme"
        @update:model-value="handleSizeChange"
      />
    </div>

    <p class="gb-table-pagination__range" role="status">
      {{ rangeText }}
      <span class="gb-table-pagination__sr-only">({{ pageText }})</span>
    </p>

    <div class="gb-table-pagination__buttons">
      <GBIconButton
        v-for="button in buttons"
        :key="button.id"
        :icon="button.icon"
        :label="button.label"
        size="sm"
        variant="ghost"
        :disabled="props.disabled || button.page === currentPage"
        :theme="resolvedTheme"
        @click="goTo(button.page)"
      />
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ICONS } from '@/core/icons/icons'
import GBIconButton from '@/forms/components/GBIconButton.vue'
import GBSelect from '@/forms/components/GBSelect.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import type { SelectOption, SelectValue } from '@/forms/types/common'
import type { TablePaginationEmits, TablePaginationProps } from '@/table/types/TablePaginationProps'
import { clampPage, pageCount, pageRange } from '@/table/utils/paginate'

/**
 * Paginación de una tabla: el rango de filas que se ve ("1–50 de 12.500",
 * anunciado al cambiar), primera, anterior, siguiente y última página, y
 * cuántas filas por página.
 *
 * Es controlada: no guarda la página ni corta las filas; emite
 * `update:page` y `update:pageSize`. En el cliente, `useTableState` hace el
 * resto; con datos en un servidor, el proyecto pide la página que toque.
 *
 * @example
 * ```vue
 * <GBTablePagination v-model:page="page" v-model:page-size="pageSize" :total="total" />
 * ```
 */

interface PageButton {
  id: string
  icon: string
  label: string
  page: number
}

const props = withDefaults(defineProps<TablePaginationProps>(), {
  pageSizes: () => [25, 50, 100],
  disabled: false,
  theme: undefined,
})

const emit = defineEmits<TablePaginationEmits>()

const { t, formatNumber } = useLocale()
const resolvedTheme = useResolvedTheme(() => props.theme)

const size = computed(() => props.pageSize ?? 0)
const pages = computed(() => pageCount(props.total, size.value))
const currentPage = computed(() => clampPage(props.page, props.total, size.value))
const rangeText = computed(() => {
  const { start, end } = pageRange(currentPage.value, size.value, props.total)
  return t('table.range', {
    start: formatNumber(start),
    end: formatNumber(end),
    total: formatNumber(props.total),
  })
})
const pageText = computed(() =>
  t('table.pageOf', {
    page: formatNumber(currentPage.value),
    pages: formatNumber(pages.value),
  }),
)
const buttons = computed<PageButton[]>(() => [
  { id: 'first', icon: ICONS.pageFirst, label: t('table.firstPage'), page: 1 },
  {
    id: 'previous',
    icon: ICONS.chevronLeft,
    label: t('table.previousPage'),
    page: Math.max(1, currentPage.value - 1),
  },
  {
    id: 'next',
    icon: ICONS.chevronRight,
    label: t('table.nextPage'),
    page: Math.min(pages.value, currentPage.value + 1),
  },
  { id: 'last', icon: ICONS.pageLast, label: t('table.lastPage'), page: pages.value },
])
const sizeOptions = computed<SelectOption[]>(() => {
  if (props.pageSize === null || !props.pageSizes.length) return []
  // El tamaño actual, aunque no esté entre las opciones, para que el selector lo muestre.
  const sizes = [...new Set([...props.pageSizes, props.pageSize])].sort((a, b) => a - b)
  return sizes.map((value) => ({ value, label: formatNumber(value) }))
})

function goTo(page: number): void {
  if (page !== props.page) emit('update:page', page)
}

function handleSizeChange(value: SelectValue | SelectValue[] | null): void {
  const next = Number(value)
  if (Number.isFinite(next) && next > 0 && next !== props.pageSize) emit('update:pageSize', next)
}
</script>

<style scoped lang="scss">
.gb-table-pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--gb-space-2, 8px) var(--gb-space-4, 16px);
  color: var(--gb-color-text, light-dark(#0f172a, #f1f5f9));
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-sm, 0.875rem);

  &--dark {
    color-scheme: dark;
  }
  &--light {
    color-scheme: light;
  }

  &__size {
    display: flex;
    align-items: center;
    gap: var(--gb-space-2, 8px);
  }

  &__size-label {
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
    white-space: nowrap;
  }

  &__size-select {
    min-width: 5.5rem;
  }

  &__range {
    margin: 0;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  &__buttons {
    display: flex;
    gap: var(--gb-space-1, 4px);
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
