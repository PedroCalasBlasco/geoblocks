<template>
  <div
    class="gb-legend"
    :class="[`gb-legend--${props.position}`, `gb-legend--${resolvedTheme}`]"
    :style="offsetStyle"
  >
    <div class="gb-legend__header">
      <span class="gb-legend__title">{{ props.title ?? t('legend.title') }}</span>
      <button
        v-if="props.collapsible"
        type="button"
        class="gb-legend__toggle"
        :aria-label="isCollapsed ? t('legend.expand') : t('legend.collapse')"
        :aria-expanded="!isCollapsed"
        @click="isCollapsed = !isCollapsed"
      >
        {{ isCollapsed ? '▸' : '▾' }}
      </button>
    </div>

    <div v-if="!isCollapsed" class="gb-legend__body">
      <p v-if="sections.length === 0" class="gb-legend__empty">{{ t('legend.empty') }}</p>

      <section v-for="section in sections" :key="section.layerId" class="gb-legend__section">
        <h4 class="gb-legend__section-title">{{ section.layerName }}</h4>

        <div v-if="isRamp(section.result)" class="gb-legend__ramp">
          <div class="gb-legend__ramp-bar" :style="{ background: rampGradient(section.result) }" />
          <div class="gb-legend__ramp-labels">
            <span v-for="step in section.result.steps" :key="step.id">{{ step.label }}</span>
          </div>
        </div>

        <ul v-else class="gb-legend__items">
          <li v-for="item in section.result" :key="item.id" class="gb-legend__item">
            <img
              v-if="item.type === 'image' && item.image"
              class="gb-legend__item-image"
              :src="item.image"
              :alt="item.label"
            />
            <span
              v-else-if="item.symbol"
              class="gb-legend__item-swatch"
              :class="`gb-legend__item-swatch--${item.symbol.type}`"
              :style="{
                backgroundColor: item.symbol.color,
                borderColor: item.symbol.strokeColor,
                opacity: item.symbol.opacity,
              }"
            />
            <span class="gb-legend__item-label">{{ item.label }}</span>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import type { LegendProps } from '@/map/types/LegendProps'
import type { LayerConfig } from '@/map/types/layers'
import type { LegendItem, LegendRamp } from '@/map/types/legend'
import { generateLegend, getLegendCapabilities } from '@/map/legend'

/**
 * Leyenda de las capas dinámicas del mapa: por cada capa de `layers` genera
 * su leyenda con el adapter correspondiente (`src/map/legend/`), y la muestra
 * como una lista de símbolos, una imagen ya renderizada por el servidor
 * (WMS `GetLegendGraphic`) o un degradado continuo (p. ej. un COG con
 * `colorScale`), según lo que devuelva ese adapter.
 *
 * Es un componente **controlado** y agnóstico del motor de mapas: no lee el
 * mapa ni sus capas ya renderizadas, recibe `layers` como prop — el mismo
 * array que ya tienes en la prop `layers` de `GBMap`. Las capas sin leyenda
 * generable (Tiles/WMTS, un COG sin `colorScale`...) no aparecen.
 *
 * @example
 * ```vue
 * <GBMap :layers="layers">
 *   <GBMapLegend :layers="layers" />
 * </GBMap>
 * ```
 */
interface LegendSection {
  layerId: string
  layerName: string
  result: LegendItem[] | LegendRamp
}

const props = withDefaults(defineProps<LegendProps>(), {
  title: undefined,
  collapsible: true,
  position: 'bottom-right',
  offset: 20,
  theme: undefined,
})

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)

/** Textos en el idioma de `provideLocale` (español por defecto). */
const { t } = useLocale()

const sections = ref<LegendSection[]>([])
const isCollapsed = ref(false)

const offsetStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  return { [vertical]: resolved, [horizontal]: resolved }
})

watch(
  () => props.layers,
  (layers) => void resolveSections(layers),
  { immediate: true, deep: true },
)

async function resolveSections(layers: LayerConfig[]): Promise<void> {
  const candidates = layers.filter((layer) => getLegendCapabilities(layer).canGenerateLegend)
  const resolved = await Promise.all(
    candidates.map(async (layer) => ({
      layerId: layer.id,
      layerName: layer.name,
      result: await generateLegend(layer),
    })),
  )
  sections.value = resolved.filter(
    (section) => !Array.isArray(section.result) || section.result.length > 0,
  )
}

function isRamp(result: LegendItem[] | LegendRamp): result is LegendRamp {
  return !Array.isArray(result)
}

/** Degradado CSS a partir de las muestras de una `LegendRamp` — mismos colores que pinta la propia capa. */
function rampGradient(ramp: LegendRamp): string {
  const stops = ramp.steps.map(
    (step, index) => `${step.color} ${(index / (ramp.steps.length - 1)) * 100}%`,
  )
  return `linear-gradient(to right, ${stops.join(', ')})`
}
</script>

<style scoped lang="scss">
.gb-legend {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-text-muted: var(
    --gb-overlay-text-muted,
    light-dark(#5a6a81, rgba(255, 255, 255, 0.8))
  );
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-legend-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);
  min-width: 180px;
  max-width: 260px;
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: 0.78rem;
  color: var(--gb-color-text);
  background-color: var(--gb-legend-bg);
  border: 1px solid var(--gb-color-border);
  border-radius: var(--gb-radius, 10px);
  backdrop-filter: blur(10px);
  box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
  overflow: hidden;

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 10px;
    border-bottom: 1px solid var(--gb-color-border);
  }

  &__title {
    font-weight: 600;
  }

  &__toggle {
    border: none;
    background: none;
    color: inherit;
    font-size: 0.9rem;
    line-height: 1;
    cursor: pointer;
    padding: 2px 4px;

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }

  &__body {
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-height: 280px;
    overflow-y: auto;
    padding: 8px 10px;
  }

  &__empty {
    margin: 0;
    color: var(--gb-color-text-muted);
  }

  &__section-title {
    margin: 0 0 4px;
    font-size: 0.72rem;
    font-weight: 600;
    color: var(--gb-color-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }

  &__items {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  &__item-swatch {
    display: inline-block;
    width: 14px;
    height: 14px;
    flex-shrink: 0;
    border: 1px solid var(--gb-color-border);

    &--circle {
      border-radius: 50%;
    }

    &--square,
    &--polygon {
      border-radius: 2px;
    }

    &--line {
      width: 16px;
      height: 3px;
      border: none;
      border-radius: 1px;
    }
  }

  &__item-image {
    max-width: 100%;
    height: auto;
  }

  &__item-label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__ramp-bar {
    height: 10px;
    border: 1px solid var(--gb-color-border);
    border-radius: 2px;
  }

  &__ramp-labels {
    display: flex;
    justify-content: space-between;
    margin-top: 3px;
    font-size: 0.68rem;
    color: var(--gb-color-text-muted);
  }
}
</style>
