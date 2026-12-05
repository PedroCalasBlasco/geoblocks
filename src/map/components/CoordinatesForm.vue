<template>
  <form class="gb-coordinates-form" novalidate @submit.prevent="handleSubmit">
    <GBInput
      v-for="field in fields"
      :key="field.axis"
      :ref="bindInput(field.axis)"
      v-model="texts[field.axis]"
      size="sm"
      clearable
      autocomplete="off"
      :label="field.label"
      :placeholder="field.placeholder"
      :hint="field.hint"
      :error="field.error"
      :theme="props.theme"
      @blur="handleBlur(field.axis)"
      @clear="touched[field.axis] = false"
    />
    <p v-if="preview" class="gb-coordinates-form__preview">{{ preview }}</p>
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
import { computed, reactive } from 'vue'
import GBButton from '@/forms/components/GBButton.vue'
import GBInput from '@/forms/components/GBInput.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useCoordinateFormat } from '@/map/composables/useCoordinateFormat'
import type { MessageKey } from '@/core/i18n/messages'
import type { GoToCoordinatesInvalidEvent } from '@/map/types/GoToCoordinatesProps'
import type { LatLng } from '@/map/types/map'
import {
  parseCoordinate,
  type CoordinateAxis,
  type CoordinateAxisError,
  type CoordinateOrder,
} from '@/map/utils/coordinates'

/**
 * Formulario del panel de `GBMapGoToCoordinates` (interno, no se exporta):
 * un campo para la latitud y otro para la longitud, que se leen al vuelo,
 * y el botón de ir. El error de un campo no sale mientras se escribe en él
 * la primera vez: solo al salir del campo o al intentar ir; desde ahí, se
 * actualiza con cada tecla.
 */
interface InputHandle {
  focus: () => void
}

interface FieldView {
  axis: CoordinateAxis
  label: string
  placeholder: string
  hint: string
  error: string | undefined
}

/** Ejemplo de los campos: Madrid, con el separador decimal del idioma. */
const EXAMPLE: Record<CoordinateAxis, number> = { latitude: 40.4168, longitude: -3.7038 }
const EXAMPLE_DECIMALS = 4

const LABEL_KEYS: Record<CoordinateAxis, MessageKey> = {
  latitude: 'gotoCoords.latitude',
  longitude: 'gotoCoords.longitude',
}

const HINT_KEYS: Record<CoordinateAxis, MessageKey> = {
  latitude: 'gotoCoords.hint.latitude',
  longitude: 'gotoCoords.hint.longitude',
}

const ERROR_KEYS: Record<CoordinateAxis, Record<CoordinateAxisError, MessageKey>> = {
  latitude: {
    empty: 'gotoCoords.error.latitude.empty',
    format: 'gotoCoords.error.latitude.format',
    hemisphere: 'gotoCoords.error.latitude.hemisphere',
    range: 'gotoCoords.error.latitude.range',
  },
  longitude: {
    empty: 'gotoCoords.error.longitude.empty',
    format: 'gotoCoords.error.longitude.format',
    hemisphere: 'gotoCoords.error.longitude.hemisphere',
    range: 'gotoCoords.error.longitude.range',
  },
}

const props = defineProps<{
  /** Qué campo va primero. */
  order: CoordinateOrder
  /** Hay un marcador que quitar. */
  hasMarker: boolean
  theme?: 'light' | 'dark'
}>()

const emit = defineEmits<{
  submit: [coordinates: LatLng]
  invalid: [event: GoToCoordinatesInvalidEvent]
  'clear-marker': []
}>()

const { t, formatNumber } = useLocale()
const formatCoordinates = useCoordinateFormat()

const texts = reactive<Record<CoordinateAxis, string>>({ latitude: '', longitude: '' })
/** Qué campos pueden enseñar ya su error (ver el JSDoc del componente). */
const touched = reactive<Record<CoordinateAxis, boolean>>({ latitude: false, longitude: false })
/** Los campos montados, para llevar el foco al primero o al que falle. */
const inputs: Partial<Record<CoordinateAxis, InputHandle>> = {}

const axes = computed<CoordinateAxis[]>(() =>
  props.order === 'lat-lng' ? ['latitude', 'longitude'] : ['longitude', 'latitude'],
)

const parsed = computed(() => ({
  latitude: parseCoordinate(texts.latitude, 'latitude'),
  longitude: parseCoordinate(texts.longitude, 'longitude'),
}))

/** Las coordenadas, si los dos campos son válidos. */
const coordinates = computed<LatLng | null>(() => {
  const { latitude, longitude } = parsed.value
  return latitude.ok && longitude.ok ? { lat: latitude.value, lng: longitude.value } : null
})

const fields = computed<FieldView[]>(() =>
  axes.value.map((axis) => ({
    axis,
    label: t(LABEL_KEYS[axis]),
    placeholder: formatNumber(EXAMPLE[axis], { maximumFractionDigits: EXAMPLE_DECIMALS }),
    hint: t(HINT_KEYS[axis]),
    error: errorFor(axis),
  })),
)

/** Dónde caen las coordenadas, en cuanto los dos campos son válidos. */
const preview = computed(() =>
  coordinates.value ? t('gotoCoords.preview', formatCoordinates(coordinates.value)) : '',
)

defineExpose({ focus: () => focusField(axes.value[0]) })

function bindInput(axis: CoordinateAxis): (handle: unknown) => void {
  return (handle) => {
    if (handle) inputs[axis] = handle as InputHandle
    else delete inputs[axis]
  }
}

function errorFor(axis: CoordinateAxis): string | undefined {
  const result = parsed.value[axis]
  if (!touched[axis] || result.ok) return undefined
  return t(ERROR_KEYS[axis][result.error])
}

function focusField(axis: CoordinateAxis | undefined): void {
  if (axis) inputs[axis]?.focus()
}

function handleBlur(axis: CoordinateAxis): void {
  if (texts[axis].trim()) touched[axis] = true
}

function handleSubmit(): void {
  touched.latitude = true
  touched.longitude = true
  if (coordinates.value) {
    emit('submit', coordinates.value)
    return
  }
  const { latitude, longitude } = parsed.value
  emit('invalid', {
    latitude: texts.latitude,
    longitude: texts.longitude,
    errors: {
      ...(latitude.ok ? {} : { latitude: latitude.error }),
      ...(longitude.ok ? {} : { longitude: longitude.error }),
    },
  })
  focusField(axes.value.find((axis) => !parsed.value[axis].ok))
}
</script>

<style scoped lang="scss">
.gb-coordinates-form {
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-2, 8px);

  &__preview {
    margin: 0;
    font-size: var(--gb-font-size-sm, 0.875rem);
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--gb-space-2, 8px);
  }
}
</style>
