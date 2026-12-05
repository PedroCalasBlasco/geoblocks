<template>
  <GBMap
    class="measure-demo"
    :map-library="props.mapLibrary"
    :center="INITIAL_CENTER"
    :zoom="INITIAL_ZOOM"
  >
    <GBMapMeasure v-bind="$attrs" />
  </GBMap>
</template>

<script setup lang="ts">
import GBMap from '@/map/components/GBMap.vue'
import GBMapMeasure from '@/map/components/GBMapMeasure.vue'
import type { MapLibraryOption } from '@/playground/types'

/**
 * `GBMapMeasure` sobre un `GBMap` de verdad (necesita su `MapAdapter`).
 * El resto de props y los listeners pasan tal cual a la barra.
 */
defineOptions({ inheritAttrs: false })

/** Vista inicial (Madrid y alrededores, a una escala cómoda para medir). Constante: un
 *  array literal en la plantilla sería uno nuevo en cada render y GBMap lo tomaría por
 *  un centro cambiado. */
const INITIAL_CENTER: [number, number] = [40.42, -3.7]
const INITIAL_ZOOM = 11

const props = defineProps<{
  mapLibrary: MapLibraryOption
}>()
</script>

<style scoped lang="scss">
.measure-demo {
  width: 100%;
  height: 100%;
}
</style>
