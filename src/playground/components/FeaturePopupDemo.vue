<template>
  <GBMap
    ref="mapRef"
    class="feature-popup-demo"
    :map-library="props.mapLibrary"
    :center="INITIAL_CENTER"
    :zoom="INITIAL_ZOOM"
    :layers="featureInfoLayers"
    :popup-trigger="props.popupTrigger"
  >
    <template #popup="{ layer, properties, coordinates, close }">
      <article v-if="layer.id === 'reservoirs'" class="feature-popup-demo__card">
        <header>
          <p class="feature-popup-demo__title">{{ properties.name }}</p>
          <p class="feature-popup-demo__meta">
            {{ tx(TEXT.river) }} {{ properties.river }} ·
            {{ formatUnit(Number(properties.volume), 'hm³') }}
          </p>
        </header>
        <GBStatusBadge
          :level="properties.spilling ? 'naranja' : 'normal'"
          :label="
            properties.spilling
              ? tx(TEXT.spilling)
              : `${formatUnit(Number(properties.fill), '%')} ${tx(TEXT.full)}`
          "
          size="sm"
        />
        <GBChart
          class="feature-popup-demo__chart"
          :series="historyOf(properties)"
          :y-axes="VOLUME_AXIS"
          :height="130"
          :legend="false"
          :toolbar="false"
        />
        <footer class="feature-popup-demo__actions">
          <GBButton
            variant="ghost"
            size="sm"
            :icon="ICONS.crosshairsGps"
            @click="centerOn(coordinates)"
          >
            {{ tx(TEXT.center) }}
          </GBButton>
          <GBButton size="sm" @click="close">{{ tx(TEXT.done) }}</GBButton>
        </footer>
      </article>
      <div v-else-if="layer.id === 'rivers'" class="feature-popup-demo__card">
        <p class="feature-popup-demo__title">{{ properties.name }}</p>
        <p class="feature-popup-demo__meta">
          {{ tx(TEXT.flow) }} {{ formatUnit(Number(properties.flow), 'm³/s') }} ·
          {{ formatUnit(Number(properties.length), 'km') }}
        </p>
      </div>
    </template>
  </GBMap>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import GBButton from '@/forms/components/GBButton.vue'
import GBChart from '@/charts/components/GBChart.vue'
import GBStatusBadge from '@/detail/components/GBStatusBadge.vue'
import GBMap from '@/map/components/GBMap.vue'
import { useLocale } from '@/core/composables/useLocale'
import type { ChartSeries, ChartYAxis } from '@/charts/types/chart'
import type { MapPopupTrigger } from '@/map/types/GBMapFeaturePopupProps'
import type { MapLibraryOption } from '@/playground/types'
import { ICONS } from '@/core/icons/icons'
import { featureInfoLayers } from '@/playground/utils/featureInfoExample'
import { reservoirHistory } from '@/playground/utils/featurePopupExample'
import { usePlaygroundText } from '../utils/text'
import type { LocalizedText } from '../types'

/**
 * El slot `#popup` de `GBMap` sobre embalses, ríos y una cuenca sintéticos.
 * El popup de un embalse es una ficha con su estado, una minigráfica del
 * volumen (`GBChart`) y botones; el de un río, dos datos. La cuenca no pinta
 * nada, así que su clic no abre ningún popup.
 */

/** Vista inicial (sierra de Madrid). Constante: un array literal en la plantilla sería uno
 *  nuevo en cada render y GBMap lo tomaría por un centro cambiado. */
const INITIAL_CENTER: [number, number] = [40.77, -3.72]
const INITIAL_ZOOM = 10
const VOLUME_AXIS: ChartYAxis[] = [{ id: 'volume', decimals: 0 }]
/** Una serie por embalse, siempre la misma: el popup se repinta al moverse y la gráfica no. */
const histories = new Map<string, ChartSeries[]>()
const TEXT = {
  river: { es: 'Río', en: 'River' },
  spilling: { es: 'Aliviando', en: 'Spilling' },
  full: { es: 'lleno', en: 'full' },
  center: { es: 'Centrar aquí', en: 'Center here' },
  done: { es: 'Hecho', en: 'Done' },
  flow: { es: 'Caudal', en: 'Flow' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  mapLibrary: MapLibraryOption
  popupTrigger: MapPopupTrigger
}>()

const { formatUnit } = useLocale()
const { tx } = usePlaygroundText()

const mapRef = ref<InstanceType<typeof GBMap> | null>(null)

function historyOf(properties: Record<string, unknown>): ChartSeries[] {
  const name = String(properties.name)
  const cached = histories.get(name)
  if (cached) return cached
  const series = reservoirHistory(properties)
  histories.set(name, series)
  return series
}

function centerOn([lng, lat]: [number, number]): void {
  mapRef.value?.flyTo({ center: { lat, lng }, zoom: 12 })
}
</script>

<style scoped lang="scss">
.feature-popup-demo {
  width: 100%;
  height: 100%;

  &__card {
    display: flex;
    flex-direction: column;
    gap: var(--gb-space-2, 8px);
    width: 260px;
    max-width: 100%;

    p {
      margin: 0;
    }
  }

  &__title {
    font-weight: 600;
  }

  &__meta {
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
    font-size: var(--gb-font-size-xs, 0.75rem);
  }

  &__card > :deep(.gb-status-badge) {
    align-self: flex-start;
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--gb-space-2, 8px);
  }
}
</style>
