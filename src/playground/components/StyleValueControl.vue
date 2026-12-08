<template>
  <div class="st-value">
    <div class="st-value__head">
      <label class="st-value__label" :for="props.id">{{ props.field.label }}</label>
      <select
        v-if="hasModeChoice"
        :id="mode === 'fixed' ? undefined : props.id"
        class="st-value__mode"
        :value="mode ?? EXPRESSION"
        :aria-label="`${props.field.label}: modo`"
        @change="handleModeChange"
      >
        <option v-if="mode === null" :value="EXPRESSION" disabled>Expresión</option>
        <option
          v-for="option in modeOptions"
          :key="option.mode"
          :value="option.mode"
          :disabled="option.isDisabled"
        >
          {{ option.label }}
        </option>
      </select>
    </div>

    <p v-if="mode === null" class="st-value__note">
      Calculado con una expresión que estos controles no editan: edítalo en el JSON.
    </p>

    <template v-else-if="mode === 'fixed'">
      <StyleColorInput
        v-if="props.field.kind === 'color'"
        :id="props.id"
        :label="props.field.label"
        :value="props.value"
        :unset-label="props.field.fallback === undefined ? 'Heredado' : 'Por defecto'"
        :fallback="props.field.fallback"
        @change="emit('change', $event)"
      />
      <StyleIconPicker
        v-else-if="props.field.kind === 'icon'"
        :id="props.id"
        :label="props.field.label"
        :value="props.value"
        :suggestions="props.field.options"
        :unset-label="props.field.unsetLabel"
        @change="emit('change', $event)"
      />
      <StyleChoiceInput
        v-else-if="props.field.kind === 'choice'"
        :id="props.id"
        :label="props.field.label"
        :options="props.field.options ?? []"
        :value="props.value"
        :unset-label="unsetChoiceLabel"
        @change="emit('change', $event)"
      />
      <div v-else class="st-value__fixed">
        <StyleSliderInput
          :id="props.id"
          :label="props.field.label"
          :field="props.field"
          :value="fixedNumber"
          :display="props.value === undefined ? props.field.unsetText : undefined"
          @change="emit('change', $event)"
        />
        <button
          type="button"
          class="st-value__reset"
          :disabled="props.value === undefined || props.field.isRequired"
          :aria-label="`${props.field.label}: volver al valor por defecto`"
          title="Volver al valor por defecto"
          @click="emit('change', undefined)"
        >
          ↺
        </button>
      </div>
    </template>

    <StyleZoomStops
      v-else-if="isNumberZoomValue(props.value)"
      :field="props.field"
      :stops="props.value.zoom"
      @change="emit('change', { zoom: $event })"
    />

    <StyleDataControl
      v-else-if="dataValue"
      :field="props.field"
      :value="dataValue"
      :properties="props.properties"
      @change="emit('change', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import StyleChoiceInput from './StyleChoiceInput.vue'
import StyleColorInput from './StyleColorInput.vue'
import StyleDataControl from './StyleDataControl.vue'
import StyleIconPicker from './StyleIconPicker.vue'
import StyleSliderInput from './StyleSliderInput.vue'
import StyleZoomStops from './StyleZoomStops.vue'
import type { StyleControlField, StylePropertySummary, StyleValueMode } from '../types'
import { isNumberZoomValue } from '../utils/styleControls'
import {
  VALUE_MODE_LABELS,
  isInterpolateValue,
  isMatchValue,
  isStepsValue,
  modesFor,
  supportsMode,
  switchValueMode,
  valueModeOf,
} from '../utils/styleDataControls'

/**
 * Control de una propiedad de `LayerStyle` que puede ser fija o calculada:
 * elige el modo (fijo, por zoom en los números, por categorías, por clases
 * o con una rampa) y muestra su editor: un color, un número o una opción de
 * una lista. Es controlado: emite el valor nuevo,
 * o `undefined` para volver al valor por defecto de la librería.
 *
 * @example
 * <StyleValueControl id="st-radius" :field="field" :value="value" :properties="properties" @change="set" />
 */

const EXPRESSION = 'expression'
const DATA_MODES: StyleValueMode[] = ['match', 'steps', 'interpolate']

const props = defineProps<{
  /** Id del editor principal, para la `<label>`. */
  id: string
  /** Propiedad que edita. */
  field: StyleControlField
  /** Valor actual en el estilo (cualquier forma de `StyleValue`). */
  value: unknown
  /** Propiedades de los datos de prueba, para los modos que dependen de ellas. */
  properties: StylePropertySummary[]
}>()
const emit = defineEmits<{ change: [value: unknown] }>()

const mode = computed(() => valueModeOf(props.value, props.field))
// Un modo de datos sin ninguna propiedad que le sirva no se puede elegir.
const modeOptions = computed(() =>
  modesFor(props.field).map((option) => ({
    mode: option,
    label: VALUE_MODE_LABELS[option],
    isDisabled:
      DATA_MODES.includes(option) &&
      option !== mode.value &&
      !props.properties.some((property) => supportsMode(property, option)),
  })),
)
// Las propiedades que solo admiten un modo no enseñan el selector.
const hasModeChoice = computed(() => modeOptions.value.length > 1 || mode.value === null)
// Una opción obligatoria (el tipo de trama) no se puede quitar; el resto
// enseña cuál es la de la librería.
const unsetChoiceLabel = computed(() => {
  if (props.field.isRequired) return undefined
  if (props.field.unsetLabel) return props.field.unsetLabel
  const fallback = props.field.options?.find((option) => option.value === props.field.fallback)
  return fallback ? `Por defecto (${fallback.label.toLowerCase()})` : 'Por defecto'
})
const fixedNumber = computed(() =>
  typeof props.value === 'number' ? props.value : Number(props.field.fallback ?? 0),
)
const dataValue = computed(() => {
  const { value, field } = props
  if (
    isMatchValue(value, field) ||
    isStepsValue(value, field) ||
    isInterpolateValue(value, field)
  ) {
    return value
  }
  return null
})

function handleModeChange(event: Event): void {
  const next = (event.target as HTMLSelectElement).value as StyleValueMode
  emit('change', switchValueMode(next, props.value, props.field, props.properties))
}
</script>

<style scoped lang="scss">
.st-value {
  display: grid;
  gap: 6px;
  min-width: 0;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  &__label {
    color: var(--pg-text-muted);
  }

  &__mode {
    padding: 2px 4px;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background-color: var(--pg-surface);
    color: var(--pg-text);
    font-size: 0.75rem;
  }

  &__fixed {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  &__reset {
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background: none;
    color: var(--pg-text);
    cursor: pointer;

    &:disabled {
      opacity: 0.4;
      cursor: default;
    }
  }

  &__note {
    margin: 0;
    color: var(--pg-text-muted);
    font-style: italic;
  }
}
</style>
