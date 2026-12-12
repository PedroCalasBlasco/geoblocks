<template>
  <div
    ref="rootEl"
    class="gb-elevation"
    :class="[
      `gb-elevation--${verticalSide}`,
      `gb-elevation--${horizontalSide}`,
      `gb-elevation--${props.size}`,
      `gb-elevation--${resolvedTheme}`,
    ]"
    :style="rootStyle"
  >
    <button
      type="button"
      class="gb-elevation__button"
      :class="{ 'gb-elevation__button--active': isDrawing }"
      :aria-label="t(isDrawing ? 'elevationProfile.cancel' : 'elevationProfile.draw')"
      :title="t(isDrawing ? 'elevationProfile.cancel' : 'elevationProfile.draw')"
      :aria-pressed="isDrawing"
      @click="toggleDrawing"
    >
      <GBIcon :icon="ICONS.terrain" :size="MAP_BUTTON_ICON_SIZES[props.size]" />
    </button>
    <section
      v-if="isPanelVisible"
      class="gb-elevation__panel"
      :aria-label="t('elevationProfile.panel')"
    >
      <header class="gb-elevation__header">
        <dl v-if="state.profile.value" class="gb-elevation__stats">
          <div v-for="stat in stats" :key="stat.key" class="gb-elevation__stat">
            <dt>{{ stat.label }}</dt>
            <dd>{{ stat.text }}</dd>
          </div>
        </dl>
        <p v-else class="gb-elevation__message">{{ message }}</p>
        <button
          type="button"
          class="gb-elevation__close"
          :aria-label="t('elevationProfile.close')"
          :title="t('elevationProfile.close')"
          @click="setLine(null)"
        >
          <GBIcon :icon="ICONS.close" />
        </button>
      </header>
      <template v-if="state.profile.value">
        <slot
          name="chart"
          :profile="state.profile.value"
          :active-index="activeIndex"
          :set-active-index="setActiveIndex"
        >
          <ElevationChart
            v-if="state.profile.value.stats.min !== null"
            :profile="state.profile.value"
            :active-index="activeIndex"
            :units="props.units"
            :height="props.chartHeight"
            @update:active-index="setActiveIndex"
          />
          <p v-else class="gb-elevation__message">{{ t('elevationProfile.noData') }}</p>
        </slot>
      </template>
    </section>
    <span class="gb-elevation__status" role="status" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script lang="ts">
/** Contador para ids únicos (`useId` llega en Vue 3.5 y la librería admite 3.4). */
let instanceCount = 0
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import ElevationChart from './ElevationChart.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useElevationProfile } from '@/map/composables/useElevationProfile'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import { useMeasureDrawing } from '@/map/composables/useMeasureDrawing'
import type {
  ElevationProfile,
  ElevationProfileEmits,
  ElevationProfileProps,
  ElevationProfileSlots,
} from '@/map/types/ElevationProfileProps'
import type { LatLng, MapPointerEvent } from '@/map/types/map'
import type { MeasureResult } from '@/map/types/MeasureProps'
import { ICONS } from '@/core/icons/icons'
import { MAP_BUTTON_ICON_SIZES } from '@/map/utils/mapButton'
import { buildElevationGraphics, elevationInUnits } from '@/map/utils/elevation'
import { isEditable, resolveAccentColor } from '@/map/utils/widgets'

/**
 * Perfil de elevación a lo largo de una línea. Con el botón se dibuja la
 * línea en el mapa (clic para cada vértice; doble clic o Intro para terminar,
 * Esc para cancelar y Retroceso para quitar el último vértice), o la da el
 * proyecto con `v-model:line`. El widget reparte `samples` puntos a lo largo
 * de la línea, pide sus alturas a la función `elevation` del proyecto y
 * muestra el perfil en una franja abajo, con la longitud, las alturas mínima
 * y máxima y los desniveles. Al recorrer el perfil (puntero o flechas), el
 * punto se marca en el mapa.
 *
 * La gráfica es un SVG propio, sin motor de gráficas; el slot `chart` la
 * sustituye (p. ej. por un `GBLineChart` del entry `/charts`).
 *
 * Es un componente **controlado**: la línea va por `v-model:line` y el
 * perfil se avisa con `profile-changed` (y los fallos, con `profile-error`).
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapElevationProfile v-model:line="line" :elevation="fetchElevations" />
 * </GBMap>
 * ```
 */

/** Dos clics a menos de estos píxeles son el mismo punto (el segundo clic de un doble clic). */
const SAME_POINT_PX = 8

const props = withDefaults(defineProps<ElevationProfileProps>(), {
  line: null,
  samples: 100,
  units: 'metric',
  chartHeight: 120,
  mapAdapter: undefined,
  accentColor: undefined,
  iconColor: undefined,
  size: 'md',
  position: 'top-right',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<ElevationProfileEmits>()
defineSlots<ElevationProfileSlots>()

const ownerId = `gb-elevation-${++instanceCount}`

const resolvedTheme = useResolvedTheme(() => props.theme)
const { t, formatLength, formatUnit } = useLocale()
const adapter = useMapAdapter(props.mapAdapter)

/** Sin `v-model:line`, el widget lleva su propio estado. */
const currentLine = ref<[number, number][] | null>(props.line)
const isDrawing = ref(false)
const activeIndex = ref<number | null>(null)
const announcement = ref('')
const rootEl = ref<HTMLElement | null>(null)
const accent = ref('')

const drawing = useMeasureDrawing({
  tool: () => (isDrawing.value ? 'line' : null),
  multiple: () => false,
  isNear,
  onChange: () => {},
  onComplete: handleComplete,
})
const state = useElevationProfile({
  line: () => currentLine.value,
  elevation: () => props.elevation,
  samples: () => props.samples,
  onChange: handleProfile,
  onError: (error) => emit('profile-error', error),
})
const stopListening = [
  adapter.onPointer?.(
    'click',
    (event: MapPointerEvent) => isDrawing.value && drawing.addPoint(event.latlng),
  ),
  adapter.onPointer?.('dblclick', () => isDrawing.value && drawing.finish()),
  adapter.onPointer?.(
    'pointermove',
    (event: MapPointerEvent) => isDrawing.value && drawing.moveCursor(event.latlng),
  ),
  adapter.onPointer?.('pointerleave', () => drawing.moveCursor(null)),
]

const [verticalSide, horizontalSide] = props.position.split('-') as [
  'top' | 'bottom',
  'left' | 'right',
]
const isPanelVisible = computed(() => currentLine.value !== null)
const message = computed(() =>
  t(state.hasError.value ? 'elevationProfile.error' : 'elevationProfile.loading'),
)
const stats = computed(() => statItems(state.profile.value))
const rootStyle = computed(() => {
  const style: Record<string, string> = {
    '--gb-elevation-offset': typeof props.offset === 'number' ? `${props.offset}px` : props.offset,
    '--gb-elevation-accent': accent.value || 'var(--gb-color-primary, #2563eb)',
  }
  if (props.iconColor) style['--gb-elevation-icon'] = props.iconColor
  return style
})

watch(
  () => props.line,
  (value) => {
    currentLine.value = value
  },
)
watch(currentLine, () => (activeIndex.value = null))
watch([() => props.accentColor, resolvedTheme], updateAccent)
watch([drawing.vertices, drawing.cursor, currentLine, activeIndex, accent], drawGraphics)

onMounted(updateAccent)

onBeforeUnmount(() => {
  stopListening.forEach((stop) => stop?.())
  setDrawing(false)
  adapter.setGraphics?.(ownerId, [])
})

function setLine(value: [number, number][] | null): void {
  currentLine.value = value
  emit('update:line', value)
}

function setActiveIndex(index: number | null): void {
  activeIndex.value = index
}

function toggleDrawing(): void {
  setDrawing(!isDrawing.value)
  announcement.value = t(
    isDrawing.value ? 'elevationProfile.drawing' : 'elevationProfile.cancelled',
  )
}

/** Empieza o deja de dibujar: cursor en cruz, clics y doble clic para el widget, y teclado. */
function setDrawing(value: boolean): void {
  isDrawing.value = value
  if (value) {
    adapter.setInteraction?.(ownerId, {
      cursor: 'crosshair',
      doubleClickZoom: false,
      captureClicks: true,
    })
    window.addEventListener('keydown', handleKeydown)
    return
  }
  adapter.setInteraction?.(ownerId, null)
  window.removeEventListener('keydown', handleKeydown)
  drawing.moveCursor(null)
}

function handleComplete(result: MeasureResult): void {
  const coordinates = result.geometry.coordinates as [number, number][]
  drawing.clearAll()
  // Si se terminó con doble clic, el motor aún no ha procesado ese doble clic: soltar el modo
  // ahora le devolvería el zoom con doble clic a tiempo de acercar el mapa.
  setTimeout(() => setDrawing(false))
  setLine(coordinates.map(([lng, lat]) => [lng, lat]))
}

function handleProfile(profile: ElevationProfile | null): void {
  emit('profile-changed', profile)
  if (profile) announcement.value = t('elevationProfile.ready', { summary: summarize(profile) })
}

function handleKeydown(event: KeyboardEvent): void {
  if (isEditable(event.target)) return
  if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
    if (drawing.finish()) event.preventDefault()
  } else if (event.key === 'Backspace' && drawing.isDrawing.value) {
    event.preventDefault()
    drawing.undo()
  } else if (event.key === 'Escape') {
    drawing.cancel()
    setDrawing(false)
    announcement.value = t('elevationProfile.cancelled')
  }
}

/** Mismo punto en pantalla (si el mapa sabe proyectar) o mismas coordenadas. */
function isNear(a: LatLng, b: LatLng): boolean {
  const pa = adapter.project?.(a)
  const pb = adapter.project?.(b)
  if (!pa || !pb) return a.lat === b.lat && a.lng === b.lng
  return Math.hypot(pa.x - pb.x, pa.y - pb.y) < SAME_POINT_PX
}

function updateAccent(): void {
  accent.value = resolveAccentColor(rootEl.value, props.accentColor)
}

function drawGraphics(): void {
  adapter.setGraphics?.(
    ownerId,
    buildElevationGraphics({
      vertices: drawing.vertices.value,
      cursor: drawing.cursor.value,
      line: currentLine.value,
      active: state.profile.value?.points[activeIndex.value ?? -1]?.coordinates ?? null,
      color: accent.value,
    }),
  )
}

function formatElevation(meters: number | null): string {
  if (meters === null) return formatUnit(null, 'm')
  const { value, unit } = elevationInUnits(meters, props.units)
  return formatUnit(value, unit, { maximumFractionDigits: 0 })
}

function statItems(
  profile: ElevationProfile | null,
): { key: string; label: string; text: string }[] {
  if (!profile) return []
  const { length, min, max, gain, loss } = profile.stats
  return [
    {
      key: 'length',
      label: t('elevationProfile.length'),
      text: formatLength(length, { units: props.units }),
    },
    { key: 'min', label: t('elevationProfile.min'), text: formatElevation(min) },
    { key: 'max', label: t('elevationProfile.max'), text: formatElevation(max) },
    { key: 'gain', label: t('elevationProfile.gain'), text: formatElevation(gain) },
    { key: 'loss', label: t('elevationProfile.loss'), text: formatElevation(loss) },
  ]
}

/** «Longitud: 12,4 km, Mínima: 610 m...», para anunciarlo. */
function summarize(profile: ElevationProfile): string {
  return statItems(profile)
    .map((stat) => `${stat.label}: ${stat.text}`)
    .join(', ')
}
</script>

<style scoped lang="scss">
@use '../styles/map-button';

.gb-elevation {
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-elevation-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  --gb-elevation-icon: var(--gb-color-text);
  position: absolute;
  inset: 0;
  z-index: var(--gb-z-map-control, 1000);
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-2, 8px);
  padding: var(--gb-elevation-offset);
  color: var(--gb-color-text);

  /* Gana al `pointer-events: auto` que GBMap da a sus hijos: solo el botón y la franja reciben el puntero. */
  &.gb-elevation--top,
  &.gb-elevation--bottom {
    pointer-events: none;
  }

  /* Abajo, el botón queda justo encima de la franja. */
  &--bottom {
    justify-content: flex-end;
  }

  @include map-button.sizes;

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &__button,
  &__close {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    color: var(--gb-elevation-icon);
    cursor: pointer;
    pointer-events: auto;

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }

  &__button {
    width: var(--gb-map-button-size);
    height: var(--gb-map-button-size);
    background-color: var(--gb-elevation-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius, 10px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
    backdrop-filter: blur(10px);

    &--active {
      color: var(--gb-elevation-accent);
      border-color: var(--gb-elevation-accent);
    }
  }

  &--left &__button {
    align-self: flex-start;
  }

  &--right &__button {
    align-self: flex-end;
  }

  &__panel {
    display: flex;
    flex-direction: column;
    gap: var(--gb-space-2, 8px);
    padding: var(--gb-space-3, 12px);
    margin-top: auto;
    pointer-events: auto;
    background-color: var(--gb-elevation-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius, 10px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
    backdrop-filter: blur(10px);
  }

  &--bottom &__panel {
    margin-top: 0;
  }

  &__header {
    display: flex;
    gap: var(--gb-space-3, 12px);
    align-items: flex-start;
    justify-content: space-between;
  }

  &__stats {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gb-space-1, 4px) var(--gb-space-4, 16px);
    margin: 0;
  }

  &__stat {
    dt {
      font-size: var(--gb-font-size-xs, 0.75rem);
      color: var(--gb-color-text-muted, light-dark(#475569, #a1a1aa));
    }

    dd {
      margin: 0;
      font-size: var(--gb-font-size-sm, 0.875rem);
      font-weight: var(--gb-font-weight-semibold, 600);
    }
  }

  &__message {
    margin: 0;
    font-size: var(--gb-font-size-sm, 0.875rem);
  }

  &__close {
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    background: none;
    border: none;
    border-radius: var(--gb-radius-sm, 4px);

    &:hover {
      background-color: var(--gb-color-surface-muted, light-dark(#f1f5f9, rgba(39, 39, 42, 0.95)));
    }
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
