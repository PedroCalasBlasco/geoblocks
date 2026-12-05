<template>
  <form class="gb-coordinates-form" novalidate @submit.prevent="handleSubmit">
    <GBInput
      ref="input"
      v-model="text"
      size="sm"
      clearable
      autocomplete="off"
      :label="t('gotoCoords.label')"
      :placeholder="placeholder"
      :hint="hint"
      :error="errorText"
      :theme="props.theme"
      @blur="handleBlur"
      @clear="isTouched = false"
    />
    <div class="gb-coordinates-form__actions">
      <GBButton
        v-if="props.hasMarker"
        variant="ghost"
        size="sm"
        :theme="props.theme"
        @click="emit('clear-marker')"
      >
        {{ t('gotoCoords.clearMarker') }}
      </GBButton>
      <GBButton type="submit" size="sm" :theme="props.theme">
        {{ t('gotoCoords.submit') }}
      </GBButton>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import GBButton from '@/forms/components/GBButton.vue'
import GBInput from '@/forms/components/GBInput.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useCoordinateFormat } from '@/map/composables/useCoordinateFormat'
import type { MessageKey } from '@/core/i18n/messages'
import type { LatLng } from '@/map/types/map'
import {
  parseCoordinates,
  type CoordinateOrder,
  type CoordinateParseError,
} from '@/map/utils/coordinates'

/**
 * Formulario del panel de `GBMapGoToCoordinates` (interno, no se exporta):
 * un campo que lee las coordenadas al vuelo y enseña dónde caen, y el botón
 * de ir. El error no sale mientras se escribe la primera vez: solo al salir
 * del campo o al intentar ir; desde ahí, se actualiza con cada tecla.
 */
/** Ejemplo del campo: Madrid, en el orden y con el separador decimal del idioma. */
const EXAMPLE: LatLng = { lat: 40.4168, lng: -3.7038 }
const EXAMPLE_DECIMALS = 4

const ERROR_KEYS: Record<CoordinateParseError, MessageKey> = {
  empty: 'gotoCoords.error.empty',
  format: 'gotoCoords.error.format',
  'latitude-range': 'gotoCoords.error.latitude-range',
  'longitude-range': 'gotoCoords.error.longitude-range',
}

const props = defineProps<{
  order: CoordinateOrder
  /** Hay un marcador que quitar. */
  hasMarker: boolean
  theme?: 'light' | 'dark'
}>()

const emit = defineEmits<{
  submit: [coordinates: LatLng]
  invalid: [event: { text: string; error: CoordinateParseError }]
  'clear-marker': []
}>()

const { t, formatNumber } = useLocale()
const formatCoordinates = useCoordinateFormat()

const text = ref('')
/** Si ya se puede enseñar el error (ver el JSDoc del componente). */
const isTouched = ref(false)
const input = ref<{ focus: () => void } | null>(null)

const parsed = computed(() => parseCoordinates(text.value, props.order))

const errorText = computed(() => {
  if (!isTouched.value || parsed.value.ok) return undefined
  return t(ERROR_KEYS[parsed.value.error])
})

/** Con unas coordenadas válidas, dónde caen; si no, cómo escribirlas. */
const hint = computed(() => {
  if (parsed.value.ok) return t('gotoCoords.preview', formatCoordinates(parsed.value.value))
  return t(props.order === 'lat-lng' ? 'gotoCoords.hintLatLng' : 'gotoCoords.hintLngLat')
})

const placeholder = computed(() => {
  const options = { maximumFractionDigits: EXAMPLE_DECIMALS }
  const lat = formatNumber(EXAMPLE.lat, options)
  const lng = formatNumber(EXAMPLE.lng, options)
  return props.order === 'lat-lng' ? `${lat} ${lng}` : `${lng} ${lat}`
})

defineExpose({ focus: () => input.value?.focus() })

function handleBlur(): void {
  if (text.value.trim()) isTouched.value = true
}

function handleSubmit(): void {
  isTouched.value = true
  const result = parsed.value
  if (result.ok) {
    emit('submit', result.value)
    return
  }
  emit('invalid', { text: text.value, error: result.error })
  input.value?.focus()
}
</script>

<style scoped lang="scss">
.gb-coordinates-form {
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-2, 8px);

  &__actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--gb-space-2, 8px);
  }
}
</style>
