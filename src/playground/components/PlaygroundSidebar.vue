<template>
  <nav ref="rootEl" class="pg-sidebar" :aria-label="tx(TEXT.picker)">
    <div class="pg-sidebar__brand">
      <strong>@pedrocalasblasco/<wbr />geoblocks</strong>
      <span class="pg-sidebar__version">playground</span>
    </div>
    <div v-for="group in grouped" :key="group.key" class="pg-sidebar__group">
      <h3 class="pg-sidebar__group-title">{{ tx(group.label) }}</h3>
      <!-- Las categorías sin componentes se listan igual: el catálogo muestra el plan completo. -->
      <p v-if="group.subgroups.length === 0" class="pg-sidebar__empty">{{ tx(TEXT.soon) }}</p>
      <div v-for="subgroup in group.subgroups" :key="subgroup.key" class="pg-sidebar__subgroup">
        <h4 v-if="subgroup.label" class="pg-sidebar__subgroup-title">{{ tx(subgroup.label) }}</h4>
        <ul class="pg-sidebar__list">
          <li v-for="item in subgroup.items" :key="item.id">
            <button
              type="button"
              class="pg-sidebar__item"
              :class="{ 'pg-sidebar__item--active': item.id === props.activeId }"
              :aria-current="item.id === props.activeId ? 'true' : undefined"
              @click="emit('select', item.id)"
            >
              {{ tx(item.title ?? item.name) }}
            </button>
          </li>
        </ul>
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { registry, type RegistryEntry } from '../registry'
import { COMPONENT_CATEGORIES, type CatalogView } from '../propTypes'
import type { LayerKind } from '@/map/types/layers'
import type { LocalizedText } from '../types'
import { usePlaygroundText } from '../utils/text'

/** Subgrupos dentro de la categoría 'layers': vectoriales antes que ráster. */
const LAYER_KIND_LABELS: Record<LayerKind, LocalizedText> = {
  vector: { es: 'Vectoriales', en: 'Vector' },
  raster: { es: 'Ráster', en: 'Raster' },
}
const TEXT = {
  picker: { es: 'Selector de componentes', en: 'Component picker' },
  soon: { es: 'Próximamente', en: 'Coming soon' },
} satisfies Record<string, LocalizedText>

interface Subgroup {
  key: string
  /** `null` = sin subtítulo visible (categorías que no se subdividen). */
  label: LocalizedText | null
  items: RegistryEntry[]
}

const props = defineProps<{ activeId: string; view: CatalogView }>()
const emit = defineEmits<{ select: [id: string] }>()

const { tx } = usePlaygroundText()

const rootEl = ref<HTMLElement | null>(null)

/**
 * Cada categoría se divide en subgrupos: para 'layers', por `layerKind`
 * (vector/raster, ver `src/map/types/layers.ts`); para el resto, un único
 * subgrupo sin subtítulo. Así, cuando se añadan más tipos de capa, solo hace
 * falta que declaren su `layerKind` para encajar en el sitio correcto.
 */
const grouped = computed(() =>
  COMPONENT_CATEGORIES.filter((category) => category.view === props.view).map((category) => {
    const items = registry.filter((entry) => entry.category === category.key)
    const subgroups: Subgroup[] =
      category.key === 'layers'
        ? (['vector', 'raster'] as const)
            .map((kind) => ({
              key: kind,
              label: LAYER_KIND_LABELS[kind],
              items: items.filter((entry) => entry.layerKind === kind),
            }))
            .filter((subgroup) => subgroup.items.length > 0)
        : [{ key: 'all', label: null, items }].filter((subgroup) => subgroup.items.length > 0)
    return { key: category.key, label: category.label, subgroups }
  }),
)

// Al entrar por un enlace, el componente activo puede quedar fuera del scroll de la barra.
onMounted(() => {
  rootEl.value?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
})
</script>

<style scoped lang="scss">
.pg-sidebar {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 16px 12px;

  /* El catálogo es largo: se queda a la vista con su propio scroll en vez de alargar la
     página, como el de Estilos. */
  position: sticky;
  top: 12px;
  align-self: start;
  /* 54 px de la barra superior y 12 de margen: cabe entera sin mover la página. */
  max-height: calc(100vh - 66px);
  box-sizing: border-box;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;

  &__brand {
    display: flex;
    flex-direction: column;
    padding: 0 8px 12px;
    border-bottom: 1px solid var(--pg-border);
    font-size: 0.9rem;
  }

  &__version {
    font-size: 0.7rem;
    color: var(--pg-text-muted);
  }

  &__group-title {
    margin: 0 0 6px 8px;
    font-size: 0.7rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--pg-text-muted);
  }

  &__subgroup {
    margin-bottom: 8px;
  }

  &__subgroup-title {
    margin: 0 0 4px 8px;
    font-size: 0.65rem;
    letter-spacing: 0.04em;
    color: var(--pg-text-muted);
    opacity: 0.8;
  }

  &__list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__item {
    width: 100%;
    text-align: left;
    padding: 8px;
    border: none;
    background: none;
    border-radius: 6px;
    font-size: 0.85rem;
    color: inherit;
    cursor: pointer;

    &:hover {
      background-color: var(--pg-surface-muted);
    }

    &--active {
      background-color: var(--pg-primary);
      color: var(--pg-primary-contrast);
    }

    &:focus-visible {
      outline: 2px solid var(--pg-primary);
      outline-offset: 2px;
    }
  }
  &__empty {
    margin: 0 0 4px;
    padding: 0 8px;
    font-size: 0.75rem;
    font-style: italic;
    color: var(--pg-text-muted);
  }
}

/* En una columna va encima del componente: fija, lo taparía. */
@media (max-width: 900px) {
  .pg-sidebar {
    position: static;
    max-height: 40vh;
  }
}
</style>
