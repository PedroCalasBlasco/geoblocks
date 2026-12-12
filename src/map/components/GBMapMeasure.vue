<template>
  <div
    ref="rootEl"
    class="gb-measure"
    :class="[
      `gb-measure--${props.position}`,
      `gb-measure--${props.size}`,
      `gb-measure--${resolvedTheme}`,
    ]"
    :style="rootStyle"
  >
    <div class="gb-measure__bar" role="group" :aria-label="t('measure.toolbar')">
      <button
        v-for="tool in props.tools"
        :key="tool"
        :ref="(el) => setToolButton(tool, el)"
        type="button"
        class="gb-measure__button"
        :class="{ 'gb-measure__button--active': activeTool === tool }"
        :aria-label="t(`measure.tool.${tool}`)"
        :title="t(`measure.tool.${tool}`)"
        :aria-pressed="activeTool === tool"
        :aria-controls="isPanelVisible ? panelId : undefined"
        @click="toggleTool(tool)"
      >
        <GBIcon :icon="TOOL_ICONS[tool]" :size="MAP_BUTTON_ICON_SIZES[props.size]" />
      </button>
      <button
        v-if="hasMeasures"
        type="button"
        class="gb-measure__button"
        :aria-label="t('measure.clear')"
        :title="t('measure.clear')"
        @click="clearMeasures"
      >
        <GBIcon :icon="ICONS.deleteOutline" :size="MAP_BUTTON_ICON_SIZES[props.size]" />
      </button>
    </div>
    <div v-if="isPanelVisible" :id="panelId" class="gb-measure__panel">
      <MeasurePanel
        :tool="activeTool"
        :result="shownResult"
        :units="props.units"
        :can-undo="drawing.isDrawing.value"
        :can-finish="canFinishByHand"
        :theme="resolvedTheme"
        @add-center="handleAddCenter"
        @undo="drawing.undo"
        @finish="drawing.finish"
      />
    </div>
    <span class="gb-measure__status" role="status" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script lang="ts">
/** Contador para ids únicos (`useId` llega en Vue 3.5 y la librería admite 3.4). */
let instanceCount = 0
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch, type ComponentPublicInstance } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import MeasurePanel from './MeasurePanel.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import { useMeasureDrawing } from '@/map/composables/useMeasureDrawing'
import type { LatLng, MapPointerEvent } from '@/map/types/map'
import type {
  MeasureEmits,
  MeasureProps,
  MeasureResult,
  MeasureTool,
} from '@/map/types/MeasureProps'
import { ICONS } from '@/core/icons/icons'
import { MAP_BUTTON_ICON_SIZES } from '@/map/utils/mapButton'
import { TWO_POINT_TOOLS, buildMeasureGraphics, measureQuantities } from '@/map/utils/measure'
import { isEditable, resolveAccentColor } from '@/map/utils/widgets'

/**
 * Barra de medida: línea, polígono, rectángulo y círculo. Con una
 * herramienta activa, el cursor pasa a cruz y cada clic en el mapa pone un
 * vértice; la medida se ve en vivo hasta el cursor (longitud; perímetro y
 * superficie; y el radio del círculo), medida sobre la esfera para que valga
 * igual en cualquier latitud. Doble clic, Intro o «Terminar» acaban la línea
 * y el polígono; el rectángulo y el círculo acaban con el segundo clic. Esc
 * cancela la figura (y, sin figura, suelta la herramienta) y Retroceso quita
 * el último vértice. Con teclado, «Añadir el centro del mapa» pone un vértice
 * en el centro.
 *
 * Es un componente **controlado**: avisa con `measure-changed`,
 * `measure-completed` y `cleared`, y expone la herramienta con
 * `v-model:tool`. Habla con el mapa a través de su `MapAdapter`, así que
 * funciona igual con Leaflet y con MapLibre.
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapMeasure v-model:tool="tool" units="metric" multiple @measure-completed="save" />
 * </GBMap>
 * ```
 */
const TOOL_ICONS: Record<MeasureTool, string> = {
  line: ICONS.vectorPolyline,
  polygon: ICONS.vectorPolygon,
  rectangle: ICONS.vectorRectangle,
  circle: ICONS.vectorCircle,
}
/** Dos clics a menos de estos píxeles son el mismo punto (el segundo clic de un doble clic). */
const SAME_POINT_PX = 8

const props = withDefaults(defineProps<MeasureProps>(), {
  tools: () => ['line', 'polygon', 'rectangle', 'circle'],
  tool: null,
  units: 'metric',
  multiple: false,
  mapAdapter: undefined,
  accentColor: undefined,
  iconColor: undefined,
  size: 'md',
  position: 'top-right',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<MeasureEmits>()

const instanceId = ++instanceCount
const ownerId = `gb-measure-${instanceId}`
const panelId = `${ownerId}-panel`
const toolButtons = new Map<MeasureTool, HTMLElement>()

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)
const { t, formatLength, formatArea } = useLocale()
const adapter = useMapAdapter(props.mapAdapter)

/** Sin `v-model:tool`, la barra lleva su propio estado. */
const activeTool = ref<MeasureTool | null>(props.tool)

const drawing = useMeasureDrawing({
  tool: () => activeTool.value,
  multiple: () => props.multiple,
  isNear,
  onChange: (result) => emit('measure-changed', result),
  onComplete: handleComplete,
})
const stopListening = [
  adapter.onPointer?.('click', handleMapClick),
  adapter.onPointer?.('dblclick', handleMapDoubleClick),
  adapter.onPointer?.('pointermove', handlePointerMove),
  adapter.onPointer?.('pointerleave', () => drawing.moveCursor(null)),
]

const rootEl = ref<HTMLElement | null>(null)
const announcement = ref('')

/** La medida en curso o, si no hay, la última terminada. */
const shownResult = computed(() => drawing.current.value ?? drawing.completed.value.at(-1) ?? null)
const hasMeasures = computed(() => drawing.completed.value.length > 0)
const isPanelVisible = computed(() => activeTool.value !== null || shownResult.value !== null)
/** «Terminar» solo en la línea y el polígono: el rectángulo y el círculo terminan solos. */
const canFinishByHand = computed(
  () => drawing.canFinish.value && !!activeTool.value && !TWO_POINT_TOOLS.has(activeTool.value),
)

const rootStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const style: Record<string, string> = { [vertical]: resolved, [horizontal]: resolved }
  if (props.iconColor) style['--gb-measure-icon'] = props.iconColor
  if (props.accentColor) style['--gb-measure-accent'] = props.accentColor
  return style
})

/** Un cambio desde el proyecto no se le vuelve a emitir. */
watch(
  () => props.tool,
  (value) => applyTool(value),
  { immediate: true },
)

watch(
  [
    drawing.completed,
    drawing.vertices,
    drawing.cursor,
    activeTool,
    () => props.accentColor,
    resolvedTheme,
  ],
  drawGraphics,
)

onBeforeUnmount(() => {
  stopListening.forEach((stop) => stop?.())
  applyTool(null)
  adapter.setGraphics?.(ownerId, [])
})

defineExpose({
  /** Borra todas las medidas, como el botón de la papelera. */
  clear: clearMeasures,
})

function setTool(value: MeasureTool | null): void {
  if (activeTool.value === value) return
  applyTool(value)
  emit('update:tool', value)
}

function toggleTool(tool: MeasureTool): void {
  setTool(activeTool.value === tool ? null : tool)
}

/** Activa o suelta una herramienta: cursor en cruz, clics y doble clic para el widget, y teclado. */
function applyTool(value: MeasureTool | null): void {
  activeTool.value = value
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

function setToolButton(tool: MeasureTool, el: Element | ComponentPublicInstance | null): void {
  if (el instanceof HTMLElement) toolButtons.set(tool, el)
  else toolButtons.delete(tool)
}

/** Mismo punto en pantalla (si el mapa sabe proyectar) o mismas coordenadas. */
function isNear(a: LatLng, b: LatLng): boolean {
  const pa = adapter.project?.(a)
  const pb = adapter.project?.(b)
  if (!pa || !pb) return a.lat === b.lat && a.lng === b.lng
  return Math.hypot(pa.x - pb.x, pa.y - pb.y) < SAME_POINT_PX
}

function handleMapClick(event: MapPointerEvent): void {
  if (activeTool.value) drawing.addPoint(event.latlng)
}

function handleMapDoubleClick(): void {
  if (activeTool.value) drawing.finish()
}

function handlePointerMove(event: MapPointerEvent): void {
  if (activeTool.value) drawing.moveCursor(event.latlng)
}

function handleAddCenter(): void {
  drawing.addPoint(adapter.getCenter())
}

function handleKeydown(event: KeyboardEvent): void {
  if (isEditable(event.target)) return
  if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
    if (drawing.finish()) event.preventDefault()
  } else if (event.key === 'Backspace' && drawing.isDrawing.value) {
    event.preventDefault()
    drawing.undo()
  } else if (event.key === 'Escape') {
    handleEscape()
  }
}

/** Esc cancela la figura a medias; sin figura, suelta la herramienta. */
function handleEscape(): void {
  if (drawing.cancel()) {
    announcement.value = t('measure.cancelled')
    return
  }
  const tool = activeTool.value
  const hadFocus = rootEl.value?.contains(document.activeElement) ?? false
  setTool(null)
  if (hadFocus && tool) toolButtons.get(tool)?.focus()
}

function handleComplete(result: MeasureResult): void {
  emit('measure-completed', result)
  announcement.value = t('measure.completed', { summary: summarize(result) })
}

function clearMeasures(): void {
  drawing.clearAll()
  emit('cleared')
  announcement.value = t('measure.cleared')
}

/** «Perímetro: 1,2 km, Superficie: 8,5 ha», para anunciarlo. */
function summarize(result: MeasureResult): string {
  return measureQuantities(result)
    .map(({ quantity, value }) => {
      const text =
        quantity === 'area'
          ? formatArea(value, { units: props.units })
          : formatLength(value, { units: props.units })
      return `${t(`measure.${quantity}`)}: ${text}`
    })
    .join(', ')
}

function drawGraphics(): void {
  adapter.setGraphics?.(
    ownerId,
    buildMeasureGraphics({
      completed: drawing.completed.value,
      tool: activeTool.value,
      vertices: drawing.vertices.value,
      cursor: drawing.cursor.value,
      color: resolveAccentColor(rootEl.value, props.accentColor),
    }),
  )
}
</script>

<style scoped lang="scss">
@use '../styles/map-button';

.gb-measure {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-measure-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  --gb-measure-accent: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
  --gb-measure-icon: var(--gb-color-text);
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

  &__bar {
    display: flex;
    gap: 2px;
    padding: 2px;
    background-color: var(--gb-measure-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius, 10px);
    backdrop-filter: blur(10px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
  }

  &__button {
    display: flex;
    align-items: center;
    justify-content: center;
    /* Con el hueco de la barra (2 px por lado), lo que mide un botón suelto. */
    width: calc(var(--gb-map-button-size) - 4px);
    height: calc(var(--gb-map-button-size) - 4px);
    padding: 0;
    color: var(--gb-measure-icon);
    background: transparent;
    border: 1px solid transparent;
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

    &--active {
      color: var(--gb-measure-accent);
      border-color: var(--gb-measure-accent);
    }
  }

  &__panel {
    position: absolute;
    box-sizing: border-box;
    width: min(260px, calc(100vw - 2 * var(--gb-space-4, 16px)));
    padding: var(--gb-space-3, 12px);
    color: var(--gb-color-text);
    background-color: var(--gb-measure-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius, 10px);
    backdrop-filter: blur(10px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
  }

  /* El panel se abre hacia dentro del mapa desde la esquina de la barra. */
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
