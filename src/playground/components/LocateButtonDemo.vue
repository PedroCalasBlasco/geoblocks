<template>
  <GBMap class="locate-demo" :map-library="props.mapLibrary" :center="[40.1, -4.1]" :zoom="6">
    <GBMapLocateButton v-bind="$attrs" :locate="locate" />
  </GBMap>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GBMap from '@/map/components/GBMap.vue'
import GBMapLocateButton from '@/map/components/GBMapLocateButton.vue'
import type { LocateFunction } from '@/map/types/LocateButtonProps'
import type { MapLibraryOption } from '@/playground/types'
import { simulatedLocate, type LocateSimulation } from '../utils/locateSimulation'

/**
 * `GBMapLocateButton` sobre un `GBMap` de verdad (necesita su `MapAdapter`).
 * El resto de props y los listeners pasan tal cual al botón.
 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  mapLibrary: MapLibraryOption
  /** `browser`: la Geolocation API real; el resto, una posición o un error simulados. */
  simulation: LocateSimulation
}>()

/** Cada simulación crea su propia función (la de "moving" lleva la cuenta de sus pasos). */
const locate = computed<LocateFunction | undefined>(() => simulatedLocate(props.simulation))
</script>

<style scoped lang="scss">
.locate-demo {
  width: 100%;
  height: 100%;
}
</style>
