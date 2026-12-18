<template>
  <GBMap
    v-model:center="liveCenter"
    v-model:zoom="liveZoom"
    class="map-canvas"
    :map-library="props.mapLibrary"
    :layers="props.layers"
    :basemaps="props.basemaps"
    :basemap="props.basemap"
    @layer-loaded="(event) => emit('layer-loaded', event)"
    @layer-error="(event) => emit('layer-error', event)"
    @layer-unloaded="(event) => emit('layer-unloaded', event)"
    @capability-detected="(event) => emit('capability-detected', event)"
    @update:basemap="(id) => emit('update:basemap', id)"
    @feature-selected="(event) => emit('feature-selected', event)"
  >
    <div
      v-for="placement in props.placements"
      :key="placement.instanceId"
      class="map-canvas__slot"
      :class="[
        `map-canvas__slot--${placement.position}`,
        { 'map-canvas__slot--selected': placement.instanceId === props.selectedId },
      ]"
      @click="emit('select', placement.instanceId)"
    >
      <component
        :is="getWidgetEntry(placement.widgetType)?.component"
        v-bind="resolvePlacementProps(placement)"
      />
    </div>
  </GBMap>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import GBMap, { type LayerCapabilityName, type BasemapOption } from '@/map/components/GBMap.vue'
import { getWidgetEntry } from '../utils/widgetRegistry'
import { usePlaygroundText } from '../utils/text'
import type { MapLibraryOption, WidgetPlacement } from '@/playground/types'
import type { FeatureSelectedEvent, LayerConfig, LayerLoadedEvent } from '@/map/types/layers'

/**
 * Envuelve `GBMap` y renderiza sobre él los widgets colocados por el usuario
 * en el compositor, cada uno anclado a la esquina elegida en `placement.position`.
 *
 * Los widgets `GBMap*Controls` se autoposicionan en absoluto mediante su
 * propia prop `position`. Dentro del compositor esa autoposición se
 * neutraliza a propósito (ver estilos) para que la esquina elegida en el
 * panel de widgets sea siempre la que gane, de forma uniforme para
 * cualquier widget del registro.
 *
 * También reenvía los eventos de capas dinámicas de `GBMap` (ver `layers`),
 * para que `WidgetPlayground` pueda mostrar su estado en el panel.
 */
const props = defineProps<{
  mapLibrary: MapLibraryOption
  placements: WidgetPlacement[]
  selectedId: string | null
  /** Capas dinámicas a cargar sobre el mapa (ver `layerExamples.ts`). */
  layers: LayerConfig[]
  /** Basemaps disponibles, reenviados tal cual a la prop `basemaps` de `GBMap`. */
  basemaps: BasemapOption[]
  /** Basemap activo, reenviado tal cual a la prop `basemap` de `GBMap`. */
  basemap: string
}>()

const emit = defineEmits<{
  /** El usuario hizo click sobre un widget colocado, para seleccionarlo en el panel. */
  select: [instanceId: string]
  /** Un widget colocado emitió un evento (reenviado al monitor de eventos del compositor). */
  'log-event': [widgetLabel: string, name: string, payload: unknown]
  'layer-loaded': [event: LayerLoadedEvent]
  'layer-error': [event: { layerId: string; error: Error }]
  'layer-unloaded': [event: { layerId: string }]
  'capability-detected': [event: { layerId: string; capability: LayerCapabilityName }]
  /** El basemap activo cambió (desde un `GBMapBasemapsSelector` colocado). */
  'update:basemap': [id: string]
  /** El usuario pulsó una feature de una capa vectorial. */
  'feature-selected': [event: FeatureSelectedEvent]
}>()

const { tx } = usePlaygroundText()

/** Centro/zoom reales de este `GBMap` (a diferencia de antes, ya no son fijos: se leen y escriben con `v-model` en el template). */
const liveCenter = ref<[number, number]>([40.4168, -3.7038])
const liveZoom = ref(6)

function resolveListeners(
  placement: WidgetPlacement,
): Record<string, (...args: unknown[]) => void> {
  const entry = getWidgetEntry(placement.widgetType)
  if (!entry?.bindings) return {}
  return entry.bindings(placement.props, (name, payload) => {
    emit('log-event', tx(entry.label), name, payload)
  })
}

/**
 * Props+listeners de un widget colocado. Casos especiales:
 * - `basemaps-selector`: en vez de su propio `basemap` de demo desconectado,
 *   recibe/gobierna el `basemaps`/`basemap` reales de este mismo `GBMap`, para
 *   que elegir uno cambie de verdad el mapa base (no solo quede registrado en
 *   el log de eventos).
 * - `scale`: en vez de su `center`/`zoom` de demo fijos, recibe el
 *   `center`/`zoom` reales de este mismo `GBMap` (`liveCenter`/`liveZoom`),
 *   para que la escala cambie de verdad al hacer scroll/zoom en el mapa.
 * - `legend`: en vez de su `layers` de demo (vacío), recibe las `layers`
 *   reales activas en este mismo `GBMap`, para que muestre de verdad la
 *   leyenda de lo que esté activado en "Capas de ejemplo".
 * - `export`: como `legend`, la leyenda de la imagen sale de las `layers`
 *   activas en este `GBMap`.
 * - `swipe`: sus capas de demo no existen en este mapa; compara todas las
 *   capas activas (a la derecha) con el mapa base (a la izquierda).
 */
function resolvePlacementProps(placement: WidgetPlacement): Record<string, unknown> {
  const entry = getWidgetEntry(placement.widgetType)
  const listeners = resolveListeners(placement)
  const merged: Record<string, unknown> = {
    ...entry?.staticProps?.(),
    ...placement.props,
    ...listeners,
  }
  if (placement.widgetType === 'basemaps-selector') {
    merged.basemaps = props.basemaps
    merged.basemap = props.basemap
    merged['onUpdate:basemap'] = (id: string) => {
      ;(listeners['onUpdate:basemap'] as ((id: string) => void) | undefined)?.(id)
      emit('update:basemap', id)
    }
  }
  if (placement.widgetType === 'scale') {
    merged.center = liveCenter.value
    merged.zoom = liveZoom.value
  }
  if (placement.widgetType === 'legend' || placement.widgetType === 'export') {
    merged.layers = props.layers
  }
  if (placement.widgetType === 'swipe') {
    merged.leftLayers = []
    merged.rightLayers = props.layers.map((layer) => layer.id)
  }
  return merged
}
</script>

<style scoped lang="scss">
.map-canvas {
  width: 100%;
  height: 100%;
  &__slot {
    position: absolute;
    cursor: pointer;
    border-radius: 8px;

    &--top-left {
      top: 16px;
      left: 16px;
    }

    &--top-center {
      top: 16px;
      left: 50%;
      transform: translateX(-50%);
    }

    &--top-right {
      top: 16px;
      right: 16px;
    }

    &--bottom-left {
      bottom: 16px;
      left: 16px;
    }

    &--bottom-center {
      bottom: 16px;
      left: 50%;
      transform: translateX(-50%);
    }

    &--bottom-right {
      bottom: 16px;
      right: 16px;
    }

    &--selected {
      outline: 2px dashed var(--pg-primary);
      outline-offset: 4px;
    }

    /*
     * Los widgets `GBMap*Controls` se autoposicionan usando `position: absolute`
     * internamente. Se neutraliza aquí para que sea siempre `.map-canvas__slot--*`
     * quien decida la esquina, de forma uniforme para cualquier widget del registro.
     */
    & > :deep(*) {
      position: static !important;
      top: auto !important;
      right: auto !important;
      bottom: auto !important;
      left: auto !important;
      transform: none !important;
    }
  }
}
</style>
