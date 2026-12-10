<template>
  <div class="st-glow">
    <div class="st-glow__head">
      <label class="st-glow__label" :for="props.id">{{ props.label }}</label>
      <select :id="props.id" class="st-glow__select" :value="mode" @change="handleModeChange">
        <option :value="UNSET">{{ props.unsetLabel ?? 'Por defecto' }}</option>
        <option :value="NONE">Sin brillo</option>
        <option :value="OWN">Del color del elemento</option>
        <option :value="COLOR">De un color</option>
      </select>
    </div>
    <StyleColorInput
      v-if="mode === COLOR"
      :label="`${props.label}: color`"
      :value="props.value"
      @change="handleColorChange"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import StyleColorInput from './StyleColorInput.vue'

/**
 * Brillo de un estado (`states.*.glow`): el de la librería, ninguno
 * (`false`), del color del elemento (`true`) o de un color. Es controlado:
 * emite el valor nuevo, o `undefined` para volver al de la librería.
 *
 * @example
 * <StyleGlowInput id="st-glow" label="Brillo" :value="glow" @change="set" />
 */

const UNSET = ''
const NONE = 'none'
const OWN = 'own'
const COLOR = 'color'
/** Color con que empieza el brillo al elegir "De un color". */
const INITIAL_COLOR = 'var(--gb-color-primary)'

const props = defineProps<{
  /** Id del selector, para su `<label>`. */
  id: string
  /** Texto de la etiqueta. */
  label: string
  /** Brillo actual: `true`, `false`, un color o `undefined`. */
  value: unknown
  /** Texto de la opción sin valor, que dice cuál es el de la librería. */
  unsetLabel?: string
}>()
const emit = defineEmits<{ change: [value: boolean | string | undefined] }>()

const mode = computed(() => {
  if (props.value === true) return OWN
  if (props.value === false) return NONE
  return typeof props.value === 'string' ? COLOR : UNSET
})

function handleModeChange(event: Event): void {
  const next = (event.target as HTMLSelectElement).value
  if (next === OWN) return emit('change', true)
  if (next === NONE) return emit('change', false)
  emit('change', next === COLOR ? INITIAL_COLOR : undefined)
}

function handleColorChange(color: string | undefined): void {
  if (color !== undefined) emit('change', color)
}
</script>

<style scoped lang="scss">
.st-glow {
  display: grid;
  gap: 6px;
  min-width: 0;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  &__label {
    color: var(--pg-text-muted);
  }

  &__select {
    min-width: 0;
    padding: 4px 6px;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background-color: var(--pg-surface);
    color: var(--pg-text);
  }
}
</style>
