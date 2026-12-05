<template>
  <div class="gb-place-actions">
    <p class="gb-place-actions__coordinates">
      {{ props.coordinates.lat }}, {{ props.coordinates.lng }}
    </p>
    <div class="gb-place-actions__buttons">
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
        {{ t('place.goTo') }}
      </GBButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GBButton from '@/forms/components/GBButton.vue'
import { useLocale } from '@/core/composables/useLocale'
import type { MessageKey } from '@/core/i18n/messages'
import type { CopyState } from '@/map/composables/useCopyCoordinates'
import { ICONS } from '@/core/icons/icons'

/**
 * Coordenadas de un lugar con «Copiar coordenadas» e «Ir al punto» (interno,
 * no se exporta). Lo comparten las tarjetas de `GBMapReverseGeocode` y
 * `GBMapAddressSearch`: solo pinta y avisa; copiar y volar lo hace el widget.
 */
const COPY_KEYS: Record<CopyState, MessageKey> = {
  idle: 'place.copy',
  copied: 'place.copied',
  failed: 'place.copyFailed',
}

const props = defineProps<{
  /** Las coordenadas ya escritas en el formato del widget. */
  coordinates: { lat: string; lng: string }
  /** Cómo fue la última copia, para el texto del botón. */
  copyState: CopyState
  theme: 'light' | 'dark'
}>()

const emit = defineEmits<{
  copy: []
  'go-to': []
}>()

const { t } = useLocale()

const copyLabel = computed(() => t(COPY_KEYS[props.copyState]))
</script>

<style scoped lang="scss">
.gb-place-actions {
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-2, 8px);

  &__coordinates {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }

  &__buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gb-space-1, 4px);
  }
}
</style>
