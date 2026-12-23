<template>
  <div
    class="gb-table"
    :class="[
      `gb-table--${resolvedTheme}`,
      `gb-table--${props.density}`,
      { 'gb-table--clickable': props.clickableRows || props.selectionMode === 'single' },
    ]"
    :style="{ maxHeight: props.maxHeight }"
  >
    <table
      ref="table"
      class="gb-table__table"
      :role="isGrid ? 'grid' : undefined"
      :aria-multiselectable="props.selectionMode === 'multiple' || undefined"
      :aria-busy="props.loading || undefined"
      @keydown="grid.handleKeydown"
      @focusin="grid.handleFocusin"
    >
      <caption v-if="props.caption" class="gb-table__sr-only">
        {{
          props.caption
        }}
      </caption>
      <thead>
        <tr>
          <th v-if="hasCheckboxes" scope="col" class="gb-table__select">
            <GBCheckbox
              :model-value="allState === 'all'"
              :indeterminate="allState === 'some'"
              :disabled="props.rows.length === 0"
              @update:model-value="handleToggleAll"
            >
              <span class="gb-table__sr-only">{{ t('table.selectAll') }}</span>
            </GBCheckbox>
          </th>
          <GBTableHeaderCell
            v-for="column in props.columns"
            :key="column.id"
            :column="column"
            :sort="props.sort"
            @sort="handleSort"
          />
        </tr>
      </thead>
      <tbody @mouseleave="emit('row-hovered', null)">
        <tr v-if="status">
          <td
            :colspan="columnCount"
            class="gb-table__status"
            :class="`gb-table__status--${status}`"
          >
            <slot v-if="status === 'error'" name="error" :message="props.error ?? ''">
              {{ props.error || t('table.error') }}
            </slot>
            <slot v-else-if="status === 'loading'" name="loading">{{ t('table.loading') }}</slot>
            <slot v-else name="empty">{{ props.emptyText ?? t('table.empty') }}</slot>
          </td>
        </tr>
        <template v-else>
          <tr
            v-for="row in props.rows"
            :key="keyOf(row)"
            class="gb-table__row"
            :class="{ 'gb-table__row--selected': isSelected(row) }"
            :aria-selected="props.selectionMode === 'none' ? undefined : isSelected(row)"
            @click="handleRowClick(row)"
            @mouseenter="emit('row-hovered', row)"
          >
            <td v-if="hasCheckboxes" class="gb-table__select" @click.stop>
              <GBCheckbox :model-value="isSelected(row)" @update:model-value="toggleRow(row)">
                <span class="gb-table__sr-only">{{
                  t('table.selectRow', { row: rowLabel(row) })
                }}</span>
              </GBCheckbox>
            </td>
            <td
              v-for="column in props.columns"
              :key="column.id"
              :class="`gb-table__cell--${columnAlign(column)}`"
            >
              <slot :name="`cell-${column.id}`" v-bind="cellSlotProps(row, column)">
                {{ cellText(row, column) }}
              </slot>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
    <div class="gb-table__sr-only" aria-live="polite">{{ announcement }}</div>
  </div>
</template>

<script setup lang="ts" generic="Row extends object">
import { computed, ref, watch } from 'vue'
import GBCheckbox from '@/forms/components/GBCheckbox.vue'
import GBTableHeaderCell from './GBTableHeaderCell.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useGridNavigation, type GridActivationKey } from '@/table/composables/useGridNavigation'
import type { TableColumn, TableRowKey, TableSort } from '@/table/types/table'
import type {
  TableCellSlotProps,
  TableEmits,
  TableErrorSlotProps,
  TableProps,
} from '@/table/types/TableProps'
import { cellValue, columnAlign, formatCell, rowKeyOf } from '@/table/utils/cells'
import { nextSort } from '@/table/utils/sort'
import { selectionState, toggleAllSelection, toggleRowSelection } from '@/table/utils/selection'

/**
 * Tabla de datos sobre un `<table>` nativo, con la cabecera fija al hacer
 * scroll. Cada columna declara qué es su dato (`field` o `value`, y su
 * `format`), y la tabla lo formatea con el idioma activo; el slot
 * `#cell-<id>` pinta una celda a medida.
 *
 * Es controlada: pinta las filas como llegan y emite lo que pide el usuario
 * (`update:sort`, `update:selection`, `row-clicked`). En el cliente,
 * `useTableState` ordena las filas; con datos en un servidor, el proyecto
 * atiende los eventos y pasa las filas que le devuelva.
 *
 * Con selección o filas pulsables pasa a `role="grid"`: una sola parada de
 * tabulador, flechas para moverse por las celdas, Intro para pulsar la fila
 * y espacio para seleccionarla. Un aviso para lectores de pantalla anuncia el orden.
 *
 * @example
 * ```vue
 * <GBTable
 *   :columns="columns"
 *   :rows="rows"
 *   row-key="id"
 *   caption="Estaciones de aforo"
 *   v-model:sort="sort"
 *   v-model:selection="seleccion"
 *   selection-mode="multiple"
 *   clickable-rows
 *   @row-clicked="abrirFicha"
 * />
 * ```
 */
const props = withDefaults(defineProps<TableProps<Row>>(), {
  caption: undefined,
  sort: null,
  selection: () => [],
  selectionMode: 'none',
  clickableRows: false,
  density: 'comfortable',
  loading: false,
  error: undefined,
  emptyText: undefined,
  maxHeight: undefined,
  theme: undefined,
})

const emit = defineEmits<TableEmits<Row>>()

defineSlots<{
  /** Celda a medida de la columna `<id>`. */
  [key: `cell-${string}`]: ((props: TableCellSlotProps<Row>) => unknown) | undefined
  /** Contenido cuando no hay filas. */
  empty?: () => unknown
  /** Contenido mientras carga, sin filas. */
  loading?: () => unknown
  /** Contenido del error. */
  error?: (props: TableErrorSlotProps) => unknown
}>()

const locale = useLocale()
const { t } = locale
const resolvedTheme = useResolvedTheme(() => props.theme)

const table = ref<HTMLTableElement | null>(null)
const announcement = ref('')

const isGrid = computed(() => props.selectionMode !== 'none' || props.clickableRows)
const grid = useGridNavigation({ table, isEnabled: () => isGrid.value, onActivate: handleActivate })

const hasCheckboxes = computed(() => props.selectionMode === 'multiple')
const columnCount = computed(() => props.columns.length + (hasCheckboxes.value ? 1 : 0))
const visibleKeys = computed(() => props.rows.map(keyOf))
const allState = computed(() => selectionState(props.selection, visibleKeys.value))
/** Lo que ocupa el cuerpo en lugar de las filas: el error, la carga o el vacío. */
const status = computed(() => {
  if (props.error !== undefined) return 'error'
  if (props.rows.length > 0) return null
  return props.loading ? 'loading' : 'empty'
})

watch(
  () => props.sort,
  (sort) => (announcement.value = sortAnnouncement(sort)),
)

function keyOf(row: Row): TableRowKey {
  return rowKeyOf(row, props.rowKey)
}
function isSelected(row: Row): boolean {
  return props.selection.includes(keyOf(row))
}
/** Nombre de la fila para su casilla: el texto de su primera columna. */
function rowLabel(row: Row): string {
  const first = props.columns[0]
  return first ? formatCell(cellValue(row, first), first.format, locale) : String(keyOf(row))
}
function cellText(row: Row, column: TableColumn<Row>): string {
  return formatCell(cellValue(row, column), column.format, locale)
}
function cellSlotProps(row: Row, column: TableColumn<Row>): TableCellSlotProps<Row> {
  const value = cellValue(row, column)
  return { row, column, value, formatted: formatCell(value, column.format, locale) }
}

function handleSort(column: string): void {
  emit('update:sort', nextSort(props.sort, column))
}
function handleToggleAll(): void {
  emit('update:selection', toggleAllSelection(props.selection, visibleKeys.value))
}
function toggleRow(row: Row): void {
  emit('update:selection', toggleRowSelection(props.selection, keyOf(row), props.selectionMode))
}
function handleRowClick(row: Row): void {
  if (props.selectionMode === 'single') toggleRow(row)
  if (props.clickableRows) emit('row-clicked', row)
}
/** Intro pulsa la fila (o la selecciona, si no es pulsable); espacio la selecciona. */
function handleActivate(rowIndex: number, key: GridActivationKey): void {
  const row = status.value ? undefined : props.rows[rowIndex]
  if (!row) return
  if (key === 'Enter' && props.clickableRows) emit('row-clicked', row)
  else if (props.selectionMode !== 'none') toggleRow(row)
}

function sortAnnouncement(sort: TableSort | null): string {
  const column = props.columns.find((candidate) => candidate.id === sort?.column)
  if (!sort || !column) return t('table.unsorted')
  const key = sort.direction === 'asc' ? 'table.sortedAscending' : 'table.sortedDescending'
  return t(key, { column: column.label })
}
</script>

<style scoped lang="scss">
.gb-table {
  --gb-table-row-height: 44px;
  overflow: auto;
  border: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));
  border-radius: var(--gb-radius, 10px);
  background: var(--gb-color-surface, light-dark(#ffffff, #1e293b));
  color: var(--gb-color-text, light-dark(#0f172a, #f1f5f9));
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-sm, 0.875rem);

  &--dark {
    color-scheme: dark;
  }
  &--light {
    color-scheme: light;
  }
  &--compact {
    --gb-table-row-height: 32px;
  }

  &__table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-variant-numeric: tabular-nums;
  }

  & td {
    height: var(--gb-table-row-height);
    padding: 0 var(--gb-space-4, 16px);
    border-bottom: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));

    &:focus-visible {
      outline: none;
      box-shadow: inset var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }

  & tbody tr:last-child td {
    border-bottom: none;
  }

  &__row:hover td {
    background: var(--gb-color-surface-muted, light-dark(#f1f5f9, #334155));
  }
  &--clickable &__row {
    cursor: pointer;
  }
  &__row--selected td {
    background: color-mix(in srgb, var(--gb-color-primary, #2563eb) 14%, transparent);
  }

  &__cell--start {
    text-align: start;
  }
  &__cell--center {
    text-align: center;
  }
  &__cell--end {
    text-align: end;
  }

  &__select {
    width: 1%;
    padding-inline-end: 0;

    /* La casilla es inline-flex y se apoyaría en la línea base: en flex queda centrada en la fila. */
    & :deep(.gb-checkbox__row) {
      display: flex;
    }
  }

  /* La casilla de "todas", igual que las demás cabeceras (`GBTableHeaderCell`). */
  & thead &__select {
    position: sticky;
    top: 0;
    z-index: 1;
    height: var(--gb-table-row-height);
    padding: 0 0 0 var(--gb-space-4, 16px);
    border-bottom: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));
    background: var(--gb-color-surface-muted, light-dark(#f1f5f9, #334155));
  }

  &__status {
    padding: var(--gb-space-6, 24px) var(--gb-space-4, 16px);
    text-align: center;
    color: var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
  }
  &__status--error {
    color: var(--gb-color-danger, light-dark(#b91c1c, #f87171));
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
