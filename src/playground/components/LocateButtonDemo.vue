<template>
  <GBMap
    class="locate-demo"
    :map-library="props.mapLibrary"
    :center="INITIAL_CENTER"
    :zoom="INITIAL_ZOOM"
  >
    <GBMapLocateButton v-bind="$attrs" :geocoder="geocoder" :locate="locate" />
  </GBMap>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GBMap from '@/map/components/GBMap.vue'
import GBMapLocateButton from '@/map/components/GBMapLocateButton.vue'
import type { LocateFunction } from '@/map/types/LocateButtonProps'
import type { MapLibraryOption } from '@/playground/types'
import { demoGeocoder, type DemoGeocoderSource } from '../utils/demoGeocoder'
import { simulatedLocate, type LocateSimulation } from '../utils/locateSimulation'

/**
 * `GBMapLocateButton` sobre un `GBMap` de verdad (necesita su `MapAdapter`).
 * El resto de props y los listeners pasan tal cual al botón.
 */
defineOptions({ inheritAttrs: false })

/** Vista inicial (centro de la península). Constante: un array literal en la plantilla
 *  sería uno nuevo en cada render y GBMap lo tomaría por un centro cambiado. */
const INITIAL_CENTER: [number, number] = [40.1, -4.1]
const INITIAL_ZOOM = 6

const props = defineProps<{
  mapLibrary: MapLibraryOption
  /** De dónde sale la dirección del popup: simulada o de Nominatim. */
  geocoderSource: DemoGeocoderSource
  /** `browser`: la Geolocation API real; el resto, una posición o un error simulados. */
  simulation: LocateSimulation
}>()

/** Cada simulación crea su propia función (la de "moving" lleva la cuenta de sus pasos). */
const locate = computed<LocateFunction | undefined>(() => simulatedLocate(props.simulation))
const geocoder = computed(() => demoGeocoder(props.geocoderSource))
</script>

<style scoped lang="scss">
.locate-demo {
  width: 100%;
  height: 100%;
}
</style>
