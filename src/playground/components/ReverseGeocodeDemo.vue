<template>
  <GBMap
    class="reverse-demo"
    :map-library="props.mapLibrary"
    :center="INITIAL_CENTER"
    :zoom="INITIAL_ZOOM"
  >
    <GBMapReverseGeocode v-bind="$attrs" :geocoder="geocoder" />
  </GBMap>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GBMap from '@/map/components/GBMap.vue'
import GBMapReverseGeocode from '@/map/components/GBMapReverseGeocode.vue'
import type { MapLibraryOption } from '@/playground/types'
import { demoGeocoder, type DemoGeocoderSource } from '../utils/demoGeocoder'

/**
 * `GBMapReverseGeocode` sobre un `GBMap` de verdad (necesita su `MapAdapter`).
 * El resto de props y los listeners pasan tal cual al botón.
 */
defineOptions({ inheritAttrs: false })

/** Vista inicial (centro de la península). Constante: un array literal en la plantilla
 *  sería uno nuevo en cada render y GBMap lo tomaría por un centro cambiado. */
const INITIAL_CENTER: [number, number] = [40.1, -4.1]
const INITIAL_ZOOM = 6

const props = defineProps<{
  mapLibrary: MapLibraryOption
  /** De dónde sale la dirección (de la tarjeta y del popup): simulada o de Nominatim. */
  geocoderSource: DemoGeocoderSource
}>()

const geocoder = computed(() => demoGeocoder(props.geocoderSource))
</script>

<style scoped lang="scss">
.reverse-demo {
  width: 100%;
  height: 100%;
}
</style>
