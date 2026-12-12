<template>
  <div
    ref="rootEl"
    class="gb-locate"
    :class="[
      `gb-locate--${props.position}`,
      `gb-locate--${props.size}`,
      `gb-locate--${resolvedTheme}`,
    ]"
    :style="rootStyle"
  >
    <button
      type="button"
      class="gb-locate__button"
      :class="`gb-locate__button--${status}`"
      :disabled="!isAvailable"
      :aria-label="buttonLabel"
      :aria-pressed="isActive"
      :aria-describedby="statusId"
      :aria-busy="status === 'locating'"
      :title="statusText || buttonLabel"
      @click="handleClick"
    >
      <span v-if="status === 'locating'" class="gb-locate__spinner" />
      <GBIcon v-else :icon="icon" :size="MAP_BUTTON_ICON_SIZES[props.size] - ICON_TRIM" />
    </button>
    <span v-if="accuracyLabel" class="gb-locate__accuracy" aria-hidden="true">
      {{ accuracyLabel }}
    </span>
    <MapPointPopup
      v-if="isPopupOpen && popupPlacement"
      :placement="popupPlacement"
      :coordinates="popupCoordinates"
      :address="hasPopupAddress ? popupAddress : null"
      :detail="hasPopupCoordinates ? accuracyText : ''"
      :theme="resolvedTheme"
    />
    <span :id="statusId" class="gb-locate__status" role="status" aria-live="polite">
      {{ liveText }}
    </span>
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
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useCoordinateFormat } from '@/map/composables/useCoordinateFormat'
import { useGeocoder } from '@/map/composables/useGeocoder'
import { useLocate } from '@/map/composables/useLocate'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import { usePointPopup } from '@/map/composables/usePointPopup'
import type { MessageKey } from '@/core/i18n/messages'
import type {
  LocateButtonEmits,
  LocateButtonProps,
  LocatedPosition,
  LocateErrorCode,
  LocateStatus,
} from '@/map/types/LocateButtonProps'
import type { FlyToOptions } from '@/map/types/map'
import { ICONS } from '@/core/icons/icons'
import { MAP_BUTTON_ICON_SIZES } from '@/map/utils/mapButton'
import {
  buildLocationGraphics,
  createBrowserSource,
  createPollingSource,
  geolocationAvailability,
  locationTarget,
} from '@/map/utils/geolocation'
import { flyOptionsFor, resolveAccentColor } from '@/map/utils/widgets'

/**
 * Botón "mi ubicación", de encendido y apagado. Al activarlo pide la
 * posición al navegador (Geolocation API), lleva el mapa hasta ella y la
 * pinta con un punto y su círculo de precisión; con `follow`, el punto
 * sigue la posición mientras esté activo. Otro clic lo apaga y quita el
 * punto y el círculo. Con `popup`, pasar el ratón por encima del punto (o
 * tocarlo) enseña sus coordenadas, su dirección o las dos.
 *
 * Para no hacer esperar, vuela con la primera posición que dé el navegador
 * (rápida, sin GPS) y la afina después en segundo plano.
 *
 * Es un componente **controlado**: avisa con `located` y `locate-error` y
 * expone el seguimiento con `v-model:following`. Habla con el mapa a través
 * de su `MapAdapter`, así que funciona igual con Leaflet y con MapLibre. La
 * Geolocation API solo existe en contextos seguros (HTTPS o localhost):
 * fuera de ellos el botón sale deshabilitado con la explicación, salvo que
 * se le pase una función `locate` propia.
 *
 * @example
 * ```vue
 * <GBMap v-model:center="center" v-model:zoom="zoom">
 *   <GBMapLocateButton
 *     v-model:following="following"
 *     navigation="goTo"
 *     @located="({ coordinates, accuracy }) => save(coordinates, accuracy)"
 *   />
 * </GBMap>
 * ```
 */
/** El icono de ubicación llena más su caja que los demás: 2 px menos para verse igual. */
const ICON_TRIM = 2
/**
 * Margen sobre `flyDuration` para dar un vuelo por terminado si no llega
 * `zoomend` (MapLibre no lo lanza en un vuelo sin cambio de zoom).
 */
const FLIGHT_GUARD_MARGIN_MS = 1000

const STATUS_KEYS: Record<Exclude<LocateStatus, 'error' | 'located'>, MessageKey | null> = {
  idle: null,
  locating: 'locate.locating',
  following: 'locate.following',
}

const ERROR_KEYS: Record<LocateErrorCode, MessageKey> = {
  denied: 'locate.error.denied',
  unavailable: 'locate.error.unavailable',
  timeout: 'locate.error.timeout',
  insecure: 'locate.error.insecure',
  unsupported: 'locate.error.unsupported',
}

const props = withDefaults(defineProps<LocateButtonProps>(), {
  zoom: 16,
  navigation: 'flyTo',
  flyDuration: 1500,
  follow: true,
  following: false,
  showAccuracy: true,
  locate: undefined,
  followInterval: 5000,
  timeout: 10000,
  highAccuracy: true,
  mapAdapter: undefined,
  accentColor: undefined,
  iconColor: undefined,
  size: 'md',
  position: 'bottom-right',
  offset: 20,
  theme: undefined,
  popup: 'none',
  geocoder: undefined,
})

const emit = defineEmits<LocateButtonEmits>()

const instanceId = ++instanceCount
const ownerId = `gb-locate-${instanceId}`
const statusId = `${ownerId}-status`
/** Se mira una vez: el contexto seguro y la API no cambian con la página abierta. */
const browserAvailability = geolocationAvailability()
/** Si el vuelo a la primera posición sigue en marcha (ver `flyToLocation`). */
let isFlying = false
let flightTimer: ReturnType<typeof setTimeout> | undefined

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)
const { t, formatLength } = useLocale()
const formatCoordinates = useCoordinateFormat()
const adapter = useMapAdapter(props.mapAdapter)
const geocoder = useGeocoder(() => props.geocoder)
adapter.on('zoomend', handleFlightEnd)
const controller = useLocate(
  {
    source: () =>
      props.locate
        ? createPollingSource(props.locate, props.followInterval)
        : createBrowserSource({ timeout: props.timeout, highAccuracy: props.highAccuracy }),
    follow: () => props.follow,
    refineTime: () => props.timeout,
  },
  {
    onPosition: handlePosition,
    onError: (code) => emit('locate-error', { code }),
    onFollowingChange: (isFollowing) => emit('update:following', isFollowing),
  },
)
const { status, position, errorCode, isFollowing, isActive } = controller

const rootEl = ref<HTMLElement | null>(null)

const {
  isOpen: isPopupOpen,
  placement: popupPlacement,
  hasCoordinates: hasPopupCoordinates,
  hasAddress: hasPopupAddress,
  address: popupAddress,
  loadAddress,
} = usePointPopup({
  adapter,
  point: () => position.value?.coordinates ?? null,
  content: () => props.popup,
  geocoder: () => geocoder.value,
  root: rootEl,
})

/** La dirección de la primera posición, anunciada al llegar (ver `announceAddress`). */
const arrivalAddress = ref('')

/** Una función `locate` propia no depende de la Geolocation API. */
const availability = computed(() => (props.locate ? 'available' : browserAvailability))
const isAvailable = computed(() => availability.value === 'available')

const accuracyText = computed(() =>
  position.value ? t('locate.accuracy', { accuracy: formatLength(position.value.accuracy) }) : '',
)

/** El radio junto al botón, solo con una posición vigente. */
const accuracyLabel = computed(() => {
  const isShowing = status.value === 'located' || status.value === 'following'
  return props.showAccuracy && isShowing ? accuracyText.value : ''
})

/** Lo que anuncia `aria-live` en cada estado (y por qué está deshabilitado). */
const statusText = computed(() => {
  if (availability.value !== 'available') return t(ERROR_KEYS[availability.value])
  if (status.value === 'error') return errorCode.value ? t(ERROR_KEYS[errorCode.value]) : ''
  if (status.value === 'located') {
    return t('locate.located', { accuracy: formatLength(position.value?.accuracy) })
  }
  const key = STATUS_KEYS[status.value]
  return key ? t(key) : ''
})

/** Lo que lee `aria-live`: el estado y, con dirección en el popup, dónde se ha llegado. */
const liveText = computed(() =>
  isActive.value && arrivalAddress.value
    ? `${statusText.value} ${arrivalAddress.value}`
    : statusText.value,
)

const popupCoordinates = computed(() =>
  hasPopupCoordinates.value && position.value
    ? formatCoordinates(position.value.coordinates)
    : null,
)

/** Nombre fijo: si está activo lo dice `aria-pressed`. */
const buttonLabel = computed(() => t('locate.action'))

const icon = computed(() => {
  if (status.value === 'error') return ICONS.crosshairsOff
  if (status.value === 'located' || status.value === 'following') return ICONS.crosshairsGps
  return ICONS.crosshairs
})

const rootStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const style: Record<string, string> = { [vertical]: resolved, [horizontal]: resolved }
  if (props.iconColor) style['--gb-locate-icon'] = props.iconColor
  if (props.accentColor) {
    style['--gb-locate-accent'] = props.accentColor
    style['--gb-locate-accent-contrast'] = '#ffffff'
  }
  return style
})

watch(
  () => props.following,
  (value) => {
    if (value === isFollowing.value) return
    if (!value) controller.deactivate()
    else if (props.follow && isAvailable.value) startFollowing()
  },
  { immediate: true },
)

watch([position, () => props.showAccuracy, () => props.accentColor, resolvedTheme], drawPosition)

watch(
  () => props.follow,
  (canFollow) => {
    if (canFollow) controller.startFollowing()
    else controller.stopFollowing()
  },
)

onBeforeUnmount(() => {
  adapter.off('zoomend', handleFlightEnd)
  clearTimeout(flightTimer)
  adapter.setGraphics?.(ownerId, [])
})

defineExpose({
  /** Activa el botón: busca la ubicación y vuela hasta ella, como un clic. */
  locate: controller.activate,
  /** Lo apaga: deja de seguir la posición y quita el punto del mapa. */
  clear: controller.deactivate,
})

function handleClick(): void {
  if (isActive.value) controller.deactivate()
  else void controller.activate()
}

/** `v-model:following` a `true`: sigue la posición ya localizada o activa el botón. */
function startFollowing(): void {
  if (status.value === 'located') controller.startFollowing()
  else if (!isActive.value) void controller.activate()
}

/**
 * La primera posición encuadra la ubicación. Las demás (una posición más
 * precisa o, al seguir, la nueva) mueven el punto; solo al seguir recentran
 * el mapa, con el zoom que haya puesto el usuario. Mientras dura el primer
 * vuelo no se recentra: lo cortaría a medio camino, a un zoom intermedio.
 */
function handlePosition(located: LocatedPosition, isFirst: boolean): void {
  emit('located', located)
  if (isFirst) {
    flyToLocation(located)
    arrivalAddress.value = ''
    if (hasPopupAddress.value) void announceAddress()
    return
  }
  if (isFollowing.value && !isFlying) {
    adapter.flyTo?.({ center: located.coordinates }, flightOptions())
  }
}

/** Con dirección en el popup, la anuncia también al llegar (para quien no usa el ratón). */
async function announceAddress(): Promise<void> {
  await loadAddress()
  if (!isActive.value || popupAddress.value.status !== 'ready') return
  arrivalAddress.value = t('pointPopup.announceAddress', {
    address: popupAddress.value.label ?? '',
  })
}

function flyToLocation(located: LocatedPosition): void {
  isFlying = true
  clearTimeout(flightTimer)
  flightTimer = setTimeout(handleFlightEnd, props.flyDuration + FLIGHT_GUARD_MARGIN_MS)
  adapter.flyTo?.(locationTarget(located, props.zoom), flightOptions())
}

function handleFlightEnd(): void {
  isFlying = false
  clearTimeout(flightTimer)
}

function flightOptions(): FlyToOptions {
  return flyOptionsFor(props.navigation, props.flyDuration)
}

function drawPosition(): void {
  if (!position.value) {
    adapter.setGraphics?.(ownerId, [])
    return
  }
  adapter.setGraphics?.(
    ownerId,
    buildLocationGraphics(position.value, {
      color: resolveAccentColor(rootEl.value, props.accentColor),
      showAccuracy: props.showAccuracy,
    }),
  )
}
</script>

<style scoped lang="scss">
@use '../styles/map-button';

.gb-locate {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-locate-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  --gb-locate-accent: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
  --gb-locate-icon: var(--gb-color-text);
  /* Icono sobre el acento al seguir: con accentColor propio, blanco, como en GBMapButtonToggle. */
  --gb-locate-accent-contrast: var(--gb-color-primary-contrast, light-dark(#ffffff, #0f172a));
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);
  display: flex;
  align-items: center;
  gap: var(--gb-space-2, 8px);
  font-family: var(--gb-font-family, system-ui, sans-serif);

  &--top-right,
  &--bottom-right {
    flex-direction: row-reverse;
  }

  @include map-button.sizes;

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
    width: var(--gb-map-button-size);
    height: var(--gb-map-button-size);
    padding: 0;
    color: var(--gb-locate-icon);
    background-color: var(--gb-locate-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius, 10px);
    backdrop-filter: blur(10px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
    cursor: pointer;

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    &--located {
      color: var(--gb-locate-accent);
    }

    &--following {
      color: var(--gb-locate-accent-contrast);
      background-color: var(--gb-locate-accent);
      border-color: var(--gb-locate-accent);
    }
  }

  &__spinner {
    width: calc(var(--gb-map-button-size) * 0.45);
    height: calc(var(--gb-map-button-size) * 0.45);
    box-sizing: border-box;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    animation: gb-locate-spin 0.7s linear infinite;
  }

  &__accuracy {
    padding: 3px var(--gb-space-2, 8px);
    color: var(--gb-color-text);
    background-color: var(--gb-locate-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius, 10px);
    backdrop-filter: blur(10px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
    font-size: var(--gb-font-size-xs, 0.75rem);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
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

@media (prefers-reduced-motion: reduce) {
  .gb-locate__spinner {
    animation-duration: 2s;
  }
}

@keyframes gb-locate-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
