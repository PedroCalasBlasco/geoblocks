<template>
  <div
    class="gb-checkbox"
    :class="[
      `gb-checkbox--${props.size}`,
      theme && `gb-checkbox--${theme}`,
      {
        'gb-checkbox--checked': checked || props.indeterminate,
        'gb-checkbox--disabled': props.disabled,
        'gb-checkbox--invalid': isInvalid(props.error),
      },
    ]"
  >
    <label class="gb-checkbox__row">
      <input
        :id="id"
        ref="input"
        class="gb-checkbox__input"
        type="checkbox"
        :checked="checked"
        :value="props.value"
        :disabled="props.disabled"
        :aria-required="props.required || undefined"
        :aria-invalid="isInvalid(props.error) || undefined"
        :aria-describedby="describedByOf(id, props.hint, props.error)"
        @change="handleChange"
      />
      <span class="gb-checkbox__box" aria-hidden="true">
        <GBIcon
          v-if="checked || props.indeterminate"
          :path="props.indeterminate ? ICONS.minus : ICONS.check"
          size="100%"
        />
      </span>
      <span v-if="$slots.default || props.label" class="gb-checkbox__label">
        <slot>{{ props.label }}</slot>
        <span v-if="props.required" class="gb-checkbox__required" aria-hidden="true">*</span>
      </span>
    </label>
    <div class="gb-checkbox__messages">
      <FieldMessages :id="id" :hint="props.hint" :error="props.error" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watchEffect } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { ICONS } from '@/core/icons/icons'
import { useFieldId } from '@/core/composables/useFieldId'
import { useResolvedTheme } from '@/core/composables/useTheme'
import type { CheckboxEmits, CheckboxProps } from '@/forms/types/CheckboxProps'
import { describedByOf, isInvalid } from '@/forms/utils/field'
import FieldMessages from './FieldMessages.vue'

/**
 * Casilla de verificación: un `<input type="checkbox">` nativo (oculto a la
 * vista, pero es el que recibe el foco y el que anuncian los lectores de
 * pantalla) con la casilla dibujada en SVG. Toda la fila es clicable.
 *
 * Controlado: con un booleano emite el contrario; con un array (varios
 * checkboxes compartiendo `v-model`), el array con `value` añadido o quitado.
 *
 * @example
 * ```vue
 * <GBCheckbox v-model="tipos" value="aforo" label="Aforos" />
 * <GBCheckbox v-model="tipos" value="embalse" label="Embalses" />
 * ```
 */
const props = withDefaults(defineProps<CheckboxProps>(), {
  label: undefined,
  hint: undefined,
  error: undefined,
  size: 'md',
  id: undefined,
  theme: undefined,
  modelValue: undefined,
  value: undefined,
})

const emit = defineEmits<CheckboxEmits>()
const theme = useResolvedTheme(() => props.theme, null)
const id = useFieldId(() => props.id)
const input = ref<HTMLInputElement | null>(null)

const checked = computed(() =>
  Array.isArray(props.modelValue)
    ? props.value !== undefined && props.modelValue.includes(props.value)
    : Boolean(props.modelValue),
)

// `indeterminate` solo existe como propiedad del DOM, no como atributo.
watchEffect(
  () => {
    if (input.value) input.value.indeterminate = props.indeterminate
  },
  { flush: 'post' },
)

function handleChange(): void {
  const list = props.modelValue
  if (Array.isArray(list) && props.value !== undefined) {
    const value = props.value
    emit('update:modelValue', checked.value ? list.filter((v) => v !== value) : [...list, value])
  } else {
    emit('update:modelValue', !checked.value)
  }
  // Controlado: si el padre no acepta el cambio, el input vuelve a lo que diga la prop.
  void nextTick(() => {
    if (!input.value) return
    input.value.checked = checked.value
    input.value.indeterminate = props.indeterminate
  })
}
</script>

<style scoped lang="scss">
.gb-checkbox {
  --gb-checkbox-box: 18px;
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-sm, 0.875rem);
  color: var(--gb-color-text, light-dark(#0f172a, #f1f5f9));
}

.gb-checkbox--dark {
  color-scheme: dark;
}

.gb-checkbox--light {
  color-scheme: light;
}

.gb-checkbox--sm {
  --gb-checkbox-box: 16px;
  font-size: var(--gb-font-size-xs, 0.75rem);
}

.gb-checkbox--lg {
  --gb-checkbox-box: 20px;
  font-size: var(--gb-font-size-md, 1rem);
}

.gb-checkbox__row {
  position: relative;
  display: inline-flex;
  gap: var(--gb-space-2, 8px);
  align-items: flex-start;
  line-height: var(--gb-line-height-tight, 1.25);
  cursor: pointer;
}

.gb-checkbox--disabled .gb-checkbox__row {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Oculto a la vista pero accesible: sigue recibiendo el foco y los clics de la etiqueta. */
.gb-checkbox__input {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  opacity: 0;
}

.gb-checkbox__box {
  display: grid;
  flex: none;
  box-sizing: border-box;
  width: var(--gb-checkbox-box);
  height: var(--gb-checkbox-box);
  padding: 1px;
  /* Centra la casilla con la primera línea de texto. */
  margin-top: calc((1.25em - var(--gb-checkbox-box)) / 2);
  border: 2px solid var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
  border-radius: var(--gb-radius-sm, 4px);
  background-color: var(--gb-color-surface, light-dark(#ffffff, #1e293b));
  color: var(--gb-color-primary-contrast, light-dark(#ffffff, #0f172a));
  transition:
    background-color 0.15s,
    border-color 0.15s;
}

.gb-checkbox--checked .gb-checkbox__box {
  border-color: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
  background-color: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
}

.gb-checkbox--invalid .gb-checkbox__box {
  border-color: var(--gb-color-danger, light-dark(#dc2626, #f87171));
}

.gb-checkbox__input:focus-visible + .gb-checkbox__box {
  box-shadow: var(--gb-focus-ring, 0 0 0 2px light-dark(#2563eb, #60a5fa));
}

.gb-checkbox__required {
  margin-left: 2px;
  color: var(--gb-color-danger, light-dark(#dc2626, #f87171));
}

/* La ayuda y el error, alineados con el texto y no con la casilla. */
.gb-checkbox__messages {
  padding-left: calc(var(--gb-checkbox-box) + var(--gb-space-2, 8px));
}
</style>
