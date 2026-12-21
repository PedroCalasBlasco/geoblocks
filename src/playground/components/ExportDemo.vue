<template>
  <GBMap
    class="export-demo"
    :map-library="props.mapLibrary"
    :center="SWIPE_CENTER"
    :zoom="SWIPE_ZOOM"
    :layers="swipeLayers"
  >
    <GBMapLegend :layers="swipeLayers" position="bottom-right" :collapsible="false" />
    <GBMapExport v-bind="$attrs" :layers="swipeLayers" @exported="handleExported" />
    <a
      v-if="previewUrl"
      class="export-demo__preview"
      :href="previewUrl"
      target="_blank"
      rel="noopener"
      :title="tx(TEXT.open)"
    >
      <img :src="previewUrl" :alt="tx(TEXT.preview)" />
    </a>
  </GBMap>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import GBMap from '@/map/components/GBMap.vue'
import GBMapExport from '@/map/components/GBMapExport.vue'
import GBMapLegend from '@/map/components/GBMapLegend.vue'
import type { MapLibraryOption } from '@/playground/types'
import { SWIPE_CENTER, SWIPE_ZOOM, swipeLayers } from '@/playground/utils/swipeExample'
import { usePlaygroundText } from '../utils/text'
import type { LocalizedText } from '../types'

/**
 * `GBMapExport` sobre la crecida sintética del Tajo de la demo de
 * `GBMapSwipe` (ortofoto de teselas y dos capas GeoJSON), con su leyenda en
 * pantalla. La última imagen exportada se ve en miniatura abajo a la
 * izquierda, para comprobarla sin abrir las descargas.
 */
const TEXT = {
  open: { es: 'Abrir la última imagen exportada', en: 'Open the last exported image' },
  preview: { es: 'Última imagen exportada', en: 'Last exported image' },
} satisfies Record<string, LocalizedText>

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  mapLibrary: MapLibraryOption
}>()

const { tx } = usePlaygroundText()

const previewUrl = ref<string | null>(null)

onBeforeUnmount(revokePreview)

function handleExported(image: Blob): void {
  revokePreview()
  previewUrl.value = URL.createObjectURL(image)
}

function revokePreview(): void {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = null
}
</script>

<style scoped lang="scss">
.export-demo {
  width: 100%;
  height: 100%;

  &__preview {
    position: absolute;
    bottom: var(--gb-space-5, 20px);
    left: var(--gb-space-5, 20px);
    z-index: var(--gb-z-map-control, 1000);
    display: block;
    width: 160px;
    overflow: hidden;
    border: 2px solid var(--gb-color-surface, #ffffff);
    border-radius: var(--gb-radius-sm, 4px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));

    img {
      display: block;
      width: 100%;
    }
  }
}
</style>
