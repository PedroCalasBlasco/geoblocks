<template>
  <section
    class="tk-preview"
    :class="`gb-${props.scheme}`"
    :style="previewStyle"
    :aria-label="tx(props.scheme === 'dark' ? TEXT.darkPreview : TEXT.lightPreview)"
  >
    <h4 class="tk-preview__title">{{ tx(props.scheme === 'dark' ? TEXT.dark : TEXT.light) }}</h4>
    <div class="tk-preview__row">
      <GBButton variant="primary" :theme="props.scheme">{{ tx(TEXT.save) }}</GBButton>
      <GBButton :theme="props.scheme">{{ tx(TEXT.cancel) }}</GBButton>
      <GBSwitch v-model="isOn" :label="tx(TEXT.alerts)" :theme="props.scheme" />
    </div>
    <GBInput v-model="station" :label="tx(TEXT.station)" :theme="props.scheme" />
    <GBSlider v-model="opacity" :label="tx(TEXT.opacity)" :theme="props.scheme" />
    <div class="tk-preview__map">
      <GBMapTimeRangeControls
        v-model:current-range="range"
        :timeline="timeline"
        :theme="props.scheme"
        width="94%"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import GBButton from '@/forms/components/GBButton.vue'
import GBInput from '@/forms/components/GBInput.vue'
import GBSlider from '@/forms/components/GBSlider.vue'
import GBSwitch from '@/forms/components/GBSwitch.vue'
import GBMapTimeRangeControls from '@/map/components/GBMapTimeRangeControls.vue'
import type { LocalizedText } from '../types'
import type { ResolvedThemeMode } from '../utils/themeBuilder'
import { usePlaygroundText } from '../utils/text'

/**
 * Unos cuantos componentes con los tokens del editor aplicados, en un tema
 * concreto. Los tokens van en el propio panel, así que no afectan al resto
 * del playground.
 */
const TIMELINE_STEPS = 12
const HOUR_MS = 3_600_000
const TEXT = {
  lightPreview: { es: 'Vista previa en tema claro', en: 'Preview in light theme' },
  darkPreview: { es: 'Vista previa en tema oscuro', en: 'Preview in dark theme' },
  light: { es: 'Claro', en: 'Light' },
  dark: { es: 'Oscuro', en: 'Dark' },
  save: { es: 'Guardar', en: 'Save' },
  cancel: { es: 'Cancelar', en: 'Cancel' },
  alerts: { es: 'Avisos', en: 'Alerts' },
  station: { es: 'Estación', en: 'Station' },
  opacity: { es: 'Opacidad', en: 'Opacity' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  scheme: ResolvedThemeMode
  /** Tokens sobreescritos (nombre → valor). */
  tokens: Record<string, string>
}>()

const { tx } = usePlaygroundText()

const isOn = ref(true)
const station = ref<string | number | null>('Ebro en Zaragoza')
const opacity = ref(60)
const range = ref<[number, number]>([2, 8])
const timeline = Array.from(
  { length: TIMELINE_STEPS },
  (_, index) => new Date(new Date().setHours(0, 0, 0, 0) + index * HOUR_MS),
)

const previewStyle = computed(() => ({
  // tokens.css lo calcula en :root con el color de allí: aquí hay que repetirlo.
  '--gb-focus-ring': '0 0 0 2px var(--gb-color-primary)',
  ...props.tokens,
}))
</script>

<style scoped lang="scss">
.tk-preview {
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-4);
  min-width: 0;
  padding: var(--gb-space-4);
  color: var(--gb-color-text);
  font-family: var(--gb-font-family);
  background: var(--gb-color-surface);
  border: 1px solid var(--gb-color-border);
  border-radius: var(--gb-radius);

  &__title {
    margin: 0;
    font-size: var(--gb-font-size-sm);
  }

  &__row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gb-space-3);
    align-items: center;
  }

  /* Fondo con color, para ver el widget como sobre un mapa. */
  &__map {
    position: relative;
    height: 144px;
    background: var(--gb-data-seq-200);
    border-radius: var(--gb-radius);
  }
}
</style>
