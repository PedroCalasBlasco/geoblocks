<template>
  <div
    ref="rootEl"
    class="gb-map-swipe"
    :class="[`gb-map-swipe--${props.orientation}`, `gb-map-swipe--${resolvedTheme}`]"
    :style="rootStyle"
  >
    <span v-if="props.leftLabel" class="gb-map-swipe__label gb-map-swipe__label--left">
      {{ props.leftLabel }}
    </span>
    <span v-if="props.rightLabel" class="gb-map-swipe__label gb-map-swipe__label--right">
      {{ props.rightLabel }}
    </span>
    <div
      class="gb-map-swipe__divider"
      role="slider"
      tabindex="0"
      :aria-label="t('mapSwipe.label')"
      :aria-orientation="props.orientation === 'vertical' ? 'horizontal' : 'vertical'"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="percent"
      :aria-valuetext="valueText"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
      @pointercancel="handlePointerUp"
      @keydown="handleKeydown"
    >
      <span class="gb-map-swipe__handle">
        <GBIcon :icon="ICONS.arrowLeftRight" />
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import type { ScreenRect } from '@/map/types/map'
import type { SwipeEmits, SwipeProps } from '@/map/types/SwipeProps'
import { ICONS } from '@/core/icons/icons'
import { clampPosition, positionFromKey, positionFromPointer, swipeRects } from '@/map/utils/swipe'

/**
 * Cortinilla para comparar capas del mapa, p. ej. la ortofoto de antes y la
 * de después de una crecida. Una barra que se arrastra (o se mueve con el
 * teclado) deja ver `leftLayers` a un lado y `rightLayers` al otro: cada capa
 * se recorta en el propio motor de mapas (`MapAdapter.setLayerClip`). Las
 * capas que no están en ninguna lista, como el mapa base, se ven enteras.
 *
 * Es un componente **controlado**: la posición (0 a 1) llega por `v-model` y
 * cada movimiento se avisa con `update:modelValue`. Sin `v-model`, lleva su
 * propio estado.
 *
 * @example
 * ```vue
 * <GBMap :layers="layers">
 *   <GBMapSwipe
 *     v-model="position"
 *     :left-layers="['orto-2023']"
 *     :right-layers="['orto-crecida']"
 *     left-label="Antes"
 *     right-label="Después"
 *   />
 * </GBMap>
 * ```
 */

/** Los recortes puestos por la cortinilla, para quitar los de las capas que salen de las listas. */
let clippedIds = new Set<string>()

const props = withDefaults(defineProps<SwipeProps>(), {
  modelValue: 0.5,
  leftLayers: () => [],
  rightLayers: () => [],
  orientation: 'vertical',
  leftLabel: undefined,
  rightLabel: undefined,
  mapAdapter: undefined,
  iconColor: undefined,
  theme: undefined,
})

const emit = defineEmits<SwipeEmits>()

const resolvedTheme = useResolvedTheme(() => props.theme)
const { t, formatUnit } = useLocale()
const adapter = useMapAdapter(props.mapAdapter)

const rootEl = ref<HTMLElement | null>(null)
const position = ref(clampPosition(props.modelValue))
const size = ref({ width: 0, height: 0 })
/** Si se está arrastrando la barra. */
const isDragging = ref(false)
let resizeObserver: ResizeObserver | null = null

const percent = computed(() => Math.round(position.value * 100))
const valueText = computed(() => {
  const start = formatUnit(percent.value, '%')
  const end = formatUnit(100 - percent.value, '%')
  if (props.leftLabel && props.rightLabel) {
    return t('mapSwipe.valueLabeled', {
      left: props.leftLabel,
      right: props.rightLabel,
      start,
      end,
    })
  }
  const key =
    props.orientation === 'vertical' ? 'mapSwipe.valueVertical' : 'mapSwipe.valueHorizontal'
  return t(key, { start, end })
})
const rootStyle = computed(() => {
  const style: Record<string, string> = { '--gb-map-swipe-position': `${position.value * 100}%` }
  if (props.iconColor) style['--gb-map-swipe-icon'] = props.iconColor
  return style
})
const rects = computed(() => swipeRects(size.value, position.value, props.orientation))

watch(
  () => props.modelValue,
  (value) => {
    position.value = clampPosition(value)
  },
)
watch([rects, () => props.leftLayers, () => props.rightLayers], applyClips)

onMounted(() => {
  measure()
  if (typeof ResizeObserver === 'undefined' || !rootEl.value) return
  resizeObserver = new ResizeObserver(measure)
  resizeObserver.observe(rootEl.value)
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  for (const id of clippedIds) adapter.setLayerClip?.(id, null)
  clippedIds = new Set()
})

function measure(): void {
  const el = rootEl.value
  if (!el) return
  size.value = { width: el.clientWidth, height: el.clientHeight }
}

/** Recorta cada capa a su lado y quita el recorte de las que ya no están en las listas. */
function applyClips(): void {
  // Sin tamaño todavía, los rectángulos serían vacíos y ocultarían las capas.
  if (size.value.width === 0 || size.value.height === 0) return
  const next = new Map<string, ScreenRect>()
  for (const id of props.leftLayers) next.set(id, rects.value.left)
  for (const id of props.rightLayers) next.set(id, rects.value.right)
  for (const id of clippedIds) if (!next.has(id)) adapter.setLayerClip?.(id, null)
  for (const [id, rect] of next) adapter.setLayerClip?.(id, rect)
  clippedIds = new Set(next.keys())
}

function setPosition(value: number): void {
  const clamped = clampPosition(value)
  if (clamped === position.value) return
  position.value = clamped
  emit('update:modelValue', clamped)
}

function handlePointerDown(event: PointerEvent): void {
  if (event.button !== 0) return
  isDragging.value = true
  ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
  event.preventDefault()
}

function handlePointerMove(event: PointerEvent): void {
  if (!isDragging.value || !rootEl.value) return
  setPosition(positionFromPointer(rootEl.value.getBoundingClientRect(), event, props.orientation))
}

function handlePointerUp(event: PointerEvent): void {
  isDragging.value = false
  ;(event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId)
}

function handleKeydown(event: KeyboardEvent): void {
  const next = positionFromKey(event.key, position.value, props.orientation)
  if (next === null) return
  event.preventDefault()
  setPosition(next)
}
</script>

<style scoped lang="scss">
.gb-map-swipe {
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-map-swipe-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  --gb-map-swipe-icon: var(--gb-color-text);
  /* La línea, del color del asa y con sombra, para que se vea sobre cualquier capa. */
  --gb-map-swipe-line: var(--gb-map-swipe-bg);
  position: absolute;
  inset: 0;
  z-index: var(--gb-z-map-control, 1000);
  overflow: hidden;

  /* Gana al `pointer-events: auto` que GBMap da a sus hijos: solo la barra recibe el puntero. */
  &.gb-map-swipe--vertical,
  &.gb-map-swipe--horizontal {
    pointer-events: none;
  }

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &__divider {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: auto;
    touch-action: none;

    &::before {
      position: absolute;
      content: '';
      background-color: var(--gb-map-swipe-line);
      box-shadow: 0 0 4px rgba(15, 23, 42, 0.5);
    }

    &:focus-visible {
      outline: none;

      .gb-map-swipe__handle {
        box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
      }
    }
  }

  &--vertical &__divider {
    top: 0;
    bottom: 0;
    left: var(--gb-map-swipe-position);
    width: var(--gb-space-6, 24px);
    cursor: ew-resize;
    transform: translateX(-50%);

    &::before {
      top: 0;
      bottom: 0;
      width: 3px;
    }
  }

  &--horizontal &__divider {
    top: var(--gb-map-swipe-position);
    right: 0;
    left: 0;
    height: var(--gb-space-6, 24px);
    cursor: ns-resize;
    transform: translateY(-50%);

    &::before {
      right: 0;
      left: 0;
      height: 3px;
    }
  }

  &__handle {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    color: var(--gb-map-swipe-icon);
    background-color: var(--gb-map-swipe-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius-full, 9999px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
    backdrop-filter: blur(10px);
  }

  &--horizontal &__handle {
    transform: rotate(90deg);
  }

  &__label {
    position: absolute;
    padding: var(--gb-space-1, 4px) var(--gb-space-2, 8px);
    font-size: var(--gb-font-size-sm, 0.875rem);
    font-weight: var(--gb-font-weight-semibold, 600);
    color: var(--gb-color-text);
    white-space: nowrap;
    background-color: var(--gb-map-swipe-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius-sm, 4px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
  }

  /* Las etiquetas van junto a la barra, cada una en su lado. */
  &--vertical &__label {
    top: var(--gb-space-3, 12px);

    &--left {
      right: calc(100% - var(--gb-map-swipe-position) + var(--gb-space-4, 16px));
    }

    &--right {
      left: calc(var(--gb-map-swipe-position) + var(--gb-space-4, 16px));
    }
  }

  &--horizontal &__label {
    left: var(--gb-space-3, 12px);

    &--left {
      bottom: calc(100% - var(--gb-map-swipe-position) + var(--gb-space-4, 16px));
    }

    &--right {
      top: calc(var(--gb-map-swipe-position) + var(--gb-space-4, 16px));
    }
  }
}
</style>
