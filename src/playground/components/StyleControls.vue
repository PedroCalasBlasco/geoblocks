<template>
  <div class="st-controls">
    <fieldset v-for="section in sections" :key="section.id" class="st-controls__section">
      <legend class="st-controls__legend">{{ section.title }}</legend>
      <label v-if="section.toggle" class="st-controls__toggle">
        <input
          type="checkbox"
          :checked="section.isOn"
          @change="handleToggle(section.toggle, $event)"
        />
        {{ section.toggle.label }}
      </label>
      <template v-if="section.isOn">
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
          <StyleTextInput
            v-else-if="row.field.kind === 'text'"
            :id="row.id"
            :label="row.field.label"
            :value="row.value"
            :properties="props.properties"
            @change="handleInput(row.field, $event, section.toggle)"
          />
          <StyleGlowInput
            v-else-if="row.field.kind === 'glow'"
            :id="row.id"
            :label="row.field.label"
            :value="row.value"
            :unset-label="row.field.unsetLabel"
            @change="handleInput(row.field, $event, section.toggle)"
          />
          <label v-else-if="row.field.kind === 'boolean'" class="st-controls__toggle">
            <input
              :id="row.id"
              type="checkbox"
              :checked="row.value === true"
              @change="handleInput(row.field, isChecked($event) || undefined, section.toggle)"
            />
            {{ row.field.label }}
          </label>
          <template v-else-if="row.field.kind === 'gradient'">
            <StyleGradientStops
              v-if="isGradientValue(row.value)"
              :stops="row.value"
              @change="handleInput(row.field, $event, section.toggle)"
            />
            <p v-else class="st-controls__note">Degradado no editable aquí: edítalo en el JSON.</p>
          </template>
          <StyleValueControl
            v-else
            :id="row.id"
            :field="row.field"
            :value="row.value"
            :properties="props.properties"
            @change="handleInput(row.field, $event, section.toggle)"
          />
        </template>
      </template>
    </fieldset>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import StyleGlowInput from './StyleGlowInput.vue'
import StyleGradientStops from './StyleGradientStops.vue'
import StyleTextInput from './StyleTextInput.vue'
import StyleValueControl from './StyleValueControl.vue'
import type { LayerStyle } from '@/map/types/style'
import type {
  StyleControlField,
  StyleControlSection,
  StyleControlToggle,
  StylePropertySummary,
} from '../types'
import {
  DASH_OPTIONS,
  dashOptionIndex,
  getStyleValue,
  isFieldVisible,
  isGradientValue,
  isSectionOn,
  isToggleOn,
  setFieldValue,
  setToggle,
} from '../utils/styleControls'

/**
 * Controles de formulario para jugar con un `LayerStyle` sin escribir JSON:
 * colores, radios, grosores, opacidades, trazos y las piezas de cada
 * geometría (borde y flechas de las líneas, trama y extrusión de los
 * polígonos...), cada valor fijo, por zoom (los números) o según una
 * propiedad de los datos. Las piezas opcionales se activan con una casilla. Es controlado: recibe el
 * estilo y emite una copia con el cambio, que el editor JSON refleja al
 * momento. Las expresiones que no saben editar remiten al JSON.
 *
 * @example
 * <StyleControls :style-value="style" :sections="sections" :properties="properties" @change="style = $event" />
 */

const props = defineProps<{
  /** Estilo que se edita. */
  styleValue: LayerStyle
  /** Grupos de controles que se enseñan (dependen del grupo del preset). */
  sections: StyleControlSection[]
  /** Propiedades de los datos de prueba, para los modos que dependen de ellas. */
  properties: StylePropertySummary[]
}>()
const emit = defineEmits<{ change: [style: LayerStyle] }>()

const sections = computed(() =>
  // Un grupo que depende de una casilla apagada (la posición, sin etiquetas)
  // no se enseña entero.
  props.sections
    .filter((section) => !section.dependsOn || isToggleOn(props.styleValue, section.dependsOn))
    .map((section) => ({
      ...section,
      isOn: isSectionOn(props.styleValue, section),
      rows: section.fields
        .filter((field) => isFieldVisible(props.styleValue, field))
        .map((field) => {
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

function handleInput(field: StyleControlField, value: unknown, toggle?: StyleControlToggle): void {
  emit('change', setFieldValue(props.styleValue, field, value, toggle))
}

function isChecked(event: Event): boolean {
  return (event.target as HTMLInputElement).checked
}

function handleToggle(toggle: StyleControlToggle, event: Event): void {
  emit('change', setToggle(props.styleValue, toggle, isChecked(event)))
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

  &__toggle {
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
