<template>
  <div
    ref="rootEl"
    class="gb-goto"
    :class="[`gb-goto--${props.position}`, `gb-goto--${props.size}`, `gb-goto--${resolvedTheme}`]"
    :style="rootStyle"
    @keydown.escape="handleEscape"
  >
    <button
      ref="toggleEl"
      type="button"
      class="gb-goto__button"
      :class="{ 'gb-goto__button--open': isOpen, 'gb-goto__button--marked': hasMarker }"
      :aria-label="t('gotoCoords.open')"
      :title="t('gotoCoords.open')"
      aria-haspopup="dialog"
      :aria-expanded="isOpen"
      :aria-controls="panelId"
      @click="setOpen(!isOpen)"
    >
      <GBIcon
        :icon="hasMarker ? ICONS.mapMarkerRadius : ICONS.mapMarkerRadiusOutline"
        :size="MAP_BUTTON_ICON_SIZES[props.size]"
      />
    </button>
    <div
      v-if="isOpen"
      :id="panelId"
      class="gb-goto__panel"
      role="dialog"
      :aria-label="t('gotoCoords.panel')"
    >
      <CoordinatesForm
        :ref="setForm"
        :order="props.order"
        :has-marker="hasMarker"
        :theme="resolvedTheme"
        @submit="handleGoTo"
        @invalid="emit('invalid', $event)"
        @clear-marker="clearMarker"
      />
    </div>
    <MapPointPopup
      v-if="isPopupOpen && popupPlacement"
      :placement="popupPlacement"
      :coordinates="popupCoordinates"
      :address="hasPopupAddress ? popupAddress : null"
      :theme="resolvedTheme"
    />
    <span class="gb-goto__status" role="status" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script lang="ts">
/** Contador para ids únicos (`useId` llega en Vue 3.5 y la librería admite 3.4). */
let instanceCount = 0
</script>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  shallowRef,
  watch,
  type ComponentPublicInstance,
} from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import CoordinatesForm from './CoordinatesForm.vue'
import MapPointPopup from './MapPointPopup.vue'
import { useClickOutside } from '@/core/composables/useClickOutside'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useCoordinateFormat } from '@/map/composables/useCoordinateFormat'
import { useGeocoder } from '@/map/composables/useGeocoder'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import { usePointPopup } from '@/map/composables/usePointPopup'
import type { GoToCoordinatesEmits, GoToCoordinatesProps } from '@/map/types/GoToCoordinatesProps'
import type { LatLng } from '@/map/types/map'
import { ICONS } from '@/core/icons/icons'
import { MAP_BUTTON_ICON_SIZES } from '@/map/utils/mapButton'
import { buildLocationGraphics } from '@/map/utils/geolocation'
import { flyOptionsFor, resolveAccentColor } from '@/map/utils/widgets'
import { exposedOf } from '@/core/utils/componentRef'

/**
 * Botón "ir a unas coordenadas": abre un panel compacto con un campo para
 * la latitud y otro para la longitud. Cada uno acepta, con punto o coma
 * decimal, un decimal con signo («-40.4») o con hemisferio («40.4S») y
 * unos grados con signo («-30°20'») o con hemisferio («30°20'S»). Los
 * valida al vuelo y enseña dónde caen.
 * Al ir, lleva el mapa hasta ellas (volando o saltando, según
 * `navigation`), deja un marcador y cierra el panel. Con `popup`, pasar el
 * ratón por encima del marcador (o tocarlo) enseña sus coordenadas, su
 * dirección o las dos.
 *
 * Es un componente **controlado**: avisa con `go-to` e `invalid` y expone
 * el panel con `v-model:open`. Habla con el mapa a través de su
 * `MapAdapter`, así que funciona igual con Leaflet y con MapLibre.
 *
 * @example
 * ```vue
 * <GBMap v-model:center="center" v-model:zoom="zoom">
 *   <GBMapGoToCoordinates
 *     navigation="goTo"
 *     :zoom="17"
 *     @go-to="({ coordinates }) => save(coordinates)"
 *   />
 * </GBMap>
 * ```
 */
const props = withDefaults(defineProps<GoToCoordinatesProps>(), {
  zoom: 15,
  order: 'lat-lng',
  navigation: 'flyTo',
  flyDuration: 1500,
  showMarker: true,
  open: false,
  popup: 'none',
  geocoder: undefined,
  mapAdapter: undefined,
  accentColor: undefined,
  iconColor: undefined,
  size: 'md',
  position: 'top-right',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<GoToCoordinatesEmits>()

const instanceId = ++instanceCount
const ownerId = `gb-goto-${instanceId}`
const panelId = `${ownerId}-panel`

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)
const { t } = useLocale()
const formatCoordinates = useCoordinateFormat()
const adapter = useMapAdapter(props.mapAdapter)
const geocoder = useGeocoder(() => props.geocoder)

const rootEl = ref<HTMLElement | null>(null)
useClickOutside(rootEl, () => setOpen(false))

const toggleEl = ref<HTMLButtonElement | null>(null)
const form = shallowRef<{ focus: () => void } | null>(null)
/** Sin `v-model:open`, el panel lleva su propio estado. */
const isOpen = ref(props.open)
const marker = shallowRef<LatLng | null>(null)
/** Lo que anuncia `aria-live` al llegar (el panel ya se ha cerrado). */
const announcement = ref('')

const hasMarker = computed(() => props.showMarker && marker.value !== null)

const {
  isOpen: isPopupOpen,
  placement: popupPlacement,
  hasCoordinates: hasPopupCoordinates,
  hasAddress: hasPopupAddress,
  address: popupAddress,
  loadAddress,
} = usePointPopup({
  adapter,
  point: () => (hasMarker.value ? marker.value : null),
  content: () => props.popup,
  geocoder: () => geocoder.value,
  root: rootEl,
})

const popupCoordinates = computed(() =>
  hasPopupCoordinates.value && marker.value ? formatCoordinates(marker.value) : null,
)

const rootStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const style: Record<string, string> = { [vertical]: resolved, [horizontal]: resolved }
  if (props.iconColor) style['--gb-goto-icon'] = props.iconColor
  if (props.accentColor) style['--gb-goto-accent'] = props.accentColor
  return style
})

/** Un cambio desde el proyecto no se le vuelve a emitir. */
watch(
  () => props.open,
  (value) => {
    if (value === isOpen.value) return
    isOpen.value = value
    if (value) void focusForm()
  },
)

watch([marker, () => props.showMarker, () => props.accentColor, resolvedTheme], drawMarker)

onBeforeUnmount(() => adapter.setGraphics?.(ownerId, []))

defineExpose({
  /** Quita el marcador. */
  clear: clearMarker,
})

/** Abre o cierra el panel; al abrirlo, el foco va al campo. */
async function setOpen(value: boolean): Promise<void> {
  if (isOpen.value === value) return
  isOpen.value = value
  emit('update:open', value)
  if (value) await focusForm()
}

async function focusForm(): Promise<void> {
  await nextTick()
  form.value?.focus()
}

function handleEscape(event: KeyboardEvent): void {
  if (!isOpen.value) return
  event.stopPropagation()
  void setOpen(false)
  toggleEl.value?.focus()
}

function handleGoTo(coordinates: LatLng): void {
  adapter.flyTo?.(
    { center: coordinates, zoom: props.zoom },
    flyOptionsFor(props.navigation, props.flyDuration),
  )
  marker.value = coordinates
  emit('go-to', { coordinates })
  announcement.value = t('gotoCoords.done', formatCoordinates(coordinates))
  void setOpen(false)
  toggleEl.value?.focus()
  if (hasPopupAddress.value) void announceAddress(announcement.value)
}

/** Con dirección en el popup, la anuncia también al llegar (para quien no usa el ratón). */
async function announceAddress(arrival: string): Promise<void> {
  await loadAddress()
  // Si entre tanto se fue a otro sitio, ese anuncio ya es otro.
  if (announcement.value !== arrival || popupAddress.value.status !== 'ready') return
  const address = popupAddress.value.label ?? ''
  announcement.value = `${arrival} ${t('pointPopup.announceAddress', { address })}`
}

function clearMarker(): void {
  marker.value = null
}

function drawMarker(): void {
  if (!hasMarker.value || !marker.value) {
    adapter.setGraphics?.(ownerId, [])
    return
  }
  adapter.setGraphics?.(
    ownerId,
    buildLocationGraphics(
      { coordinates: marker.value, accuracy: 0 },
      { color: resolveAccentColor(rootEl.value, props.accentColor), showAccuracy: false },
    ),
  )
}

/** Ref de función sobre un componente hijo: ver `exposedOf`. */
function setForm(instance: Element | ComponentPublicInstance | null): void {
  form.value = exposedOf(instance)
}
</script>

<style scoped lang="scss">
@use '../styles/map-button';

.gb-goto {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-goto-bg: var(--gb-overlay-bg, light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85)));
  --gb-goto-accent: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
  --gb-goto-icon: var(--gb-color-text);
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);
  font-family: var(--gb-font-family, system-ui, sans-serif);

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
    color: var(--gb-goto-icon);
    background-color: var(--gb-goto-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius, 10px);
    backdrop-filter: blur(10px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
    cursor: pointer;

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }

    &--marked {
      color: var(--gb-goto-accent);
    }

    &--open {
      border-color: var(--gb-goto-accent);
    }
  }

  &__panel {
    position: absolute;
    box-sizing: border-box;
    width: min(300px, calc(100vw - 2 * var(--gb-space-4, 16px)));
    padding: var(--gb-space-3, 12px);
    color: var(--gb-color-text);
    background-color: var(--gb-goto-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius, 10px);
    backdrop-filter: blur(10px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
  }

  /* El panel se abre hacia dentro del mapa desde la esquina del botón. */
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
