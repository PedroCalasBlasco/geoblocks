<template>
  <div class="st-icon" @keydown.esc.stop="close">
    <div class="st-icon__current">
      <span class="st-icon__preview">
        <GBIcon v-if="typeof props.value === 'string'" :icon="props.value" :size="20" />
      </span>
      <span class="st-icon__name" :title="currentLabel">{{ currentLabel }}</span>
      <button
        :id="props.id"
        ref="toggleButton"
        type="button"
        class="st-icon__button"
        :aria-expanded="isOpen"
        :aria-controls="panelId"
        :aria-label="tx(TEXT.chooseOf, { label: props.label })"
        @click="isOpen ? close() : open()"
      >
        {{ tx(TEXT.choose) }}
      </button>
      <button
        v-if="props.unsetLabel && props.value !== undefined"
        type="button"
        class="st-icon__button"
        :aria-label="`${props.label}: ${props.unsetLabel.toLowerCase()}`"
        :title="props.unsetLabel"
        @click="emit('change', undefined)"
      >
        ×
      </button>
    </div>

    <div v-if="isOpen" :id="panelId" class="st-icon__panel">
      <input
        ref="searchInput"
        v-model="query"
        type="search"
        class="st-icon__search"
        :placeholder="tx(TEXT.searchPlaceholder)"
        :aria-label="tx(TEXT.searchOf, { label: props.label })"
      />
      <p v-if="results === null" class="st-icon__status">{{ tx(TEXT.loading) }}</p>
      <template v-else>
        <ul class="st-icon__grid">
          <li v-for="name in results.shown" :key="name">
            <button
              type="button"
              class="st-icon__option"
              :class="{ 'st-icon__option--active': name === currentName }"
              :title="name"
              :aria-label="name"
              :aria-pressed="name === currentName"
              @click="pick(name)"
            >
              <GBIcon :icon="name" :size="20" />
            </button>
          </li>
        </ul>
        <p class="st-icon__status" aria-live="polite">{{ statusText }}</p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import type { LocalizedText, StyleControlOption } from '../types'
import { mdiIconNames, mdiNameOfPath } from '../utils/icons'
import { usePlaygroundText } from '../utils/text'

/**
 * Buscador de iconos de MDI para un estilo: enseña el icono actual con su
 * nombre y abre un panel con una búsqueda sobre todos los iconos de MDI (con
 * unos sugeridos antes de escribir). Escribe el icono por nombre
 * (`'mdi:water'`), que traduce el resolvedor de `provideIcons`. Es
 * controlado: emite el icono elegido, o `undefined` al quitarlo.
 *
 * @example
 * <StyleIconPicker label="Icono" :value="icon" :suggestions="icons" unset-label="Sin icono" @change="set" />
 */

const PREFIX = 'mdi:'
/** Resultados que se pintan como mucho: el resto se alcanza afinando la búsqueda. */
const MAX_RESULTS = 60
/** Textos más largos que esto son trazados SVG: no se enseñan enteros. */
const MAX_NAME_LENGTH = 40
const TEXT = {
  choose: { es: 'Elegir…', en: 'Choose…' },
  chooseOf: { es: '{label}: elegir icono', en: '{label}: choose icon' },
  searchPlaceholder: { es: 'Buscar en MDI (p. ej. water)', en: 'Search MDI (e.g. water)' },
  searchOf: { es: '{label}: buscar icono', en: '{label}: search icon' },
  loading: { es: 'Cargando iconos…', en: 'Loading icons…' },
  ownPath: { es: 'Trazado propio', en: 'Custom path' },
  suggested: {
    es: 'Sugeridos. Escribe para buscar entre todos los iconos de MDI.',
    en: 'Suggested. Type to search all MDI icons.',
  },
  noMatch: { es: 'Ningún icono con ese nombre.', en: 'No icon with that name.' },
  partial: {
    es: '{total} iconos; se ven {shown}: afina la búsqueda.',
    en: '{total} icons; {shown} shown: refine the search.',
  },
  all: { es: '{total} iconos.', en: '{total} icons.' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  /** Id del botón que abre el panel, para una `<label>` externa. */
  id?: string
  /** Nombre accesible del control. */
  label: string
  /** Icono actual: un nombre (`'mdi:water'`), un trazado SVG o `undefined`. */
  value: unknown
  /** Iconos que se proponen antes de escribir nada. */
  suggestions?: StyleControlOption<string>[]
  /** Texto del botón que quita el icono; sin él no se ofrece. */
  unsetLabel?: string
}>()
const emit = defineEmits<{ change: [value: string | undefined] }>()

const { tx } = usePlaygroundText()

const panelId = useId()

const isOpen = ref(false)
const query = ref('')
const toggleButton = useTemplateRef('toggleButton')
const searchInput = useTemplateRef('searchInput')

// El nombre `mdi:...` del icono actual, también si viene como trazado de MDI.
const currentName = computed(() => {
  const { value } = props
  if (typeof value !== 'string') return undefined
  if (value.includes(':')) return value
  const name = mdiNameOfPath(value)
  return name ? `${PREFIX}${name}` : undefined
})
const currentLabel = computed(() => {
  const { value } = props
  if (typeof value !== 'string') return props.unsetLabel ?? '—'
  if (currentName.value) return currentName.value
  return value.length > MAX_NAME_LENGTH ? tx(TEXT.ownPath) : value
})
const results = computed(() => {
  const names = mdiIconNames.value
  if (!names) return null
  const text = query.value
    .trim()
    .toLowerCase()
    .replace(/^mdi[:-]/, '')
  if (!text) {
    const suggested = (props.suggestions ?? []).map((option) => option.value)
    return { shown: suggested, total: suggested.length, isSuggestion: true }
  }
  const matches = names.filter((name) => name.includes(text)).map((name) => `${PREFIX}${name}`)
  return { shown: matches.slice(0, MAX_RESULTS), total: matches.length, isSuggestion: false }
})
const statusText = computed(() => {
  const found = results.value
  if (!found) return ''
  if (found.isSuggestion) return tx(TEXT.suggested)
  if (found.total === 0) return tx(TEXT.noMatch)
  const hidden = found.total - found.shown.length
  return hidden > 0
    ? tx(TEXT.partial, { total: found.total, shown: found.shown.length })
    : tx(TEXT.all, { total: found.total })
})

async function open(): Promise<void> {
  isOpen.value = true
  await nextTick()
  searchInput.value?.focus()
}

function close(): void {
  if (!isOpen.value) return
  isOpen.value = false
  toggleButton.value?.focus()
}

function pick(name: string): void {
  emit('change', name)
  close()
}
</script>

<style scoped lang="scss">
.st-icon {
  display: grid;
  flex: 1;
  gap: 6px;
  min-width: 0;

  &__current {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  &__preview {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
  }

  &__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__button {
    flex: none;
    padding: 2px 8px;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background: none;
    color: var(--pg-text);
    cursor: pointer;
  }

  &__panel {
    display: grid;
    gap: 6px;
    padding: 8px;
    border: 1px solid var(--pg-border);
    border-radius: 8px;
    background-color: var(--pg-surface);
  }

  &__search {
    padding: 4px 6px;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background-color: var(--pg-surface);
    color: var(--pg-text);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(2rem, 1fr));
    gap: 4px;
    max-height: 12rem;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }

  &__option {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    aspect-ratio: 1;
    border: 1px solid transparent;
    border-radius: 6px;
    background: none;
    color: var(--pg-text);
    cursor: pointer;

    &:hover {
      border-color: var(--pg-border);
    }

    &--active {
      border-color: var(--pg-primary);
      color: var(--pg-primary);
    }
  }

  &__status {
    margin: 0;
    color: var(--pg-text-muted);
    font-size: 0.75rem;
  }
}
</style>
