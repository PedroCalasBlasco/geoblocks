<template>
  <div v-if="props.field.kind === 'dash'" class="st-row">
    <label class="st-row__label" :for="props.id">{{ label }}</label>
    <select :id="props.id" class="st-row__select" :value="dashIndex" @change="handleDashChange">
      <option v-for="(option, index) in DASH_OPTIONS" :key="index" :value="index">
        {{ tx(option.label) }}
      </option>
      <option v-if="dashIndex === -1" :value="-1" disabled>{{ tx(TEXT.otherDash) }}</option>
    </select>
  </div>
  <StyleTextInput
    v-else-if="props.field.kind === 'text'"
    :id="props.id"
    :label="label"
    :value="props.value"
    :properties="props.properties"
    @change="emit('change', $event)"
  />
  <StyleGlowInput
    v-else-if="props.field.kind === 'glow'"
    :id="props.id"
    :label="label"
    :value="props.value"
    :unset-label="props.field.unsetLabel && tx(props.field.unsetLabel)"
    @change="emit('change', $event)"
  />
  <label v-else-if="props.field.kind === 'boolean'" class="st-row__check">
    <input :id="props.id" type="checkbox" :checked="isChecked" @change="handleCheck" />
    {{ label }}
  </label>
  <StyleAggregateEditor
    v-else-if="props.field.kind === 'aggregate'"
    :value="props.value"
    :properties="props.properties"
    @change="emit('change', $event)"
  />
  <template v-else-if="props.field.kind === 'gradient' || props.field.kind === 'donut'">
    <StyleGradientStops
      v-if="props.field.kind === 'gradient' && isGradientValue(props.value)"
      :stops="props.value"
      @change="emit('change', $event)"
    />
    <StyleDataControl
      v-else-if="donutMatch"
      :field="DONUT_FIELD"
      :value="donutMatch"
      :properties="props.properties"
      @change="handleDonutChange"
    />
    <p v-else class="st-row__note">{{ tx(TEXT.notEditable) }}</p>
  </template>
  <StyleValueControl
    v-else
    :id="props.id"
    :field="props.field"
    :value="props.value"
    :properties="props.properties"
    @change="emit('change', $event)"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import StyleAggregateEditor from './StyleAggregateEditor.vue'
import StyleDataControl from './StyleDataControl.vue'
import StyleGlowInput from './StyleGlowInput.vue'
import StyleGradientStops from './StyleGradientStops.vue'
import StyleTextInput from './StyleTextInput.vue'
import StyleValueControl from './StyleValueControl.vue'
import type { LocalizedText, StyleControlField, StylePropertySummary } from '../types'
import { DASH_OPTIONS, dashOptionIndex, isGradientValue } from '../utils/styleControls'
import { donutAsMatch, isMatchValue, matchAsDonut } from '../utils/styleDataControls'
import { usePlaygroundText } from '../utils/text'

/**
 * Una fila de los controles de estilo: elige el editor según el tipo del
 * control (trazo, texto, brillo, casilla, resúmenes, degradado, anillo o un
 * valor con sus modos). Es controlado: emite el valor nuevo de la propiedad.
 *
 * @example
 * <StyleFieldRow id="st-x" :field="field" :value="value" :properties="properties" @change="set" />
 */

/** El anillo se edita como un `match` de colores. */
const DONUT_FIELD: StyleControlField = {
  path: ['cluster', 'donut'],
  label: { es: 'Color', en: 'Color' },
  kind: 'color',
}
const TEXT = {
  otherDash: { es: 'Otro (en el JSON)', en: 'Other (in the JSON)' },
  notEditable: {
    es: 'No editable aquí: edítalo en el JSON.',
    en: 'Not editable here: edit it in the JSON.',
  },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  /** Id del editor principal, para su `<label>`. */
  id: string
  /** Control que se pinta. */
  field: StyleControlField
  /** Valor actual de la propiedad. */
  value: unknown
  /** Propiedades que ofrecen los modos de datos de este control. */
  properties: StylePropertySummary[]
}>()
const emit = defineEmits<{ change: [value: unknown] }>()

const { tx } = usePlaygroundText()

const label = computed(() => tx(props.field.label))

const dashIndex = computed(() => dashOptionIndex(props.value))
const isChecked = computed(() =>
  props.value === undefined ? props.field.defaultChecked === true : props.value === true,
)
const donutMatch = computed(() => (props.field.kind === 'donut' ? donutAsMatch(props.value) : null))

function handleDashChange(event: Event): void {
  const option = DASH_OPTIONS[Number((event.target as HTMLSelectElement).value)]
  if (option) emit('change', option.value && [...option.value])
}

function handleCheck(event: Event): void {
  const checked = (event.target as HTMLInputElement).checked
  // Igual que el valor por defecto de la librería: la propiedad sobra.
  emit('change', checked === (props.field.defaultChecked === true) ? undefined : checked)
}

function handleDonutChange(value: unknown): void {
  if (isMatchValue(value, DONUT_FIELD)) emit('change', matchAsDonut(value, props.value))
}
</script>

<style scoped lang="scss">
.st-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  &__label {
    color: var(--pg-text-muted);
  }

  &__select {
    min-width: 0;
    padding: 4px 6px;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background-color: var(--pg-surface);
    color: var(--pg-text);
  }

  &__check {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
  }

  &__note {
    margin: 0;
    color: var(--pg-text-muted);
    font-style: italic;
  }
}
</style>
