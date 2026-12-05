<template>
  <div
    class="gb-point-popup"
    :class="[`gb-point-popup--${props.placement.side}`, `gb-point-popup--${props.theme}`]"
    :style="positionStyle"
    role="tooltip"
  >
    <p
      v-if="props.address"
      class="gb-point-popup__address"
      :class="{ 'gb-point-popup__address--pending': props.address.status !== 'ready' }"
    >
      {{ addressText }}
    </p>
    <p v-if="props.coordinates" class="gb-point-popup__coordinates">
      {{ props.coordinates.lat }}, {{ props.coordinates.lng }}
    </p>
    <p v-if="props.detail" class="gb-point-popup__detail">{{ props.detail }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { PointPopupPlacement } from '@/map/composables/usePointPopup'
import type { PointAddress } from '@/map/types/pointPopup'

/**
 * Tarjeta del popup de un punto (interna, no se exporta): la dirección, las
 * coordenadas y un dato extra (p. ej. la precisión), encima del punto o
 * debajo si no cabe. Solo pinta: cuándo se abre y qué dirección enseña lo
 * decide `usePointPopup`. Será la base del futuro `GBMapPopup`.
 */
const props = defineProps<{
  /** Dónde va, relativo a la raíz del widget que lo contiene. */
  placement: PointPopupPlacement
  /** Las coordenadas ya escritas, si se enseñan. */
  coordinates?: { lat: string; lng: string } | null
  /** La dirección, si se enseña. */
  address?: PointAddress | null
  /** Un dato más bajo las coordenadas (la precisión de una ubicación). */
  detail?: string
  theme: 'light' | 'dark'
}>()

const { t } = useLocale()

const positionStyle = computed(() => ({
  left: `${props.placement.x}px`,
  top: `${props.placement.y}px`,
}))

const addressText = computed(() => {
  const address = props.address
  if (address?.status === 'ready') return address.label
  if (address?.status === 'missing') return t('pointPopup.noAddress')
  return t('pointPopup.loadingAddress')
})
</script>

<style scoped lang="scss">
.gb-point-popup {
  --gb-point-popup-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.96), rgba(24, 24, 27, 0.94))
  );
  --gb-point-popup-gap: var(--gb-space-3, 12px);
  position: absolute;
  box-sizing: border-box;
  width: max-content;
  max-width: 260px;
  padding: var(--gb-space-2, 8px) var(--gb-space-3, 12px);
  color: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-sm, 0.875rem);
  line-height: 1.35;
  background-color: var(--gb-point-popup-bg);
  border: 1px solid var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  border-radius: var(--gb-radius, 10px);
  box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
  backdrop-filter: blur(10px);
  /* Solo informa: que no tape el punto ni corte el hover del mapa. */
  pointer-events: none;

  &--above {
    transform: translate(-50%, calc(-100% - var(--gb-point-popup-gap)));
  }

  &--below {
    transform: translate(-50%, var(--gb-point-popup-gap));
  }

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  p {
    margin: 0;
  }

  &__address {
    font-weight: 600;

    &--pending {
      font-weight: 400;
      font-style: italic;
      color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
    }
  }

  &__coordinates,
  &__detail {
    font-variant-numeric: tabular-nums;
  }

  &__detail {
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
  }
}
</style>
