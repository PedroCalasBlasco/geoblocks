<template>
  <section class="tk-guide" aria-labelledby="tk-guide-title">
    <h2 id="tk-guide-title" class="tk-guide__title">Cómo usarlos en tu aplicación</h2>

    <ol class="tk-guide__steps">
      <li class="tk-guide__step">
        <h3 class="tk-guide__heading">1. Carga los estilos</h3>
        <p class="tk-guide__text">
          En <code>main.ts</code>, los de la librería y después los tuyos.
        </p>
        <CodePreview title="main.ts" :code="GUIDE_MAIN" />
      </li>

      <li class="tk-guide__step">
        <h3 class="tk-guide__heading">2. Cambia lo que quieras</h3>
        <p class="tk-guide__text">
          Elige los colores, las esquinas y la letra, y copia el <code>theme.css</code>. Solo lleva
          lo que cambia: el resto sigue con los valores de la librería.
        </p>
        <div class="tk-editor">
          <div class="tk-editor__fields">
            <label v-for="field in COLOR_FIELDS" :key="field.key" class="tk-editor__color">
              <input v-model="draft[field.key]" type="color" class="tk-editor__picker" />
              <span>
                {{ field.label }}
                <code>{{ draft[field.key] }}</code>
              </span>
            </label>
            <p v-if="lowContrastText" class="tk-editor__warning" role="status">
              {{ lowContrastText }}
            </p>
            <GBSlider
              v-model="draft.radius"
              label="Esquinas"
              :max="MAX_RADIUS"
              :format="(value) => `${value} px`"
            />
            <GBInput
              v-model="fontFamily"
              label="Letra"
              placeholder="'Inter', sans-serif"
              hint="Tu aplicación tiene que cargarla. Aquí se ve si está instalada en tu equipo."
              clearable
            />
            <GBButton size="sm" @click="reset">Volver a los valores de la librería</GBButton>
          </div>
          <ThemePreview scheme="light" :tokens="tokens" />
          <ThemePreview scheme="dark" :tokens="tokens" />
        </div>
        <CodePreview title="theme.css" :code="themeCss" />
      </li>

      <li class="tk-guide__step">
        <h3 class="tk-guide__heading">3. Elige claro u oscuro</h3>
        <p class="tk-guide__text">
          <code>provideTheme</code> avisa a los componentes de la librería, y la clase hace que
          también cambie lo que escribas tú con los tokens.
        </p>
        <CodePreview title="App.vue" :code="GUIDE_APP" />
      </li>

      <li class="tk-guide__step">
        <h3 class="tk-guide__heading">4. Úsalos en tus componentes (opcional)</h3>
        <p class="tk-guide__text">Así tus pantallas combinan con la librería y siguen el tema.</p>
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
import ThemePreview from './ThemePreview.vue'
import {
  DEFAULT_THEME_DRAFT,
  MIN_MARK_CONTRAST,
  buildThemeCss,
  buildThemeTokens,
  primaryContrast,
  type ThemeDraft,
} from '../utils/themeBuilder'
import { GUIDE_APP, GUIDE_MAIN, GUIDE_OWN } from '../utils/themeGuide'

/**
 * Guía para usar los tokens en una aplicación: cuatro pasos con su código, y
 * un editor que genera el `theme.css` mientras se ve aplicado a unos
 * componentes en los dos temas.
 */
const MAX_RADIUS = 20
const COLOR_FIELDS = [
  { key: 'primaryLight', label: 'Color principal en claro' },
  { key: 'primaryDark', label: 'Color principal en oscuro' },
] as const

const { formatNumber } = useLocale()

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
    .map(
      ({ mode, ratio }) =>
        `${mode === 'dark' ? 'oscuro' : 'claro'} (${formatNumber(ratio, { maximumFractionDigits: 1 })}:1)`,
    )
  if (low.length === 0) return ''
  return `Se distingue poco del fondo en ${low.join(' y en ')}. El mínimo recomendado es ${MIN_MARK_CONTRAST}:1.`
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
