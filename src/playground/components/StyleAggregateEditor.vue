<template>
  <div class="st-stops">
    <p class="st-aggregate__hint">{{ tx(TEXT.hint) }}</p>
    <ul v-if="entries.length > 0" class="st-stops__list">
      <li v-for="[name, [operation, source]] in entries" :key="name" class="st-stops__row">
        <input
          type="text"
          class="st-stops__key st-aggregate__name"
          :value="name"
          spellcheck="false"
          :aria-label="tx(TEXT.nameOf, { name })"
          @change="handleRename(name, $event)"
        />
        <select
          class="st-aggregate__select"
          :value="operation"
          :aria-label="tx(TEXT.operationOf, { name })"
          @change="handleEntryChange(name, [selectValue($event) as AggregateOperation, source])"
        >
          <option v-for="option in OPERATIONS" :key="option.value" :value="option.value">
            {{ tx(option.label) }}
          </option>
        </select>
        <select
          class="st-aggregate__select"
          :value="source"
          :aria-label="tx(TEXT.propertyOf, { name })"
          @change="handleEntryChange(name, [operation, selectValue($event)])"
        >
          <option v-if="!numericNames.includes(source)" :value="source" disabled>
            {{ tx(TEXT.notInData, { property: source }) }}
          </option>
          <option v-for="property in numericNames" :key="property" :value="property">
            {{ property }}
          </option>
        </select>
        <button
          type="button"
          class="st-stops__button"
          :aria-label="tx(TEXT.remove, { name })"
          @click="handleRemove(name)"
        >
          ×
        </button>
      </li>
    </ul>
    <button
      type="button"
      class="st-stops__button st-stops__add"
      :disabled="numericNames.length === 0"
      @click="handleAdd"
    >
      {{ tx(TEXT.add) }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { LocalizedText, StylePropertySummary } from '../types'
import {
  aggregateEntries,
  nextAggregateName,
  type AggregateEntry,
} from '../utils/styleDataControls'
import { usePlaygroundText } from '../utils/text'

/**
 * Resúmenes de los grupos de puntos (`cluster.aggregate`): cada uno con su
 * nombre, su operación (suma, máximo o mínimo) y la propiedad numérica que
 * resume. Es controlado: emite los resúmenes nuevos, o `undefined` si no
 * queda ninguno.
 *
 * @example
 * <StyleAggregateEditor :value="cluster.aggregate" :properties="properties" @change="set" />
 */

type AggregateOperation = AggregateEntry[0]

const OPERATIONS: { label: LocalizedText; value: AggregateOperation }[] = [
  { label: { es: 'Máximo', en: 'Maximum' }, value: 'max' },
  { label: { es: 'Mínimo', en: 'Minimum' }, value: 'min' },
  { label: { es: 'Suma', en: 'Sum' }, value: 'sum' },
]
const TEXT = {
  hint: {
    es: 'Cada resumen calcula un valor por grupo; úsalo en el radio o el color del círculo.',
    en: 'Each summary computes one value per cluster; use it in the circle radius or color.',
  },
  nameOf: { es: 'Nombre del resumen {name}', en: 'Name of summary {name}' },
  operationOf: { es: 'Operación del resumen {name}', en: 'Operation of summary {name}' },
  propertyOf: { es: 'Propiedad del resumen {name}', en: 'Property of summary {name}' },
  notInData: { es: '{property} (no está en los datos)', en: '{property} (not in the data)' },
  remove: { es: 'Quitar el resumen {name}', en: 'Remove summary {name}' },
  add: { es: 'Añadir resumen', en: 'Add summary' },
} satisfies Record<string, LocalizedText>
/** Nombres que ya usa la librería en los grupos: un resumen no puede llamarse así. */
const RESERVED_NAMES = new Set(['point_count', 'cluster', 'cluster_id'])

const props = defineProps<{
  /** Resúmenes actuales (`cluster.aggregate`). */
  value: unknown
  /** Propiedades de los puntos: solo se resumen las numéricas. */
  properties: StylePropertySummary[]
}>()
const emit = defineEmits<{ change: [value: Record<string, AggregateEntry> | undefined] }>()

const { tx } = usePlaygroundText()

const entries = computed(() => aggregateEntries(props.value))
const numericNames = computed(() =>
  props.properties.filter((property) => property.isNumeric).map((property) => property.name),
)

function selectValue(event: Event): string {
  return (event.target as HTMLSelectElement).value
}

function emitEntries(next: [string, AggregateEntry][]): void {
  emit('change', next.length > 0 ? Object.fromEntries(next) : undefined)
}

function handleEntryChange(name: string, entry: AggregateEntry): void {
  emitEntries(entries.value.map(([key, current]) => [key, key === name ? entry : current]))
}

function handleRename(name: string, event: Event): void {
  const input = event.target as HTMLInputElement
  const next = input.value.trim()
  const isTaken = entries.value.some(([key]) => key === next)
  // Un nombre vacío, repetido o reservado no se aplica: el campo vuelve al de verdad.
  if (!next || isTaken || RESERVED_NAMES.has(next)) {
    input.value = name
    return
  }
  emitEntries(entries.value.map(([key, entry]) => [key === name ? next : key, entry]))
}

function handleRemove(name: string): void {
  emitEntries(entries.value.filter(([key]) => key !== name))
}

function handleAdd(): void {
  const source = numericNames.value[0]
  if (!source) return
  emitEntries([...entries.value, [nextAggregateName(props.value), ['max', source]]])
}
</script>

<style scoped lang="scss">
@use '../styles/style-controls';

.st-aggregate {
  &__hint {
    margin: 0;
    color: var(--pg-text-muted);
    font-size: 0.75rem;
  }

  &__name {
    width: 6rem;
  }

  &__select {
    flex: 1;
    min-width: 0;
    padding: 4px 6px;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background-color: var(--pg-surface);
    color: var(--pg-text);
  }
}
</style>
