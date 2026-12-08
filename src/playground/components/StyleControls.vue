<template>
  <div class="st-controls">
    <fieldset v-for="section in sections" :key="section.id" class="st-controls__section">
      <legend class="st-controls__legend">{{ section.title }}</legend>
      <template v-for="row in section.rows" :key="row.id">
        <div v-if="row.field.kind === 'dash'" class="st-controls__row">
          <label class="st-controls__label" :for="row.id">{{ row.field.label }}</label>
          <select
            :id="row.id"
            class="st-controls__select"
            :value="row.dashIndex"
            @change="handleDashChange(row.field, $event)"
          >
            <option v-for="(option, index) in DASH_OPTIONS" :key="option.label" :value="index">
              {{ option.label }}
            </option>
            <option v-if="row.dashIndex === -1" :value="-1" disabled>Otro (en el JSON)</option>
          </select>
        </div>
        <StyleValueControl
          v-else
          :id="row.id"
          :field="row.field"
          :value="row.value"
          :properties="props.properties"
          @change="handleInput(row.field, $event)"
        />
      </template>
    </fieldset>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import StyleValueControl from './StyleValueControl.vue'
import type { LayerStyle } from '@/map/types/style'
import type { StyleControlField, StylePropertySummary } from '../types'
import {
  DASH_OPTIONS,
  STYLE_CONTROL_SECTIONS,
  dashOptionIndex,
  getStyleValue,
  setStyleValue,
} from '../utils/styleControls'

/**
 * Controles de formulario para jugar con un `LayerStyle` sin escribir JSON:
 * colores, radios, grosores, opacidades y trazos, cada uno fijo, por zoom
 * (los números) o según una propiedad de los datos. Es controlado: recibe el
 * estilo y emite una copia con el cambio, que el editor JSON refleja al
 * momento. Las expresiones que no saben editar remiten al JSON.
 *
 * @example
 * <StyleControls :style-value="style" :properties="properties" @change="style = $event" />
 */

const props = defineProps<{
  /** Estilo que se edita. */
  styleValue: LayerStyle
  /** Propiedades de los datos de prueba, para los modos que dependen de ellas. */
  properties: StylePropertySummary[]
}>()
const emit = defineEmits<{ change: [style: LayerStyle] }>()

const sections = computed(() =>
  STYLE_CONTROL_SECTIONS.map((section) => ({
    ...section,
    rows: section.fields.map((field) => {
      const value = getStyleValue(props.styleValue, field.path)
      return {
        field,
        id: `st-control-${field.path.join('-')}`,
        value,
        dashIndex: dashOptionIndex(value),
      }
    }),
  })),
)

function handleInput(field: StyleControlField, value: unknown): void {
  emit('change', setStyleValue(props.styleValue, field.path, value))
}

function handleDashChange(field: StyleControlField, event: Event): void {
  const option = DASH_OPTIONS[Number((event.target as HTMLSelectElement).value)]
  if (!option) return
  handleInput(field, option.value && [...option.value])
}
</script>

<style scoped lang="scss">
.st-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 0.8rem;

  &__section {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 8px 10px 10px;
    border: 1px solid var(--pg-border);
    border-radius: 8px;
  }

  &__legend {
    padding: 0 4px;
    font-weight: 600;
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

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
}
</style>
