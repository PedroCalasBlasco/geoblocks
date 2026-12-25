<template>
  <!-- El clic se queda aquí: un botón (o el hueco entre dos) no pulsa ni selecciona la fila. -->
  <div class="gb-table-actions" role="group" :aria-label="props.label" @click.stop>
    <template v-for="action in shownActions" :key="action.id">
      <GBIconButton
        v-if="action.icon"
        :icon="action.icon"
        :label="action.label"
        variant="ghost"
        size="sm"
        :disabled="isDisabled(action)"
        :theme="theme"
        @click="handleAction(action)"
      />
      <GBButton
        v-else
        variant="ghost"
        size="sm"
        :disabled="isDisabled(action)"
        :theme="theme"
        @click="handleAction(action)"
      >
        {{ action.label }}
      </GBButton>
    </template>
  </div>
</template>

<script setup lang="ts" generic="Row extends object">
import { computed } from 'vue'
import GBButton from '@/forms/components/GBButton.vue'
import GBIconButton from '@/forms/components/GBIconButton.vue'
import { useRowActions } from '@/table/composables/useRowActions'
import type { TableActionsProps } from '@/table/types/TableActionsProps'
import type { TableRowAction } from '@/table/types/table'

/**
 * Los botones de una celda de acciones de `GBTable`: uno por acción que no
 * esté oculta para la fila, solo con su icono (y `label` como nombre
 * accesible y tooltip) o con su texto si no lo tiene. Al pulsarlo, la tabla
 * emite `row-action`. Lo comparten las filas y las tarjetas. Pieza interna
 * de la tabla; no se exporta.
 *
 * @example
 * ```vue
 * <GBTableActions :row="fila" :cell="{ type: 'actions', actions }" label="Acciones" />
 * ```
 */
const props = defineProps<TableActionsProps<Row>>()

const rowActions = useRowActions()

const shownActions = computed(() =>
  props.cell.actions.filter((action) => !(action.hidden?.(props.row) ?? false)),
)
/** El tema de la tabla; fuera de una, el que herede cada botón. */
const theme = computed(() => rowActions?.theme())

function isDisabled(action: TableRowAction<Row>): boolean {
  return action.disabled?.(props.row) ?? false
}

function handleAction(action: TableRowAction<Row>): void {
  rowActions?.run(action.id, props.row)
}
</script>

<style scoped lang="scss">
.gb-table-actions {
  display: inline-flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: var(--gb-space-1, 4px);
  /* Los botones, más altos que una fila compacta, no la hacen crecer. */
  margin-block: calc(var(--gb-space-1, 4px) * -1);
}
</style>
