<template>
  <div class="st-controls">
    <fieldset v-for="section in sections" :key="section.id" class="st-controls__section">
      <legend class="st-controls__legend">{{ tx(section.title) }}</legend>
      <label v-if="section.toggle" class="st-controls__toggle">
        <input
          type="checkbox"
          :checked="section.isOn"
          @change="handleToggle(section.toggle, $event)"
        />
        {{ tx(section.toggle.label) }}
      </label>
      <template v-if="section.isOn">
        <StyleFieldRow
          v-for="row in section.rows"
          :id="row.id"
          :key="row.id"
          :field="row.field"
          :value="row.value"
          :properties="row.properties"
          @change="handleInput(row.field, $event, section.toggle)"
        />
      </template>
    </fieldset>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import StyleFieldRow from './StyleFieldRow.vue'
import type { LayerStyle } from '@/map/types/style'
import type {
  StyleControlField,
  StyleControlSection,
  StyleControlToggle,
  StylePropertySummary,
} from '../types'
import {
  getStyleValue,
  isFieldVisible,
  isSectionOn,
  isToggleOn,
  setFieldValue,
  setToggle,
} from '../utils/styleControls'
import { clusterProperties } from '../utils/styleDataControls'
import { usePlaygroundText } from '../utils/text'

/**
 * Controles de formulario para jugar con un `LayerStyle` sin escribir JSON:
 * colores, radios, grosores, opacidades, trazos y las piezas de cada
 * geometría (borde y flechas de las líneas, trama y extrusión de los
 * polígonos, grupos de puntos...), cada valor fijo, por zoom (los números) o
 * según una propiedad de los datos. Las piezas opcionales se activan con una
 * casilla. Es controlado: recibe el estilo y emite una copia con el cambio,
 * que el editor JSON refleja al momento. Las expresiones que no saben editar
 * remiten al JSON.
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

const { tx } = usePlaygroundText()

// Los grupos de puntos tienen sus propias propiedades: `point_count` y sus resúmenes.
const groupProperties = computed(() =>
  clusterProperties(getStyleValue(props.styleValue, ['cluster', 'aggregate']), props.properties),
)
const sections = computed(() =>
  // Un grupo que depende de una casilla apagada (la posición, sin etiquetas)
  // o de una pieza que la capa no tiene (el flujo, sin línea) no se enseña.
  props.sections
    .filter((section) => !section.dependsOn || isToggleOn(props.styleValue, section.dependsOn))
    .filter(
      (section) =>
        !section.requires || getStyleValue(props.styleValue, section.requires) !== undefined,
    )
    .map((section) => ({
      ...section,
      isOn: isSectionOn(props.styleValue, section),
      rows: section.fields
        .filter((field) => isFieldVisible(props.styleValue, field))
        .map((field) => ({
          field,
          id: `st-control-${field.path.join('-')}`,
          value: getStyleValue(props.styleValue, field.path),
          properties: propertiesFor(field),
        })),
    })),
)

function propertiesFor(field: StyleControlField): StylePropertySummary[] {
  if (field.propertySource === 'none') return []
  return field.propertySource === 'cluster' ? groupProperties.value : props.properties
}

function handleInput(field: StyleControlField, value: unknown, toggle?: StyleControlToggle): void {
  emit('change', setFieldValue(props.styleValue, field, value, toggle))
}

function handleToggle(toggle: StyleControlToggle, event: Event): void {
  const isOn = (event.target as HTMLInputElement).checked
  emit('change', setToggle(props.styleValue, toggle, isOn, props.properties))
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

  &__toggle {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
  }
}
</style>
