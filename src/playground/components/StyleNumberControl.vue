<template>
  <div class="st-number">
    <div class="st-number__head">
      <select
        :id="isZoom ? props.id : undefined"
        class="st-number__mode"
        :value="isZoom ? ZOOM : FIXED"
        :aria-label="`${props.field.label}: modo`"
        @change="handleModeChange"
      >
        <option :value="FIXED">Fijo</option>
        <option :value="ZOOM">Por zoom</option>
      </select>
      <template v-if="!isZoom">
        <input
          :id="props.id"
          type="range"
          class="st-number__range"
          :min="props.field.min"
          :max="props.field.max"
          :step="props.field.step"
          :value="fixedValue"
          @input="emit('change', Number(inputValue($event)))"
        />
        <output :for="props.id" class="st-number__value">{{ formatNumber(fixedValue) }}</output>
        <button
          type="button"
          class="st-number__button"
          :disabled="props.value === undefined"
          :aria-label="`${props.field.label}: volver al valor por defecto`"
          title="Volver al valor por defecto"
          @click="emit('change', undefined)"
        >
          ↺
        </button>
      </template>
    </div>

    <template v-if="isZoom">
      <ol class="st-number__stops">
        <!-- Lista posicional: la parada es su posición en el array. -->
        <li v-for="(stop, index) in stops" :key="index" class="st-number__stop">
          <select
            class="st-number__zoom"
            :value="stop[0]"
            :aria-label="`${props.field.label}: zoom de la parada ${index + 1}`"
            @change="handleStopChange(index, [Number(inputValue($event)), stop[1]])"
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
          <input
            type="range"
            class="st-number__range"
            :min="props.field.min"
            :max="props.field.max"
            :step="props.field.step"
            :value="stop[1]"
            :aria-label="`${props.field.label} en zoom ${stop[0]}`"
            @input="handleStopChange(index, [stop[0], Number(inputValue($event))])"
          />
          <output class="st-number__value">{{ formatNumber(stop[1]) }}</output>
          <button
            type="button"
            class="st-number__button"
            :disabled="stops.length <= 2"
            :aria-label="`Quitar la parada de zoom ${stop[0]}`"
            @click="emitStops(removeZoomStop(stops, index))"
          >
            ×
          </button>
        </li>
      </ol>
      <button
        type="button"
        class="st-number__button st-number__add"
        :disabled="isAtMaxZoom"
        @click="emitStops(addZoomStop(stops))"
      >
        Añadir parada
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { StyleControlField } from '../types'
import {
  MAX_STOP_ZOOM,
  addZoomStop,
  initialZoomStops,
  isNumberZoomValue,
  removeZoomStop,
  updateZoomStop,
  type ZoomStop,
} from '../utils/styleControls'

/**
 * Control de una propiedad numérica de `LayerStyle` (radio, grosor,
 * opacidad): un valor fijo con un deslizador o un valor por zoom con sus
 * paradas. Es controlado: emite el valor nuevo, o `undefined` para volver al
 * valor por defecto de la librería.
 *
 * @example
 * <StyleNumberControl id="st-radius" :field="field" :value="value" @change="set" />
 */

const FIXED = 'fixed'
const ZOOM = 'zoom'
const ZOOM_LEVELS = Array.from({ length: MAX_STOP_ZOOM + 1 }, (_, zoom) => zoom)

const props = defineProps<{ id: string; field: StyleControlField; value: unknown }>()
const emit = defineEmits<{ change: [value: unknown] }>()

const { formatNumber } = useLocale()

const isZoom = computed(() => isNumberZoomValue(props.value))
const stops = computed<ZoomStop[]>(() => (isNumberZoomValue(props.value) ? props.value.zoom : []))
const usedZooms = computed(() => new Set(stops.value.map(([zoom]) => zoom)))
const isAtMaxZoom = computed(() => (stops.value.at(-1)?.[0] ?? 0) >= MAX_STOP_ZOOM)
const fixedValue = computed(() =>
  typeof props.value === 'number' ? props.value : Number(props.field.fallback ?? 0),
)

function inputValue(event: Event): string {
  return (event.target as HTMLInputElement | HTMLSelectElement).value
}

function emitStops(next: ZoomStop[]): void {
  emit('change', { zoom: next })
}

function handleStopChange(index: number, stop: ZoomStop): void {
  emitStops(updateZoomStop(stops.value, index, stop))
}

function handleModeChange(event: Event): void {
  // De fijo a zoom se parte del valor que se ve; de zoom a fijo, de la
  // primera parada.
  if (inputValue(event) === FIXED) {
    emit('change', stops.value[0]?.[1] ?? fixedValue.value)
    return
  }
  const { min = 0, max = 1 } = props.field
  emitStops(initialZoomStops(fixedValue.value, min, max))
}
</script>

<style scoped lang="scss">
.st-number {
  display: grid;
  gap: 6px;
  min-width: 0;

  &__head,
  &__stop {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  &__mode,
  &__zoom {
    padding: 4px 6px;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background-color: var(--pg-surface);
    color: var(--pg-text);
  }

  &__range {
    flex: 1;
    min-width: 0;
  }

  &__value {
    min-width: 2.5rem;
    text-align: end;
    font-variant-numeric: tabular-nums;
  }

  &__button {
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

  &__stops {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__add {
    justify-self: start;
    padding: 2px 8px;
  }
}
</style>
