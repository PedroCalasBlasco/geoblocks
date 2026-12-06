<template>
  <GBMap
    class="elevation-demo"
    :map-library="props.mapLibrary"
    :center="ELEVATION_CENTER"
    :zoom="ELEVATION_ZOOM"
  >
    <GBMapElevationProfile v-bind="$attrs" :elevation="elevation">
      <template v-if="props.withChartSlot" #chart="{ profile, setActiveIndex }">
        <GBChart
          :height="SLOT_CHART_HEIGHT"
          :series="chartSeries(profile)"
          :x-axis="{ type: 'value', label: 'km' }"
          :y-axes="[{ id: 'elevation', unit: 'm' }]"
          :legend="false"
          @x-click="({ x }) => setActiveIndex(nearestIndex(profile, Number(x)))"
        />
      </template>
    </GBMapElevationProfile>
  </GBMap>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GBChart from '@/charts/components/GBChart.vue'
import GBMap from '@/map/components/GBMap.vue'
import GBMapElevationProfile from '@/map/components/GBMapElevationProfile.vue'
import type { ChartSeries } from '@/charts/types/chart'
import type { ElevationProfile } from '@/map/types/ElevationProfileProps'
import type { MapLibraryOption } from '@/playground/types'
import {
  ELEVATION_CENTER,
  ELEVATION_ZOOM,
  createDemoElevation,
} from '@/playground/utils/elevationExample'
import { nearestPointIndex } from '@/map/utils/elevation'

/**
 * `GBMapElevationProfile` sobre un `GBMap` con alturas sintéticas de la
 * sierra de Guadarrama. Con `withChartSlot`, el slot `chart` usa `GBChart`
 * (el playground sí puede importar de `/charts`; el dominio `map`, no). Con
 * `failRequests`, la función de alturas falla. El resto de props y los
 * listeners pasan tal cual al widget.
 */
defineOptions({ inheritAttrs: false })

const METERS_PER_KM = 1000
/** Alto del `GBChart` del slot (el suyo por defecto, 320 px, no cabe en la franja). */
const SLOT_CHART_HEIGHT = 170

const props = defineProps<{
  mapLibrary: MapLibraryOption
  /** Sustituir la gráfica propia por `GBChart` en el slot `chart`. */
  withChartSlot: boolean
  /** Que la función de alturas falle. */
  failRequests: boolean
}>()

/** Una función nueva al cambiar `failRequests`, para que el widget vuelva a pedir las alturas. */
const elevation = computed(() => {
  const fail = props.failRequests
  return createDemoElevation(() => fail)
})

function chartSeries(profile: ElevationProfile): ChartSeries[] {
  return [
    {
      id: 'elevation',
      name: 'Altura',
      type: 'area',
      data: profile.points.map((point) => [point.distance / METERS_PER_KM, point.elevation]),
    },
  ]
}

function nearestIndex(profile: ElevationProfile, km: number): number | null {
  return nearestPointIndex(profile.points, km * METERS_PER_KM)
}
</script>

<style scoped lang="scss">
.elevation-demo {
  width: 100%;
  height: 100%;
}
</style>
