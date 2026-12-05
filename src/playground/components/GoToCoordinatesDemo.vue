<template>
  <GBMap
    class="goto-demo"
    :map-library="props.mapLibrary"
    :center="INITIAL_CENTER"
    :zoom="INITIAL_ZOOM"
  >
    <GBMapGoToCoordinates v-bind="$attrs" />
  </GBMap>
</template>

<script setup lang="ts">
import GBMap from '@/map/components/GBMap.vue'
import GBMapGoToCoordinates from '@/map/components/GBMapGoToCoordinates.vue'
import type { MapLibraryOption } from '@/playground/types'

/**
 * `GBMapGoToCoordinates` sobre un `GBMap` de verdad (necesita su `MapAdapter`).
 * El resto de props y los listeners pasan tal cual al botón.
 */
defineOptions({ inheritAttrs: false })

/** Vista inicial (centro de la península). Constante: un array literal en la plantilla
 *  sería uno nuevo en cada render y GBMap lo tomaría por un centro cambiado. */
const INITIAL_CENTER: [number, number] = [40.1, -4.1]
const INITIAL_ZOOM = 6

const props = defineProps<{
  mapLibrary: MapLibraryOption
}>()
</script>

<style scoped lang="scss">
.goto-demo {
  width: 100%;
  height: 100%;
}
</style>
