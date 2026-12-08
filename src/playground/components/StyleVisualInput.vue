<template>
  <StyleColorInput
    v-if="props.field.kind === 'color'"
    :label="props.label"
    :value="props.value"
    @change="handleChange"
  />
  <StyleIconPicker
    v-else-if="props.field.kind === 'icon'"
    :label="props.label"
    :value="props.value"
    :suggestions="props.field.options"
    @change="handleChange"
  />
  <StyleChoiceInput
    v-else-if="props.field.kind === 'choice'"
    :label="props.label"
    :options="props.field.options ?? []"
    :value="props.value"
    @change="handleChange"
  />
  <StyleSliderInput
    v-else
    :label="props.label"
    :field="props.field"
    :value="Number(props.value)"
    @change="handleChange"
  />
</template>

<script setup lang="ts">
import StyleChoiceInput from './StyleChoiceInput.vue'
import StyleColorInput from './StyleColorInput.vue'
import StyleIconPicker from './StyleIconPicker.vue'
import StyleSliderInput from './StyleSliderInput.vue'
import type { StyleControlField } from '../types'
import type { VisualValue } from '../utils/styleDataControls'

/**
 * Editor de un valor visual dentro de una lista (una parada, una categoría,
 * el valor por defecto): un selector de color, una lista de opciones, un
 * buscador de iconos o un deslizador según el control. Es controlado: emite el valor nuevo.
 *
 * @example
 * <StyleVisualInput label="Aforo" :field="field" :value="color" @change="set" />
 */

const props = defineProps<{
  /** Nombre accesible del control. */
  label: string
  /** Control al que pertenece: decide si es un color o un número. */
  field: StyleControlField
  /** Valor actual. */
  value: VisualValue
}>()
const emit = defineEmits<{ change: [value: VisualValue] }>()

function handleChange(value: VisualValue | undefined): void {
  // Dentro de una lista siempre hay valor: no se ofrece "sin valor".
  if (value !== undefined) emit('change', value)
}
</script>
