<template>
  <div
    class="gb-slider"
    :class="[theme && `gb-slider--${theme}`, { 'gb-slider--disabled': props.disabled }]"
  >
    <div class="gb-slider__header">
      <label
        :for="id"
        class="gb-slider__label"
        :class="{ 'gb-slider__label--hidden': props.hideLabel }"
      >
        {{ props.label }}
      </label>
      <!-- Ya lo anuncia aria-valuetext: a la vista, nada más. -->
      <output v-if="props.showValue" class="gb-slider__value" :for="id" aria-hidden="true">
        {{ valueText }}
      </output>
    </div>
    <input
      :id="id"
      class="gb-slider__input"
      type="range"
      :style="{ '--gb-slider-fill': fill }"
      :value="props.modelValue"
      :min="props.min"
      :max="props.max"
      :step="props.step"
      :disabled="props.disabled"
      :tabindex="props.focusable ? undefined : -1"
      :aria-valuetext="valueText"
      :aria-describedby="describedByOf(id, props.hint, undefined)"
      @input="emit('update:modelValue', read($event))"
      @change="emit('change', read($event))"
    />
    <FieldMessages :id="id" :hint="props.hint" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useFieldId } from '@/core/composables/useFieldId'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import type { SliderEmits, SliderProps } from '@/forms/types/SliderProps'
import { describedByOf } from '@/forms/utils/field'
import FieldMessages from './FieldMessages.vue'

/**
 * Slider: un `<input type="range">` nativo con estilo propio. Al ser nativo,
 * los lectores de pantalla lo anuncian como control deslizante y responde a
 * las flechas, Re Pág / Av Pág e Inicio / Fin sin código extra.
 *
 * Controlado: emite `update:modelValue` en cada movimiento y `change` al soltar.
 *
 * @example
 * ```vue
 * <GBSlider v-model="opacidad" label="Opacidad" :step="5" :format="(v) => `${v} %`" />
 * ```
 */
const props = withDefaults(defineProps<SliderProps>(), {
  min: 0,
  max: 100,
  step: 1,
  hideLabel: false,
  showValue: true,
  format: undefined,
  hint: undefined,
  focusable: true,
  id: undefined,
  theme: undefined,
})

const emit = defineEmits<SliderEmits>()
const theme = useResolvedTheme(() => props.theme, null)
const id = useFieldId(() => props.id)
const { formatNumber } = useLocale()

const valueText = computed(() => props.format?.(props.modelValue) ?? formatNumber(props.modelValue))

/** Parte del carril ya recorrida, en %, para pintarla con el color principal. */
const fill = computed(() => {
  const span = props.max - props.min
  const ratio = span > 0 ? (props.modelValue - props.min) / span : 0
  return `${Math.min(100, Math.max(0, ratio * 100))}%`
})

function read(event: Event): number {
  return Number((event.target as HTMLInputElement).value)
}
</script>

<style scoped lang="scss">
.gb-slider {
  --gb-slider-thumb: 16px;
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-1, 4px);
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-sm, 0.875rem);
  color: var(--gb-color-text, light-dark(#0f172a, #f1f5f9));

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &--disabled {
    opacity: 0.5;
  }

  /* Vacía si la etiqueta está oculta y no se muestra el valor: no ocupa sitio. */
  &__header:not(:has(.gb-slider__value, .gb-slider__label:not(.gb-slider__label--hidden))) {
    height: 0;
  }

  &__header {
    display: flex;
    position: relative;
    gap: var(--gb-space-2, 8px);
    align-items: baseline;
    justify-content: space-between;
  }

  &__label {
    font-weight: var(--gb-font-weight-medium, 500);

    /* Oculta a la vista pero no a los lectores de pantalla. */
    &--hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  &__value {
    margin-left: auto;
    color: var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
    font-size: var(--gb-font-size-xs, 0.75rem);
    font-variant-numeric: tabular-nums;
  }

  &__input {
    width: 100%;
    height: var(--gb-slider-thumb);
    margin: 0;
    background: transparent;
    cursor: pointer;
    appearance: none;

    &:disabled {
      cursor: not-allowed;
    }

    /* El carril, con la parte recorrida en el color principal (Chromium/WebKit y Firefox). */
    &::-webkit-slider-runnable-track {
      height: 4px;
      border-radius: var(--gb-radius-full, 9999px);
      background: linear-gradient(
        to right,
        var(--gb-color-primary, light-dark(#2563eb, #60a5fa)) var(--gb-slider-fill),
        var(--gb-color-border, light-dark(#cbd5e1, #475569)) var(--gb-slider-fill)
      );
    }

    &::-moz-range-track {
      height: 4px;
      border-radius: var(--gb-radius-full, 9999px);
      background: var(--gb-color-border, light-dark(#cbd5e1, #475569));
    }

    &::-moz-range-progress {
      height: 4px;
      border-radius: var(--gb-radius-full, 9999px);
      background: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
    }

    &::-webkit-slider-thumb {
      width: var(--gb-slider-thumb);
      height: var(--gb-slider-thumb);
      margin-top: calc((4px - var(--gb-slider-thumb)) / 2);
      border: 2px solid var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
      border-radius: 50%;
      background: var(--gb-color-surface, light-dark(#ffffff, #1e293b));
      appearance: none;
    }

    &::-moz-range-thumb {
      box-sizing: border-box;
      width: var(--gb-slider-thumb);
      height: var(--gb-slider-thumb);
      border: 2px solid var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
      border-radius: 50%;
      background: var(--gb-color-surface, light-dark(#ffffff, #1e293b));
    }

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
}
</style>
