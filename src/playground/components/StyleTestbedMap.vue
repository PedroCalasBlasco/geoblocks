<template>
  <figure class="st-map">
    <div class="st-map__canvas">
      <GBMap
        :center="props.center"
        :zoom="props.zoom"
        :pitch="props.pitch"
        :map-library="props.mapLibrary"
        :layers="shownLayers"
        :basemaps="props.basemaps"
        :basemap="props.basemap"
        @update:center="emit('update:center', $event)"
        @update:zoom="emit('update:zoom', $event)"
        @update:pitch="emit('update:pitch', $event)"
        @update:basemap="emit('update:basemap', $event)"
        @layer-error="handleLayerError"
        @layer-loaded="handleLayerLoaded"
      >
        <StyleSelectionBridge @select="emit('select', $event)" />
        <GBMapLegend :layers="shownLayers" position="bottom-right" :offset="12" />
        <GBMapTimeControls
          v-if="timeline.length > 1"
          v-model:current-time-index="currentIndex"
          v-model:is-playing="isPlaying"
          :timeline="timeline"
          :step-ms="TIME_STEP_MS"
          :width="TIME_CONTROLS_WIDTH"
          position="top"
        />
      </GBMap>
    </div>
    <figcaption class="st-map__caption">
      <strong>{{ LIBRARY_LABELS[props.mapLibrary] }}</strong>
      <span v-if="loadTime !== null">
        · {{ tx(isFirstLoad ? TEXT.mapLoaded : TEXT.layerLoaded, { ms: loadTime }) }}
      </span>
      <span v-if="error" class="st-map__error" role="alert"> · {{ error }}</span>
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import GBMap, { type BasemapOption } from '@/map/components/GBMap.vue'
import GBMapLegend from '@/map/components/GBMapLegend.vue'
import GBMapTimeControls from '@/map/components/GBMapTimeControls.vue'
import StyleSelectionBridge from './StyleSelectionBridge.vue'
import type { FeatureSelectedEvent, LayerConfig, VectorFieldOptions } from '@/map/types/layers'
import type { MapLibraryOption } from '@/map/types/map'
import type { LocalizedText } from '../types'
import { usePlaygroundText } from '../utils/text'

/**
 * Un mapa del banco de estilos: `GBMap` con la capa de prueba, su leyenda y la
 * selección de elementos, y debajo el motor y cuánto ha tardado en cargar la
 * capa (desde que cambia hasta su `layer-loaded`), para comparar motores.
 * Si la capa es un campo en el tiempo (`options.times`), lleva además
 * `GBMapTimeControls` enlazado a `options.current`, como lo haría un proyecto.
 *
 * @example
 * ```vue
 * <StyleTestbedMap v-model:center="center" v-model:zoom="zoom" v-model:pitch="pitch" map-library="leaflet" :layers="layers" ... />
 * ```
 */
/** Paso de la reproducción, en ms: el de `GBMapTimeControls`, algo más largo que la transición por defecto. */
const TIME_STEP_MS = 2000
/** Ancho de los controles de tiempo (px): arriba en el centro, entre los botones de las esquinas. */
const TIME_CONTROLS_WIDTH = 340

const LIBRARY_LABELS: Record<MapLibraryOption, string> = {
  leaflet: 'Leaflet',
  maplibre: 'MapLibre',
}
const TEXT = {
  mapLoaded: { es: 'mapa y capa cargados en {ms} ms', en: 'map and layer loaded in {ms} ms' },
  layerLoaded: { es: 'capa cargada en {ms} ms', en: 'layer loaded in {ms} ms' },
  layerError: {
    es: 'no ha podido pintar la capa: {message}',
    en: 'could not draw the layer: {message}',
  },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  mapLibrary: MapLibraryOption
  layers: LayerConfig[]
  basemaps: BasemapOption[]
  basemap: string
  center: [number, number]
  zoom: number
  /** Inclinación 3D, solo en MapLibre. */
  pitch: number
}>()

const emit = defineEmits<{
  'update:center': [center: [number, number]]
  'update:zoom': [zoom: number]
  'update:pitch': [pitch: number]
  'update:basemap': [id: string]
  /** Elemento seleccionado en el mapa, o `null` al hacer clic en vacío. */
  select: [event: FeatureSelectedEvent | null]
}>()

const { tx } = usePlaygroundText()

/** Momento en que empezó la última carga de la capa. */
let loadStart = performance.now()

const loadTime = ref<number | null>(null)
/** La primera carga incluye crear el mapa (y cargar el motor): se dice, para no confundir. */
const isFirstLoad = ref(true)
const error = ref('')
const currentIndex = ref(0)
const isPlaying = ref(false)

/** La primera capa que es un campo en el tiempo: es la que mueven los controles. */
const timedLayer = computed(() =>
  props.layers.find(
    (layer) => layer.type === 'vectorfield' && (layer.options as VectorFieldOptions).times,
  ),
)
const timeline = computed(() =>
  ((timedLayer.value?.options as VectorFieldOptions | undefined)?.times ?? []).map(
    (instant) => new Date(instant.time),
  ),
)
const shownLayers = computed(() =>
  props.layers.map((layer) =>
    layer === timedLayer.value
      ? {
          ...layer,
          options: { ...(layer.options as VectorFieldOptions), current: currentIndex.value },
        }
      : layer,
  ),
)

watch(
  () => props.layers,
  () => {
    loadStart = performance.now()
    loadTime.value = null
    isFirstLoad.value = false
  },
)

// Otra capa (otro preset o el JSON editado): se empieza por su instante.
watch(
  timedLayer,
  (layer) => {
    const current = (layer?.options as VectorFieldOptions | undefined)?.current ?? 0
    currentIndex.value = Math.min(current, Math.max(timeline.value.length - 1, 0))
  },
  { immediate: true },
)

function handleLayerLoaded(): void {
  loadTime.value = Math.round(performance.now() - loadStart)
  error.value = ''
}

function handleLayerError(event: { error: Error }): void {
  error.value = tx(TEXT.layerError, { message: event.error.message })
}
</script>

<style scoped lang="scss">
.st-map {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  min-width: 0;

  &__canvas {
    position: relative;
    height: 460px;
    border: 1px solid var(--pg-border);
    border-radius: 12px;
    overflow: hidden;
  }

  &__caption {
    font-size: 0.78rem;
    color: var(--pg-text-muted);
    font-variant-numeric: tabular-nums;
  }

  &__error {
    color: #dc2626;
  }
}
</style>
