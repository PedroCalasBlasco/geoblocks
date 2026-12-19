<template>
  <GBMap
    ref="mapRef"
    class="feature-info-demo"
    :map-library="props.mapLibrary"
    :center="INITIAL_CENTER"
    :zoom="INITIAL_ZOOM"
    :layers="featureInfoLayers"
  >
    <GBMapFeatureInfo v-bind="$attrs">
      <template #actions="{ feature }">
        <GBButton variant="ghost" size="sm" :icon="ICONS.crosshairsGps" @click="centerOn(feature)">
          {{ tx(TEXT.center) }}
        </GBButton>
      </template>
    </GBMapFeatureInfo>
  </GBMap>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import GBButton from '@/forms/components/GBButton.vue'
import GBMap from '@/map/components/GBMap.vue'
import GBMapFeatureInfo from '@/map/components/GBMapFeatureInfo.vue'
import type { FeatureSelectedEvent } from '@/map/types/layers'
import type { MapLibraryOption } from '@/playground/types'
import { ICONS } from '@/core/icons/icons'
import { featureInfoLayers } from '@/playground/utils/featureInfoExample'
import { usePlaygroundText } from '../utils/text'
import type { LocalizedText } from '../types'

/**
 * `GBMapFeatureInfo` sobre un `GBMap` con embalses, ríos y una cuenca
 * sintéticos. El resto de props y los listeners pasan tal cual a la tarjeta.
 * El slot `actions` lleva un botón que centra el mapa (se oculta con `showFooter`).
 */
defineOptions({ inheritAttrs: false })

/** Vista inicial (sierra de Madrid). Constante: un array literal en la plantilla sería uno
 *  nuevo en cada render y GBMap lo tomaría por un centro cambiado. */
const INITIAL_CENTER: [number, number] = [40.77, -3.72]
const INITIAL_ZOOM = 10
const TEXT = {
  center: { es: 'Centrar aquí', en: 'Center here' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  mapLibrary: MapLibraryOption
}>()

const { tx } = usePlaygroundText()

const mapRef = ref<InstanceType<typeof GBMap> | null>(null)

function centerOn(feature: FeatureSelectedEvent): void {
  const [lng, lat] = feature.coordinates
  mapRef.value?.flyTo({ center: { lat, lng }, zoom: 12 })
}
</script>

<style scoped lang="scss">
.feature-info-demo {
  width: 100%;
  height: 100%;
}
</style>
