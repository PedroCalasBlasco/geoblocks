<template>
  <section class="tk-guide" aria-labelledby="tk-guide-title">
    <h2 id="tk-guide-title" class="tk-guide__title">{{ tx(TEXT.title) }}</h2>

    <ol class="tk-guide__steps">
      <li class="tk-guide__step">
        <h3 class="tk-guide__heading">{{ tx(TEXT.step1) }}</h3>
        <p class="tk-guide__text"><CodeText :text="tx(TEXT.step1Text)" /></p>
        <CodePreview title="main.ts" :code="GUIDE_MAIN" />
      </li>

      <li class="tk-guide__step">
        <h3 class="tk-guide__heading">{{ tx(TEXT.step2) }}</h3>
        <p class="tk-guide__text"><CodeText :text="tx(TEXT.step2Text)" /></p>
        <div class="tk-editor">
          <div class="tk-editor__fields">
            <label v-for="field in COLOR_FIELDS" :key="field.key" class="tk-editor__color">
              <input v-model="draft[field.key]" type="color" class="tk-editor__picker" />
              <span>
                {{ tx(field.label) }}
                <code>{{ draft[field.key] }}</code>
              </span>
            </label>
            <p v-if="lowContrastText" class="tk-editor__warning" role="status">
              {{ lowContrastText }}
            </p>
            <GBSlider
              v-model="draft.radius"
              :label="tx(TEXT.corners)"
              :max="MAX_RADIUS"
              :format="(value) => `${value} px`"
            />
            <GBInput
              v-model="fontFamily"
              :label="tx(TEXT.font)"
              placeholder="'Inter', sans-serif"
              :hint="tx(TEXT.fontHint)"
              clearable
            />
            <GBButton size="sm" @click="reset">{{ tx(TEXT.reset) }}</GBButton>
          </div>
          <ThemePreview scheme="light" :tokens="tokens" />
          <ThemePreview scheme="dark" :tokens="tokens" />
        </div>
        <CodePreview title="theme.css" :code="themeCss" />
      </li>

      <li class="tk-guide__step">
        <h3 class="tk-guide__heading">{{ tx(TEXT.step3) }}</h3>
        <p class="tk-guide__text"><CodeText :text="tx(TEXT.step3Text)" /></p>
        <CodePreview title="App.vue" :code="GUIDE_APP" />
      </li>

      <li class="tk-guide__step">
        <h3 class="tk-guide__heading">{{ tx(TEXT.step4) }}</h3>
        <p class="tk-guide__text">{{ tx(TEXT.step4Text) }}</p>
        <CodePreview title="MiPanel.vue" :code="GUIDE_OWN" />
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive } from 'vue'
import GBButton from '@/forms/components/GBButton.vue'
import GBInput from '@/forms/components/GBInput.vue'
import GBSlider from '@/forms/components/GBSlider.vue'
import { useLocale } from '@/core/composables/useLocale'
import CodePreview from './CodePreview.vue'
import CodeText from './CodeText.vue'
import ThemePreview from './ThemePreview.vue'
import type { LocalizedText } from '../types'
import {
  DEFAULT_THEME_DRAFT,
  MIN_MARK_CONTRAST,
  buildThemeCss,
  buildThemeTokens,
  primaryContrast,
  type ThemeDraft,
} from '../utils/themeBuilder'
import { GUIDE_APP, GUIDE_MAIN, GUIDE_OWN } from '../utils/themeGuide'
import { usePlaygroundText } from '../utils/text'

/**
 * Guía para usar los tokens en una aplicación: cuatro pasos con su código, y
 * un editor que genera el `theme.css` mientras se ve aplicado a unos
 * componentes en los dos temas.
 */
const MAX_RADIUS = 20
const COLOR_FIELDS = [
  { key: 'primaryLight', label: { es: 'Color principal en claro', en: 'Primary color in light' } },
  { key: 'primaryDark', label: { es: 'Color principal en oscuro', en: 'Primary color in dark' } },
] as const
const TEXT = {
  title: { es: 'Cómo usarlos en tu aplicación', en: 'How to use them in your app' },
  step1: { es: '1. Carga los estilos', en: '1. Load the styles' },
  step1Text: {
    es: 'En `main.ts`, los de la librería y después los tuyos.',
    en: "In `main.ts`, the library's first and then yours.",
  },
  step2: { es: '2. Cambia lo que quieras', en: '2. Change whatever you want' },
  step2Text: {
    es: 'Elige los colores, las esquinas y la letra, y copia el `theme.css`. Solo lleva lo que cambia: el resto sigue con los valores de la librería.',
    en: "Pick the colors, the corners and the font, and copy the `theme.css`. It only holds what changes: everything else keeps the library's values.",
  },
  corners: { es: 'Esquinas', en: 'Corners' },
  font: { es: 'Letra', en: 'Font' },
  fontHint: {
    es: 'Tu aplicación tiene que cargarla. Aquí se ve si está instalada en tu equipo.',
    en: 'Your app has to load it. Here it shows if it is installed on your computer.',
  },
  reset: { es: 'Volver a los valores de la librería', en: "Back to the library's values" },
  step3: { es: '3. Elige claro u oscuro', en: '3. Choose light or dark' },
  step3Text: {
    es: '`provideTheme` avisa a los componentes de la librería, y la clase hace que también cambie lo que escribas tú con los tokens.',
    en: "`provideTheme` tells the library's components, and the class makes whatever you write with the tokens change too.",
  },
  step4: {
    es: '4. Úsalos en tus componentes (opcional)',
    en: '4. Use them in your components (optional)',
  },
  step4Text: {
    es: 'Así tus pantallas combinan con la librería y siguen el tema.',
    en: 'That way your screens match the library and follow the theme.',
  },
  light: { es: 'claro', en: 'light' },
  dark: { es: 'oscuro', en: 'dark' },
  modeRatio: { es: '{mode} ({ratio}:1)', en: '{mode} ({ratio}:1)' },
  lowContrast: {
    es: 'Se distingue poco del fondo en {modes}. El mínimo recomendado es {min}:1.',
    en: 'It barely stands out from the background in {modes}. The recommended minimum is {min}:1.',
  },
  and: { es: ' y en ', en: ' and in ' },
} satisfies Record<string, LocalizedText>

const { formatNumber } = useLocale()
const { tx } = usePlaygroundText()

const draft = reactive<ThemeDraft>({ ...DEFAULT_THEME_DRAFT })

/** `GBInput` admite números y `null`; aquí siempre es texto. */
const fontFamily = computed({
  get: () => draft.fontFamily,
  set: (value: string | number | null) => (draft.fontFamily = String(value ?? '')),
})
const tokens = computed(() => buildThemeTokens(draft))
const themeCss = computed(() => buildThemeCss(tokens.value))
const lowContrastText = computed(() => {
  const low = (['light', 'dark'] as const)
    .map((mode) => ({ mode, ratio: primaryContrast(draft, mode) }))
    .filter(({ ratio }) => ratio < MIN_MARK_CONTRAST)
    .map(({ mode, ratio }) =>
      tx(TEXT.modeRatio, {
        mode: tx(mode === 'dark' ? TEXT.dark : TEXT.light),
        ratio: formatNumber(ratio, { maximumFractionDigits: 1 }),
      }),
    )
  if (low.length === 0) return ''
  return tx(TEXT.lowContrast, { modes: low.join(tx(TEXT.and)), min: MIN_MARK_CONTRAST })
})

function reset(): void {
  Object.assign(draft, DEFAULT_THEME_DRAFT)
}
</script>

<style scoped lang="scss">
.tk-guide {
  display: grid;
  gap: var(--gb-space-4);

  &__title {
    margin: 0;
    font-size: var(--gb-font-size-xl);
  }

  &__steps {
    display: grid;
    gap: var(--gb-space-5);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__step {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gb-space-3);
    padding: var(--gb-space-5);
    background: var(--pg-surface);
    border: 1px solid var(--pg-border);
    border-radius: var(--gb-radius-lg);
  }

  &__heading {
    margin: 0;
    font-size: var(--gb-font-size-md);
  }

  &__text {
    max-width: 820px;
    margin: 0;
    color: var(--pg-text-muted);
    font-size: var(--gb-font-size-sm);
  }
}

.tk-editor {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
  gap: var(--gb-space-4);

  &__fields {
    display: flex;
    flex-direction: column;
    gap: var(--gb-space-4);
    align-items: stretch;
  }

  &__color {
    display: flex;
    gap: var(--gb-space-3);
    align-items: center;
    font-size: var(--gb-font-size-sm);
    cursor: pointer;

    code {
      display: block;
      color: var(--pg-text-muted);
      font-size: var(--gb-font-size-xs);
    }
  }

  &__picker {
    width: 44px;
    height: 36px;
    padding: 2px;
    background: none;
    border: 1px solid var(--pg-border);
    border-radius: var(--gb-radius);
    cursor: pointer;
  }

  &__warning {
    margin: 0;
    color: var(--gb-color-danger);
    font-size: var(--gb-font-size-sm);
  }
}
</style>
