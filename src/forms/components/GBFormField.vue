<template>
  <component
    :is="props.as"
    class="gb-form-field"
    :class="[
      `gb-form-field--${props.size}`,
      theme && `gb-form-field--${theme}`,
      { 'gb-form-field--disabled': props.disabled, 'gb-form-field--invalid': slotProps.invalid },
    ]"
    :disabled="props.as === 'fieldset' ? props.disabled : undefined"
    :aria-describedby="props.as === 'fieldset' ? slotProps.describedBy : undefined"
  >
    <legend
      v-if="props.as === 'fieldset' && props.label"
      :id="slotProps.labelId"
      class="gb-form-field__label"
      :class="{ 'gb-form-field__label--hidden': props.hideLabel }"
    >
      {{ props.label
      }}<span v-if="props.required" class="gb-form-field__required" aria-hidden="true">*</span>
    </legend>
    <label
      v-else-if="props.label"
      :id="slotProps.labelId"
      :for="id"
      class="gb-form-field__label"
      :class="{ 'gb-form-field__label--hidden': props.hideLabel }"
    >
      {{ props.label
      }}<span v-if="props.required" class="gb-form-field__required" aria-hidden="true">*</span>
    </label>
    <slot v-bind="slotProps" />
    <FieldMessages :id="id" :hint="props.hint" :error="props.error" />
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useFieldId } from '@/core/composables/useFieldId'
import type { FormFieldProps, FormFieldSlotProps } from '@/forms/types/FormFieldProps'
import { describedByOf, isInvalid } from '@/forms/utils/field'
import FieldMessages from './FieldMessages.vue'

/**
 * Marco de un campo de formulario: etiqueta, control (slot) y, debajo, la
 * ayuda y el error. Da al control su `id` y los ids de `aria-describedby`
 * por el slot, para que la etiqueta y los mensajes queden asociados.
 *
 * Es la base de `GBInput` y `GBSelect`, y sirve para que un proyecto
 * envuelva sus propios controles con el mismo aspecto.
 *
 * @example
 * ```vue
 * <GBFormField label="Cuenca" :error="errores.cuenca" required v-slot="{ id, describedBy, invalid }">
 *   <MiControl :id="id" :aria-describedby="describedBy" :aria-invalid="invalid" />
 * </GBFormField>
 * ```
 */
const props = withDefaults(defineProps<FormFieldProps>(), {
  label: undefined,
  hint: undefined,
  error: undefined,
  size: 'md',
  id: undefined,
  theme: undefined,
  as: 'div',
})

defineSlots<{ default(props: FormFieldSlotProps): unknown }>()

const theme = useResolvedTheme(() => props.theme, null)
const id = useFieldId(() => props.id)
const slotProps = computed<FormFieldSlotProps>(() => ({
  id: id.value,
  labelId: `${id.value}-label`,
  describedBy: describedByOf(id.value, props.hint, props.error),
  invalid: isInvalid(props.error),
}))
</script>

<style scoped lang="scss">
.gb-form-field {
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: none;
  font-family: var(--gb-font-family, system-ui, sans-serif);
  color: var(--gb-color-text, light-dark(#0f172a, #f1f5f9));
}

.gb-form-field--dark {
  color-scheme: dark;
}

.gb-form-field--light {
  color-scheme: light;
}

.gb-form-field__label {
  margin-bottom: var(--gb-space-1, 4px);
  padding: 0;
  font-size: var(--gb-font-size-sm, 0.875rem);
  font-weight: var(--gb-font-weight-medium, 500);
  line-height: var(--gb-line-height-tight, 1.25);
}

.gb-form-field--lg .gb-form-field__label {
  font-size: var(--gb-font-size-md, 1rem);
}

.gb-form-field--sm .gb-form-field__label {
  font-size: var(--gb-font-size-xs, 0.75rem);
}

/* Oculta a la vista, pero no a los lectores de pantalla. */
.gb-form-field__label--hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.gb-form-field__required {
  margin-left: 2px;
  color: var(--gb-color-danger, light-dark(#dc2626, #f87171));
}

.gb-form-field--disabled .gb-form-field__label {
  color: var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
}
</style>
