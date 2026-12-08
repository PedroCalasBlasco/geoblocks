<template>
  <select
    :id="props.id"
    class="st-choice"
    :value="props.value ?? UNSET"
    :aria-label="props.id ? undefined : props.label"
    @change="handleChange"
  >
    <option v-if="props.unsetLabel" :value="UNSET">{{ props.unsetLabel }}</option>
    <option v-for="option in props.options" :key="option.value" :value="option.value">
      {{ option.label }}
    </option>
  </select>
</template>

<script setup lang="ts">
import type { StyleControlOption } from '../types'

/**
 * Selector de una opción de estilo de una lista cerrada (extremos de línea,
 * tipo de trama...). Es controlado: emite la opción elegida, o `undefined`
 * al elegir la opción sin valor (si la hay).
 *
 * @example
 * <StyleChoiceInput id="st-cap" label="Extremos" :options="caps" :value="cap" @change="set" />
 */

const UNSET = ''

const props = defineProps<{
  /** Id del selector, para una `<label>` externa. Sin él, `label` va en `aria-label`. */
  id?: string
  /** Nombre accesible del control. */
  label: string
  /** Opciones de la lista. */
  options: StyleControlOption<string>[]
  /** Opción actual o `undefined`. */
  value: unknown
  /** Texto de la opción sin valor; sin él no se ofrece. */
  unsetLabel?: string
}>()
const emit = defineEmits<{ change: [value: string | undefined] }>()

function handleChange(event: Event): void {
  const next = (event.target as HTMLSelectElement).value
  emit('change', next === UNSET ? undefined : next)
}
</script>

<style scoped lang="scss">
.st-choice {
  flex: 1;
  min-width: 0;
  padding: 4px 6px;
  border: 1px solid var(--pg-border);
  border-radius: 6px;
  background-color: var(--pg-surface);
  color: var(--pg-text);
}
</style>
