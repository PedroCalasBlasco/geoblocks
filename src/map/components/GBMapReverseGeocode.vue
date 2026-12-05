<template>
  <div
    ref="rootEl"
    class="gb-reverse"
    :class="[`gb-reverse--${props.position}`, `gb-reverse--${resolvedTheme}`]"
    :style="rootStyle"
  >
    <button
      ref="toggleEl"
      type="button"
      class="gb-reverse__button"
      :class="{ 'gb-reverse__button--active': isActive }"
      :aria-label="t('reverse.action')"
      :title="t('reverse.action')"
      :aria-pressed="isActive"
      :aria-controls="isActive ? cardId : undefined"
      @click="setActive(!isActive)"
    >
      <GBIcon :icon="isActive ? ICONS.mapMarkerQuestion : ICONS.mapMarkerQuestionOutline" />
    </button>
    <div v-if="isActive" :id="cardId" class="gb-reverse__panel">
      <ReverseGeocodeCard
        :status="status"
        :address="result?.label"
        :coordinates="pointText"
        :attribution="geocoder.attribution"
        :copy-state="copyState"
        :theme="resolvedTheme"
        @copy="handleCopy"
        @go-to="handleGoTo"
        @use-center="handleUseCenter"
      />
    </div>
    <MapPointPopup
      v-if="isPopupOpen && popupPlacement"
      :placement="popupPlacement"
      :coordinates="hasPopupCoordinates ? pointText : null"
      :address="hasPopupAddress ? popupAddress : null"
      :theme="resolvedTheme"
    />
    <span class="gb-reverse__status" role="status" aria-live="polite">{{ liveText }}</span>
  </div>
</template>

<script lang="ts">
/** Contador para ids únicos (`useId` llega en Vue 3.5 y la librería admite 3.4). */
let instanceCount = 0
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import MapPointPopup from './MapPointPopup.vue'
import ReverseGeocodeCard from './ReverseGeocodeCard.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useCoordinateFormat } from '@/map/composables/useCoordinateFormat'
import { useGeocoder } from '@/map/composables/useGeocoder'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import { usePointPopup } from '@/map/composables/usePointPopup'
import { useReverseGeocode } from '@/map/composables/useReverseGeocode'
import type { MessageKey } from '@/core/i18n/messages'
import type { MapPointerEvent } from '@/map/types/map'
import type {
  ReverseGeocodeEmits,
  ReverseGeocodeProps,
  ReverseGeocodeStatus,
} from '@/map/types/ReverseGeocodeProps'
import { ICONS } from '@/core/icons/icons'
import { formatCoordinates as formatCoordinatesPure } from '@/map/utils/coordinates'
import { buildLocationGraphics } from '@/map/utils/geolocation'
import { flyOptionsFor, resolveAccentColor } from '@/map/utils/widgets'

/**
 * Botón «¿qué hay aquí?»: activa un modo en el que el cursor pasa a cruz y
 * un clic en el mapa pide la dirección de ese punto al geocodificador. La
 * enseña en una tarjeta con sus coordenadas, un botón para copiarlas y otro
 * para ir al punto (volando o saltando, según `navigation`). Con teclado,
 * la tarjeta permite consultar el centro del mapa. Esc o el botón salen del
 * modo y quitan el marcador. Con `popup`, el marcador enseña también sus
 * coordenadas o su dirección al pasar el ratón por encima.
 *
 * Es un componente **controlado**: avisa con `address-found` y
 * `geocode-error` y expone el modo con `v-model:active`. Habla con el mapa
 * a través de su `MapAdapter`, así que funciona igual con Leaflet y con
 * MapLibre.
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapReverseGeocode
 *     v-model:active="isPicking"
 *     navigation="goTo"
 *     popup="coordinates"
 *     @address-found="({ coordinates, result }) => save(coordinates, result.label)"
 *   />
 * </GBMap>
 * ```
 */
/** Lo que dura el «Coordenadas copiadas» del botón. */
const COPY_FEEDBACK_MS = 2000
/** Decimales al copiar: 6 ≈ 10 cm, más que de sobra. */
const COPY_DECIMALS = 6
/** Locale de lo copiado: punto decimal y signo, lo que entiende cualquier herramienta. */
const COPY_LOCALE = 'en-US'

const STATUS_KEYS: Partial<Record<ReverseGeocodeStatus, MessageKey>> = {
  waiting: 'reverse.waiting',
  searching: 'reverse.searching',
  'not-found': 'reverse.notFound',
  error: 'reverse.error',
}

const props = withDefaults(defineProps<ReverseGeocodeProps>(), {
  geocoder: undefined,
  active: false,
  showMarker: true,
  popup: 'none',
  zoom: 17,
  navigation: 'flyTo',
  flyDuration: 1500,
  mapAdapter: undefined,
  accentColor: undefined,
  position: 'top-right',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<ReverseGeocodeEmits>()

const instanceId = ++instanceCount
const ownerId = `gb-reverse-${instanceId}`
const cardId = `${ownerId}-card`
let copyTimer: ReturnType<typeof setTimeout> | undefined

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)
const { t } = useLocale()
const formatCoordinates = useCoordinateFormat()
const adapter = useMapAdapter(props.mapAdapter)
const geocoder = useGeocoder(() => props.geocoder)
const controller = useReverseGeocode(() => geocoder.value, {
  onFound: (coordinates, found) => {
    rememberAddress(coordinates, found.label)
    emit('address-found', { coordinates, result: found })
  },
  onError: (event) => {
    rememberAddress(event.coordinates, null)
    emit('geocode-error', event)
  },
})
const { status, point, result } = controller

const rootEl = ref<HTMLElement | null>(null)
const toggleEl = ref<HTMLButtonElement | null>(null)
/** Sin `v-model:active`, el botón lleva su propio estado. */
const isActive = ref(false)
const copyState = ref<'idle' | 'copied' | 'failed'>('idle')

const markerPoint = computed(() => (props.showMarker ? point.value : null))

const {
  isOpen: isPopupOpen,
  placement: popupPlacement,
  hasCoordinates: hasPopupCoordinates,
  hasAddress: hasPopupAddress,
  address: popupAddress,
  rememberAddress,
} = usePointPopup({
  adapter,
  point: () => markerPoint.value,
  content: () => props.popup,
  geocoder: () => geocoder.value,
  root: rootEl,
  // La dirección ya la busca el widget: el popup enseña esa.
  lookupAddress: false,
})
// Después del popup: así, al hacer clic en otro sitio, el popup mira el punto
// anterior (y no se fija abierto sobre el nuevo, que acaba de aparecer bajo el cursor).
const stopListening = adapter.onPointer?.('click', handleMapClick)

const pointText = computed(() => (point.value ? formatCoordinates(point.value) : null))

/** Lo que anuncia `aria-live`: qué hacer, qué pasó o la dirección encontrada. */
const liveText = computed(() => {
  if (copyState.value !== 'idle') {
    return t(copyState.value === 'copied' ? 'reverse.copied' : 'reverse.copyFailed')
  }
  if (status.value === 'found') return result.value?.label ?? ''
  const key = STATUS_KEYS[status.value]
  return key ? t(key) : ''
})

const rootStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const style: Record<string, string> = { [vertical]: resolved, [horizontal]: resolved }
  if (props.accentColor) style['--gb-reverse-accent'] = props.accentColor
  return style
})

/** Un cambio desde el proyecto no se le vuelve a emitir. */
watch(
  () => props.active,
  (value) => applyActive(value),
  { immediate: true },
)

watch([markerPoint, () => props.accentColor, resolvedTheme], drawMarker)
watch(point, resetCopy)

onBeforeUnmount(() => {
  stopListening?.()
  applyActive(false)
  clearTimeout(copyTimer)
  adapter.setGraphics?.(ownerId, [])
})

defineExpose({
  /** Apaga el modo y quita el marcador, como Esc. */
  clear: () => setActive(false),
})

function setActive(value: boolean): void {
  if (isActive.value === value) return
  applyActive(value)
  emit('update:active', value)
}

/** Activa o apaga el modo: cursor en cruz, clics para el widget y Esc para salir. */
function applyActive(value: boolean): void {
  isActive.value = value
  if (value) {
    controller.activate()
    adapter.setInteraction?.(ownerId, { cursor: 'crosshair', captureClicks: true })
    window.addEventListener('keydown', handleKeydown)
    return
  }
  controller.deactivate()
  adapter.setInteraction?.(ownerId, null)
  window.removeEventListener('keydown', handleKeydown)
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  const hadFocus = rootEl.value?.contains(document.activeElement) ?? false
  setActive(false)
  if (hadFocus) toggleEl.value?.focus()
}

function handleMapClick(event: MapPointerEvent): void {
  if (isActive.value) void controller.query(event.latlng)
}

function handleUseCenter(): void {
  void controller.query(adapter.getCenter())
}

function handleGoTo(): void {
  if (!point.value) return
  const zoom = Math.max(adapter.getZoom(), props.zoom)
  adapter.flyTo?.({ center: point.value, zoom }, flyOptionsFor(props.navigation, props.flyDuration))
}

async function handleCopy(): Promise<void> {
  if (!point.value) return
  const { lat, lng } = formatCoordinatesPure(point.value, {
    format: 'signed',
    precision: COPY_DECIMALS,
    locale: COPY_LOCALE,
  })
  try {
    await navigator.clipboard.writeText(`${lat}, ${lng}`)
    showCopyState('copied')
  } catch {
    // Sin permiso o sin API de portapapeles (página no segura).
    showCopyState('failed')
  }
}

function showCopyState(state: 'copied' | 'failed'): void {
  copyState.value = state
  clearTimeout(copyTimer)
  copyTimer = setTimeout(resetCopy, COPY_FEEDBACK_MS)
}

function resetCopy(): void {
  clearTimeout(copyTimer)
  copyState.value = 'idle'
}

function drawMarker(): void {
  if (!markerPoint.value) {
    adapter.setGraphics?.(ownerId, [])
    return
  }
  adapter.setGraphics?.(
    ownerId,
    buildLocationGraphics(
      { coordinates: markerPoint.value, accuracy: 0 },
      { color: resolveAccentColor(rootEl.value, props.accentColor), showAccuracy: false },
    ),
  )
}
</script>

<style scoped lang="scss">
.gb-reverse {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-reverse-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  --gb-reverse-accent: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);
  font-family: var(--gb-font-family, system-ui, sans-serif);

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &__button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    padding: 0;
    color: var(--gb-color-text);
    background-color: var(--gb-reverse-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius, 10px);
    backdrop-filter: blur(10px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
    cursor: pointer;

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }

    &--active {
      color: var(--gb-reverse-accent);
      border-color: var(--gb-reverse-accent);
    }
  }

  &__panel {
    position: absolute;
    box-sizing: border-box;
    width: min(280px, calc(100vw - 2 * var(--gb-space-4, 16px)));
    padding: var(--gb-space-3, 12px);
    color: var(--gb-color-text);
    background-color: var(--gb-reverse-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius, 10px);
    backdrop-filter: blur(10px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
  }

  /* La tarjeta se abre hacia dentro del mapa desde la esquina del botón. */
  &--top-left &__panel,
  &--top-right &__panel {
    top: calc(100% + var(--gb-space-2, 8px));
  }

  &--bottom-left &__panel,
  &--bottom-right &__panel {
    bottom: calc(100% + var(--gb-space-2, 8px));
  }

  &--top-left &__panel,
  &--bottom-left &__panel {
    left: 0;
  }

  &--top-right &__panel,
  &--bottom-right &__panel {
    right: 0;
  }

  &__status {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
