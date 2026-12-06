<template>
  <GBMap
    class="swipe-demo"
    :map-library="props.mapLibrary"
    :center="SWIPE_CENTER"
    :zoom="SWIPE_ZOOM"
    :layers="swipeLayers"
  >
    <GBMapSwipe v-bind="$attrs" />
  </GBMap>
</template>

<script setup lang="ts">
import GBMap from '@/map/components/GBMap.vue'
import GBMapSwipe from '@/map/components/GBMapSwipe.vue'
import type { MapLibraryOption } from '@/playground/types'
import { SWIPE_CENTER, SWIPE_ZOOM, swipeLayers } from '@/playground/utils/swipeExample'

/**
 * `GBMapSwipe` sobre un `GBMap` con una crecida sintética del Tajo: el cauce
 * ordinario, la mancha de inundación y una ortofoto. El resto de props y los
 * listeners pasan tal cual a la cortinilla.
 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  mapLibrary: MapLibraryOption
}>()
</script>

<style scoped lang="scss">
.swipe-demo {
  width: 100%;
  height: 100%;
}
</style>
