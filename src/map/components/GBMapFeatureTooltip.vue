<template>
  <div ref="layerEl" class="gb-map-tooltip-layer">
    <div
      v-if="text && pointer"
      class="gb-map-tooltip"
      :class="[`gb-map-tooltip--${resolvedTheme}`, placementClasses]"
      :style="positionStyle"
      role="tooltip"
    >
      {{ text }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import type { GBMapFeatureTooltipProps } from '@/map/types/GBMapFeatureTooltipProps'
import type { FeatureSelectedEvent } from '@/map/types/layers'
import type { ScreenPoint } from '@/map/types/map'
import { LAYER_STYLE_DEFAULTS } from '@/map/layers/style/resolve'
import { formatLabelText, parseLabelTemplate, type LabelTextPart } from '@/map/utils/labelText'

/**
 * Texto junto al puntero al pasar por un elemento de una capa con
 * `LayerStyle.tooltip`, escrito con sus propiedades y los números en el
 * idioma activo. Controlado: no guarda nada; lee el elemento señalado y la
 * posición del puntero del `MapAdapter`. Se aparta del borde: a la izquierda
 * del puntero en la mitad derecha del mapa y encima en la de abajo. No sale
 * mientras un widget se queda los clics (p. ej. midiendo).
 *
 * `GBMap` lo pinta por su cuenta con sus `layers`.
 *
 * @example
 * ```vue
 * <GBMapFeatureTooltip :layers="layers" />
 * ```
 */

const props = defineProps<GBMapFeatureTooltipProps>()

const adapter = useMapAdapter()
const { intlLocale } = useLocale()
const resolvedTheme = useResolvedTheme(() => props.theme)

const layerEl = ref<HTMLDivElement | null>(null)
const hovered = shallowRef<FeatureSelectedEvent | null>(null)
const pointer = shallowRef<ScreenPoint | null>(null)
let stops: (() => void)[] = []

/** Trozos de la plantilla de cada capa con tooltip, por id. */
const templates = computed(() => {
  const entries = new Map<string, LabelTextPart[]>()
  for (const layer of props.layers) {
    const parts = parseLabelTemplate(layer.style?.tooltip ?? '')
    if (parts.length > 0) entries.set(layer.id, parts)
  }
  return entries
})

const text = computed(() => {
  const event = hovered.value
  if (!event) return null
  const parts = templates.value.get(event.layerId)
  if (!parts) return null
  const written = formatLabelText(parts, event.properties, {
    locale: intlLocale.value,
    decimals: LAYER_STYLE_DEFAULTS.labelDecimals,
  }).trim()
  return written || null
})

const placementClasses = computed(() => {
  const point = pointer.value
  const width = layerEl.value?.clientWidth ?? 0
  const height = layerEl.value?.clientHeight ?? 0
  return {
    'gb-map-tooltip--start': point !== null && point.x > width / 2,
    'gb-map-tooltip--above': point !== null && point.y > height / 2,
  }
})

const positionStyle = computed(() => ({
  left: `${pointer.value?.x ?? 0}px`,
  top: `${pointer.value?.y ?? 0}px`,
}))

onMounted(() => {
  stops = [
    adapter.onFeatureHovered?.((event) => (hovered.value = event)) ?? noop,
    adapter.onPointer?.('pointermove', handlePointerMove) ?? noop,
    adapter.onPointer?.('pointerleave', handlePointerLeave) ?? noop,
  ]
})

onBeforeUnmount(() => {
  stops.forEach((stop) => stop())
  stops = []
})

function handlePointerMove(event: { latlng: { lat: number; lng: number } }): void {
  if (adapter.isCapturingClicks?.()) {
    pointer.value = null
    return
  }
  pointer.value = adapter.project?.(event.latlng) ?? null
}

function handlePointerLeave(): void {
  pointer.value = null
}

function noop(): void {}
</script>

<style scoped lang="scss">
.gb-map-tooltip-layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.gb-map-tooltip {
  /* Colores de overlay sobre el mapa (tokens --gb-overlay-*); el modo lo
     elige color-scheme, que fijan las clases --light/--dark. */
  --gb-map-tooltip-gap: var(--gb-space-3, 12px);
  --gb-map-tooltip-x: var(--gb-map-tooltip-gap);
  --gb-map-tooltip-y: var(--gb-map-tooltip-gap);
  position: absolute;
  z-index: var(--gb-z-tooltip, 1600);
  max-width: 280px;
  padding: var(--gb-space-1, 4px) var(--gb-space-2, 8px);
  color: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-sm, 0.8125rem);
  line-height: 1.4;
  overflow-wrap: anywhere;
  background-color: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  border: 1px solid var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  border-radius: var(--gb-radius-sm, 4px);
  backdrop-filter: blur(10px);
  box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
  transform: translate(var(--gb-map-tooltip-x), var(--gb-map-tooltip-y));

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &--start {
    --gb-map-tooltip-x: calc(-100% - var(--gb-map-tooltip-gap));
  }

  &--above {
    --gb-map-tooltip-y: calc(-100% - var(--gb-map-tooltip-gap));
  }
}
</style>
