<template>
  <div
    class="gb-zoom"
    :class="[
      `gb-zoom--${props.position}`,
      `gb-zoom--${props.orientation}`,
      `gb-zoom--${props.size}`,
      `gb-zoom--${resolvedTheme}`,
    ]"
    :style="rootStyle"
    role="group"
    :aria-label="t('zoomControls.group')"
  >
    <template v-if="props.showZoom">
      <button
        type="button"
        class="gb-zoom__button"
        :aria-label="t('zoomControls.zoomIn')"
        :title="t('zoomControls.zoomIn')"
        :disabled="!canZoomIn"
        @click="zoomBy(props.zoomStep)"
      >
        <GBIcon :icon="ICONS.plus" :size="MAP_BUTTON_ICON_SIZES[props.size]" />
      </button>
      <button
        type="button"
        class="gb-zoom__button"
        :aria-label="t('zoomControls.zoomOut')"
        :title="t('zoomControls.zoomOut')"
        :disabled="!canZoomOut"
        @click="zoomBy(-props.zoomStep)"
      >
        <GBIcon :icon="ICONS.minus" :size="MAP_BUTTON_ICON_SIZES[props.size]" />
      </button>
    </template>
    <button
      v-if="props.showHome"
      type="button"
      class="gb-zoom__button"
      :aria-label="t('zoomControls.home')"
      :title="t('zoomControls.home')"
      @click="goHome"
    >
      <GBIcon :icon="ICONS.homeOutline" :size="MAP_BUTTON_ICON_SIZES[props.size]" />
    </button>
    <button
      v-if="isCompassVisible"
      type="button"
      class="gb-zoom__button"
      :aria-label="compassLabel"
      :title="compassLabel"
      @click="resetNorth"
    >
      <GBIcon
        class="gb-zoom__needle"
        :icon="ICONS.navigation"
        :size="MAP_BUTTON_ICON_SIZES[props.size]"
        :style="needleStyle"
      />
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import type { MapAdapterEvent, MapTarget } from '@/map/types/map'
import type { ZoomControlsEmits, ZoomControlsProps } from '@/map/types/ZoomControlsProps'
import { ICONS } from '@/core/icons/icons'
import { MAP_BUTTON_ICON_SIZES } from '@/map/utils/mapButton'
import { flyOptionsFor } from '@/map/utils/widgets'

/**
 * Botones de acercar, alejar, vista inicial y brújula con el estilo de la
 * librería: los nativos de Leaflet y MapLibre no siguen el tema (quítalos
 * con `:zoom-control="false"` en `GBMap`). Acercar y alejar se desactivan en
 * el zoom máximo y mínimo; la brújula gira con el mapa y lo devuelve al norte.
 *
 * Es un componente **controlado**: avisa de cada pulsación (`zoom-in`,
 * `zoom-out`, `home`, `north-reset`) y mueve el mapa a través de su
 * `MapAdapter`, así que funciona igual con Leaflet y con MapLibre.
 *
 * @example
 * ```vue
 * <GBMap :zoom-control="false">
 *   <GBMapZoomControls :home-view="{ center: { lat: 40.4, lng: -3.7 }, zoom: 6 }" />
 * </GBMap>
 * ```
 */
/** Duración de cada paso de zoom animado: corto, como los botones nativos. */
const ZOOM_DURATION_MS = 250
/** Holgura al comparar zooms: los motores dejan 18.000000001 tras animar. */
const ZOOM_EPSILON = 1e-6
/** Rumbo por debajo del cual la vista ya mira al norte. */
const NORTH_EPSILON = 0.5
/** Eventos tras los que puede cambiar el zoom, sus límites o el rumbo. */
const VIEW_EVENTS: MapAdapterEvent[] = ['zoomend', 'move', 'rotate']

const props = withDefaults(defineProps<ZoomControlsProps>(), {
  showZoom: true,
  showHome: true,
  compass: 'auto',
  homeView: undefined,
  zoomStep: 1,
  orientation: 'vertical',
  navigation: 'flyTo',
  flyDuration: 1000,
  mapAdapter: undefined,
  iconColor: undefined,
  size: 'md',
  position: 'top-left',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<ZoomControlsEmits>()

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)
const { t, formatNumber } = useLocale()
const adapter = useMapAdapter(props.mapAdapter)

const zoom = ref(adapter.getZoom())
const minZoom = ref(adapter.getMinZoom?.() ?? 0)
const maxZoom = ref(adapter.getMaxZoom?.() ?? Number.POSITIVE_INFINITY)
const bearing = ref(adapter.getBearing?.() ?? 0)
const canRotate = ref(adapter.canRotate?.() ?? false)
/** Vista al montarse, para «Vista inicial» sin `homeView`. */
const initialView = shallowRef<MapTarget>({ center: adapter.getCenter(), zoom: zoom.value })

const canZoomIn = computed(() => zoom.value < maxZoom.value - ZOOM_EPSILON)
const canZoomOut = computed(() => zoom.value > minZoom.value + ZOOM_EPSILON)
const isCompassVisible = computed(
  () => props.compass === 'always' || (props.compass === 'auto' && canRotate.value),
)
/** La aguja apunta al norte: gira al revés que el mapa. */
const needleStyle = computed(() => ({ transform: `rotate(${-bearing.value}deg)` }))
const compassLabel = computed(() =>
  Math.abs(bearing.value) < NORTH_EPSILON
    ? t('zoomControls.resetNorth')
    : t('zoomControls.resetNorthFrom', {
        bearing: formatNumber(normalizeBearing(bearing.value), { maximumFractionDigits: 0 }),
      }),
)

const rootStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const style: Record<string, string> = { [vertical]: resolved, [horizontal]: resolved }
  if (props.iconColor) style['--gb-zoom-icon'] = props.iconColor
  return style
})

onMounted(() => {
  // El mapa puede no existir aún: la vista inicial es entonces la de las props de GBMap.
  initialView.value = { center: adapter.getCenter(), zoom: adapter.getZoom() }
  for (const event of VIEW_EVENTS) adapter.on(event, refresh)
  refresh()
})

onBeforeUnmount(() => {
  for (const event of VIEW_EVENTS) adapter.off(event, refresh)
})

function refresh(): void {
  zoom.value = adapter.getZoom()
  minZoom.value = adapter.getMinZoom?.() ?? 0
  maxZoom.value = adapter.getMaxZoom?.() ?? Number.POSITIVE_INFINITY
  bearing.value = adapter.getBearing?.() ?? 0
  canRotate.value = adapter.canRotate?.() ?? false
}

function zoomBy(step: number): void {
  const target = Math.min(maxZoom.value, Math.max(minZoom.value, adapter.getZoom() + step))
  adapter.flyTo?.(
    { center: adapter.getCenter(), zoom: target },
    flyOptionsFor(props.navigation, ZOOM_DURATION_MS),
  )
  if (step > 0) emit('zoom-in', { zoom: target })
  else emit('zoom-out', { zoom: target })
}

function goHome(): void {
  const target = props.homeView ?? initialView.value
  adapter.flyTo?.(target, flyOptionsFor(props.navigation, props.flyDuration))
  emit('home', { target })
}

function resetNorth(): void {
  adapter.setBearing?.(0, flyOptionsFor(props.navigation, ZOOM_DURATION_MS))
  emit('north-reset')
}

/** Rumbo entre 0 y 359 (MapLibre da de −180 a 180). */
function normalizeBearing(value: number): number {
  return ((Math.round(value) % 360) + 360) % 360
}
</script>

<style scoped lang="scss">
@use '../styles/map-button';

.gb-zoom {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-zoom-bg: var(--gb-overlay-bg, light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85)));
  --gb-zoom-icon: var(--gb-color-text);
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);
  display: flex;
  gap: 2px;
  padding: 2px;
  background-color: var(--gb-zoom-bg);
  border: 1px solid var(--gb-color-border);
  border-radius: var(--gb-radius, 10px);
  backdrop-filter: blur(10px);
  box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));

  &--vertical {
    flex-direction: column;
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
    /* Con el hueco de la barra (2 px por lado), lo que mide un botón suelto. */
    width: calc(var(--gb-map-button-size) - 4px);
    height: calc(var(--gb-map-button-size) - 4px);
    padding: 0;
    color: var(--gb-zoom-icon);
    background: transparent;
    border: none;
    border-radius: var(--gb-radius-md, 8px);
    cursor: pointer;

    &:hover:not(:disabled) {
      background-color: var(
        --gb-color-surface-muted,
        light-dark(#f1f5f9, rgba(255, 255, 255, 0.1))
      );
    }

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }

    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
  }

  &__needle {
    transition: transform 0.2s;
  }
}

@media (prefers-reduced-motion: reduce) {
  .gb-zoom__needle {
    transition: none;
  }
}
</style>
