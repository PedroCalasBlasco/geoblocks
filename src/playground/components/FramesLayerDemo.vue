<template>
  <GBMap
    v-bind="$attrs"
    class="frames-demo"
    :center="props.center"
    :zoom="props.zoom"
    :layers="shownLayers"
  >
    <GBMapTimeControls
      v-if="timeline.length > 0"
      v-model:current-time-index="currentIndex"
      v-model:is-playing="isPlaying"
      :timeline="timeline"
      :step-ms="props.stepMs"
    />
  </GBMap>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import GBMap from '@/map/components/GBMap.vue'
import GBMapTimeControls from '@/map/components/GBMapTimeControls.vue'
import type { FramesOptions, LayerConfig } from '@/map/types/layers'

/**
 * Una capa `'frames'` enlazada con `GBMapTimeControls`, como la usaría un
 * proyecto: los controles llevan el índice y la reproducción (`v-model`), y
 * la capa enseña `options.current` con ese índice. Cambiarlo no recarga la
 * capa. El resto de props y los listeners pasan tal cual a `GBMap`.
 */
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    center: [number, number]
    zoom: number
    /** Las capas del mapa; la primera `'frames'` se enlaza con los controles. */
    layers: LayerConfig[]
    /** Milisegundos entre fotogramas al reproducir. */
    stepMs?: number
  }>(),
  { stepMs: 700 },
)

const currentIndex = ref(0)
const isPlaying = ref(false)

const framesLayer = computed(() => props.layers.find((layer) => layer.type === 'frames'))
const timeline = computed(() =>
  ((framesLayer.value?.options as FramesOptions | undefined)?.frames ?? []).map(
    (frame) => new Date(frame.time),
  ),
)
const shownLayers = computed(() =>
  props.layers.map((layer) =>
    layer === framesLayer.value
      ? { ...layer, options: { ...(layer.options as FramesOptions), current: currentIndex.value } }
      : layer,
  ),
)

// Otra capa (p. ej. al editar el JSON): se empieza por su fotograma actual.
watch(
  framesLayer,
  (layer) => {
    const current = (layer?.options as FramesOptions | undefined)?.current ?? 0
    currentIndex.value = Math.min(current, Math.max(timeline.value.length - 1, 0))
  },
  { immediate: true },
)
</script>

<style scoped lang="scss">
.frames-demo {
  width: 100%;
  height: 100%;
}
</style>
