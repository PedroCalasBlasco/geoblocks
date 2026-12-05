<template>
  <section class="gb-address-card" :aria-label="t('addressSearch.result')">
    <p class="gb-address-card__name">{{ parts.name }}</p>
    <p class="gb-address-card__detail">
      <span class="gb-address-card__kind">{{ kindLabel }}</span>
      <template v-if="parts.detail"> · {{ parts.detail }}</template>
    </p>
    <PlaceActions
      :coordinates="props.coordinates"
      :copy-state="props.copyState"
      :theme="props.theme"
      @copy="emit('copy')"
      @go-to="emit('go-to')"
    />
    <p v-if="props.attribution" class="gb-address-card__attribution">{{ props.attribution }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import PlaceActions from './PlaceActions.vue'
import { useLocale } from '@/core/composables/useLocale'
import type { CopyState } from '@/map/composables/useCopyCoordinates'
import type { GeocodeResult } from '@/map/types/geocoding'
import { placeKind, placeKindKey, splitPlaceLabel } from '@/map/utils/addressSearch'

/**
 * Tarjeta del lugar elegido en `GBMapAddressSearch` (interna, no se
 * exporta): nombre, clase y resto de la dirección, coordenadas con copiar e
 * ir al punto, y la atribución del geocodificador. Solo pinta.
 */
const props = defineProps<{
  result: GeocodeResult
  /** Las coordenadas del lugar ya escritas. */
  coordinates: { lat: string; lng: string }
  /** Atribución del geocodificador (Nominatim pide citar a OpenStreetMap). */
  attribution?: string
  /** Cómo fue la última copia, para el texto del botón. */
  copyState: CopyState
  theme: 'light' | 'dark'
}>()

const emit = defineEmits<{
  copy: []
  'go-to': []
}>()

const { t } = useLocale()

const parts = computed(() => splitPlaceLabel(props.result.label))
const kindLabel = computed(() => t(placeKindKey(placeKind(props.result))))
</script>

<style scoped lang="scss">
.gb-address-card {
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-2, 8px);
  font-size: var(--gb-font-size-sm, 0.875rem);
  line-height: 1.4;

  p {
    margin: 0;
  }

  &__name {
    font-weight: 600;
  }

  &__detail {
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
  }

  &__kind {
    font-weight: 600;
  }

  &__attribution {
    font-size: var(--gb-font-size-xs, 0.75rem);
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
  }
}
</style>
