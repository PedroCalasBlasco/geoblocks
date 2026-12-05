<template>
  <GBMap
    class="map-widget-demo"
    :map-library="props.mapLibrary"
    :center="INITIAL_CENTER"
    :zoom="INITIAL_ZOOM"
    :zoom-control="props.zoomControl"
  >
    <component :is="props.widget" v-bind="$attrs" />
  </GBMap>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import GBMap from '@/map/components/GBMap.vue'
import type { MapLibraryOption } from '@/playground/types'

/**
 * Un widget `GBMap*` sobre un `GBMap` de verdad (necesita su `MapAdapter`),
 * para los que no piden más montaje que el mapa. El resto de props y los
 * listeners pasan tal cual al widget.
 */
defineOptions({ inheritAttrs: false })

/** Vista inicial (la península). Constante: un array literal en la plantilla sería uno
 *  nuevo en cada render y GBMap lo tomaría por un centro cambiado. */
const INITIAL_CENTER: [number, number] = [40.2, -3.7]
const INITIAL_ZOOM = 6

const props = withDefaults(
  defineProps<{
    mapLibrary: MapLibraryOption
    /** El widget que se coloca en el mapa. */
    widget: Component
    /** Botones de zoom nativos del motor (fuera para `GBMapZoomControls`). */
    zoomControl?: boolean
  }>(),
  { zoomControl: true },
)
</script>

<style scoped lang="scss">
.map-widget-demo {
  width: 100%;
  height: 100%;
}
</style>
