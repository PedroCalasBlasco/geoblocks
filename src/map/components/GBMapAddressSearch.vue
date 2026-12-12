<template>
  <div
    ref="rootEl"
    class="gb-address"
    :class="[
      `gb-address--${props.position}`,
      `gb-address--${props.size}`,
      `gb-address--${resolvedTheme}`,
    ]"
    :style="rootStyle"
    @keydown.escape="handleEscape"
  >
    <button
      ref="toggleEl"
      type="button"
      class="gb-address__button"
      :class="{ 'gb-address__button--open': isOpen, 'gb-address__button--marked': !!markerPoint }"
      :aria-label="t('addressSearch.open')"
      :title="t('addressSearch.open')"
      aria-haspopup="dialog"
      :aria-expanded="isOpen"
      :aria-controls="panelId"
      @click="setOpen(!isOpen)"
    >
      <GBIcon
        :icon="markerPoint ? ICONS.mapSearch : ICONS.mapSearchOutline"
        :size="MAP_BUTTON_ICON_SIZES[props.size]"
      />
    </button>
    <div
      v-if="isOpen"
      :id="panelId"
      class="gb-address__panel"
      role="dialog"
      :aria-label="t('addressSearch.panel')"
    >
      <div class="gb-address__search">
        <GBSearchInput
          :id="inputId"
          :ref="setSearchInput"
          class="gb-address__input"
          :model-value="query"
          :label="t('addressSearch.label')"
          hide-label
          :hint="searchOn === 'submit' ? t('addressSearch.hint') : undefined"
          :placeholder="t('addressSearch.placeholder')"
          :search-on="searchOn"
          :fetch-suggestions="fetchSuggestions"
          :theme="resolvedTheme"
          @update:model-value="handleQueryChange"
          @select="handleSelect"
        />
        <GBIconButton
          v-if="searchOn === 'submit'"
          :icon="ICONS.magnify"
          :label="t('addressSearch.submit')"
          variant="primary"
          :theme="resolvedTheme"
          @click="searchInput?.search()"
        />
      </div>
      <AddressSearchCard
        v-if="selected && selectedText"
        :result="selected"
        :coordinates="selectedText"
        :attribution="geocoder.attribution"
        :copy-state="copyState"
        :theme="resolvedTheme"
        @copy="handleCopy"
        @go-to="handleGoTo"
      />
    </div>
    <MapPointPopup
      v-if="isPopupOpen && popupPlacement"
      :placement="popupPlacement"
      :coordinates="hasPopupCoordinates ? selectedText : null"
      :address="hasPopupAddress ? popupAddress : null"
      :theme="resolvedTheme"
    />
    <span class="gb-address__status" role="status" aria-live="polite">{{ announcement }}</span>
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
import GBIconButton from '@/forms/components/GBIconButton.vue'
import GBSearchInput from '@/forms/components/GBSearchInput.vue'
import AddressSearchCard from './AddressSearchCard.vue'
import MapPointPopup from './MapPointPopup.vue'
import { useClickOutside } from '@/core/composables/useClickOutside'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useCoordinateFormat } from '@/map/composables/useCoordinateFormat'
import { useCopyCoordinates } from '@/map/composables/useCopyCoordinates'
import { useGeocoder } from '@/map/composables/useGeocoder'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import { usePointPopup } from '@/map/composables/usePointPopup'
import type { SearchInputTrigger, SearchSuggestion } from '@/forms/types/SearchInputProps'
import type { AddressSearchEmits, AddressSearchProps } from '@/map/types/AddressSearchProps'
import type { GeocodeResult } from '@/map/types/geocoding'
import { ICONS } from '@/core/icons/icons'
import { MAP_BUTTON_ICON_SIZES } from '@/map/utils/mapButton'
import { placeKind, placeKindKey, resultTarget, splitPlaceLabel } from '@/map/utils/addressSearch'
import { buildLocationGraphics } from '@/map/utils/geolocation'
import { flyOptionsFor, resolveAccentColor } from '@/map/utils/widgets'
import { exposedOf } from '@/core/utils/componentRef'

/**
 * Buscador de direcciones flotante: un botón abre un panel con la caja de
 * búsqueda; al enviar (Intro o «Buscar») lista los resultados con su nombre
 * y su tipo, y al elegir uno vuela a su extensión (o a su punto), deja un
 * marcador y enseña sus coordenadas con botones para copiarlas y volver.
 * Con teclado: ↑/↓ recorren los resultados, Intro elige y Esc cierra la
 * lista, luego vacía la caja y por último cierra el panel. Con `autocomplete`
 * busca mientras se escribe, salvo que el geocodificador lo prohíba (el
 * Nominatim público). Con `popup`, el marcador enseña sus coordenadas o su
 * dirección al pasar el ratón por encima.
 *
 * Es un componente **controlado**: avisa con `search`, `result-selected`,
 * `geocode-error` y `cleared`, y expone el panel con `v-model:open`. Habla
 * con el mapa a través de su `MapAdapter`, así que funciona igual con
 * Leaflet y con MapLibre.
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapAddressSearch
 *     :country-codes="['es']"
 *     popup="address"
 *     @result-selected="({ result }) => save(result)"
 *   />
 * </GBMap>
 * ```
 */
const props = withDefaults(defineProps<AddressSearchProps>(), {
  geocoder: undefined,
  autocomplete: false,
  maxResults: 5,
  viewbox: undefined,
  countryCodes: undefined,
  open: false,
  showMarker: true,
  popup: 'none',
  zoom: 17,
  navigation: 'flyTo',
  flyDuration: 1500,
  mapAdapter: undefined,
  accentColor: undefined,
  iconColor: undefined,
  size: 'md',
  position: 'top-left',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<AddressSearchEmits>()

const instanceId = ++instanceCount
const ownerId = `gb-address-${instanceId}`
const panelId = `${ownerId}-panel`
const inputId = `${ownerId}-input`
/** Los resultados de la última búsqueda, para recuperar el elegido por su id. */
let lastResults: GeocodeResult[] = []
let hasWarnedAutocomplete = false

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)
const { t, intlLocale } = useLocale()
const formatCoordinates = useCoordinateFormat()
const { state: copyState, copy, reset: resetCopy } = useCopyCoordinates()
const adapter = useMapAdapter(props.mapAdapter)
const geocoder = useGeocoder(() => props.geocoder)

const rootEl = ref<HTMLElement | null>(null)
useClickOutside(rootEl, () => setOpen(false))

const toggleEl = ref<HTMLButtonElement | null>(null)
const searchInput = shallowRef<{ focus(): void; search(): void } | null>(null)
/** Sin `v-model:open`, el panel lleva su propio estado. */
const isOpen = ref(props.open)
const query = ref('')
const selected = shallowRef<GeocodeResult | null>(null)
const announcement = ref('')

const markerPoint = computed(() => (props.showMarker ? selected.value?.coordinates : null) ?? null)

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
  // La dirección es la del resultado: el popup enseña esa.
  lookupAddress: false,
})

/** Autocompletar solo si se pide y el geocodificador lo permite. */
const isAutocompleteBlocked = computed(
  () => props.autocomplete && geocoder.value.allowsAutocomplete === false,
)
const searchOn = computed<SearchInputTrigger>(() =>
  props.autocomplete && !isAutocompleteBlocked.value ? 'input' : 'submit',
)

const selectedText = computed(() =>
  selected.value ? formatCoordinates(selected.value.coordinates) : null,
)

const rootStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const style: Record<string, string> = { [vertical]: resolved, [horizontal]: resolved }
  if (props.iconColor) style['--gb-address-icon'] = props.iconColor
  if (props.accentColor) style['--gb-address-accent'] = props.accentColor
  return style
})

/** Un cambio desde el proyecto no se le vuelve a emitir. */
watch(
  () => props.open,
  (value) => {
    if (value === isOpen.value) return
    isOpen.value = value
    if (value) void focusSearch()
  },
)

watch(isAutocompleteBlocked, warnAutocompleteBlocked, { immediate: true })
watch([markerPoint, () => props.accentColor, resolvedTheme], drawMarker)
watch(selected, resetCopy)

onBeforeUnmount(() => adapter.setGraphics?.(ownerId, []))

defineExpose({
  /** Vacía el buscador y quita el marcador y el resultado. */
  clear: () => handleQueryChange(''),
})

/** Abre o cierra el panel; al abrirlo, el foco va a la caja de búsqueda. */
async function setOpen(value: boolean): Promise<void> {
  if (isOpen.value === value) return
  isOpen.value = value
  emit('update:open', value)
  if (value) await focusSearch()
}

async function focusSearch(): Promise<void> {
  await nextTick()
  searchInput.value?.focus()
}

/** Esc que no ha usado la caja (para cerrar la lista o vaciarse) cierra el panel. */
function handleEscape(event: KeyboardEvent): void {
  if (!isOpen.value) return
  event.stopPropagation()
  void setOpen(false)
  toggleEl.value?.focus()
}

/** Pide los resultados al geocodificador y los convierte en sugerencias. */
async function fetchSuggestions(text: string, signal: AbortSignal): Promise<SearchSuggestion[]> {
  emit('search', { query: text })
  try {
    const results = await geocoder.value.search(text, {
      limit: props.maxResults,
      language: intlLocale.value,
      viewbox: props.viewbox,
      countryCodes: props.countryCodes,
      signal,
    })
    if (signal.aborted) return []
    lastResults = results
    if (!results.length) emit('geocode-error', { query: text, reason: 'not-found' })
    return results.map(toSuggestion)
  } catch (error) {
    if (!signal.aborted) emit('geocode-error', { query: text, reason: 'failed', error })
    throw error
  }
}

/** Nombre corto como texto principal; debajo, la clase de lugar y el resto. */
function toSuggestion(result: GeocodeResult): SearchSuggestion {
  const { name, detail } = splitPlaceLabel(result.label)
  const kind = t(placeKindKey(placeKind(result)))
  return { id: result.id, label: name, description: detail ? `${kind} · ${detail}` : kind }
}

function handleSelect(suggestion: SearchSuggestion): void {
  const result = lastResults.find((candidate) => candidate.id === suggestion.id)
  if (!result) return
  selected.value = result
  rememberAddress(result.coordinates, result.label)
  goTo(result)
  emit('result-selected', { result })
  announcement.value = t('addressSearch.selected', { place: result.label })
}

/** Al vaciar la caja (botón de borrar, Esc o `clear()`) se olvida el resultado. */
function handleQueryChange(value: string): void {
  const hadContent = query.value !== '' || selected.value !== null
  query.value = value
  if (value || !hadContent) return
  selected.value = null
  announcement.value = ''
  emit('cleared')
}

function handleGoTo(): void {
  if (selected.value) goTo(selected.value)
}

async function handleCopy(): Promise<void> {
  if (selected.value) await copy(selected.value.coordinates)
}

function goTo(result: GeocodeResult): void {
  adapter.flyTo?.(
    resultTarget(result, props.zoom),
    flyOptionsFor(props.navigation, props.flyDuration),
  )
}

function warnAutocompleteBlocked(isBlocked: boolean): void {
  if (!isBlocked || hasWarnedAutocomplete) return
  hasWarnedAutocomplete = true
  console.warn(
    '[GBMapAddressSearch] El geocodificador no permite autocompletar (allowsAutocomplete: false): se buscará solo al enviar.',
  )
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

/** Ref de función sobre un componente hijo: ver `exposedOf`. */
function setSearchInput(instance: Element | ComponentPublicInstance | null): void {
  searchInput.value = exposedOf(instance)
}
</script>

<style scoped lang="scss">
@use '../styles/map-button';

.gb-address {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-address-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  --gb-address-accent: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
  --gb-address-icon: var(--gb-color-text);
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
    color: var(--gb-address-icon);
    background-color: var(--gb-address-bg);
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
      color: var(--gb-address-accent);
    }

    &--open {
      border-color: var(--gb-address-accent);
    }
  }

  &__panel {
    position: absolute;
    box-sizing: border-box;
    width: min(340px, calc(100vw - 2 * var(--gb-space-4, 16px)));
    padding: var(--gb-space-3, 12px);
    color: var(--gb-color-text);
    background-color: var(--gb-address-bg);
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

  &__search {
    display: flex;
    gap: var(--gb-space-2, 8px);
    align-items: flex-start;
  }

  &__input {
    flex: 1;
    min-width: 0;
  }

  &__panel > * + * {
    margin-top: var(--gb-space-3, 12px);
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
