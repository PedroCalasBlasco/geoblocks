<template>
  <span hidden />
</template>

<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import type { FeatureSelectedEvent, GeoJsonFeature } from '@/map/types/layers'
import { VIEWER_LAYER_ID, viewerStation } from '../utils/viewerExample'

/**
 * Pieza invisible del visor de ejemplo: va en el slot de `GBMap` y enlaza el
 * mapa con la tabla del panel inferior. Señala en el mapa la estación de la
 * fila por la que pasa el puntero (`hovered`), marca la elegida (`selected`)
 * y vuela hasta ella, y avisa (`select`) cuando se pulsa un punto del mapa.
 * Así lo haría un proyecto: la tabla y el mapa no se conocen, se hablan por
 * el `MapAdapter`.
 */
/** Zoom al que se vuela a la estación elegida. */
const SELECTED_ZOOM = 9

const props = defineProps<{
  /** Código de la estación de la fila bajo el puntero. */
  hovered: string | null
  /** Código de la estación elegida. */
  selected: string | null
}>()
const emit = defineEmits<{
  /** Se pulsó un punto de la capa de estaciones (su código), o fuera de ellos (`null`). */
  select: [code: string | null]
}>()

const adapter = useMapAdapter()
const stopListening = adapter.onFeatureSelected?.(handleFeatureSelected)

watch(
  () => props.hovered,
  (code) => adapter.setHoveredFeature?.(selectionOf(code)),
)
watch(
  () => props.selected,
  (code) => {
    const selection = selectionOf(code)
    adapter.setSelectedFeature?.(selection)
    if (!selection) return
    const [lng, lat] = selection.coordinates
    adapter.flyTo?.({ center: { lat, lng }, zoom: SELECTED_ZOOM })
  },
)

onBeforeUnmount(() => {
  stopListening?.()
  adapter.setHoveredFeature?.(null)
  adapter.setSelectedFeature?.(null)
})

/** Lo que el mapa necesita para señalar o marcar el punto de una estación. */
function selectionOf(code: string | null): FeatureSelectedEvent | null {
  const found = viewerStation(code)
  if (!found) return null
  const feature: GeoJsonFeature = found.feature
  const coordinates = found.feature.geometry?.coordinates as [number, number]
  return { layerId: VIEWER_LAYER_ID, feature, properties: feature.properties, coordinates }
}

function handleFeatureSelected(event: FeatureSelectedEvent | null): void {
  if (event && event.layerId !== VIEWER_LAYER_ID) return
  // El código de las propiedades: MapLibre no conserva los `id` de texto del GeoJSON.
  const code = event?.properties.code
  emit('select', typeof code === 'string' ? code : null)
}
</script>
