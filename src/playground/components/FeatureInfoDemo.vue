<template>
  <GBMap
    ref="mapRef"
    class="feature-info-demo"
    :map-library="props.mapLibrary"
    :center="INITIAL_CENTER"
    :zoom="INITIAL_ZOOM"
    :layers="featureInfoLayers"
  >
    <GBMapFeatureInfo v-bind="$attrs" :fields="fields">
      <template v-if="props.withActions" #actions="{ feature }">
        <GBButton variant="ghost" size="sm" :icon="ICONS.crosshairsGps" @click="centerOn(feature)">
          Centrar aquí
        </GBButton>
      </template>
    </GBMapFeatureInfo>
  </GBMap>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import GBButton from '@/forms/components/GBButton.vue'
import GBMap from '@/map/components/GBMap.vue'
import GBMapFeatureInfo from '@/map/components/GBMapFeatureInfo.vue'
import type { FeatureSelectedEvent } from '@/map/types/layers'
import type { MapLibraryOption } from '@/playground/types'
import { ICONS } from '@/core/icons/icons'
import { featureInfoFields, featureInfoLayers } from '@/playground/utils/featureInfoExample'

/**
 * `GBMapFeatureInfo` sobre un `GBMap` con embalses, ríos y una cuenca
 * sintéticos. El resto de props y los listeners pasan tal cual a la tarjeta.
 * Con `withActions`, el slot `actions` lleva un botón que centra el mapa.
 */
defineOptions({ inheritAttrs: false })

/** Vista inicial (sierra de Madrid). Constante: un array literal en la plantilla sería uno
 *  nuevo en cada render y GBMap lo tomaría por un centro cambiado. */
const INITIAL_CENTER: [number, number] = [40.77, -3.72]
const INITIAL_ZOOM = 10

const props = defineProps<{
  mapLibrary: MapLibraryOption
  /** Atributos configurados por capa (`fields`) o todos. */
  fieldsMode: 'configured' | 'all'
  /** Enseñar el slot `actions`. */
  withActions: boolean
}>()

const mapRef = ref<InstanceType<typeof GBMap> | null>(null)

const fields = computed(() => (props.fieldsMode === 'configured' ? featureInfoFields : undefined))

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
