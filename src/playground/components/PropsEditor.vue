<template>
  <form class="pg-props-editor" @submit.prevent>
    <p v-if="editable.length === 0" class="pg-props-editor__empty">
      {{ tx(TEXT.noProps) }}
    </p>
    <div v-for="field in editable" :key="field.key" class="pg-props-editor__field">
      <label class="pg-props-editor__label" :for="`field-${field.key}`">{{
        tx(field.label)
      }}</label>

      <select
        v-if="field.type === 'select'"
        :id="`field-${field.key}`"
        class="pg-props-editor__control"
        :value="props.values[field.key]"
        @change="handleInput(field, $event)"
      >
        <option v-for="option in optionsOf(field)" :key="option" :value="option">
          {{ optionLabel(field, option) }}
        </option>
      </select>

      <label v-else-if="field.type === 'boolean'" class="pg-props-editor__checkbox">
        <input
          :id="`field-${field.key}`"
          type="checkbox"
          :checked="Boolean(props.values[field.key])"
          @change="handleInput(field, $event)"
        />
        <span>{{ props.values[field.key] ? 'true' : 'false' }}</span>
      </label>

      <JsonField
        v-else-if="field.type === 'json'"
        :id="`field-${field.key}`"
        :value="props.values[field.key]"
        @change="emit('update-field', field.key, $event)"
      />

      <input
        v-else-if="field.type === 'number'"
        :id="`field-${field.key}`"
        class="pg-props-editor__control"
        type="number"
        :value="props.values[field.key]"
        :min="field.min"
        :max="field.max"
        :step="field.step ?? 1"
        @input="handleInput(field, $event)"
      />

      <div v-else-if="field.type === 'color'" class="pg-props-editor__color-row">
        <input
          :id="`field-${field.key}`"
          type="color"
          class="pg-props-editor__color-swatch"
          :value="props.values[field.key]"
          @input="handleInput(field, $event)"
        />
        <input
          type="text"
          class="pg-props-editor__control"
          :value="props.values[field.key]"
          :aria-label="`${tx(field.label)} (hex)`"
          @input="handleInput(field, $event)"
        />
      </div>

      <input
        v-else
        :id="`field-${field.key}`"
        class="pg-props-editor__control"
        type="text"
        :value="props.values[field.key]"
        @input="handleInput(field, $event)"
      />

      <p v-if="field.description" class="pg-props-editor__hint">{{ tx(field.description) }}</p>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import JsonField from './JsonField.vue'
import type { PropField } from '../propTypes'
import type { LocalizedText } from '../types'
import { usePlaygroundText } from '../utils/text'

const TEXT = {
  noProps: {
    es: 'Este componente no tiene props editables en el playground.',
    en: 'This component has no editable props in the playground.',
  },
  noValue: { es: '(sin valor)', en: '(no value)' },
} satisfies Record<string, LocalizedText>

/**
 * Formulario genérico que renderiza un control por cada prop declarada en
 * `schema`, y notifica cambios al padre (que es quien posee el estado real).
 */
const props = defineProps<{
  schema: PropField[]
  /**
   * Valores actuales, indexados por prop. Solo las claves declaradas en
   * `schema` son leídas/escritas por este formulario (siempre primitivas);
   * el objeto puede contener además otras claves no editables aquí (p. ej.
   * estado complejo sincronizado directamente por el propio widget).
   */
  values: Record<string, unknown>
}>()

const emit = defineEmits<{
  'update-field': [key: string, value: unknown]
}>()

const { tx } = usePlaygroundText()

/** Campos editables (los `docOnly` solo se documentan). */
const editable = computed(() => props.schema.filter((field) => !field.docOnly))

/** Opciones de un select: las calculadas con los valores actuales, si las hay. */
function optionsOf(field: PropField): string[] {
  return field.optionsFrom?.(props.values) ?? field.options ?? []
}

/** Texto de una opción: "sin valor" la vacía, su etiqueta si la tiene, o el propio valor. */
function optionLabel(field: PropField, option: string): string {
  if (option === '') return tx(TEXT.noValue)
  const label = field.optionLabels?.[option]
  return label ? tx(label) : option
}

function handleInput(field: PropField, event: Event): void {
  const target = event.target as HTMLInputElement | HTMLSelectElement
  if (field.type === 'boolean') {
    emit('update-field', field.key, (target as HTMLInputElement).checked)
    return
  }
  if (field.type === 'number') {
    emit('update-field', field.key, Number(target.value))
    return
  }
  emit('update-field', field.key, target.value)
}
</script>

<style scoped lang="scss">
.pg-props-editor {
  display: flex;
  flex-direction: column;
  gap: 16px;

  &__empty {
    font-size: 0.85rem;
    color: var(--pg-text-muted);
    margin: 0;
  }

  &__field {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__label {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--pg-text-muted);
  }

  &__control {
    padding: 6px 8px;
    border-radius: 6px;
    border: 1px solid var(--pg-border);
    background-color: var(--pg-surface);
    color: var(--pg-text);
    font-size: 0.85rem;

    &:focus-visible {
      outline: 2px solid var(--pg-primary);
      outline-offset: 1px;
    }
  }

  &__color-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  &__color-swatch {
    flex-shrink: 0;
    width: 32px;
    height: 30px;
    padding: 2px;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background-color: var(--pg-surface);
    cursor: pointer;
  }

  &__checkbox {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.85rem;
    cursor: pointer;
  }

  &__hint {
    margin: 0;
    font-size: 0.72rem;
    color: var(--pg-text-muted);
  }
}
</style>
