<template>
  <div class="st-color">
    <select
      :id="props.id"
      class="st-color__select"
      :value="mode"
      :aria-label="props.id ? undefined : props.label"
      @change="handleModeChange"
    >
      <option v-if="props.unsetLabel" :value="UNSET">{{ props.unsetLabel }}</option>
      <optgroup v-for="group in THEME_COLOR_GROUPS" :key="tx(group.label)" :label="tx(group.label)">
        <option v-for="option in group.options" :key="option.value" :value="option.value">
          {{ tx(option.label) }}
        </option>
      </optgroup>
      <option v-if="mode === OTHER" :value="OTHER">{{ props.value }}</option>
      <option :value="CUSTOM">{{ tx(TEXT.custom) }}</option>
    </select>
    <input
      v-if="mode === CUSTOM"
      type="color"
      class="st-color__picker"
      :value="hex"
      :aria-label="tx(TEXT.customOf, { label: props.label })"
      @input="emit('change', ($event.target as HTMLInputElement).value)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { LocalizedText } from '../types'
import { THEME_COLOR_GROUPS, isHexColor, isThemeColor } from '../utils/styleControls'
import { usePlaygroundText } from '../utils/text'

/**
 * Selector de un color de estilo: un token del tema (sigue al modo claro u
 * oscuro) o uno libre con `<input type="color">`. Es controlado: emite el
 * color nuevo, o `undefined` al elegir la opción sin valor (si la hay).
 *
 * @example
 * <StyleColorInput id="st-fill" label="Relleno" :value="fill" unset-label="Heredado" @change="set" />
 */

const UNSET = ''
const CUSTOM = 'custom'
// Un color CSS que no es un token de la lista ni un hex (`rgb()`, `red`...):
// se conserva como una opción más en vez de pasar al selector libre.
const OTHER = 'other'
const DEFAULT_PICKER_COLOR = '#2563eb'
const TEXT = {
  custom: { es: 'Personalizado', en: 'Custom' },
  customOf: { es: '{label}: color personalizado', en: '{label}: custom color' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  /** Id del selector, para enlazarlo con una `<label>` externa. Sin él, `label` va en `aria-label`. */
  id?: string
  /** Nombre accesible del control. */
  label: string
  /** Color actual (cualquier color CSS) o `undefined`. */
  value: unknown
  /** Texto de la opción sin valor; sin él no se ofrece. */
  unsetLabel?: string
  /** Color que aplica la librería sin valor, para empezar el selector libre. */
  fallback?: number | string
}>()
const emit = defineEmits<{ change: [value: string | undefined] }>()

const { tx } = usePlaygroundText()

const mode = computed(() => {
  if (props.value === undefined) return UNSET
  if (isThemeColor(props.value)) return props.value
  return isHexColor(props.value) ? CUSTOM : OTHER
})
const hex = computed(() => {
  if (isHexColor(props.value)) return props.value
  return isHexColor(props.fallback) ? props.fallback : DEFAULT_PICKER_COLOR
})

function handleModeChange(event: Event): void {
  const next = (event.target as HTMLSelectElement).value
  if (next === UNSET) return emit('change', undefined)
  if (next === OTHER) return
  // Al pasar a libre se parte del color que muestra el selector.
  emit('change', next === CUSTOM ? hex.value : next)
}
</script>

<style scoped lang="scss">
.st-color {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;

  &__select {
    flex: 1;
    min-width: 0;
    padding: 4px 6px;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background-color: var(--pg-surface);
    color: var(--pg-text);
  }

  &__picker {
    flex: none;
    width: 2rem;
    height: 1.6rem;
    padding: 0;
    border: 1px solid var(--pg-border);
    border-radius: 4px;
    background: none;
  }
}
</style>
