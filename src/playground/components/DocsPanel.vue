<template>
  <div class="pg-docs">
    <span v-if="props.entry.layerKind" class="pg-docs__kind-badge">
      {{ tx(props.entry.layerKind === 'vector' ? TEXT.vector : TEXT.raster) }}
    </span>

    <p class="pg-docs__description">{{ tx(props.entry.description) }}</p>

    <p v-if="props.entry.notes" class="pg-docs__note">ℹ️ {{ tx(props.entry.notes) }}</p>

    <h3 class="pg-docs__heading">Props</h3>
    <table v-if="componentProps.length" class="pg-docs__table">
      <thead>
        <tr>
          <th>Prop</th>
          <th>{{ tx(TEXT.typeValues) }}</th>
          <th>Default</th>
          <th>{{ tx(TEXT.description) }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="field in componentProps" :key="field.key">
          <td>
            <code>{{ field.key }}</code>
          </td>
          <td>
            <code class="pg-docs__type">
              <template v-for="(part, index) in typeParts(field)" :key="part">
                <template v-if="index > 0"> | </template>
                <span class="pg-docs__type-part">{{ part }}</span>
              </template>
            </code>
          </td>
          <td>
            <code>{{ defaultOf(field) }}</code>
          </td>
          <td>{{ field.description ? tx(field.description) : '' }}</td>
        </tr>
      </tbody>
    </table>
    <p v-else class="pg-docs__empty">{{ tx(TEXT.noProps) }}</p>

    <template v-if="props.entry.types?.length">
      <h3 class="pg-docs__heading">{{ tx(TEXT.types) }}</h3>
      <section v-for="type in props.entry.types" :key="type.name" class="pg-docs__type-doc">
        <h4 class="pg-docs__type-name">
          <code>{{ type.name }}</code>
        </h4>
        <p class="pg-docs__type-description">{{ tx(type.description) }}</p>
        <table class="pg-docs__table">
          <thead>
            <tr>
              <th>{{ tx(type.union ? TEXT.shape : TEXT.field) }}</th>
              <th>{{ tx(TEXT.type) }}</th>
              <th v-if="!type.union">Default</th>
              <th>{{ tx(TEXT.description) }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="field in type.fields" :key="field.key">
              <td>
                <code>{{ field.key }}{{ type.union || field.required ? '' : '?' }}</code>
              </td>
              <td>
                <code>{{ field.type }}</code>
              </td>
              <td v-if="!type.union">
                <code>{{ field.default ?? '—' }}</code>
              </td>
              <td>{{ tx(field.description) }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>

    <template v-if="props.entry.layerOptionsSchema">
      <h3 class="pg-docs__heading">{{ tx(TEXT.layerOptions) }} (<code>options</code>)</h3>
      <table class="pg-docs__table">
        <thead>
          <tr>
            <th>{{ tx(TEXT.field) }}</th>
            <th>{{ tx(TEXT.type) }}</th>
            <th>{{ tx(TEXT.description) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="field in props.entry.layerOptionsSchema" :key="field.key">
            <td>
              <code>{{ field.key }}{{ field.required ? '' : '?' }}</code>
            </td>
            <td>
              <code>{{ field.type }}</code>
            </td>
            <td>{{ tx(field.description) }}</td>
          </tr>
        </tbody>
      </table>
    </template>

    <template v-if="props.entry.layerCapabilities">
      <h3 class="pg-docs__heading">{{ tx(TEXT.capabilities) }}</h3>
      <ul class="pg-docs__capabilities">
        <li v-for="[key, value] in Object.entries(props.entry.layerCapabilities)" :key="key">
          <code>{{ key }}</code
          >: {{ capabilityValue(value) }}
        </li>
      </ul>
    </template>

    <h3 class="pg-docs__heading">{{ tx(TEXT.events) }}</h3>
    <table v-if="props.entry.events.length" class="pg-docs__table">
      <thead>
        <tr>
          <th>{{ tx(TEXT.event) }}</th>
          <th>Payload</th>
          <th>{{ tx(TEXT.description) }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="event in props.entry.events" :key="event.name">
          <td>
            <code>{{ event.name }}</code>
          </td>
          <td>
            <code>{{ event.payload ?? '—' }}</code>
          </td>
          <td>{{ tx(event.description) }}</td>
        </tr>
      </tbody>
    </table>
    <p v-else class="pg-docs__empty">{{ tx(TEXT.noEvents) }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { PropField } from '../propTypes'
import type { RegistryEntry } from '../registry'
import type { LocalizedText } from '../types'
import { usePlaygroundText } from '../utils/text'

const TEXT = {
  vector: { es: 'Vectorial', en: 'Vector' },
  raster: { es: 'Ráster', en: 'Raster' },
  typeValues: { es: 'Tipo / valores', en: 'Type / values' },
  description: { es: 'Descripción', en: 'Description' },
  noProps: {
    es: 'Sin props editables en este playground.',
    en: 'No editable props in this playground.',
  },
  types: { es: 'Tipos', en: 'Types' },
  shape: { es: 'Forma', en: 'Shape' },
  field: { es: 'Campo', en: 'Field' },
  type: { es: 'Tipo', en: 'Type' },
  layerOptions: { es: 'Opciones de la capa', en: 'Layer options' },
  capabilities: {
    es: 'Capacidades detectadas en este ejemplo',
    en: 'Capabilities detected in this example',
  },
  yes: { es: 'sí', en: 'yes' },
  no: { es: 'no', en: 'no' },
  events: { es: 'Eventos', en: 'Events' },
  event: { es: 'Evento', en: 'Event' },
  noEvents: {
    es: 'Este componente no emite eventos propios.',
    en: 'This component emits no events of its own.',
  },
} satisfies Record<string, LocalizedText>

const props = defineProps<{ entry: RegistryEntry }>()

const { tx } = usePlaygroundText()

/** Props reales del componente (sin los controles que solo existen en el playground). */
const componentProps = computed(() =>
  props.entry.propsSchema.filter((field) => !field.playgroundOnly),
)

/**
 * Tipo a documentar, en partes: el declarado (`docType`) o, en un select, sus
 * opciones como unión de literales (`'a' | 'b'`), para ver todos los valores
 * posibles y no solo el de por defecto. La opción vacía del editor ("sin
 * valor") no es un valor. En partes para que una unión larga solo se parta
 * entre opciones, nunca en mitad de una.
 */
function typeParts(field: PropField): string[] {
  if (field.docType) return [field.docType]
  if (field.type === 'select' && field.options?.length) {
    return field.options
      .filter((option) => option !== '')
      .map((option) => (/^-?\d+(\.\d+)?$/.test(option) ? option : `'${option}'`))
  }
  return [field.type]
}

/** Valor de una capacidad: sí/no en el idioma activo, o el JSON tal cual. */
function capabilityValue(value: unknown): string {
  if (typeof value !== 'boolean') return JSON.stringify(value)
  return tx(value ? TEXT.yes : TEXT.no)
}

/** Los arrays y objetos (props JSON) son datos de ejemplo del editor, no un valor por defecto. */
function defaultOf(field: PropField): string {
  return field.default === '' || typeof field.default === 'object' ? '—' : String(field.default)
}
</script>

<style scoped lang="scss">
.pg-docs {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 0.85rem;

  &__kind-badge {
    align-self: flex-start;
    padding: 2px 8px;
    border-radius: 999px;
    background-color: var(--pg-surface-muted);
    color: var(--pg-text-muted);
    font-size: 0.68rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }

  &__description {
    margin: 0;
    color: var(--pg-text);
  }

  &__note {
    margin: 0;
    padding: 8px 10px;
    border-radius: 6px;
    background-color: var(--pg-surface-muted);
    font-size: 0.78rem;
    color: var(--pg-text-muted);
  }

  &__heading {
    margin: 8px 0 2px;
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--pg-text-muted);
  }

  &__capabilities {
    margin: 0;
    padding: 0 0 0 18px;
    font-size: 0.8rem;
  }

  &__table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.78rem;

    & th,
    & td {
      text-align: left;
      padding: 4px 6px;
      border-bottom: 1px solid var(--pg-border);
      vertical-align: top;
    }
  }

  /* Las uniones largas ('osm' | 'topo' | ...) parten línea en los separadores. */
  &__type {
    white-space: normal;
  }

  &__type-part {
    white-space: nowrap;
  }

  &__type-doc {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-bottom: 8px;
  }

  &__type-name {
    margin: 0;
    font-size: 0.85rem;
  }

  &__type-description {
    margin: 0;
    font-size: 0.78rem;
    color: var(--pg-text-muted);
  }

  &__empty {
    margin: 0;
    font-size: 0.78rem;
    color: var(--pg-text-muted);
  }
}
</style>
