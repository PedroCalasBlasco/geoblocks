<template>
  <GBFormField v-slot="{ id, describedBy, invalid }" v-bind="props">
    <div class="demo-range">
      <input
        :id="id"
        v-model.number="value"
        type="range"
        min="0"
        max="100"
        :disabled="props.disabled"
        :aria-describedby="describedBy"
        :aria-invalid="invalid || undefined"
      />
      <output :for="id">{{ value }} %</output>
    </div>
  </GBFormField>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import GBFormField from '@/forms/components/GBFormField.vue'
import type { FormFieldProps } from '@/forms/types/FormFieldProps'

/**
 * Ejemplo de `GBFormField` para el playground: envuelve un control que no es
 * de la librería (un `<input type="range">` nativo) para darle etiqueta,
 * ayuda y error enlazados.
 */
const props = defineProps<FormFieldProps>()
const value = ref(40)
</script>

<style scoped lang="scss">
.demo-range {
  display: flex;
  gap: var(--gb-space-3, 12px);
  align-items: center;
}

.demo-range input {
  flex: 1;
  accent-color: var(--gb-color-primary, #2563eb);
}

.demo-range output {
  min-width: 3.5em;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
</style>
