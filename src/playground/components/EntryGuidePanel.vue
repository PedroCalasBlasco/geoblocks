<template>
  <details class="pg-guide" open>
    <summary class="pg-guide__summary">{{ tx(TEXT.title) }}</summary>
    <div class="pg-guide__body">
      <section class="pg-guide__column">
        <p class="pg-guide__purpose">{{ tx(props.guide.purpose) }}</p>
        <h4 class="pg-guide__heading">{{ tx(TEXT.uses) }}</h4>
        <ul class="pg-guide__list">
          <li v-for="use in props.guide.uses" :key="tx(use)">{{ tx(use) }}</li>
        </ul>
      </section>
      <section class="pg-guide__column">
        <h4 class="pg-guide__heading">{{ tx(TEXT.scenario) }}</h4>
        <p class="pg-guide__text">{{ tx(props.guide.scenario) }}</p>
        <h4 class="pg-guide__heading">{{ tx(TEXT.reading) }}</h4>
        <ul class="pg-guide__list">
          <li v-for="key in props.guide.reading" :key="tx(key)">{{ tx(key) }}</li>
        </ul>
      </section>
    </div>
  </details>
</template>

<script setup lang="ts">
import type { EntryGuide } from '../propTypes'
import { usePlaygroundText } from '../utils/text'

/**
 * Guía de uso de una gráfica de dominio en el playground: la pregunta que
 * responde, en qué trabajo se usa, qué cuenta el ejemplo y cómo leerla.
 */

const TEXT = {
  title: { es: '¿Para qué sirve?', en: 'What is it for?' },
  uses: { es: 'Dónde se usa', en: 'Where it is used' },
  scenario: { es: 'El caso del ejemplo', en: 'The example case' },
  reading: { es: 'Cómo leerla', en: 'How to read it' },
}

const props = defineProps<{ guide: EntryGuide }>()

const { tx } = usePlaygroundText()
</script>

<style scoped lang="scss">
.pg-guide {
  margin: 0 0 12px;
  border: 1px solid var(--pg-border);
  border-radius: 8px;
  background: var(--pg-surface-muted);
  font-size: 0.85rem;
  line-height: 1.5;
  color: var(--pg-text);
}

.pg-guide__summary {
  padding: 8px 12px;
  font-weight: 600;
  cursor: pointer;
}

.pg-guide__body {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 4px 24px;
  padding: 0 12px 10px;
}

.pg-guide__purpose {
  margin: 0 0 6px;
  font-weight: 500;
}

.pg-guide__heading {
  margin: 8px 0 4px;
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--pg-text-muted);
}

.pg-guide__text {
  margin: 0;
}

.pg-guide__list {
  margin: 0;
  padding-left: 18px;

  li + li {
    margin-top: 2px;
  }
}
</style>
