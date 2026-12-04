<template>
  <div class="gb-segmented" role="group" :aria-label="props.label">
    <button
      v-for="option in props.options"
      :key="option.value"
      type="button"
      class="gb-segmented__button"
      :aria-pressed="option.value === props.modelValue"
      :disabled="option.disabled"
      @click="option.value !== props.modelValue && emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<script setup lang="ts" generic="T extends string">
/**
 * Grupo de botones de selección única (interno del dominio): elegir la serie
 * de `GBObservedSummary` o el agregado de `GBValueMatrix`. Botones nativos
 * con `aria-pressed` dentro de un `role="group"` con nombre.
 */
const props = defineProps<{
  label: string
  options: { value: T; label: string; disabled?: boolean }[]
  modelValue: T | undefined
}>()

const emit = defineEmits<{ 'update:modelValue': [value: T] }>()
</script>

<style scoped lang="scss">
.gb-segmented {
  display: inline-flex;
  overflow: hidden;
  border: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));
  border-radius: var(--gb-radius-sm, 4px);
}

.gb-segmented__button {
  height: var(--gb-control-height-sm, 28px);
  padding: 0 var(--gb-space-3, 12px);
  border: none;
  border-left: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: var(--gb-font-size-xs, 0.75rem);
  font-weight: var(--gb-font-weight-medium, 500);
  cursor: pointer;
}

.gb-segmented__button:first-child {
  border-left: none;
}

.gb-segmented__button:hover:not(:disabled) {
  background-color: var(--gb-color-surface-muted, light-dark(#f1f5f9, #334155));
}

.gb-segmented__button[aria-pressed='true'] {
  background-color: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
  color: var(--gb-color-primary-contrast, light-dark(#ffffff, #0f172a));
}

.gb-segmented__button:focus-visible {
  outline: none;
  box-shadow: inset var(--gb-focus-ring, 0 0 0 2px light-dark(#2563eb, #60a5fa));
}

.gb-segmented__button[aria-pressed='true']:focus-visible {
  box-shadow: inset 0 0 0 2px var(--gb-color-primary-contrast, light-dark(#ffffff, #0f172a));
}

.gb-segmented__button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
