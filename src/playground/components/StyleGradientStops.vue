<template>
  <div class="st-stops">
    <ol class="st-stops__list">
      <!-- Lista posicional: la parada es su posición en el array. -->
      <li v-for="(stop, index) in props.stops" :key="index" class="st-stops__row">
        <input
          type="number"
          class="st-stops__key"
          min="0"
          max="1"
          step="0.05"
          :value="stop[0]"
          :aria-label="`Posición de la parada ${index + 1} (0 a 1)`"
          @change="handlePositionChange(index, $event)"
        />
        <StyleColorInput
          :label="`Color en ${stop[0]}`"
          :value="stop[1]"
          @change="handleColorChange(index, $event)"
        />
        <button
          type="button"
          class="st-stops__button"
          :disabled="props.stops.length <= 2"
          :aria-label="`Quitar la parada en ${stop[0]}`"
          @click="emit('change', removeStop(props.stops, index))"
        >
          ×
        </button>
      </li>
    </ol>
    <button
      type="button"
      class="st-stops__button st-stops__add"
      @click="emit('change', addGradientStop(props.stops))"
    >
      Añadir parada
    </button>
  </div>
</template>

<script setup lang="ts">
import StyleColorInput from './StyleColorInput.vue'
import { addGradientStop, removeStop, updateStop, type GradientStop } from '../utils/styleControls'

/**
 * Paradas de un degradado a lo largo de una línea (`line.gradient`): cada
 * una con su posición, del principio (0) al final (1), y su color. Es
 * controlado: emite las paradas nuevas, ordenadas y sin posiciones repetidas.
 *
 * @example
 * <StyleGradientStops :stops="line.gradient" @change="line.gradient = $event" />
 */

const props = defineProps<{ stops: GradientStop[] }>()
const emit = defineEmits<{ change: [stops: GradientStop[]] }>()

function handlePositionChange(index: number, event: Event): void {
  const stop = props.stops[index]
  const input = event.target as HTMLInputElement
  const position = Math.min(1, Math.max(0, Number(input.value)))
  if (!stop) return
  const next =
    input.value === '' ? props.stops : updateStop(props.stops, index, [position, stop[1]])
  // Una posición repetida o vacía no cambia nada: el campo vuelve a la de verdad.
  if (next === props.stops) {
    input.value = String(stop[0])
    return
  }
  emit('change', next)
}

function handleColorChange(index: number, color: string | undefined): void {
  const stop = props.stops[index]
  if (!stop || color === undefined) return
  emit('change', updateStop(props.stops, index, [stop[0], color]))
}
</script>

<style scoped lang="scss">
@use '../styles/style-controls';
</style>
