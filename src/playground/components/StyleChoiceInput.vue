<template>
  <select
    :id="props.id"
    class="st-choice"
    :value="props.value ?? UNSET"
    :aria-label="props.id ? undefined : props.label"
    @change="handleChange"
  >
    <option v-if="props.unsetLabel" :value="UNSET">{{ props.unsetLabel }}</option>
    <option v-for="option in props.options" :key="option.value" :value="option.value">
      {{ tx(option.label) }}
    </option>
    <option v-if="otherLabel" :value="props.value">{{ otherLabel }}</option>
  </select>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { LocalizedText, StyleControlOption } from '../types'
import { usePlaygroundText } from '../utils/text'

/**
 * Selector de una opción de estilo de una lista cerrada (extremos de línea,
 * tipo de trama, icono...). Un valor que no está en la lista (un icono por
 * nombre, un trazado propio) se conserva como una opción más. Es controlado:
 * emite la opción elegida, o `undefined` al elegir la opción sin valor.
 *
 * @example
 * <StyleChoiceInput id="st-cap" label="Extremos" :options="caps" :value="cap" @change="set" />
 */

const UNSET = ''
/** Textos más largos que esto son trazados SVG: no se enseñan enteros. */
const MAX_OTHER_LABEL = 40
const TEXT = {
  ownPath: { es: 'Trazado propio', en: 'Custom path' },
  other: { es: 'Otro: {value}', en: 'Other: {value}' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  /** Id del selector, para una `<label>` externa. Sin él, `label` va en `aria-label`. */
  id?: string
  /** Nombre accesible del control. */
  label: string
  /** Opciones de la lista. */
  options: StyleControlOption<string>[]
  /** Opción actual o `undefined`. */
  value: unknown
  /** Texto de la opción sin valor; sin él no se ofrece. */
  unsetLabel?: string
}>()
const emit = defineEmits<{ change: [value: string | undefined] }>()

const { tx } = usePlaygroundText()

// Un valor de fuera de la lista: un nombre se enseña tal cual; un trazado, no.
const otherLabel = computed(() => {
  const { value, options } = props
  if (typeof value !== 'string' || value === UNSET) return null
  if (options.some((option) => option.value === value)) return null
  return value.length > MAX_OTHER_LABEL ? tx(TEXT.ownPath) : tx(TEXT.other, { value })
})

function handleChange(event: Event): void {
  const next = (event.target as HTMLSelectElement).value
  emit('change', next === UNSET ? undefined : next)
}
</script>

<style scoped lang="scss">
.st-choice {
  flex: 1;
  min-width: 0;
  padding: 4px 6px;
  border: 1px solid var(--pg-border);
  border-radius: 6px;
  background-color: var(--pg-surface);
  color: var(--pg-text);
}
</style>
