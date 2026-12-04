<template>
  <div
    class="gb-time-controls"
    :class="[`gb-time-controls--${props.position}`, `gb-time-controls--${resolvedTheme}`]"
    :style="[accentStyle, widthStyle]"
  >
    <div class="gb-time-controls__header">
      <span class="gb-time-controls__title">
        <span
          v-if="props.accentColor"
          class="gb-time-controls__accent-dot"
          :style="{ backgroundColor: props.accentColor }"
          aria-hidden="true"
        />
        <span class="gb-time-controls__date">{{ formattedDate }}</span>
      </span>
      <span class="gb-time-controls__hour">{{ formattedHour }}</span>
    </div>

    <div class="gb-time-controls__row">
      <GBIconButton
        class="gb-time-controls__button"
        size="sm"
        :label="t('time.previous')"
        :disabled="props.currentTimeIndex <= 0"
        @click="stepBack"
      >
        <template #icon>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M19 20 9 12l10-8v16ZM5 19V5" />
          </svg>
        </template>
      </GBIconButton>

      <GBIconButton
        class="gb-time-controls__button"
        size="sm"
        :label="props.isPlaying ? t('time.pause') : t('time.play')"
        @click="togglePlay"
      >
        <template #icon>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path :d="playPauseIconPath" />
          </svg>
        </template>
      </GBIconButton>

      <GBIconButton
        class="gb-time-controls__button"
        size="sm"
        :label="t('time.next')"
        :disabled="props.currentTimeIndex >= props.timeline.length - 1"
        @click="stepForward"
      >
        <template #icon>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M5 4l10 8-10 8V4ZM19 5v14" />
          </svg>
        </template>
      </GBIconButton>

      <input
        type="range"
        class="gb-time-controls__slider"
        min="0"
        :max="Math.max(props.timeline.length - 1, 0)"
        step="1"
        :value="props.currentTimeIndex"
        :aria-label="t('time.position')"
        :aria-valuetext="`${formattedDate} ${formattedHour}`"
        @input="handleSliderInput"
        @pointerdown="handleSliderStart"
        @pointerup="handleSliderEnd"
      />
    </div>

    <div class="gb-time-controls__range">
      <span>{{ startLabel }}</span>
      <span>{{ endLabel }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import GBIconButton from '@/forms/components/GBIconButton.vue'
import { useResolvedTheme } from '@/core/composables/useTheme'
import type { TimelineEmits, TimelineProps } from '@/map/types/TimelineProps'

/**
 * Control de reproducción de una línea de tiempo: play/pause, paso a paso y
 * slider, con la cabecera mostrando el instante actual.
 *
 * Es un componente **controlado** y agnóstico de cualquier fuente de datos o
 * store: recibe la línea de tiempo ya calculada y `currentTimeIndex`/`isPlaying`
 * se usan con `v-model` — el proyecto consumidor decide qué hacer en cada paso
 * (p. ej. actualizar los parámetros de una capa temporal en su propio store).
 * El propio widget no sabe nada de capas ni de mapas.
 *
 * @example
 * ```vue
 * <GBMapTimeControls
 *   :timeline="timeline"
 *   v-model:current-time-index="index"
 *   v-model:is-playing="playing"
 *   :accent-color="colorScale(dataAt(index))"
 *   width="900px"
 *   @time-changed="(date) => setLayerTime(date)"
 * />
 * ```
 */
let intervalId: number | null = null

const props = withDefaults(defineProps<TimelineProps>(), {
  stepMs: 2000,
  position: 'bottom',
  theme: undefined,
  accentColor: undefined,
  width: undefined,
})

const emit = defineEmits<TimelineEmits>()

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)

/** Textos y formatos en el idioma de `provideLocale` (español por defecto). */
const { t, formatDate } = useLocale()

const isUserSliding = ref(false)

/** Override local de `--gb-color-primary` cuando se pasa `accentColor` (p. ej. desde una escala de color). */
const accentStyle = computed(() =>
  props.accentColor ? { '--gb-color-primary': props.accentColor } : undefined,
)

/** Ancho explícito (sobreescribe el responsive por defecto de `position`) cuando se pasa `width`. */
const widthStyle = computed(() => {
  if (props.width === undefined || props.width === '') return undefined
  return { width: typeof props.width === 'number' ? `${props.width}px` : props.width }
})

const currentTime = computed<Date | undefined>(() => props.timeline[props.currentTimeIndex])

const formattedDate = computed(() =>
  currentTime.value ? formatDate(currentTime.value, { pattern: 'd MMM yyyy' }) : '',
)
const formattedHour = computed(() =>
  currentTime.value ? formatDate(currentTime.value, { pattern: 'HH:mm' }) : '',
)

const startLabel = computed(() =>
  props.timeline.length > 0
    ? formatDate(props.timeline[0] as Date, { pattern: 'd MMM HH:mm' })
    : '',
)
const endLabel = computed(() =>
  props.timeline.length > 0
    ? formatDate(props.timeline[props.timeline.length - 1] as Date, { pattern: 'd MMM HH:mm' })
    : '',
)

const playPauseIconPath = computed(() =>
  props.isPlaying ? 'M6 4h4v16H6ZM14 4h4v16h-4Z' : 'M5 3l14 9-14 9V3Z',
)

watch(currentTime, (time) => {
  if (time) emit('time-changed', time)
})

watch(
  () => props.isPlaying,
  (playing) => {
    if (playing) {
      startPlaybackInterval()
    } else {
      clearPlaybackInterval()
    }
  },
  { immediate: true },
)

onUnmounted(clearPlaybackInterval)

function clearPlaybackInterval(): void {
  if (intervalId !== null) {
    window.clearInterval(intervalId)
    intervalId = null
  }
}

function startPlaybackInterval(): void {
  clearPlaybackInterval()
  intervalId = window.setInterval(() => {
    if (props.timeline.length === 0) return
    const next =
      props.currentTimeIndex >= props.timeline.length - 1 ? 0 : props.currentTimeIndex + 1
    emit('update:currentTimeIndex', next)
  }, props.stepMs)
}

function togglePlay(): void {
  emit('update:isPlaying', !props.isPlaying)
}

function stepForward(): void {
  if (props.currentTimeIndex < props.timeline.length - 1) {
    emit('update:currentTimeIndex', props.currentTimeIndex + 1)
  }
}

function stepBack(): void {
  if (props.currentTimeIndex > 0) {
    emit('update:currentTimeIndex', props.currentTimeIndex - 1)
  }
}

function handleSliderInput(event: Event): void {
  emit('update:currentTimeIndex', Number((event.target as HTMLInputElement).value))
}

function handleSliderStart(): void {
  isUserSliding.value = true
  if (props.isPlaying) {
    emit('update:isPlaying', false)
  }
}

function handleSliderEnd(): void {
  isUserSliding.value = false
}
</script>

<style scoped lang="scss">
.gb-time-controls {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  /* En oscuro, bordes y texto secundario más suaves que el resto de
     overlays: valores propios, no los tokens --gb-overlay-*. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-text-muted: light-dark(#5a6a81, #cbd5e1);
  --gb-color-surface-muted: light-dark(#f1f5f9, rgba(255, 255, 255, 0.12));
  --gb-color-border: light-dark(#cbd5e1, rgba(255, 255, 255, 0.2));
  background-color: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  color: var(--gb-color-text);
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);
  width: min(720px, 94%);
  border-radius: var(--gb-radius, 14px);
  padding: calc(var(--gb-spacing-unit, 4px) * 3) calc(var(--gb-spacing-unit, 4px) * 4);
  backdrop-filter: blur(10px);
  font-family: var(--gb-font-family, system-ui, sans-serif);
  box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
}

.gb-time-controls--bottom {
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
}

.gb-time-controls--top {
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
}

.gb-time-controls--left {
  left: 20px;
  top: 50%;
  transform: translateY(-50%);
  width: min(480px, 90%);
}

.gb-time-controls--right {
  right: 20px;
  top: 50%;
  transform: translateY(-50%);
  width: min(480px, 90%);
}

.gb-time-controls--dark {
  color-scheme: dark;
}

.gb-time-controls--light {
  color-scheme: light;
}

.gb-time-controls__header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: calc(var(--gb-spacing-unit, 4px) * 2);
  gap: calc(var(--gb-spacing-unit, 4px) * 2);
}

.gb-time-controls__title {
  display: flex;
  align-items: center;
  gap: calc(var(--gb-spacing-unit, 4px) * 1.5);
  min-width: 0;
}

.gb-time-controls__accent-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.15);
}

.gb-time-controls__date {
  font-size: 1.05rem;
  font-weight: 600;
}

.gb-time-controls__hour {
  font-size: 0.85rem;
  opacity: 0.75;
}

.gb-time-controls__row {
  display: flex;
  align-items: center;
  gap: calc(var(--gb-spacing-unit, 4px) * 1.5);
}

/* GBIconButton (ghost, sm): color y deshabilitado de la primitiva; ancho,
   hover y foco como antes de usarla, para no cambiar el aspecto del control. */
.gb-time-controls__row .gb-time-controls__button {
  width: auto;
  min-width: 28px;
  padding: 0 calc(var(--gb-spacing-unit, 4px) * 2);
}

.gb-time-controls__row .gb-time-controls__button:not(:disabled):hover {
  background-color: var(--gb-color-surface-muted, #f1f5f9);
}

/* El anillo de foco de los widgets del mapa (pegado al botón), no el separado de GBButton. */
.gb-time-controls__row .gb-time-controls__button:focus-visible {
  box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
}

.gb-time-controls__slider {
  flex: 1;
  margin: 0 calc(var(--gb-spacing-unit, 4px) * 2);
  accent-color: var(--gb-color-primary, #2563eb);
  cursor: pointer;
}

.gb-time-controls__range {
  display: flex;
  justify-content: space-between;
  margin-top: calc(var(--gb-spacing-unit, 4px) * 1.5);
  font-size: 0.7rem;
  opacity: 0.65;
}
</style>
