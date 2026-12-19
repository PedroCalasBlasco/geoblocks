<template>
  <section
    ref="root"
    class="tk-panel"
    :class="props.scheme === 'dark' ? 'gb-dark' : 'gb-light'"
    :aria-label="tx(props.scheme === 'dark' ? TEXT.darkTokens : TEXT.lightTokens)"
  >
    <h2 class="tk-panel__title">
      {{ tx(props.scheme === 'dark' ? TEXT.dark : TEXT.light) }}
      <code class="tk-panel__surface">surface {{ toHex(tokens?.colorSurface ?? '') }}</code>
    </h2>

    <template v-if="tokens">
      <h3 class="tk-panel__heading">{{ tx(TEXT.interface) }}</h3>
      <p class="tk-panel__note">{{ tx(TEXT.interfaceNote) }}</p>
      <ul class="tk-list">
        <li v-for="color in interfaceColors" :key="color.name" class="tk-row">
          <span class="tk-swatch" :style="{ background: color.value }" />
          <code class="tk-row__name">--gb-{{ color.name }}</code>
          <code class="tk-row__hex">{{ toHex(color.value) }}</code>
          <span
            v-if="color.min"
            class="tk-badge"
            :class="{ 'tk-badge--fail': ratio(color.value, tokens.colorSurface) < color.min }"
          >
            {{ ratio(color.value, tokens.colorSurface).toFixed(2) }}:1
          </span>
        </li>
      </ul>

      <h3 class="tk-panel__heading">{{ tx(TEXT.categorical) }}</h3>
      <p class="tk-panel__note">{{ tx(TEXT.categoricalNote) }}</p>
      <ol class="tk-categorical">
        <li v-for="(color, i) in tokens.data.categorical" :key="i" class="tk-categorical__item">
          <span class="tk-categorical__swatch" :style="{ background: color }">{{ i + 1 }}</span>
          <code>{{ toHex(color) }}</code>
          <span
            class="tk-badge"
            :class="{ 'tk-badge--fail': ratio(color, tokens.colorSurface) < 3 }"
          >
            {{ ratio(color, tokens.colorSurface).toFixed(2) }}:1
          </span>
        </li>
      </ol>

      <h3 class="tk-panel__heading">{{ tx(TEXT.sequential) }}</h3>
      <p class="tk-panel__note">{{ tx(TEXT.sequentialNote) }}</p>
      <div class="tk-ramp">
        <div
          v-for="(color, i) in tokens.data.sequential"
          :key="i"
          class="tk-ramp__step"
          :style="{ background: color }"
          :title="`--gb-data-seq-${sequentialLabels[i]} ${toHex(color)}`"
        />
      </div>
      <div class="tk-ramp__labels">
        <span>100</span>
        <span>400</span>
        <span>700</span>
      </div>

      <h3 class="tk-panel__heading">{{ tx(TEXT.diverging) }}</h3>
      <p class="tk-panel__note">{{ tx(TEXT.divergingNote) }}</p>
      <div class="tk-ramp">
        <div
          v-for="(color, i) in tokens.data.diverging"
          :key="i"
          class="tk-ramp__step"
          :style="{ background: color }"
          :title="`${tx(divergingLabels[i] ?? '')} ${toHex(color)}`"
        />
      </div>
      <div class="tk-ramp__labels">
        <span>{{ tx(TEXT.cold) }}</span>
        <span>{{ tx(TEXT.neutral) }}</span>
        <span>{{ tx(TEXT.warm) }}</span>
      </div>

      <h3 class="tk-panel__heading">{{ tx(TEXT.alerts) }}</h3>
      <p class="tk-panel__note"><CodeText :text="tx(TEXT.alertsNote)" /></p>
      <ul class="tk-list">
        <li v-for="level in alertLevels" :key="level" class="tk-row">
          <span
            class="tk-pill"
            :style="{ background: tokens.alert[level].fill, color: tokens.alert[level].text }"
          >
            {{ level }}
          </span>
          <span class="tk-badge">
            {{ ratio(tokens.alert[level].text, tokens.alert[level].fill).toFixed(2) }}:1
          </span>
          <span class="tk-line" :style="{ background: tokens.alert[level].strong }" />
          <span
            class="tk-badge"
            :class="{
              'tk-badge--fail': ratio(tokens.alert[level].strong, tokens.colorSurface) < 3,
            }"
          >
            {{ ratio(tokens.alert[level].strong, tokens.colorSurface).toFixed(2) }}:1
          </span>
        </li>
      </ul>

      <h3 class="tk-panel__heading">{{ tx(TEXT.chrome) }}</h3>
      <div class="tk-chrome">
        <div
          class="tk-chrome__plot"
          :style="{
            backgroundImage: `linear-gradient(${tokens.data.grid} 1px, transparent 1px)`,
            borderColor: tokens.data.axis,
          }"
        />
        <div
          v-for="size in ['sm', 'md', 'lg'] as const"
          :key="size"
          class="tk-shadow"
          :style="{ boxShadow: tokens.shadows[size] }"
        >
          {{ size }}
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import CodeText from './CodeText.vue'
import { readTokens } from '@/core/utils/readTokens'
import { contrastRatio, parseColor } from '@/core/utils/contrast'
import type { AlertLevel, ThemeTokens } from '@/core/types/theme'
import type { LocalizedText } from '../types'
import { usePlaygroundText } from '../utils/text'

/**
 * Muestra los tokens de color de un tema concreto (forzado con `.gb-light` /
 * `.gb-dark` en su raíz), leídos con `readTokens()` sobre su propio
 * elemento: así la página es también una prueba en vivo de `readTokens`.
 */
const alertLevels: AlertLevel[] = ['normal', 'amarillo', 'naranja', 'rojo']
const sequentialLabels = Array.from({ length: 13 }, (_, i) => 100 + i * 50)
const divergingLabels: LocalizedText[] = [
  { es: 'frío 3', en: 'cold 3' },
  { es: 'frío 2', en: 'cold 2' },
  { es: 'frío 1', en: 'cold 1' },
  { es: 'neutro', en: 'neutral' },
  { es: 'cálido 1', en: 'warm 1' },
  { es: 'cálido 2', en: 'warm 2' },
  { es: 'cálido 3', en: 'warm 3' },
]
const TEXT = {
  lightTokens: { es: 'Tokens en tema claro', en: 'Tokens in light theme' },
  darkTokens: { es: 'Tokens en tema oscuro', en: 'Tokens in dark theme' },
  light: { es: 'Claro', en: 'Light' },
  dark: { es: 'Oscuro', en: 'Dark' },
  interface: { es: 'Interfaz', en: 'Interface' },
  interfaceNote: {
    es: 'Textos ≥ 4.5:1 contra la superficie.',
    en: 'Text ≥ 4.5:1 against the surface.',
  },
  categorical: { es: 'Datos · categórica', en: 'Data · categorical' },
  categoricalNote: {
    es: 'Identidad de series, en este orden y sin ciclar. Marcas ≥ 3:1.',
    en: 'Series identity, in this order and without cycling. Marks ≥ 3:1.',
  },
  sequential: { es: 'Datos · secuencial', en: 'Data · sequential' },
  sequentialNote: {
    es: 'Magnitud: 100 ≈ cero (se funde con la superficie) → 700 máximo.',
    en: 'Magnitude: 100 ≈ zero (blends into the surface) → 700 maximum.',
  },
  diverging: { es: 'Datos · divergente', en: 'Data · diverging' },
  divergingNote: {
    es: 'Polaridad respecto a una referencia: frío ↔ neutro ↔ cálido.',
    en: 'Polarity around a reference: cold ↔ neutral ↔ warm.',
  },
  cold: { es: 'frío', en: 'cold' },
  neutral: { es: 'neutro', en: 'neutral' },
  warm: { es: 'cálido', en: 'warm' },
  alerts: { es: 'Niveles de aviso', en: 'Alert levels' },
  alertsNote: {
    es: 'Relleno con su texto (≥ 4.5:1) y variante `strong` para líneas sobre la superficie (≥ 3:1). Siempre con texto o icono, nunca solo color.',
    en: 'Fill with its text (≥ 4.5:1) and a `strong` variant for lines on the surface (≥ 3:1). Always with text or an icon, never color alone.',
  },
  chrome: { es: 'Rejilla, eje y sombras', en: 'Grid, axis and shadows' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{ scheme: 'light' | 'dark' }>()

const { tx } = usePlaygroundText()

const root = ref<HTMLElement | null>(null)
const tokens = shallowRef<ThemeTokens | null>(null)

const interfaceColors = computed(() => {
  const t = tokens.value
  if (!t) return []
  return [
    { name: 'color-text', value: t.colorText, min: 4.5 },
    { name: 'color-text-muted', value: t.colorTextMuted, min: 4.5 },
    { name: 'color-primary', value: t.colorPrimary, min: 4.5 },
    { name: 'color-danger', value: t.colorDanger, min: 4.5 },
    { name: 'color-border', value: t.colorBorder, min: 0 },
    { name: 'color-surface-muted', value: t.colorSurfaceMuted, min: 0 },
  ]
})

onMounted(() => {
  if (root.value) tokens.value = readTokens(root.value)
})

function toHex(color: string): string {
  if (!color) return '—'
  return (
    '#' +
    parseColor(color)
      .map((c) => c.toString(16).padStart(2, '0'))
      .join('')
  )
}

function ratio(a: string, b: string): number {
  return a && b ? contrastRatio(a, b) : 0
}
</script>

<style scoped lang="scss">
.tk-panel {
  padding: 20px;
  border-radius: var(--gb-radius-lg);
  background: var(--gb-color-surface);
  color: var(--gb-color-text);
  font-family: var(--gb-font-family);
  border: 1px solid var(--gb-color-border);

  &__title {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin: 0 0 4px;
    font-size: var(--gb-font-size-xl);
    color: var(--gb-color-text);
  }

  &__surface,
  &__note {
    color: var(--gb-color-text-muted);
    font-size: var(--gb-font-size-xs);
  }

  &__heading {
    margin: 20px 0 2px;
    font-size: var(--gb-font-size-sm);
    color: var(--gb-color-text);
  }

  &__note {
    margin: 0 0 8px;
  }
}

.tk-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
}

.tk-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--gb-font-size-xs);

  &__name {
    flex: 1;
  }

  &__hex {
    color: var(--gb-color-text-muted);
  }
}

.tk-swatch {
  width: 22px;
  height: 22px;
  border-radius: var(--gb-radius-sm);
  border: 1px solid var(--gb-color-border);
}

.tk-badge {
  font-size: var(--gb-font-size-xs);
  font-variant-numeric: tabular-nums;
  padding: 1px 6px;
  border-radius: var(--gb-radius-full);
  background: var(--gb-color-surface-muted);
  color: var(--gb-color-text);

  &--fail {
    background: var(--gb-color-danger);
    color: var(--gb-color-surface);
  }
}

.tk-categorical {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;

  &__item {
    display: grid;
    justify-items: start;
    gap: 3px;
    font-size: var(--gb-font-size-xs);
  }

  &__swatch {
    justify-self: stretch;
    height: 36px;
    border-radius: var(--gb-radius-sm);
    display: grid;
    place-items: center;
    color: #ffffff;
    font-weight: var(--gb-font-weight-bold);
  }
}

.tk-ramp {
  display: flex;
  height: 28px;
  border-radius: var(--gb-radius-sm);
  overflow: hidden;

  &__step {
    flex: 1;
  }

  &__labels {
    display: flex;
    justify-content: space-between;
    font-size: var(--gb-font-size-xs);
    color: var(--gb-color-text-muted);
    margin-top: 2px;
  }
}

.tk-pill {
  min-width: 84px;
  text-align: center;
  padding: 3px 10px;
  border-radius: var(--gb-radius-full);
  font-weight: var(--gb-font-weight-semibold);
  text-transform: capitalize;
}

.tk-line {
  flex: 1;
  height: 3px;
  border-radius: 2px;
}

.tk-chrome {
  display: flex;
  gap: 12px;
  align-items: center;

  &__plot {
    flex: 1;
    height: 64px;
    background-size: 100% 16px;
    border-left: 1px solid;
    border-bottom: 1px solid;
  }
}

.tk-shadow {
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  border-radius: var(--gb-radius-md);
  background: var(--gb-color-surface);
  font-size: var(--gb-font-size-xs);
  color: var(--gb-color-text-muted);
}
</style>
