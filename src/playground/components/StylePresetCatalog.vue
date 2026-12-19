<template>
  <nav class="st-catalog" :aria-label="tx(TEXT.catalog)">
    <section v-for="group in STYLE_PRESETS_BY_GROUP" :key="group.group" class="st-catalog__group">
      <h2 class="st-catalog__heading">{{ tx(group.label) }}</h2>
      <ul class="st-catalog__list">
        <li v-for="preset in group.presets" :key="preset.id">
          <button
            type="button"
            class="st-catalog__button"
            :class="{ 'st-catalog__button--active': preset.id === props.activeId }"
            :aria-pressed="preset.id === props.activeId"
            @click="emit('select', preset.id)"
          >
            <StyleThumbnail :style-value="preset.style" :dataset="preset.dataset" />
            <span class="st-catalog__text">
              <span class="st-catalog__name">{{ tx(preset.name) }}</span>
              <span class="st-catalog__data">{{ tx(TESTBED_DATASET_LABELS[preset.dataset]) }}</span>
            </span>
          </button>
        </li>
      </ul>
    </section>
  </nav>
</template>

<script setup lang="ts">
import StyleThumbnail from './StyleThumbnail.vue'
import type { LocalizedText } from '../types'
import { STYLE_PRESETS_BY_GROUP } from '../utils/stylePresets'
import { TESTBED_DATASET_LABELS } from '../utils/styleTestbedData'
import { usePlaygroundText } from '../utils/text'

/**
 * Catálogo del banco de estilos: los presets agrupados por lo que enseñan,
 * cada uno con su miniatura (ver `StyleThumbnail`).
 *
 * @example
 * ```vue
 * <StylePresetCatalog :active-id="presetId" @select="selectPreset" />
 * ```
 */
const TEXT = {
  catalog: { es: 'Catálogo de estilos', en: 'Style catalog' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  /** Preset seleccionado. */
  activeId: string
}>()

const emit = defineEmits<{
  /** El usuario ha elegido un preset. */
  select: [id: string]
}>()

const { tx } = usePlaygroundText()
</script>

<style scoped lang="scss">
.st-catalog {
  display: flex;
  flex-direction: column;
  gap: 14px;

  &__heading {
    margin: 0 0 6px;
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--pg-text-muted);
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__button {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 5px 6px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: none;
    color: var(--pg-text);
    text-align: left;
    cursor: pointer;

    &:hover {
      background-color: var(--pg-surface-muted);
    }
    &:focus-visible {
      outline: 2px solid var(--pg-primary);
    }
    &--active {
      border-color: var(--pg-primary);
      background-color: var(--pg-surface);
    }
  }

  &__text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__name {
    font-size: 0.82rem;
    font-weight: 600;
  }

  &__data {
    font-size: 0.7rem;
    color: var(--pg-text-muted);
  }
}
</style>
