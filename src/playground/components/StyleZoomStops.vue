<template>
  <div class="st-stops">
    <ol class="st-stops__list">
      <!-- Lista posicional: la parada es su posición en el array. -->
      <li v-for="(stop, index) in props.stops" :key="index" class="st-stops__row">
        <select
          class="st-stops__key"
          :value="stop[0]"
          :aria-label="tx(TEXT.stopZoomOf, { label, n: index + 1 })"
          @change="handleStopChange(index, [Number(selectValue($event)), stop[1]])"
        >
          <option
            v-for="zoom in ZOOM_LEVELS"
            :key="zoom"
            :value="zoom"
            :disabled="usedZooms.has(zoom) && zoom !== stop[0]"
          >
            z{{ zoom }}
          </option>
        </select>
        <StyleSliderInput
          :label="tx(TEXT.atZoomOf, { label, zoom: stop[0] })"
          :field="props.field"
          :value="stop[1]"
          @change="handleStopChange(index, [stop[0], $event])"
        />
        <button
          type="button"
          class="st-stops__button"
          :disabled="props.stops.length <= 2"
          :aria-label="tx(TEXT.removeStop, { zoom: stop[0] })"
          @click="emit('change', removeStop(props.stops, index))"
        >
          ×
        </button>
      </li>
    </ol>
    <button
      type="button"
      class="st-stops__button st-stops__add"
      :disabled="isAtMaxZoom"
      @click="emit('change', addZoomStop(props.stops))"
    >
      {{ tx(TEXT.addStop) }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import StyleSliderInput from './StyleSliderInput.vue'
import type { LocalizedText, StyleControlField } from '../types'
import {
  MAX_STOP_ZOOM,
  addZoomStop,
  removeStop,
  updateStop,
  type ZoomStop,
} from '../utils/styleControls'
import { usePlaygroundText } from '../utils/text'

/**
 * Paradas `[zoom, valor]` de un número que cambia con el zoom: cada una con
 * su zoom (sin repetir) y su valor, y botones para añadir y quitar (quedan
 * al menos dos). Es controlado: emite las paradas nuevas, ordenadas.
 *
 * @example
 * <StyleZoomStops :field="field" :stops="value.zoom" @change="value = { zoom: $event }" />
 */

const ZOOM_LEVELS = Array.from({ length: MAX_STOP_ZOOM + 1 }, (_, zoom) => zoom)
const TEXT = {
  stopZoomOf: { es: '{label}: zoom de la parada {n}', en: '{label}: zoom of stop {n}' },
  atZoomOf: { es: '{label} en zoom {zoom}', en: '{label} at zoom {zoom}' },
  removeStop: { es: 'Quitar la parada de zoom {zoom}', en: 'Remove the zoom {zoom} stop' },
  addStop: { es: 'Añadir parada', en: 'Add stop' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{ field: StyleControlField; stops: ZoomStop[] }>()
const emit = defineEmits<{ change: [stops: ZoomStop[]] }>()

const { tx } = usePlaygroundText()

const label = computed(() => tx(props.field.label))

const usedZooms = computed(() => new Set(props.stops.map(([zoom]) => zoom)))
const isAtMaxZoom = computed(() => (props.stops.at(-1)?.[0] ?? 0) >= MAX_STOP_ZOOM)

function selectValue(event: Event): string {
  return (event.target as HTMLSelectElement).value
}

function handleStopChange(index: number, stop: ZoomStop): void {
  emit('change', updateStop(props.stops, index, stop))
}
</script>

<style scoped lang="scss">
@use '../styles/style-controls';
</style>
