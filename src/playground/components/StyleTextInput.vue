<template>
  <div class="st-text">
    <label class="st-text__label" :for="props.id">{{ props.label }}</label>
    <div class="st-text__row">
      <input
        :id="props.id"
        ref="textInput"
        type="text"
        class="st-text__input"
        :value="typeof props.value === 'string' ? props.value : ''"
        spellcheck="false"
        @input="emitText(($event.target as HTMLInputElement).value)"
      />
      <select
        v-if="props.properties.length > 0"
        class="st-text__insert"
        :aria-label="tx(TEXT.insertOf, { label: props.label })"
        @change="handleInsert"
      >
        <option value="" selected>{{ tx(TEXT.insert) }}</option>
        <option v-for="property in props.properties" :key="property.name" :value="property.name">
          {{ property.name }}
        </option>
      </select>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue'
import type { LocalizedText, StylePropertySummary } from '../types'
import { usePlaygroundText } from '../utils/text'

/**
 * Texto de una etiqueta con las propiedades del elemento entre llaves
 * (`'{name} · {flow} m³/s'`) y un selector que inserta `{propiedad}` donde
 * está el cursor. Es controlado: emite el texto nuevo, o `undefined` si se
 * queda vacío (sin texto no hay etiqueta).
 *
 * @example
 * <StyleTextInput id="st-text" label="Texto" :value="text" :properties="properties" @change="set" />
 */

const TEXT = {
  insert: { es: 'Insertar propiedad…', en: 'Insert property…' },
  insertOf: { es: '{label}: insertar propiedad', en: '{label}: insert property' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  /** Id del campo, para su `<label>`. */
  id: string
  /** Texto de la etiqueta del campo. */
  label: string
  /** Texto actual. */
  value: unknown
  /** Propiedades de los datos de prueba que se pueden insertar. */
  properties: StylePropertySummary[]
}>()
const emit = defineEmits<{ change: [value: string | undefined] }>()

const { tx } = usePlaygroundText()

const textInput = useTemplateRef('textInput')

function emitText(text: string): void {
  emit('change', text === '' ? undefined : text)
}

async function handleInsert(event: Event): Promise<void> {
  const select = event.target as HTMLSelectElement
  const name = select.value
  // El selector es una acción, no un valor: vuelve siempre a "Insertar propiedad…".
  select.value = ''
  const input = textInput.value
  if (!name || !input) return
  const token = `{${name}}`
  const start = input.selectionStart ?? input.value.length
  const end = input.selectionEnd ?? start
  emitText(input.value.slice(0, start) + token + input.value.slice(end))
  // Tras el cambio, el cursor queda detrás de lo insertado para seguir escribiendo.
  await nextTick()
  input.focus()
  input.setSelectionRange(start + token.length, start + token.length)
}
</script>

<style scoped lang="scss">
.st-text {
  display: grid;
  gap: 6px;
  min-width: 0;

  &__label {
    color: var(--pg-text-muted);
  }

  &__row {
    display: flex;
    gap: 6px;
    min-width: 0;
  }

  &__input,
  &__insert {
    min-width: 0;
    padding: 4px 6px;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background-color: var(--pg-surface);
    color: var(--pg-text);
  }

  &__input {
    flex: 1;
  }

  &__insert {
    flex: none;
    max-width: 9rem;
  }
}
</style>
