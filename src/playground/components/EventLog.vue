<template>
  <div class="pg-event-log">
    <p v-if="props.entries.length === 0" class="pg-event-log__empty">
      {{ tx(TEXT.empty) }}
    </p>
    <ul v-else class="pg-event-log__list">
      <li v-for="entry in props.entries" :key="entry.id" class="pg-event-log__item">
        <span class="pg-event-log__time">{{ entry.time }}</span>
        <code class="pg-event-log__name">{{ entry.name }}</code>
        <span v-if="entry.payload !== undefined" class="pg-event-log__payload">
          {{ safeStringify(entry.payload) }}
        </span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import type { LocalizedText } from '../types'
import { usePlaygroundText } from '../utils/text'

export interface LogEntry {
  /** Identificador único y creciente: sirve de `:key` estable aunque se repitan nombre y hora. */
  id: number
  name: string
  payload?: unknown
  time: string
}

const TEXT = {
  empty: {
    es: 'Interactúa con el componente para ver aquí los eventos emitidos.',
    en: 'Interact with the component to see the emitted events here.',
  },
  notSerializable: { es: '[objeto no serializable]', en: '[non-serializable object]' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{ entries: LogEntry[] }>()

const { tx } = usePlaygroundText()

/**
 * Algunos payloads (p. ej. `map-ready`, `layer-loaded` con su `instance`)
 * traen la instancia real del motor de mapas, con referencias circulares
 * que `JSON.stringify` no puede serializar. En vez de romper el render de
 * toda la lista, se muestra un texto de reserva para esos casos.
 */
function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value)
  } catch {
    return tx(TEXT.notSerializable)
  }
}
</script>

<style scoped lang="scss">
.pg-event-log {
  font-size: 0.78rem;

  &__empty {
    margin: 0;
    color: var(--pg-text-muted);
  }

  &__list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 140px;
    overflow-y: auto;
  }

  &__item {
    display: flex;
    gap: 6px;
    align-items: baseline;
    padding: 3px 6px;
    border-radius: 4px;
    background-color: var(--pg-surface-muted);
  }

  &__time {
    color: var(--pg-text-muted);
    font-size: 0.68rem;
  }

  &__name {
    font-weight: 600;
    color: var(--pg-primary);
  }

  &__payload {
    color: var(--pg-text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
