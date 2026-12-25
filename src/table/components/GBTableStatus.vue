<template>
  <component :is="props.block ? 'div' : 'tr'" class="gb-table__status-row">
    <component
      :is="props.block ? 'p' : 'td'"
      :colspan="props.block ? undefined : props.colspan"
      class="gb-table__status"
      :class="`gb-table__status--${props.status}`"
    >
      <slot v-if="props.status === 'error'" name="error" :message="props.error ?? ''">
        {{ props.error || t('table.error') }}
      </slot>
      <slot v-else-if="props.status === 'loading'" name="loading">{{ t('table.loading') }}</slot>
      <slot v-else name="empty">{{ props.emptyText ?? t('table.empty') }}</slot>
    </component>
  </component>
</template>

<script setup lang="ts">
import { useLocale } from '@/core/composables/useLocale'
import type { TableErrorSlotProps } from '@/table/types/TableProps'
import type { TableStatusProps } from '@/table/types/TableStatusProps'

/**
 * Fila que ocupa el cuerpo de `GBTable` cuando no hay filas que pintar: el
 * error, la carga o el vacío, con su slot o un texto traducido. Con `block`
 * es un párrafo, para el modo tarjetas. Pieza interna de la tabla; no se exporta.
 *
 * @example
 * ```vue
 * <GBTableStatus status="empty" :colspan="4" />
 * ```
 */
const props = defineProps<TableStatusProps>()

defineSlots<{
  /** Contenido cuando no hay filas. */
  empty?: () => unknown
  /** Contenido mientras carga, sin filas. */
  loading?: () => unknown
  /** Contenido del error. */
  error?: (props: TableErrorSlotProps) => unknown
}>()

const { t } = useLocale()
</script>

<style scoped lang="scss">
.gb-table__status {
  margin: 0;
  padding: var(--gb-space-6, 24px) var(--gb-space-4, 16px);
  text-align: center;
  color: var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));

  &--error {
    color: var(--gb-color-danger, light-dark(#b91c1c, #f87171));
  }

  &:focus-visible {
    outline: none;
    box-shadow: inset var(--gb-focus-ring, 0 0 0 2px #2563eb);
  }
}
</style>
