<template>
  <div ref="root" class="tk-page">
    <header class="tk-page__header">
      <h1 class="tk-page__title">{{ tx(TEXT.title) }}</h1>
      <p class="tk-page__intro"><CodeText :text="tx(TEXT.intro)" /></p>
    </header>

    <ThemeGuide />

    <header class="tk-page__header">
      <h2 class="tk-page__subtitle">{{ tx(TEXT.all) }}</h2>
      <p class="tk-page__intro"><CodeText :text="tx(TEXT.allIntro)" /></p>
    </header>

    <div class="tk-page__themes">
      <TokenPanel scheme="light" />
      <TokenPanel scheme="dark" />
    </div>

    <section v-if="tokens" class="tk-page__shared" :aria-label="tx(TEXT.shared)">
      <div class="tk-block">
        <h2 class="tk-block__title">{{ tx(TEXT.typography) }}</h2>
        <p
          v-for="size in fontSizes"
          :key="size"
          class="tk-type"
          :style="{ fontSize: tokens.fontSize[size] }"
        >
          <code class="tk-type__name">{{ size }} · {{ tokens.fontSize[size] }}</code>
          {{ tx(TEXT.sample) }}
        </p>
        <p class="tk-type" :style="{ fontFamily: tokens.fontFamilyMono }">
          <code class="tk-type__name">mono</code> 2026-10-18T06:00Z
        </p>
      </div>

      <div class="tk-block">
        <h2 class="tk-block__title">{{ tx(TEXT.spacing) }}</h2>
        <div v-for="step in spaces" :key="step" class="tk-space">
          <code class="tk-type__name">space-{{ step }} · {{ tokens.space[step] }}</code>
          <span class="tk-space__bar" :style="{ width: tokens.space[step] }" />
        </div>
      </div>

      <div class="tk-block">
        <h2 class="tk-block__title">{{ tx(TEXT.radii) }}</h2>
        <div class="tk-radii">
          <div
            v-for="radius in radii"
            :key="radius"
            class="tk-radii__box"
            :style="{ borderRadius: tokens.radii[radius] }"
          >
            {{ radius }}
          </div>
        </div>
        <h2 class="tk-block__title">{{ tx(TEXT.layers) }}</h2>
        <ul class="tk-z">
          <li v-for="layer in zLayers" :key="layer">
            <code>{{ layer }}</code> <span>{{ tokens.zIndex[layer] }}</span>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import CodeText from './CodeText.vue'
import ThemeGuide from './ThemeGuide.vue'
import TokenPanel from './TokenPanel.vue'
import { readTokens } from '@/core/utils/readTokens'
import type { FontSizeToken, SpaceToken, ThemeTokens, ZIndexLayer } from '@/core/types/theme'
import type { LocalizedText } from '../types'
import { usePlaygroundText } from '../utils/text'

/**
 * Página "Tokens" del playground: cómo usarlos en una aplicación (con un
 * editor de tema) y el catálogo completo, con los colores de ambos temas uno al lado del
 * otro (cada panel fuerza el suyo), y debajo los tokens que no dependen del
 * tema (tipografía, espaciado, radios, capas).
 */
const TEXT = {
  title: { es: 'Tokens de diseño', en: 'Design tokens' },
  intro: {
    es: 'Un token es una variable CSS con nombre. Los componentes no llevan escrito «azul #2563eb», sino `var(--gb-color-primary)`: si cambias la variable en tu aplicación, cambian todos a la vez. Si no quieres cambiar nada, no tienes que hacer nada.',
    en: 'A token is a named CSS variable. Components do not have “blue #2563eb” written into them, but `var(--gb-color-primary)`: if you change the variable in your app, they all change at once. If you do not want to change anything, you do not have to do anything.',
  },
  all: { es: 'Todos los tokens', en: 'All tokens' },
  allIntro: {
    es: 'Los valores por defecto, para consultar nombres. El contraste se mide contra `--gb-color-surface` de cada tema; en rojo, lo que no llega al mínimo WCAG AA.',
    en: "The default values, to look up names. Contrast is measured against each theme's `--gb-color-surface`; in red, whatever falls short of the WCAG AA minimum.",
  },
  shared: { es: 'Tokens comunes a ambos temas', en: 'Tokens shared by both themes' },
  typography: { es: 'Tipografía', en: 'Typography' },
  sample: { es: 'Caudal 12,4 m³/s', en: 'Flow 12.4 m³/s' },
  spacing: { es: 'Espaciado', en: 'Spacing' },
  radii: { es: 'Radios', en: 'Radii' },
  layers: { es: 'Capas (z-index)', en: 'Layers (z-index)' },
} satisfies Record<string, LocalizedText>
const fontSizes: FontSizeToken[] = ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl']
const spaces: SpaceToken[] = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16]
const radii = ['sm', 'md', 'lg', 'full'] as const
const zLayers: ZIndexLayer[] = [
  'base',
  'mapControl',
  'dropdown',
  'sticky',
  'drawer',
  'modal',
  'toast',
  'tooltip',
]

const { tx } = usePlaygroundText()

const tokens = shallowRef<ThemeTokens | null>(null)
const root = ref<HTMLElement | null>(null)

onMounted(() => {
  if (root.value) tokens.value = readTokens(root.value)
})
</script>

<style scoped lang="scss">
.tk-page {
  display: grid;
  align-content: start;
  gap: 20px;
  padding: 20px 28px 40px;
  font-family: var(--gb-font-family);
  color: var(--pg-text);

  &__title {
    margin: 0;
    font-size: var(--gb-font-size-2xl);
  }

  &__subtitle {
    margin: var(--gb-space-4) 0 0;
    font-size: var(--gb-font-size-xl);
  }

  &__intro {
    margin: 4px 0 0;
    max-width: 820px;
    color: var(--pg-text-muted);
    font-size: var(--gb-font-size-sm);
  }

  &__themes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));
    gap: 20px;
  }

  &__shared {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 20px;
  }
}

.tk-block {
  padding: 20px;
  border-radius: var(--gb-radius-lg);
  background: var(--pg-surface);
  border: 1px solid var(--pg-border);

  &__title {
    margin: 0 0 10px;
    font-size: var(--gb-font-size-sm);
  }
}

.tk-type {
  margin: 0 0 6px;
  line-height: var(--gb-line-height-tight);

  &__name {
    display: inline-block;
    min-width: 120px;
    font-size: var(--gb-font-size-xs);
    color: var(--pg-text-muted);
  }
}

.tk-space {
  display: flex;
  align-items: center;
  margin-bottom: 4px;

  &__bar {
    height: 10px;
    background: var(--gb-data-seq-450);
    border-radius: 2px;
  }
}

.tk-radii {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;

  &__box {
    width: 56px;
    height: 56px;
    display: grid;
    place-items: center;
    border: 2px solid var(--gb-data-seq-450);
    font-size: var(--gb-font-size-xs);
  }
}

.tk-z {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px 12px;
  font-size: var(--gb-font-size-xs);

  & li {
    display: flex;
    justify-content: space-between;
  }
}
</style>
