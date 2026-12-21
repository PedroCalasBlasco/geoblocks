<template>
  <div class="st-stops">
    <div class="st-stops__row">
      <span class="st-stops__name">{{ tx(TEXT.property) }}</span>
      <select
        class="st-stops__property"
        :value="props.value.property"
        :aria-label="tx(TEXT.propertyOf, { label })"
        @change="
          emit(
            'change',
            changeDataProperty(props.value, selectValue($event), props.field, props.properties),
          )
        "
      >
        <option v-if="!hasCurrentProperty" :value="props.value.property" disabled>
          {{ tx(TEXT.notInData, { property: props.value.property }) }}
        </option>
        <option
          v-for="property in compatibleProperties"
          :key="property.name"
          :value="property.name"
        >
          {{ property.name }}
        </option>
      </select>
    </div>

    <template v-if="isMatchValue(props.value, props.field)">
      <ul class="st-stops__list">
        <li
          v-for="(categoryValue, category) in props.value.match"
          :key="category"
          class="st-stops__row"
        >
          <span class="st-stops__name" :title="String(category)">{{ category }}</span>
          <StyleVisualInput
            :label="tx(TEXT.categoryOf, { label, category })"
            :field="props.field"
            :value="categoryValue"
            @change="emitMatch(setCategoryValue(props.value, String(category), $event))"
          />
          <button
            type="button"
            class="st-stops__button"
            :aria-label="tx(TEXT.removeCategory, { category })"
            @click="emitMatch(removeCategory(props.value, String(category)))"
          >
            ×
          </button>
        </li>
      </ul>
      <select
        v-if="missingCategories.length > 0"
        class="st-stops__key st-stops__add"
        :aria-label="tx(TEXT.addCategoryOf, { label })"
        @change="handleAddCategory"
      >
        <option value="" selected>{{ tx(TEXT.addCategory) }}</option>
        <option v-for="category in missingCategories" :key="category" :value="category">
          {{ category }}
        </option>
      </select>
    </template>

    <div v-if="'default' in props.value" class="st-stops__row">
      <span class="st-stops__name">{{ defaultLabel }}</span>
      <StyleVisualInput
        :label="`${label}: ${defaultLabel.toLowerCase()}`"
        :field="props.field"
        :value="props.value.default"
        @change="emit('change', { ...props.value, default: $event })"
      />
    </div>

    <template v-if="stops">
      <ol class="st-stops__list">
        <!-- Lista posicional: la parada es su posición en el array. -->
        <li v-for="(stop, index) in stops" :key="index" class="st-stops__row">
          <input
            type="number"
            step="any"
            class="st-stops__key"
            :value="stop[0]"
            :aria-label="tx(isSteps ? TEXT.breakOf : TEXT.valueOf, { label, n: index + 1 })"
            @change="handleKeyChange(index, $event)"
          />
          <StyleVisualInput
            :label="tx(TEXT.fromOf, { label, value: stop[0] })"
            :field="props.field"
            :value="stop[1]"
            @change="handleStopChange(index, [stop[0], $event])"
          />
          <button
            type="button"
            class="st-stops__button"
            :disabled="stops.length <= minStops"
            :aria-label="tx(isSteps ? TEXT.removeBreak : TEXT.removeValue, { value: stop[0] })"
            @click="emitStops(removeStop(stops, index, minStops))"
          >
            ×
          </button>
        </li>
      </ol>
      <button
        type="button"
        class="st-stops__button st-stops__add"
        @click="emitStops(addDataStop(stops))"
      >
        {{ tx(isSteps ? TEXT.addClass : TEXT.addStop) }}
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import StyleVisualInput from './StyleVisualInput.vue'
import type { LocalizedText, StyleControlField, StylePropertySummary } from '../types'
import { addDataStop, removeStop, updateStop, type Stop } from '../utils/styleControls'
import {
  changeDataProperty,
  isMatchValue,
  isStepsValue,
  nextCategoryValue,
  removeCategory,
  setCategoryValue,
  supportsMode,
  type InterpolateValue,
  type MatchValue,
  type StepsValue,
  type VisualValue,
} from '../utils/styleDataControls'
import { usePlaygroundText } from '../utils/text'

/**
 * Editor de un valor que depende de una propiedad de los datos: por
 * categorías (`match`), por clases (`steps`) o con una rampa
 * (`interpolate`). Elige la propiedad entre las de los datos de prueba y
 * edita cada categoría o parada. Es controlado: emite el valor nuevo.
 *
 * @example
 * <StyleDataControl :field="field" :value="value" :properties="properties" @change="set" />
 */

const TEXT = {
  property: { es: 'Propiedad', en: 'Property' },
  propertyOf: { es: '{label}: propiedad', en: '{label}: property' },
  notInData: { es: '{property} (no está en los datos)', en: '{property} (not in the data)' },
  categoryOf: { es: '{label} de {category}', en: '{label} for {category}' },
  removeCategory: { es: 'Quitar la categoría {category}', en: 'Remove category {category}' },
  addCategory: { es: 'Añadir categoría…', en: 'Add category…' },
  addCategoryOf: { es: '{label}: añadir categoría', en: '{label}: add category' },
  below: { es: 'Por debajo', en: 'Below' },
  rest: { es: 'Resto', en: 'Rest' },
  breakOf: { es: '{label}: corte {n}', en: '{label}: break {n}' },
  valueOf: { es: '{label}: valor {n}', en: '{label}: value {n}' },
  fromOf: { es: '{label} desde {value}', en: '{label} from {value}' },
  removeBreak: { es: 'Quitar el corte {value}', en: 'Remove break {value}' },
  removeValue: { es: 'Quitar el valor {value}', en: 'Remove value {value}' },
  addClass: { es: 'Añadir clase', en: 'Add class' },
  addStop: { es: 'Añadir parada', en: 'Add stop' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  field: StyleControlField
  value: MatchValue | StepsValue | InterpolateValue
  properties: StylePropertySummary[]
}>()
const emit = defineEmits<{ change: [value: unknown] }>()

const { tx } = usePlaygroundText()

const label = computed(() => tx(props.field.label))
const mode = computed(() => {
  if (isMatchValue(props.value, props.field)) return 'match'
  return isStepsValue(props.value, props.field) ? 'steps' : 'interpolate'
})
const isSteps = computed(() => mode.value === 'steps')
const compatibleProperties = computed(() =>
  props.properties.filter((property) => supportsMode(property, mode.value)),
)
const hasCurrentProperty = computed(() =>
  compatibleProperties.value.some((property) => property.name === props.value.property),
)
const missingCategories = computed(() => {
  if (!isMatchValue(props.value, props.field)) return []
  const present = new Set(Object.keys(props.value.match))
  const summary = props.properties.find((property) => property.name === props.value.property)
  return (summary?.categories ?? []).filter((category) => !present.has(category))
})
const stops = computed<Stop<VisualValue>[] | null>(() => {
  if ('steps' in props.value) return props.value.steps
  return 'interpolate' in props.value ? props.value.interpolate : null
})
// Unas clases con un solo corte siguen siendo dos clases (con el `default`);
// una rampa necesita dos paradas.
const minStops = computed(() => (isSteps.value ? 1 : 2))
const defaultLabel = computed(() => tx(isSteps.value ? TEXT.below : TEXT.rest))

function selectValue(event: Event): string {
  return (event.target as HTMLInputElement | HTMLSelectElement).value
}

function emitMatch(value: MatchValue): void {
  emit('change', value)
}

function emitStops(next: Stop<VisualValue>[]): void {
  emit('change', { ...props.value, [isSteps.value ? 'steps' : 'interpolate']: next })
}

function handleStopChange(index: number, stop: Stop<VisualValue>): void {
  if (stops.value) emitStops(updateStop(stops.value, index, stop))
}

function handleKeyChange(index: number, event: Event): void {
  const input = event.target as HTMLInputElement
  const stop = stops.value?.[index]
  if (!stops.value || !stop) return
  const next =
    input.value === ''
      ? stops.value
      : updateStop(stops.value, index, [Number(input.value), stop[1]])
  // Un corte repetido o vacío no cambia nada: el campo vuelve al de verdad.
  if (next === stops.value) {
    input.value = String(stop[0])
    return
  }
  emitStops(next)
}

function handleAddCategory(event: Event): void {
  const select = event.target as HTMLSelectElement
  const category = select.value
  // El selector es una acción, no un valor: vuelve siempre a "Añadir categoría…".
  select.value = ''
  if (!category || !isMatchValue(props.value, props.field)) return
  emitMatch(setCategoryValue(props.value, category, nextCategoryValue(props.value, props.field)))
}
</script>

<style scoped lang="scss">
@use '../styles/style-controls';

.st-stops__property {
  flex: 1;
  min-width: 0;
  padding: 4px 6px;
  border: 1px solid var(--pg-border);
  border-radius: 6px;
  background-color: var(--pg-surface);
  color: var(--pg-text);
}
</style>
