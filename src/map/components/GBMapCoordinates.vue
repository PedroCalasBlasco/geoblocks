<template>
  <div
    ref="rootEl"
    class="gb-coords"
    :class="[
      `gb-coords--${props.position}`,
      `gb-coords--${resolvedTheme}`,
      { 'gb-coords--pinned': isPinned },
    ]"
    :style="rootStyle"
    role="group"
    :aria-label="t('mapCoordinates.group')"
  >
    <GBIcon class="gb-coords__source" :icon="sourceIcon" :title="sourceLabel" />
    <span class="gb-coords__sr">{{ sourceLabel }}</span>
    <span class="gb-coords__value">
      <span class="gb-coords__sr">{{ t('mapCoordinates.latitude') }}</span>
      <span class="gb-coords__slot">
        <span class="gb-coords__text">{{ text.lat }}</span>
        <span
          v-for="(ghost, index) in widestTexts"
          :key="index"
          class="gb-coords__ghost"
          aria-hidden="true"
        >
          {{ ghost.lat }}
        </span>
      </span>
    </span>
    <span class="gb-coords__value">
      <span class="gb-coords__sr">{{ t('mapCoordinates.longitude') }}</span>
      <span class="gb-coords__slot">
        <span class="gb-coords__text">{{ text.lng }}</span>
        <span
          v-for="(ghost, index) in widestTexts"
          :key="index"
          class="gb-coords__ghost"
          aria-hidden="true"
        >
          {{ ghost.lng }}
        </span>
      </span>
    </span>
    <span
      v-if="props.showZoom"
      class="gb-coords__zoom"
      :title="t('mapCoordinates.zoom', { zoom: zoomText })"
    >
      <span class="gb-coords__slot" aria-hidden="true">
        <span class="gb-coords__text">{{ t('mapCoordinates.zoomShort', { zoom: zoomText }) }}</span>
        <span class="gb-coords__ghost">{{ widestZoomText }}</span>
      </span>
      <span class="gb-coords__sr">{{ t('mapCoordinates.zoom', { zoom: zoomText }) }}</span>
    </span>
    <button
      v-if="isPinned"
      type="button"
      class="gb-coords__button"
      :aria-label="t(COPY_KEYS[copyState])"
      :title="t(COPY_KEYS[copyState])"
      @click="handleCopy"
    >
      <GBIcon :icon="copyState === 'copied' ? ICONS.check : ICONS.contentCopy" />
    </button>
    <button
      type="button"
      class="gb-coords__button"
      :aria-label="pinLabel"
      :title="pinLabel"
      :aria-pressed="isPinned"
      @click="handlePinToggle"
    >
      <GBIcon :icon="isPinned ? ICONS.pinOff : ICONS.pin" />
    </button>
    <span class="gb-coords__sr" role="status" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script lang="ts">
/** Contador para ids únicos de los gráficos de cada instancia. */
let instanceCount = 0
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useCoordinateFormat } from '@/map/composables/useCoordinateFormat'
import { useCopyCoordinates, type CopyState } from '@/map/composables/useCopyCoordinates'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import type { MessageKey } from '@/core/i18n/messages'
import type { CoordinatesEmits, CoordinatesProps } from '@/map/types/CoordinatesProps'
import type { LatLng, MapAdapterEvent, MapPointerEvent } from '@/map/types/map'
import { ICONS } from '@/core/icons/icons'
import { buildLocationGraphics } from '@/map/utils/geolocation'
import { resolveAccentColor } from '@/map/utils/widgets'

/**
 * Indicador con las coordenadas del cursor en vivo y el zoom. Si el cursor
 * no está sobre el mapa, enseña las del centro. Un clic en el mapa (o el
 * botón del alfiler, con teclado) las fija con un marcador y deja copiarlas.
 *
 * Es un componente **controlado**: las coordenadas fijadas admiten
 * `v-model:pinned`, y lee el mapa a través de su `MapAdapter`, así que
 * funciona igual con Leaflet y con MapLibre. Mientras otro widget se queda
 * los clics (p. ej. `GBMapMeasure` midiendo), un clic no las fija.
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapCoordinates v-model:pinned="pinned" format="decimal" />
 * </GBMap>
 * ```
 */
const COPY_KEYS: Record<CopyState, MessageKey> = {
  idle: 'place.copy',
  copied: 'place.copied',
  failed: 'place.copyFailed',
}
/**
 * Coordenadas con el texto más largo de cada formato (tres cifras de
 * longitud, minutos y segundos de dos cifras, signo): reservan el ancho para
 * que el indicador no cambie de tamaño al mover el cursor. Van las dos
 * mitades del globo porque las letras de hemisferio (N/S, E/O) no miden igual.
 */
const WIDEST_POINTS: LatLng[] = [
  { lat: 88.98888, lng: 178.98888 },
  { lat: -88.98888, lng: -178.98888 },
]
/** Zoom con el texto más largo (dos cifras y un decimal). */
const WIDEST_ZOOM = 18.8
/** Eventos tras los que cambian el centro o el zoom. */
const VIEW_EVENTS: MapAdapterEvent[] = ['move', 'zoom', 'zoomend']

const props = withDefaults(defineProps<CoordinatesProps>(), {
  format: 'dms',
  showZoom: true,
  pinOnClick: true,
  pinned: null,
  showMarker: true,
  mapAdapter: undefined,
  iconColor: undefined,
  accentColor: undefined,
  position: 'bottom-left',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<CoordinatesEmits>()

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)
const { t, formatNumber } = useLocale()
const adapter = useMapAdapter(props.mapAdapter)
const ownerId = `gb-coordinates-${++instanceCount}`
const formatPoint = useCoordinateFormat(() => props.format)
const { state: copyState, copy, reset: resetCopy } = useCopyCoordinates()

const rootEl = ref<HTMLElement | null>(null)
/** Copia local de `pinned`: sin `v-model`, el widget lleva su propio estado. */
const pinnedPoint = shallowRef<LatLng | null>(props.pinned)
const cursor = shallowRef<LatLng | null>(null)
const center = shallowRef<LatLng>(adapter.getCenter())
const zoom = ref(adapter.getZoom())
const announcement = ref('')

const isPinned = computed(() => pinnedPoint.value !== null)
const shownPoint = computed(() => pinnedPoint.value ?? cursor.value ?? center.value)
const text = computed(() => formatPoint(shownPoint.value))
const zoomText = computed(() => formatNumber(zoom.value, { maximumFractionDigits: 1 }))
/** Textos invisibles que fijan el ancho de cada valor (ver `WIDEST_POINTS`). */
const widestTexts = computed(() => WIDEST_POINTS.map((point) => formatPoint(point)))
const widestZoomText = computed(() =>
  t('mapCoordinates.zoomShort', {
    zoom: formatNumber(WIDEST_ZOOM, { maximumFractionDigits: 1 }),
  }),
)
const sourceIcon = computed(() => {
  if (isPinned.value) return ICONS.pin
  return cursor.value ? ICONS.cursorDefaultOutline : ICONS.crosshairs
})
const sourceLabel = computed(() => {
  if (isPinned.value) return t('mapCoordinates.sourcePinned')
  return t(cursor.value ? 'mapCoordinates.sourceCursor' : 'mapCoordinates.sourceCenter')
})
const pinLabel = computed(() => t(isPinned.value ? 'mapCoordinates.unpin' : 'mapCoordinates.pin'))

const rootStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const style: Record<string, string> = { [vertical]: resolved, [horizontal]: resolved }
  if (props.iconColor) style['--gb-coords-icon'] = props.iconColor
  return style
})

watch(
  () => props.pinned,
  (value) => {
    pinnedPoint.value = value
  },
)
watch([pinnedPoint, () => props.showMarker, () => props.accentColor, resolvedTheme], drawMarker, {
  flush: 'post',
})

const stopListening = [
  adapter.onPointer?.('pointermove', handlePointerMove),
  adapter.onPointer?.('pointerleave', handlePointerLeave),
  adapter.onPointer?.('click', handleMapClick),
]

onMounted(() => {
  for (const event of VIEW_EVENTS) adapter.on(event, refreshView)
  refreshView()
  drawMarker()
})

onBeforeUnmount(() => {
  for (const stop of stopListening) stop?.()
  for (const event of VIEW_EVENTS) adapter.off(event, refreshView)
  adapter.setGraphics?.(ownerId, [])
})

function refreshView(): void {
  center.value = adapter.getCenter()
  zoom.value = adapter.getZoom()
}

function handlePointerMove({ latlng }: MapPointerEvent): void {
  cursor.value = latlng
}

function handlePointerLeave(): void {
  cursor.value = null
}

function handleMapClick({ latlng }: MapPointerEvent): void {
  if (!props.pinOnClick || adapter.isCapturingClicks?.()) return
  setPinned(latlng)
}

function handlePinToggle(): void {
  setPinned(isPinned.value ? null : shownPoint.value)
}

async function handleCopy(): Promise<void> {
  if (!pinnedPoint.value) return
  await copy(pinnedPoint.value)
  announcement.value = t(COPY_KEYS[copyState.value])
}

function setPinned(value: LatLng | null): void {
  pinnedPoint.value = value
  resetCopy()
  announcement.value = value
    ? t('mapCoordinates.pinned', formatPoint(value))
    : t('mapCoordinates.unpinned')
  emit('update:pinned', value)
}

function drawMarker(): void {
  if (!props.showMarker || !pinnedPoint.value) {
    adapter.setGraphics?.(ownerId, [])
    return
  }
  adapter.setGraphics?.(
    ownerId,
    buildLocationGraphics(
      { coordinates: pinnedPoint.value, accuracy: 0 },
      { color: resolveAccentColor(rootEl.value, props.accentColor), showAccuracy: false },
    ),
  )
}
</script>

<style scoped lang="scss">
.gb-coords {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-coords-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  --gb-coords-icon: var(--gb-color-text);
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);
  display: flex;
  gap: var(--gb-space-2, 8px);
  align-items: center;
  min-height: 36px;
  padding: 2px 2px 2px var(--gb-space-3, 12px);
  color: var(--gb-color-text);
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-sm, 0.8125rem);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  background-color: var(--gb-coords-bg);
  border: 1px solid var(--gb-color-border);
  border-radius: var(--gb-radius, 10px);
  backdrop-filter: blur(10px);
  box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &__source {
    flex: none;
    width: 16px;
    height: 16px;
    color: var(--gb-coords-icon);
  }

  /* El valor y sus «fantasmas» en la misma celda: la celda mide lo que el
     más largo, y el valor se alinea a la derecha para que el hemisferio no
     baile. */
  &__slot {
    display: inline-grid;
    justify-items: var(--gb-coords-slot-align, end);

    > * {
      grid-area: 1 / 1;
    }
  }

  &__ghost {
    visibility: hidden;
  }

  &__zoom {
    /* El zoom, pegado al separador: su hueco libre queda a la derecha. */
    --gb-coords-slot-align: start;
    padding-left: var(--gb-space-2, 8px);
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
    border-left: 1px solid var(--gb-color-border);
  }

  &__button {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    color: var(--gb-coords-icon);
    background: transparent;
    border: none;
    border-radius: var(--gb-radius-md, 8px);
    cursor: pointer;

    &:hover {
      background-color: var(
        --gb-color-surface-muted,
        light-dark(#f1f5f9, rgba(255, 255, 255, 0.1))
      );
    }

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }

  &__sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
