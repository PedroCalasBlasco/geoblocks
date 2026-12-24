<template>
  <div
    ref="root"
    class="gb-table"
    :class="[
      `gb-table--${resolvedTheme}`,
      `gb-table--${props.density}`,
      {
        'gb-table--cards': isCards,
        'gb-table--scrolled-start': isScrolledStart,
        'gb-table--more-end': hasMoreEnd,
      },
    ]"
    :style="{ maxHeight: props.maxHeight }"
  >
    <template v-if="isCards">
      <GBTableStatus
        v-if="status"
        block
        :status="status"
        :colspan="columnCount"
        :error="props.error"
        :empty-text="props.emptyText"
      >
        <template v-if="slots.error" #error="slotProps">
          <slot name="error" v-bind="slotProps" />
        </template>
        <template v-if="slots.loading" #loading><slot name="loading" /></template>
        <template v-if="slots.empty" #empty><slot name="empty" /></template>
      </GBTableStatus>
      <GBTableCards
        v-else
        :rows="props.rows"
        :columns="props.columns"
        :row-key="keyOf"
        :selected-keys="selectedKeys"
        :selection-mode="props.selectionMode"
        :all-state="allState"
        :clickable="isClickable"
        :sort="props.sort"
        :label="props.caption"
        :theme="resolvedTheme"
        :aria-busy="props.loading || undefined"
        @toggle="toggleRow"
        @click="handleRowClick"
        @hover="emit('row-hovered', $event)"
        @sort="emit('update:sort', $event)"
        @toggle-all="handleToggleAll"
      >
        <template v-for="name in cellSlotNames" :key="name" #[name]="slotProps">
          <slot :name="name" v-bind="slotProps" />
        </template>
      </GBTableCards>
    </template>
    <table
      v-else
      ref="table"
      class="gb-table__table"
      :role="isGrid ? 'grid' : undefined"
      :aria-multiselectable="props.selectionMode === 'multiple' || undefined"
      :aria-busy="props.loading || undefined"
      :aria-rowcount="isVirtual && !status ? props.rows.length + 1 : undefined"
      @keydown="grid.handleKeydown"
      @focusin="grid.handleFocusin"
    >
      <caption v-if="props.caption" class="gb-table__sr-only">
        {{
          props.caption
        }}
      </caption>
      <GBTableHead
        :columns="props.columns"
        :sort="props.sort"
        :selection-mode="props.selectionMode"
        :all-state="allState"
        :has-rows="props.rows.length > 0"
        :layouts="layouts"
        :resizable="props.resizable"
        :row-index="isVirtual ? 1 : undefined"
        @sort="handleSort"
        @toggle-all="handleToggleAll"
        @resize="handleResize"
      />
      <tbody @mouseleave="emit('row-hovered', null)">
        <GBTableStatus
          v-if="status"
          :status="status"
          :colspan="columnCount"
          :error="props.error"
          :empty-text="props.emptyText"
        >
          <template v-if="slots.error" #error="slotProps">
            <slot name="error" v-bind="slotProps" />
          </template>
          <template v-if="slots.loading" #loading><slot name="loading" /></template>
          <template v-if="slots.empty" #empty><slot name="empty" /></template>
        </GBTableStatus>
        <template v-else>
          <tr v-if="range.paddingTop" class="gb-table__spacer" aria-hidden="true">
            <td :colspan="columnCount" :style="{ height: `${range.paddingTop}px` }" />
          </tr>
          <GBTableRow
            v-for="(row, index) in shownRows"
            :key="keyOf(row)"
            :row="row"
            :columns="props.columns"
            :selection-mode="props.selectionMode"
            :selected="isSelected(row)"
            :clickable="isClickable"
            :layouts="layouts"
            :row-index="isVirtual ? range.start + index + FIRST_BODY_ROW_INDEX : undefined"
            @toggle="toggleRow(row)"
            @click="handleRowClick(row)"
            @hover="emit('row-hovered', row)"
          >
            <template v-for="name in cellSlotNames" :key="name" #[name]="slotProps">
              <slot :name="name" v-bind="slotProps" />
            </template>
          </GBTableRow>
          <tr v-if="range.paddingBottom" class="gb-table__spacer" aria-hidden="true">
            <td :colspan="columnCount" :style="{ height: `${range.paddingBottom}px` }" />
          </tr>
        </template>
      </tbody>
    </table>
    <div class="gb-table__sr-only" aria-live="polite">{{ announcement }}</div>
  </div>
</template>

<script setup lang="ts" generic="Row extends object">
import { computed, ref, watch } from 'vue'
import GBTableCards from './GBTableCards.vue'
import GBTableHead from './GBTableHead.vue'
import GBTableRow from './GBTableRow.vue'
import GBTableStatus from './GBTableStatus.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useGridNavigation, type GridActivationKey } from '@/table/composables/useGridNavigation'
import { useVirtualRows } from '@/table/composables/useVirtualRows'
import { useColumnLayout } from '@/table/composables/useColumnLayout'
import { useCardMode } from '@/table/composables/useCardMode'
import type { TableDensity, TableRowKey, TableSort } from '@/table/types/table'
import type {
  TableCellSlotProps,
  TableEmits,
  TableErrorSlotProps,
  TableProps,
} from '@/table/types/TableProps'
import type { TableStatus } from '@/table/types/TableStatusProps'
import { rowKeyOf } from '@/table/utils/cells'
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
 * Con `virtual` solo pinta las filas visibles (más un margen), para miles de
 * filas: necesita un alto limitado (`max-height` o un contenedor con alto).
 *
 * Si no cabe, hace scroll horizontal con la primera columna fija (o las que
 * digan `pinned`). Con `cards-below`, por debajo de ese ancho del contenedor
 * pinta tarjetas en lugar de filas.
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
/** Alto de una fila antes de poder medirla: el de su densidad (el borde va dentro). */
const ESTIMATED_ROW_HEIGHT: Record<TableDensity, number> = { comfortable: 44, compact: 32 }
/** `aria-rowindex` de la primera fila del cuerpo: la cabecera es la 1. */
const FIRST_BODY_ROW_INDEX = 2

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
  virtual: false,
  resizable: false,
  columnWidths: () => ({}),
  cardsBelow: undefined,
  theme: undefined,
})

const emit = defineEmits<TableEmits<Row>>()

const slots = defineSlots<{
  /** Celda a medida de la columna `<id>`. */
  [key: `cell-${string}`]: ((props: TableCellSlotProps<Row>) => unknown) | undefined
  /** Contenido cuando no hay filas. */
  empty?: () => unknown
  /** Contenido mientras carga, sin filas. */
  loading?: () => unknown
  /** Contenido del error. */
  error?: (props: TableErrorSlotProps) => unknown
}>()

const { t } = useLocale()
const resolvedTheme = useResolvedTheme(() => props.theme)

const root = ref<HTMLElement | null>(null)
const isCards = useCardMode({ container: root, below: () => props.cardsBelow })
const table = ref<HTMLTableElement | null>(null)
const announcement = ref('')

const { range, reveal } = useVirtualRows({
  container: root,
  count: () => props.rows.length,
  isEnabled: () => props.virtual && !isCards.value,
  estimatedRowHeight: () => ESTIMATED_ROW_HEIGHT[props.density],
  measureRow: () =>
    table.value?.tBodies[0]?.querySelector('.gb-table__row')?.getBoundingClientRect().height ?? 0,
  headerHeight: () => table.value?.tHead?.offsetHeight ?? 0,
})
const { layouts, isScrolledStart, hasMoreEnd } = useColumnLayout({
  container: root,
  table,
  columns: () => props.columns,
  widths: () => props.columnWidths,
  hasSelect: () => props.selectionMode === 'multiple',
})
const grid = useGridNavigation({
  table,
  isEnabled: () => isGrid.value && !isCards.value,
  onActivate: handleActivate,
  virtual: {
    isEnabled: () => isVirtual.value,
    rowCount: () => props.rows.length + 1,
    reveal: (rowIndex) => reveal(rowIndex - 1),
  },
})

const isGrid = computed(() => props.selectionMode !== 'none' || props.clickableRows)
const isVirtual = computed(() => props.virtual && !isCards.value && !status.value)
const shownRows = computed(() =>
  props.virtual && !isCards.value
    ? props.rows.slice(range.value.start, range.value.end)
    : props.rows,
)
const selectedKeys = computed(() => new Set(props.selection))

const hasCheckboxes = computed(() => props.selectionMode === 'multiple')
const isClickable = computed(() => props.clickableRows || props.selectionMode === 'single')
/** Slots `#cell-<id>` que trae el proyecto, para pasárselos a cada fila. */
const cellSlotNames = computed(
  () => Object.keys(slots).filter((name) => name.startsWith('cell-')) as `cell-${string}`[],
)
const columnCount = computed(() => props.columns.length + (hasCheckboxes.value ? 1 : 0))
const visibleKeys = computed(() => props.rows.map(keyOf))
const allState = computed(() => selectionState(props.selection, visibleKeys.value))
/** Lo que ocupa el cuerpo en lugar de las filas: el error, la carga o el vacío. */
const status = computed<TableStatus | null>(() => {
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
  return selectedKeys.value.has(keyOf(row))
}

function handleSort(column: string): void {
  emit('update:sort', nextSort(props.sort, column))
}
function handleResize(column: string, width: number | null): void {
  const { [column]: _previous, ...others } = props.columnWidths
  emit('update:columnWidths', width === null ? others : { ...others, [column]: width })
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
  /* El foco por teclado no deja la celda bajo la cabecera fija. */
  scroll-padding-top: var(--gb-table-row-height);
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

  /*
   * Tan ancha como pida su contenido, y al menos como el contenedor: si no
   * cabe, scroll horizontal con las columnas fijas a la vista (en vez de
   * apretar las celdas en varias líneas).
   */
  &__table {
    width: max-content;
    min-width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-variant-numeric: tabular-nums;
  }

  /* Hueco de las filas sin pintar al virtualizar: solo ocupa su alto. */
  &__spacer td {
    padding: 0;
    border: none;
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
