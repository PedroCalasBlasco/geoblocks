<template>
  <span hidden />
</template>

<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import type { FeatureSelectedEvent } from '@/map/types/layers'

/**
 * Pieza invisible del banco de pruebas de estilos: va en el slot de `GBMap`,
 * escucha los clics en elementos y los marca como seleccionados, para ver el
 * estado `selected` del estilo sin colocar ningún widget encima del mapa.
 */
const emit = defineEmits<{ select: [event: FeatureSelectedEvent | null] }>()

const adapter = useMapAdapter()
const stopListening = adapter.onFeatureSelected?.(handleSelection)

onBeforeUnmount(() => {
  stopListening?.()
  adapter.setSelectedFeature?.(null)
})

function handleSelection(event: FeatureSelectedEvent | null): void {
  adapter.setSelectedFeature?.(event)
  emit('select', event)
}
</script>
