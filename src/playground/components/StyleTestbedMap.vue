<template>
  <figure class="st-map">
    <div class="st-map__canvas">
      <GBMap
        :center="props.center"
        :zoom="props.zoom"
        :pitch="props.pitch"
        :map-library="props.mapLibrary"
        :layers="props.layers"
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
        <GBMapLegend :layers="props.layers" position="bottom-right" :offset="12" />
      </GBMap>
    </div>
    <figcaption class="st-map__caption">
      <strong>{{ LIBRARY_LABELS[props.mapLibrary] }}</strong>
      <span v-if="loadTime !== null">
        · {{ isFirstLoad ? 'mapa y capa cargados' : 'capa cargada' }} en {{ loadTime }} ms
      </span>
      <span v-if="error" class="st-map__error" role="alert"> · {{ error }}</span>
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import GBMap, { type BasemapOption } from '@/map/components/GBMap.vue'
import GBMapLegend from '@/map/components/GBMapLegend.vue'
import StyleSelectionBridge from './StyleSelectionBridge.vue'
import type { FeatureSelectedEvent, LayerConfig } from '@/map/types/layers'
import type { MapLibraryOption } from '@/map/types/map'

/**
 * Un mapa del banco de estilos: `GBMap` con la capa de prueba, su leyenda y la
 * selección de elementos, y debajo el motor y cuánto ha tardado en cargar la
 * capa (desde que cambia hasta su `layer-loaded`), para comparar motores.
 *
 * @example
 * ```vue
 * <StyleTestbedMap v-model:center="center" v-model:zoom="zoom" v-model:pitch="pitch" map-library="leaflet" :layers="layers" ... />
 * ```
 */
const LIBRARY_LABELS: Record<MapLibraryOption, string> = {
  leaflet: 'Leaflet',
  maplibre: 'MapLibre',
}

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

/** Momento en que empezó la última carga de la capa. */
let loadStart = performance.now()

const loadTime = ref<number | null>(null)
/** La primera carga incluye crear el mapa (y cargar el motor): se dice, para no confundir. */
const isFirstLoad = ref(true)
const error = ref('')

watch(
  () => props.layers,
  () => {
    loadStart = performance.now()
    loadTime.value = null
    isFirstLoad.value = false
  },
)

function handleLayerLoaded(): void {
  loadTime.value = Math.round(performance.now() - loadStart)
  error.value = ''
}

function handleLayerError(event: { error: Error }): void {
  error.value = `no ha podido pintar la capa: ${event.error.message}`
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
