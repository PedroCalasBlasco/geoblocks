<template>
  <GBTableActions
    v-if="actionsCell"
    :row="props.row"
    :cell="actionsCell"
    :label="props.column.label"
  />
  <GBStatusBadge
    v-else-if="alertLevel"
    :level="alertLevel"
    :label="typeof props.column.cell === 'object' ? text : undefined"
    size="sm"
  />
  <span v-else-if="type === 'badge' && hasValue" class="gb-table-cell__badge">{{ text }}</span>
  <span v-else-if="barFill !== null" class="gb-table-cell__bar">
    <span class="gb-table-cell__bar-track" aria-hidden="true">
      <span class="gb-table-cell__bar-fill" :style="{ inlineSize: `${barFill * 100}%` }" />
    </span>
    <span class="gb-table-cell__bar-value">{{ text }}</span>
  </span>
  <GBSparkline
    v-else-if="series"
    :values="series"
    :min="sparkline.min"
    :max="sparkline.max"
    :color="sparklineOptions.color"
    :area="sparklineOptions.area ?? false"
    :format="formatValue"
  />
  <a
    v-else-if="href"
    class="gb-table-cell__link"
    :href="href"
    :target="isExternal ? '_blank' : undefined"
    :rel="isExternal ? 'noopener noreferrer' : undefined"
    @click.stop
  >
    {{ text
    }}<span v-if="isExternal" class="gb-table-cell__sr-only">
      ({{ t('table.opensInNewTab') }})</span
    >
  </a>
  <template v-else>{{ text }}</template>
</template>

<script setup lang="ts" generic="Row extends object">
import { computed } from 'vue'
import GBSparkline from '@/charts/components/GBSparkline.vue'
import GBStatusBadge from '@/core/components/GBStatusBadge.vue'
import GBTableActions from './GBTableActions.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useColumnExtent } from '@/table/composables/useColumnExtents'
import type { AlertLevel } from '@/core/types/theme'
import type { TableActionsCell, TableBarCell, TableSparklineCell } from '@/table/types/table'
import type { TableCellProps } from '@/table/types/TableCellProps'
import { isAlertLevel } from '@/core/utils/alert'
import { MISSING_VALUE } from '@/core/utils/format'
import { cellValue, formatCell } from '@/table/utils/cells'
import {
  barFraction,
  barScale,
  cellType,
  isSeries,
  safeHref,
  sparklineScale,
} from '@/table/utils/richCells'

/**
 * Contenido de una celda rica de `GBTable` (una columna con `cell`) cuando
 * el proyecto no trae el slot `#cell-<id>`: el valor con el formato de su
 * columna, como píldora, aviso, barra, sparkline o enlace, o los botones
 * de una columna de acciones. Las celdas de
 * texto se pintan en línea, sin este componente. Lo comparten las filas y
 * las tarjetas. Pieza interna de la tabla; no se exporta.
 *
 * @example
 * ```vue
 * <GBTableCell :row="fila" :column="columna" />
 * ```
 */
const props = defineProps<TableCellProps<Row>>()

const locale = useLocale()
const { t } = locale
const extent = useColumnExtent(() => props.column.id)

const value = computed(() => cellValue(props.row, props.column))
const text = computed(() => formatCell(value.value, props.column.format, locale))
const hasValue = computed(() => text.value !== MISSING_VALUE)
const type = computed(() => cellType(props.column))
/** Opciones de la barra (`{}` con `cell: 'bar'`). */
const barOptions = computed<Omit<TableBarCell, 'type'>>(() => {
  const cell = props.column.cell
  return typeof cell === 'object' && cell.type === 'bar' ? cell : {}
})

/** Las opciones de una columna de acciones (que no tiene valor que formatear). */
const actionsCell = computed<TableActionsCell<Row> | null>(() => {
  const cell = props.column.cell
  return typeof cell === 'object' && cell.type === 'actions' ? cell : null
})
const alertLevel = computed<AlertLevel | null>(() => {
  const cell = props.column.cell
  if (typeof cell === 'object' && cell.type === 'alert') return cell.level(props.row) ?? null
  return cell === 'alert' && isAlertLevel(value.value) ? value.value : null
})
/** Lo que llena la barra (0–1), o `null` si no es una barra con valor. */
const barFill = computed(() => {
  if (type.value !== 'bar' || typeof value.value !== 'number' || !Number.isFinite(value.value)) {
    return null
  }
  return barFraction(value.value, barScale(barOptions.value, extent.value))
})
const series = computed(() =>
  type.value === 'sparkline' && isSeries(value.value) ? value.value : null,
)
const sparklineOptions = computed<Omit<TableSparklineCell, 'type'>>(() => {
  const cell = props.column.cell
  return typeof cell === 'object' && cell.type === 'sparkline' ? cell : {}
})
const sparkline = computed(() => sparklineScale(sparklineOptions.value, extent.value))
const href = computed(() => {
  const cell = props.column.cell
  if (typeof cell === 'object' && cell.type === 'link') return safeHref(cell.href(props.row))
  return cell === 'link' ? safeHref(value.value) : null
})
const isExternal = computed(() => {
  const cell = props.column.cell
  return typeof cell === 'object' && cell.type === 'link' && cell.external === true
})

/** Valores de la serie en el resumen del sparkline, con el formato de la columna. */
function formatValue(point: number): string {
  return formatCell(point, props.column.format, locale)
}
</script>

<style scoped lang="scss">
.gb-table-cell {
  &__badge {
    display: inline-flex;
    align-items: center;
    padding: 0 var(--gb-space-2, 8px);
    border: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));
    border-radius: var(--gb-radius-full, 9999px);
    background: var(--gb-color-surface-muted, light-dark(#f1f5f9, #334155));
    font-size: var(--gb-font-size-xs, 0.75rem);
    line-height: 1.6;
    white-space: nowrap;
  }

  /* Toda la celda: las pistas empiezan a la misma altura en todas las filas y el valor va al final. */
  &__bar {
    display: flex;
    /* En una tarjeta el campo es ancho: sin tope, el valor quedaría lejos de su barra. */
    max-inline-size: 14rem;
    align-items: center;
    gap: var(--gb-space-2, 8px);
  }

  &__bar-value {
    flex: 1;
    text-align: end;
    white-space: nowrap;
  }

  &__bar-track {
    display: block;
    flex: none;
    inline-size: 4rem;
    block-size: 0.5rem;
    overflow: hidden;
    border-radius: var(--gb-radius-full, 9999px);
    /* El borde y no la superficie apagada: esa es el fondo de la fila al pasar el ratón. */
    background: var(--gb-color-border, light-dark(#cbd5e1, #475569));
  }

  &__bar-fill {
    display: block;
    block-size: 100%;
    background: var(--gb-data-seq-450, light-dark(#2a78d6, #5598e7));
  }

  &__link {
    color: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
    text-underline-offset: 2px;

    &:focus-visible {
      outline: none;
      border-radius: var(--gb-radius-sm, 4px);
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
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
