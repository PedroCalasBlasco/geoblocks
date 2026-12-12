<template>
  <div
    class="gb-button-toggle"
    :class="[
      `gb-button-toggle--${props.position}`,
      `gb-button-toggle--${props.size}`,
      `gb-button-toggle--${resolvedTheme}`,
    ]"
    :style="offsetStyle"
    role="group"
  >
    <button
      v-for="option in props.options"
      :key="option.value"
      type="button"
      class="gb-button-toggle__btn"
      :class="{ 'gb-button-toggle__btn--active': option.value === activeValue }"
      :style="
        option.value === activeValue
          ? { backgroundColor: props.accentColor, color: '#ffffff' }
          : undefined
      "
      :disabled="option.disabled"
      :aria-pressed="option.value === activeValue"
      @click="select(option)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useResolvedTheme } from '@/core/composables/useTheme'
import type {
  ButtonToggleEmits,
  ButtonToggleOption,
  ButtonToggleProps,
} from '@/map/types/ButtonToggleProps'

/**
 * Grupo de botones de selección única (el equivalente de este paquete a un
 * `v-btn-toggle` de Vuetify, sin depender de Vuetify: esta librería no exige
 * ningún framework de UI a quien la consume, igual que el resto de widgets).
 * Genérico: `options` son los botones a mostrar, tú decides cuántos y con
 * qué `value`/`label`.
 *
 * Es un componente **controlado**: `modelValue` se usa con `v-model`, y el
 * widget solo emite qué `value` se ha elegido — no gestiona ningún store por
 * su cuenta. Selección obligatoria: siempre hay un botón activo (si
 * `modelValue` no coincide con ninguna opción, se muestra la primera).
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapButtonToggle
 *     :options="[
 *       { value: 'lluvia', label: 'Lluvia' },
 *       { value: 'viento', label: 'Viento' },
 *       { value: 'temperatura', label: 'Temperatura' },
 *     ]"
 *     v-model="variable"
 *   />
 * </GBMap>
 * ```
 */
const props = withDefaults(defineProps<ButtonToggleProps>(), {
  modelValue: undefined,
  accentColor: '#2563eb',
  size: 'md',
  position: 'top-left',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<ButtonToggleEmits>()

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)

/** El `value` activo real: el que coincide con `modelValue`, o el primero si no coincide con ninguno (selección obligatoria). */
const activeValue = computed(() => {
  const match = props.options.find((option) => option.value === props.modelValue)
  return (match ?? props.options[0])?.value
})

const offsetStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  return { [vertical]: resolved, [horizontal]: resolved }
})

function select(option: ButtonToggleOption): void {
  if (option.disabled || option.value === activeValue.value) return
  emit('update:modelValue', option.value)
}
</script>

<style scoped lang="scss">
.gb-button-toggle {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-button-toggle-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  --gb-button-toggle-padding: 6px 14px;
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);
  display: inline-flex;
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: 0.78rem;
  border: 1px solid var(--gb-color-border);
  border-radius: var(--gb-radius, 10px);
  overflow: hidden;
  box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));

  &--sm {
    --gb-button-toggle-padding: 4px 10px;
    font-size: 0.7rem;
  }

  &--lg {
    --gb-button-toggle-padding: 10px 18px;
    font-size: var(--gb-font-size-sm, 0.875rem);
  }

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &__btn {
    padding: var(--gb-button-toggle-padding);
    border: none;
    border-left: 1px solid var(--gb-color-border);
    background-color: var(--gb-button-toggle-bg);
    color: var(--gb-color-text);
    font: inherit;
    font-weight: 500;
    white-space: nowrap;
    backdrop-filter: blur(10px);
    cursor: pointer;

    &:first-child {
      border-left: none;
    }

    &:disabled {
      opacity: 0.5;
      cursor: default;
    }

    &:focus-visible {
      outline: none;
      box-shadow: inset var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }

    &--active {
      font-weight: 600;
    }
  }
}
</style>
