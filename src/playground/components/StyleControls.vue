<template>
  <div class="st-controls">
    <fieldset v-for="section in sections" :key="section.id" class="st-controls__section">
      <legend class="st-controls__legend">{{ section.title }}</legend>
      <div
        v-for="row in section.rows"
        :key="row.id"
        class="st-controls__row"
        :class="{ 'st-controls__row--wide': row.isZoom }"
      >
        <label class="st-controls__label" :for="row.id">{{ row.field.label }}</label>

        <p v-if="row.isExpression" :id="row.id" class="st-controls__note">
          Calculado con una expresión: edítalo en el JSON.
        </p>

        <div v-else-if="row.field.kind === 'color'" class="st-controls__control">
          <select
            :id="row.id"
            class="st-controls__select"
            :value="row.colorMode"
            @change="handleColorModeChange(row.field, $event)"
          >
            <option :value="UNSET">{{ row.unsetLabel }}</option>
            <option v-for="option in THEME_COLOR_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
            <option :value="CUSTOM">Personalizado</option>
          </select>
          <input
            v-if="row.colorMode === CUSTOM"
            type="color"
            class="st-controls__color"
            :value="row.hex"
            :aria-label="`${row.field.label}: color personalizado`"
            @input="handleInput(row.field, inputValue($event))"
          />
        </div>

        <StyleNumberControl
          v-else-if="row.field.kind === 'range'"
          :id="row.id"
          :field="row.field"
          :value="row.value"
          @change="handleInput(row.field, $event)"
        />

        <select
          v-else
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
    </fieldset>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import StyleNumberControl from './StyleNumberControl.vue'
import type { LayerStyle } from '@/map/types/style'
import type { StyleControlField } from '../types'
import {
  DASH_OPTIONS,
  STYLE_CONTROL_SECTIONS,
  THEME_COLOR_OPTIONS,
  dashOptionIndex,
  getStyleValue,
  isHexColor,
  isNumberZoomValue,
  isStyleExpression,
  setStyleValue,
} from '../utils/styleControls'

/**
 * Controles de formulario (selectores de color, deslizadores y trazos) para
 * jugar con un `LayerStyle` sin escribir JSON. Es controlado: recibe el
 * estilo y emite una copia con el cambio, que el editor JSON refleja al
 * momento. Los números pueden ser fijos o por zoom; el resto de expresiones
 * (`match`, `interpolate`...) se editan en el JSON.
 *
 * @example
 * <StyleControls :style-value="style" @change="style = $event" />
 */

const UNSET = ''
const CUSTOM = 'custom'
const DEFAULT_PICKER_COLOR = '#2563eb'

const props = defineProps<{ styleValue: LayerStyle }>()
const emit = defineEmits<{ change: [style: LayerStyle] }>()

const sections = computed(() =>
  STYLE_CONTROL_SECTIONS.map((section) => ({
    ...section,
    rows: section.fields.map((field) => describeRow(field)),
  })),
)

function describeRow(field: StyleControlField): {
  field: StyleControlField
  id: string
  value: unknown
  isExpression: boolean
  isZoom: boolean
  colorMode: string
  unsetLabel: string
  hex: string
  dashIndex: number
} {
  const value = getStyleValue(props.styleValue, field.path)
  const isThemeColor = THEME_COLOR_OPTIONS.some((option) => option.value === value)
  const isZoom = field.kind === 'range' && isNumberZoomValue(value)
  return {
    field,
    id: `st-control-${field.path.join('-')}`,
    value,
    isExpression: isStyleExpression(value) && !isZoom,
    isZoom,
    colorMode: value === undefined ? UNSET : isThemeColor ? String(value) : CUSTOM,
    // Sin `fallback` el color se hereda del general (o del tema).
    unsetLabel: field.fallback === undefined ? 'Heredado' : 'Por defecto',
    hex: isHexColor(value)
      ? value
      : isHexColor(field.fallback)
        ? field.fallback
        : DEFAULT_PICKER_COLOR,
    dashIndex: dashOptionIndex(value),
  }
}

function inputValue(event: Event): string {
  return (event.target as HTMLInputElement | HTMLSelectElement).value
}

function handleInput(field: StyleControlField, value: unknown): void {
  emit('change', setStyleValue(props.styleValue, field.path, value))
}

function handleColorModeChange(field: StyleControlField, event: Event): void {
  const mode = inputValue(event)
  if (mode === UNSET) return handleInput(field, undefined)
  if (mode !== CUSTOM) return handleInput(field, mode)
  // Al pasar a libre se parte del color que muestra el selector.
  const current = getStyleValue(props.styleValue, field.path)
  handleInput(field, isHexColor(current) ? current : describeRow(field).hex)
}

function handleDashChange(field: StyleControlField, event: Event): void {
  const option = DASH_OPTIONS[Number(inputValue(event))]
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
    gap: 8px;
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
    display: grid;
    grid-template-columns: minmax(0, 9rem) minmax(0, 1fr);
    align-items: center;
    gap: 8px;
  }

  // Con paradas de zoom el control necesita todo el ancho: la etiqueta va encima.
  &__row--wide {
    grid-template-columns: minmax(0, 1fr);
  }

  &__label {
    color: var(--pg-text-muted);
  }

  &__control {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  &__select {
    min-width: 0;
    padding: 4px 6px;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background-color: var(--pg-surface);
    color: var(--pg-text);
  }

  &__color {
    width: 2rem;
    height: 1.6rem;
    padding: 0;
    border: 1px solid var(--pg-border);
    border-radius: 4px;
    background: none;
  }

  &__note {
    margin: 0;
    color: var(--pg-text-muted);
    font-style: italic;
  }
}
</style>
