<template>
  <section class="gb-reverse-card" :aria-label="t('reverse.card')">
    <p v-if="message" class="gb-reverse-card__message">{{ message }}</p>
    <p v-if="props.address" class="gb-reverse-card__address">{{ props.address }}</p>
    <p v-if="props.coordinates" class="gb-reverse-card__coordinates">
      {{ props.coordinates.lat }}, {{ props.coordinates.lng }}
    </p>
    <div v-if="props.coordinates" class="gb-reverse-card__actions">
      <GBButton
        variant="ghost"
        size="sm"
        :icon="props.copyState === 'copied' ? ICONS.check : ICONS.contentCopy"
        :theme="props.theme"
        @click="emit('copy')"
      >
        {{ copyLabel }}
      </GBButton>
      <GBButton
        variant="ghost"
        size="sm"
        :icon="ICONS.mapMarkerRight"
        :theme="props.theme"
        @click="emit('go-to')"
      >
        {{ t('reverse.goTo') }}
      </GBButton>
    </div>
    <GBButton
      class="gb-reverse-card__center"
      variant="ghost"
      size="sm"
      :icon="ICONS.imageFilterCenterFocus"
      :theme="props.theme"
      @click="emit('use-center')"
    >
      {{ t('reverse.useCenter') }}
    </GBButton>
    <p v-if="props.address && props.attribution" class="gb-reverse-card__attribution">
      {{ props.attribution }}
    </p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GBButton from '@/forms/components/GBButton.vue'
import { useLocale } from '@/core/composables/useLocale'
import type { MessageKey } from '@/core/i18n/messages'
import type { ReverseGeocodeStatus } from '@/map/types/ReverseGeocodeProps'
import { ICONS } from '@/core/icons/icons'

/**
 * Tarjeta de `GBMapReverseGeocode` (interna, no se exporta): qué hacer,
 * la dirección del punto con sus coordenadas, copiar e ir al punto, y la
 * atribución del geocodificador. Solo pinta: el estado lo lleva el widget.
 * «Consultar el centro del mapa» es la alternativa al clic para quien usa
 * el teclado.
 */
const STATUS_KEYS: Partial<Record<ReverseGeocodeStatus, MessageKey>> = {
  waiting: 'reverse.waiting',
  searching: 'reverse.searching',
  'not-found': 'reverse.notFound',
  error: 'reverse.error',
}

const COPY_KEYS: Record<'idle' | 'copied' | 'failed', MessageKey> = {
  idle: 'reverse.copy',
  copied: 'reverse.copied',
  failed: 'reverse.copyFailed',
}

const props = defineProps<{
  status: ReverseGeocodeStatus
  /** La dirección, si se encontró. */
  address?: string
  /** Las coordenadas del punto ya escritas, si hay punto. */
  coordinates?: { lat: string; lng: string } | null
  /** Atribución del geocodificador (Nominatim pide citar a OpenStreetMap). */
  attribution?: string
  /** Cómo fue la última copia, para el texto del botón. */
  copyState: 'idle' | 'copied' | 'failed'
  theme: 'light' | 'dark'
}>()

const emit = defineEmits<{
  copy: []
  'go-to': []
  'use-center': []
}>()

const { t } = useLocale()

/** Qué hacer o qué pasó; con dirección, la dirección ya lo dice. */
const message = computed(() => {
  const key = STATUS_KEYS[props.status]
  return key ? t(key) : ''
})

const copyLabel = computed(() => t(COPY_KEYS[props.copyState]))
</script>

<style scoped lang="scss">
.gb-reverse-card {
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-2, 8px);
  font-size: var(--gb-font-size-sm, 0.875rem);
  line-height: 1.4;

  p {
    margin: 0;
  }

  &__message {
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
  }

  &__address {
    font-weight: 600;
  }

  &__coordinates {
    font-variant-numeric: tabular-nums;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gb-space-1, 4px);
  }

  &__center {
    align-self: flex-start;
  }

  &__attribution {
    font-size: var(--gb-font-size-xs, 0.75rem);
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
  }
}
</style>
