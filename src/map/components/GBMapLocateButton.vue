<template>
  <div
    ref="rootEl"
    class="gb-locate"
    :class="[`gb-locate--${props.position}`, `gb-locate--${resolvedTheme}`]"
    :style="rootStyle"
  >
    <button
      type="button"
      class="gb-locate__button"
      :class="`gb-locate__button--${status}`"
      :disabled="!isAvailable"
      :aria-label="buttonLabel"
      :aria-describedby="statusId"
      :aria-busy="status === 'locating'"
      :title="statusText || buttonLabel"
      @click="handleClick"
    >
      <span v-if="status === 'locating'" class="gb-locate__spinner" />
      <GBIcon v-else :icon="icon" :size="ICON_SIZE" />
    </button>
    <span v-if="accuracyLabel" class="gb-locate__accuracy" aria-hidden="true">
      {{ accuracyLabel }}
    </span>
    <span :id="statusId" class="gb-locate__status" role="status" aria-live="polite">
      {{ statusText }}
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
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useLocate } from '@/map/composables/useLocate'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import type { MessageKey } from '@/core/i18n/messages'
import type {
  LocateButtonEmits,
  LocateButtonProps,
  LocatedPosition,
  LocateErrorCode,
  LocateStatus,
} from '@/map/types/LocateButtonProps'
import { ICONS } from '@/core/icons/icons'
import { readTokenColor } from '@/core/utils/readTokens'
import {
  buildLocationGraphics,
  createBrowserSource,
  createPollingSource,
  geolocationAvailability,
  locationTarget,
} from '@/map/utils/geolocation'

/**
 * Botón "ir a mi ubicación": pide la posición al navegador (Geolocation
 * API), lleva el mapa hasta ella y la pinta con un punto y su círculo de
 * precisión. Con la ubicación ya encontrada, un segundo clic sigue la
 * posición mientras se mueve (si `follow`), y otro deja de seguirla.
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
/** Lado del icono, en píxeles. */
const ICON_SIZE = 22
/** Color del punto si el tema no define `--gb-color-primary`. */
const FALLBACK_ACCENT = '#2563eb'
/**
 * Tope de un vuelo: si no llega `zoomend` (MapLibre no lo lanza en un vuelo
 * sin cambio de zoom), se da por terminado a este tiempo.
 */
const FLIGHT_GUARD_MS = 5000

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
  follow: true,
  following: false,
  showAccuracy: true,
  locate: undefined,
  followInterval: 5000,
  timeout: 10000,
  highAccuracy: true,
  mapAdapter: undefined,
  accentColor: undefined,
  position: 'bottom-right',
  offset: 20,
  theme: undefined,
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
const adapter = useMapAdapter(props.mapAdapter)
adapter.on('zoomend', handleFlightEnd)
const controller = useLocate(
  () =>
    props.locate
      ? createPollingSource(props.locate, props.followInterval)
      : createBrowserSource({ timeout: props.timeout, highAccuracy: props.highAccuracy }),
  {
    onPosition: handlePosition,
    onError: (code) => emit('locate-error', { code }),
    onFollowingChange: (isFollowing) => emit('update:following', isFollowing),
  },
)
const { status, position, errorCode, isFollowing } = controller

const rootEl = ref<HTMLElement | null>(null)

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

/** El nombre dice qué hará el siguiente clic. */
const buttonLabel = computed(() => {
  if (isFollowing.value) return t('locate.stopFollowing')
  if (status.value === 'located' && props.follow) return t('locate.follow')
  return t('locate.action')
})

const icon = computed(() => {
  if (status.value === 'error') return ICONS.crosshairsOff
  if (status.value === 'located' || status.value === 'following') return ICONS.crosshairsGps
  return ICONS.crosshairs
})

const rootStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const style: Record<string, string> = { [vertical]: resolved, [horizontal]: resolved }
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
    if (!value) controller.stopFollowing()
    else if (props.follow && isAvailable.value) controller.startFollowing()
  },
  { immediate: true },
)

watch([position, () => props.showAccuracy, () => props.accentColor, resolvedTheme], drawPosition)

watch(
  () => props.follow,
  (canFollow) => {
    if (!canFollow) controller.stopFollowing()
  },
)

onBeforeUnmount(() => {
  adapter.off('zoomend', handleFlightEnd)
  clearTimeout(flightTimer)
  adapter.setGraphics?.(ownerId, [])
})

defineExpose({
  /** Pide la ubicación y vuela hasta ella, como el primer clic. */
  locate: controller.locate,
  /** Deja de seguir la posición y quita el punto del mapa. */
  clear: controller.reset,
})

function handleClick(): void {
  if (isFollowing.value) {
    controller.stopFollowing()
    return
  }
  if (status.value === 'locating') return
  if (status.value === 'located' && props.follow) {
    controller.startFollowing()
    return
  }
  void controller.locate()
}

/**
 * La primera posición encuadra la ubicación; al seguir, las demás solo
 * recentran (con el zoom que haya puesto el usuario). Mientras dura el
 * primer vuelo no se recentra: lo cortaría a medio camino, a un zoom
 * intermedio. El punto sí se sigue moviendo.
 */
function handlePosition(located: LocatedPosition, isFirst: boolean): void {
  emit('located', located)
  if (isFirst) {
    flyToLocation(located)
    return
  }
  if (!isFlying) adapter.flyTo?.({ center: located.coordinates }, flightOptions())
}

function flyToLocation(located: LocatedPosition): void {
  isFlying = true
  clearTimeout(flightTimer)
  flightTimer = setTimeout(handleFlightEnd, FLIGHT_GUARD_MS)
  adapter.flyTo?.(locationTarget(located, props.zoom), flightOptions())
}

function handleFlightEnd(): void {
  isFlying = false
  clearTimeout(flightTimer)
}

function flightOptions(): { animate: false | undefined } {
  return { animate: props.navigation === 'goTo' ? false : undefined }
}

function drawPosition(): void {
  if (!position.value) {
    adapter.setGraphics?.(ownerId, [])
    return
  }
  adapter.setGraphics?.(
    ownerId,
    buildLocationGraphics(position.value, {
      color: resolveAccent(),
      showAccuracy: props.showAccuracy,
    }),
  )
}

/** El motor de mapas necesita un color concreto, no `var()`: se resuelve el token. */
function resolveAccent(): string {
  if (props.accentColor) return props.accentColor
  const fromTheme = rootEl.value ? readTokenColor(rootEl.value, 'color-primary') : ''
  return fromTheme || FALLBACK_ACCENT
}
</script>

<style scoped lang="scss">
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
    width: 18px;
    height: 18px;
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
