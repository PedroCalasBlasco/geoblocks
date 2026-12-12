<template>
  <div
    class="gb-time-range-controls"
    :class="[
      `gb-time-range-controls--${props.position}`,
      `gb-time-range-controls--${resolvedTheme}`,
    ]"
    :style="[colorStyle, widthStyle]"
  >
    <div class="gb-time-range-controls__header">
      <div class="gb-time-range-controls__block">
        <span class="gb-time-range-controls__date">{{ formattedStartDate }}</span>
        <span v-if="formattedStartHour" class="gb-time-range-controls__hour">
          {{ formattedStartHour }}
        </span>
      </div>
      <div class="gb-time-range-controls__block gb-time-range-controls__block--end">
        <span class="gb-time-range-controls__date">{{ formattedEndDate }}</span>
        <span v-if="formattedEndHour" class="gb-time-range-controls__hour">
          {{ formattedEndHour }}
        </span>
      </div>
    </div>

    <div class="gb-time-range-controls__row">
      <GBIconButton
        class="gb-time-range-controls__button"
        size="sm"
        :label="t('timeRange.startBack')"
        :title="t('timeRange.startBackShort')"
        :disabled="isFromBackDisabled"
        @click="stepFromBack"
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
        class="gb-time-range-controls__button"
        size="sm"
        :label="t('timeRange.startForward')"
        :title="t('timeRange.startForwardShort')"
        :disabled="isFromForwardDisabled"
        @click="stepFromForward"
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

      <!--
        Slider de doble manejador implementado con dos <input type="range">
        superpuestos (técnica CSS estándar, sin dependencias): el track de
        cada input es transparente y solo su thumb es interactivo, así que
        cada manejador se puede arrastrar de forma independiente aunque
        compartan el mismo espacio.
      -->
      <div class="gb-time-range-controls__slider-track" :style="rangeStyle">
        <div class="gb-time-range-controls__slider-fill" />
        <input
          type="range"
          class="gb-time-range-controls__slider"
          min="0"
          :max="maxIndex"
          step="1"
          :value="startIndex"
          :aria-label="t('timeRange.start')"
          :aria-valuetext="`${formattedStartDate} ${formattedStartHour}`.trim()"
          @input="handleStartInput"
        />
        <input
          type="range"
          class="gb-time-range-controls__slider"
          min="0"
          :max="maxIndex"
          step="1"
          :value="endIndex"
          :aria-label="t('timeRange.end')"
          :aria-valuetext="`${formattedEndDate} ${formattedEndHour}`.trim()"
          @input="handleEndInput"
        />
      </div>

      <GBIconButton
        class="gb-time-range-controls__button"
        size="sm"
        :label="t('timeRange.endBack')"
        :title="t('timeRange.endBackShort')"
        :disabled="isToBackDisabled"
        @click="stepToBack"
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
        class="gb-time-range-controls__button"
        size="sm"
        :label="t('timeRange.endForward')"
        :title="t('timeRange.endForwardShort')"
        :disabled="isToForwardDisabled"
        @click="stepToForward"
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
    </div>

    <div class="gb-time-range-controls__range">
      <span>{{ startLabel }}</span>
      <span>{{ endLabel }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import GBIconButton from '@/forms/components/GBIconButton.vue'
import { useResolvedTheme } from '@/core/composables/useTheme'
import type { TimeRangeEmits, TimeRangeProps } from '@/map/types/TimeRangeProps'
import type { DateFormat } from '@/core/utils/format'

/**
 * Control de selección de un **rango** de tiempo dentro de una línea
 * temporal: dos manejadores (inicio/fin) sobre un slider doble y botones de
 * ajuste fino ±1 paso para cada extremo.
 *
 * Es un componente **controlado** y agnóstico de cualquier fuente de datos o
 * store: recibe la línea de tiempo ya calculada y `currentRange` se usa con
 * `v-model` — el proyecto consumidor decide qué hacer con el rango
 * resultante (p. ej. actualizar los parámetros `from`/`to` de una capa
 * temporal en su propio store). El propio widget no sabe nada de capas ni de
 * mapas, y no tiene reproducción automática (a diferencia de `GBMapTimeControls`).
 *
 * Hermano de `GBMapTimeControls` (que selecciona un único instante en vez de
 * un rango): comparte el mismo lenguaje visual y la misma filosofía de props.
 *
 * @example
 * ```vue
 * <GBMapTimeRangeControls
 *   :timeline="timeline"
 *   v-model:current-range="range"
 *   accent-color="#f97316"
 *   track-color="#334155"
 *   :date-format="{ pattern: 'EEE d MMM' }"
 *   @range-changed="({ start, end }) => setLayerRange(start, end)"
 * />
 * ```
 */
const props = withDefaults(defineProps<TimeRangeProps>(), {
  position: 'bottom',
  theme: undefined,
  accentColor: undefined,
  trackColor: undefined,
  dateFormat: 'dateMedium',
  timeFormat: 'time',
  limitsFormat: 'datetimeShort',
  width: undefined,
})

const emit = defineEmits<TimeRangeEmits>()

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)

/** Textos y formatos en el idioma de `provideLocale` (español por defecto). */
const { t, formatDate } = useLocale()

const startIndex = computed(() => props.currentRange[0])
const endIndex = computed(() => props.currentRange[1])
const maxIndex = computed(() => Math.max(props.timeline.length - 1, 0))

const startTime = computed<Date | undefined>(() => props.timeline[startIndex.value])
const endTime = computed<Date | undefined>(() => props.timeline[endIndex.value])

const formattedStartDate = computed(() => formatInstant(startTime.value, props.dateFormat))
const formattedStartHour = computed(() => formatInstant(startTime.value, props.timeFormat))
const formattedEndDate = computed(() => formatInstant(endTime.value, props.dateFormat))
const formattedEndHour = computed(() => formatInstant(endTime.value, props.timeFormat))

const startLabel = computed(() => formatInstant(props.timeline[0], props.limitsFormat))
const endLabel = computed(() => formatInstant(props.timeline.at(-1), props.limitsFormat))

const isFromBackDisabled = computed(() => props.timeline.length === 0 || startIndex.value <= 0)
const isFromForwardDisabled = computed(
  () => props.timeline.length === 0 || startIndex.value >= endIndex.value,
)
const isToBackDisabled = computed(
  () => props.timeline.length === 0 || endIndex.value <= startIndex.value,
)
const isToForwardDisabled = computed(
  () => props.timeline.length === 0 || endIndex.value >= maxIndex.value,
)

/** Colores propios de este widget: `accentColor` (rango y manejadores) y `trackColor` (barra de fondo). */
const colorStyle = computed(() => ({
  ...(props.accentColor && { '--gb-color-primary': props.accentColor }),
  ...(props.trackColor && { '--gb-time-range-track': props.trackColor }),
}))

/** Ancho explícito (sobreescribe el responsive por defecto de `position`) cuando se pasa `width`. */
const widthStyle = computed(() => {
  if (props.width === undefined || props.width === '') return undefined
  return { width: typeof props.width === 'number' ? `${props.width}px` : props.width }
})

/** Extremos del rango, de 0 a 1: el CSS los pasa a la posición del centro de cada manejador. */
const rangeStyle = computed(() => {
  const max = maxIndex.value
  return {
    '--gb-time-range-start': max > 0 ? startIndex.value / max : 0,
    '--gb-time-range-end': max > 0 ? endIndex.value / max : 1,
  }
})

watch(
  () => [startTime.value?.getTime(), endTime.value?.getTime()],
  () => {
    if (startTime.value && endTime.value) {
      emit('range-changed', { start: startTime.value, end: endTime.value })
    }
  },
)

function formatInstant(time: Date | undefined, format: DateFormat | false): string {
  return time && format ? formatDate(time, format) : ''
}

function setRange(next: [number, number]): void {
  emit('update:currentRange', next)
}

function stepFromBack(): void {
  if (!isFromBackDisabled.value) setRange([startIndex.value - 1, endIndex.value])
}
function stepFromForward(): void {
  if (!isFromForwardDisabled.value) setRange([startIndex.value + 1, endIndex.value])
}
function stepToBack(): void {
  if (!isToBackDisabled.value) setRange([startIndex.value, endIndex.value - 1])
}
function stepToForward(): void {
  if (!isToForwardDisabled.value) setRange([startIndex.value, endIndex.value + 1])
}

function handleStartInput(event: Event): void {
  const value = Number((event.target as HTMLInputElement).value)
  setRange([Math.min(value, endIndex.value), endIndex.value])
}
function handleEndInput(event: Event): void {
  const value = Number((event.target as HTMLInputElement).value)
  setRange([startIndex.value, Math.max(value, startIndex.value)])
}
</script>

<style scoped lang="scss">
.gb-time-range-controls {
  /* Medidas del slider: las del nativo que usa GBMapTimeControls, para que los
     dos controles se vean iguales. */
  --gb-time-range-thumb: 16px;
  --gb-time-range-bar: 8px;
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

  &--bottom {
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
  }

  &--top {
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
  }

  &--left {
    left: 20px;
    top: 50%;
    transform: translateY(-50%);
    width: min(480px, 90%);
  }

  &--right {
    right: 20px;
    top: 50%;
    transform: translateY(-50%);
    width: min(480px, 90%);
  }

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &__header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: calc(var(--gb-spacing-unit, 4px) * 3);
    margin-bottom: calc(var(--gb-spacing-unit, 4px) * 2);
  }

  &__block {
    display: flex;
    align-items: baseline;
    gap: calc(var(--gb-spacing-unit, 4px) * 2);
    min-width: 0;

    &--end {
      flex-direction: row-reverse;
    }
  }

  &__date {
    font-size: 1.05rem;
    font-weight: 600;
    white-space: nowrap;
  }

  &__hour {
    font-size: 0.85rem;
    opacity: 0.75;
    white-space: nowrap;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: calc(var(--gb-spacing-unit, 4px) * 1.5);

    /* GBIconButton (ghost, sm): color y deshabilitado de la primitiva; ancho,
   hover y foco como antes de usarla, para no cambiar el aspecto del control. */
    & .gb-time-range-controls__button {
      width: auto;
      min-width: 28px;
      padding: 0 calc(var(--gb-spacing-unit, 4px) * 2);
    }

    & .gb-time-range-controls__button:not(:disabled):hover {
      background-color: var(--gb-color-surface-muted, #f1f5f9);
    }

    /* El anillo de foco de los widgets del mapa (pegado al botón), no el separado de GBButton. */
    & .gb-time-range-controls__button:focus-visible {
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }

  &__slider-track {
    position: relative;
    flex: 1;
    height: var(--gb-time-range-thumb);
    margin: 0 calc(var(--gb-spacing-unit, 4px) * 2);

    /* La barra de fondo, entera. */
    &::before {
      content: '';
      position: absolute;
      inset: calc((var(--gb-time-range-thumb) - var(--gb-time-range-bar)) / 2) 0;
      border-radius: var(--gb-radius-full, 9999px);
      background-color: var(--gb-time-range-track, var(--gb-color-border));
    }
  }

  /* De centro a centro de los manejadores: el nativo no recorre el ancho
     entero, sino el ancho menos su propio diámetro. */
  &__slider-fill {
    --gb-time-range-travel: calc(100% - var(--gb-time-range-thumb));
    position: absolute;
    inset-block: calc((var(--gb-time-range-thumb) - var(--gb-time-range-bar)) / 2);
    left: calc(
      var(--gb-time-range-thumb) / 2 + var(--gb-time-range-travel) * var(--gb-time-range-start)
    );
    width: calc(
      var(--gb-time-range-travel) * (var(--gb-time-range-end) - var(--gb-time-range-start))
    );
    background-color: var(--gb-color-primary, #2563eb);
    pointer-events: none;
  }

  &__slider {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    appearance: none;
    background: transparent;
    pointer-events: none;

    /* Tan alto como el manejador: así queda centrado sin márgenes a ojo. */
    &::-webkit-slider-runnable-track {
      height: var(--gb-time-range-thumb);
      background: transparent;
    }

    &::-moz-range-track {
      background: transparent;
      border: none;
    }

    &::-webkit-slider-thumb {
      appearance: none;
      pointer-events: auto;
      width: var(--gb-time-range-thumb);
      height: var(--gb-time-range-thumb);
      border: none;
      border-radius: 50%;
      background-color: var(--gb-color-primary, #2563eb);
      cursor: pointer;
    }

    &::-moz-range-thumb {
      pointer-events: auto;
      width: var(--gb-time-range-thumb);
      height: var(--gb-time-range-thumb);
      border: none;
      border-radius: 50%;
      background-color: var(--gb-color-primary, #2563eb);
      cursor: pointer;
    }

    /* El foco, en el manejador: los dos sliders ocupan el mismo sitio y un
       contorno alrededor no diría cuál es. */
    &:focus-visible {
      outline: none;
    }

    &:focus-visible::-webkit-slider-thumb {
      box-shadow: var(--gb-focus-ring, 0 0 0 2px light-dark(#2563eb, #60a5fa));
    }

    &:focus-visible::-moz-range-thumb {
      box-shadow: var(--gb-focus-ring, 0 0 0 2px light-dark(#2563eb, #60a5fa));
    }
  }

  &__range {
    display: flex;
    justify-content: space-between;
    margin-top: calc(var(--gb-spacing-unit, 4px) * 1.5);
    font-size: 0.7rem;
    opacity: 0.65;
  }
}
</style>
