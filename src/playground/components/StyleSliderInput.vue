<template>
  <div class="st-slider">
    <input
      :id="sliderId"
      type="range"
      class="st-slider__range"
      :min="props.field.min"
      :max="props.field.max"
      :step="props.field.step"
      :value="props.value"
      :aria-label="props.id ? undefined : props.label"
      @input="emit('change', Number(($event.target as HTMLInputElement).value))"
    />
    <output :for="sliderId" class="st-slider__value">{{
      props.display ?? formatNumber(props.value)
    }}</output>
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { StyleControlField } from '../types'

/**
 * Deslizador de un número de estilo con su valor al lado, dentro de los
 * límites del control. Es controlado: emite el número nuevo.
 *
 * @example
 * <StyleSliderInput id="st-radius" label="Radio" :field="field" :value="7" @change="set" />
 */

const props = defineProps<{
  /** Id del deslizador, para una `<label>` externa. Sin él, `label` va en `aria-label`. */
  id?: string
  /** Nombre accesible del control. */
  label: string
  /** Control al que pertenece: da el mínimo, el máximo y el paso. */
  field: StyleControlField
  /** Valor actual. */
  value: number
  /** Texto que se enseña en vez del número (p. ej. `'auto'` sin valor). */
  display?: string
}>()
const emit = defineEmits<{ change: [value: number] }>()

const { formatNumber } = useLocale()
const generatedId = useId()

// El `<output>` necesita un id al que apuntar aunque no haya `<label>` externa.
const sliderId = computed(() => props.id ?? generatedId)
</script>

<style scoped lang="scss">
.st-slider {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  min-width: 0;

  &__range {
    flex: 1;
    min-width: 0;
  }

  &__value {
    min-width: 2.5rem;
    text-align: end;
    font-variant-numeric: tabular-nums;
  }
}
</style>
