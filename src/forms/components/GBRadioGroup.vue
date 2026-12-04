<template>
  <GBFormField
    :id="props.id"
    v-slot="{ id, invalid }"
    as="fieldset"
    class="gb-radio-group"
    :label="props.label"
    :hint="props.hint"
    :error="props.error"
    :required="props.required"
    :disabled="props.disabled"
    :size="props.size"
    :theme="props.theme"
  >
    <div
      class="gb-radio-group__options"
      :class="[
        `gb-radio-group__options--${props.orientation}`,
        `gb-radio-group__options--${props.size}`,
      ]"
    >
      <label
        v-for="(option, index) in props.options"
        :key="option.value"
        class="gb-radio-group__option"
        :class="{
          'gb-radio-group__option--checked': option.value === props.modelValue,
          'gb-radio-group__option--disabled': props.disabled || option.disabled,
          'gb-radio-group__option--invalid': invalid,
        }"
      >
        <input
          :id="index === 0 ? id : `${id}-${index}`"
          ref="inputs"
          class="gb-radio-group__input"
          type="radio"
          :name="props.name ?? `${id}-name`"
          :value="String(option.value)"
          :checked="option.value === props.modelValue"
          :disabled="props.disabled || option.disabled"
          :required="props.required"
          :aria-invalid="invalid || undefined"
          @change="select(option)"
        />
        <span class="gb-radio-group__dot" aria-hidden="true" />
        <span class="gb-radio-group__text">
          <slot name="option" :option="option" :checked="option.value === props.modelValue">
            {{ option.label }}
            <small v-if="option.description" class="gb-radio-group__description">
              {{ option.description }}
            </small>
          </slot>
        </span>
      </label>
    </div>
  </GBFormField>
</template>

<script setup lang="ts">
import { nextTick, ref } from 'vue'
import type { SelectOption } from '@/forms/types/common'
import type { RadioGroupEmits, RadioGroupProps } from '@/forms/types/RadioGroupProps'
import GBFormField from './GBFormField.vue'

/**
 * Grupo de opciones de selección única: radios nativos dentro de un
 * `<fieldset>` con su `<legend>`. El grupo es un solo punto de tabulación y
 * las flechas cambian la opción, con el comportamiento nativo del navegador.
 *
 * Controlado: emite el `value` elegido y marca lo que devuelva el padre.
 * Para más de 5 o 6 opciones, mejor `GBSelect`.
 *
 * @example
 * ```vue
 * <GBRadioGroup
 *   v-model="fuente"
 *   label="Fuente de datos"
 *   orientation="horizontal"
 *   :options="[
 *     { value: 'observado', label: 'Observado' },
 *     { value: 'harmonie', label: 'Harmonie' },
 *   ]"
 * />
 * ```
 */
const props = withDefaults(defineProps<RadioGroupProps>(), {
  label: undefined,
  hint: undefined,
  error: undefined,
  size: 'md',
  id: undefined,
  theme: undefined,
  modelValue: null,
  orientation: 'vertical',
  name: undefined,
})

const emit = defineEmits<RadioGroupEmits>()
const inputs = ref<HTMLInputElement[]>([])

function select(option: SelectOption): void {
  emit('update:modelValue', option.value)
  // Controlado: si el padre no acepta el cambio, vuelve a marcarse la opción de la prop.
  void nextTick(() => {
    props.options.forEach((item, index) => {
      const el = inputs.value[index]
      if (el) el.checked = item.value === props.modelValue
    })
  })
}
</script>

<style scoped lang="scss">
.gb-radio-group__options {
  --gb-radio-size: 18px;
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-2, 8px);
  font-size: var(--gb-font-size-sm, 0.875rem);
}

.gb-radio-group__options--horizontal {
  flex-flow: row wrap;
  gap: var(--gb-space-2, 8px) var(--gb-space-5, 20px);
}

.gb-radio-group__options--sm {
  --gb-radio-size: 16px;
  font-size: var(--gb-font-size-xs, 0.75rem);
}

.gb-radio-group__options--lg {
  --gb-radio-size: 20px;
  font-size: var(--gb-font-size-md, 1rem);
}

.gb-radio-group__option {
  position: relative;
  display: inline-flex;
  gap: var(--gb-space-2, 8px);
  align-items: flex-start;
  line-height: var(--gb-line-height-tight, 1.25);
  cursor: pointer;
}

.gb-radio-group__option--disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Oculto a la vista pero accesible: es el que recibe el foco y las flechas. */
.gb-radio-group__input {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  opacity: 0;
}

.gb-radio-group__dot {
  flex: none;
  box-sizing: border-box;
  width: var(--gb-radio-size);
  height: var(--gb-radio-size);
  margin-top: calc((1.25em - var(--gb-radio-size)) / 2);
  border: 2px solid var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
  border-radius: 50%;
  background-color: var(--gb-color-surface, light-dark(#ffffff, #1e293b));
  transition:
    border-color 0.15s,
    border-width 0.15s;
}

/* Marcado: el borde engorda hacia dentro y deja un punto de la superficie. */
.gb-radio-group__option--checked .gb-radio-group__dot {
  border-width: calc(var(--gb-radio-size) * 0.3);
  border-color: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
}

.gb-radio-group__option--invalid .gb-radio-group__dot {
  border-color: var(--gb-color-danger, light-dark(#dc2626, #f87171));
}

.gb-radio-group__input:focus-visible + .gb-radio-group__dot {
  box-shadow: var(--gb-focus-ring, 0 0 0 2px light-dark(#2563eb, #60a5fa));
}

.gb-radio-group__text {
  display: flex;
  flex-direction: column;
}

.gb-radio-group__description {
  margin-top: 2px;
  font-size: var(--gb-font-size-xs, 0.75rem);
  color: var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
}

@media (prefers-reduced-motion: reduce) {
  .gb-radio-group__dot {
    transition: none;
  }
}
</style>
