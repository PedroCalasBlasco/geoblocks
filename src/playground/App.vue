<template>
  <div class="pg-app" :class="{ 'gb-dark': resolvedMode === 'dark' }">
    <nav class="pg-view-switch" :aria-label="tx(TEXT.viewSwitch)">
      <button
        v-for="view in VIEW_MODES"
        :key="view"
        type="button"
        class="pg-view-switch__button"
        :class="{ 'pg-view-switch__button--active': viewMode === view }"
        :aria-pressed="viewMode === view"
        @click="handleViewChange(view)"
      >
        {{ tx(VIEW_LABELS[view]) }}
      </button>
      <!-- Tema e idioma globales: aplican a todas las vistas. -->
      <div class="pg-app__settings">
        <div class="pg-theme-toggle" role="group" :aria-label="tx(TEXT.language)">
          <button
            v-for="lang in locales"
            :key="lang"
            type="button"
            class="pg-theme-toggle__button"
            :class="{ 'pg-theme-toggle__button--active': locale === lang }"
            :aria-pressed="locale === lang"
            @click="setLocale(lang)"
          >
            {{ lang.toUpperCase() }}
          </button>
        </div>
        <div class="pg-theme-toggle" role="group" :aria-label="tx(TEXT.theme)">
          <button
            v-for="m in modes"
            :key="m"
            type="button"
            class="pg-theme-toggle__button"
            :class="{ 'pg-theme-toggle__button--active': mode === m }"
            :aria-pressed="mode === m"
            @click="setMode(m)"
          >
            {{ tx(MODE_LABELS[m]) }}
          </button>
        </div>
      </div>
    </nav>

    <div class="pg-app__body">
      <template v-if="isCatalogView(viewMode)">
        <PlaygroundSidebar
          :key="viewMode"
          :view="viewMode"
          :active-id="activeId"
          @select="activeId = $event"
        />

        <main class="pg-main">
          <header class="pg-main__header">
            <div>
              <h1 class="pg-main__title">{{ tx(entry.title ?? entry.name) }}</h1>
              <p class="pg-main__category">{{ tx(category.label) }}</p>
            </div>
          </header>

          <div class="pg-main__grid">
            <section
              class="pg-card pg-card--preview"
              :class="{ 'pg-card--wide': category.preview === 'canvas' }"
              :aria-label="tx(TEXT.livePreview)"
            >
              <h2 class="pg-card__heading">
                {{ tx(TEXT.preview) }}
                <span v-if="renderedWith" class="pg-engine-badge">
                  {{ tx(TEXT.drawnWith) }} {{ engineLabel(renderedWith) }}
                </span>
              </h2>
              <EntryGuidePanel v-if="entry.guide" :guide="entry.guide" />
              <PreviewCanvas v-if="category.preview === 'canvas'" :key="activeId">
                <component :is="entry.component" v-bind="previewProps">
                  <template v-if="entry.slotDefault !== undefined" #default>{{
                    slotContent
                  }}</template>
                </component>
              </PreviewCanvas>
              <div v-else class="pg-preview__stage" :style="stageStyle">
                <!--
                  `:key="activeId"` fuerza a Vue a desmontar/remontar en vez de
                  parchear en sitio: varias entradas (todas las de "gb-map" y
                  "layers") comparten el mismo componente `GBMap`, así que sin
                  key, cambiar entre ellas reutiliza la MISMA instancia viva y
                  le empuja un salto brusco de center/zoom/layers por props
                  reactivas en vez de una recreación limpia — Leaflet no lo
                  soporta bien y lanza errores internos (`setView` a mitad de
                  una animación de zoom con capas cambiando a la vez).
                -->
                <component :is="entry.component" :key="activeId" v-bind="previewProps">
                  <template v-if="entry.slotDefault !== undefined" #default>{{
                    slotContent
                  }}</template>
                </component>
              </div>
              <h3 class="pg-card__subheading">{{ tx(TEXT.emittedEvents) }}</h3>
              <EventLog :entries="logEntries" />
              <h3 class="pg-card__subheading">{{ tx(TEXT.code) }}</h3>
              <CodePreview :code="code" />
              <template v-for="example in entry.examples ?? []" :key="tx(example.title)">
                <h3 class="pg-card__subheading">{{ tx(example.title) }}</h3>
                <p v-if="example.description" class="pg-card__example-note">
                  {{ tx(example.description) }}
                </p>
                <CodePreview :code="example.code" />
              </template>
            </section>

            <section class="pg-card" :aria-label="tx(TEXT.propsEditor)">
              <h2 class="pg-card__heading">Props</h2>
              <PropsEditor
                :schema="entry.propsSchema"
                :values="propValues"
                @update-field="updateField"
              />
              <div v-if="entry.slotDefault !== undefined" class="pg-slot-editor">
                <label class="pg-slot-editor__label" for="slot-content">{{
                  tx(TEXT.slotContent)
                }}</label>
                <input
                  id="slot-content"
                  v-model="slotContent"
                  type="text"
                  class="pg-slot-editor__input"
                />
              </div>
            </section>

            <section class="pg-card" :aria-label="tx(TEXT.docs)">
              <h2 class="pg-card__heading">{{ tx(TEXT.docs) }}</h2>
              <DocsPanel :entry="entry" />
            </section>
          </div>
        </main>
      </template>

      <WidgetPlayground v-else-if="viewMode === 'composer'" class="pg-app__composer" />
      <StylesPage
        v-else-if="viewMode === 'styles'"
        class="pg-app__styles"
        :initial-preset-id="hashView === 'styles' ? hashEntry : undefined"
      />
      <TokensPage v-else class="pg-app__tokens" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
// Como en cualquier proyecto con Vite: el worker de MapLibre lo prepara el bundler del proyecto.
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { defined } from '@/core/utils/defined'
import PlaygroundSidebar from './components/PlaygroundSidebar.vue'
import PropsEditor from './components/PropsEditor.vue'
import CodePreview from './components/CodePreview.vue'
import DocsPanel from './components/DocsPanel.vue'
import EntryGuidePanel from './components/EntryGuidePanel.vue'
import EventLog, { type LogEntry } from './components/EventLog.vue'
import WidgetPlayground from './components/WidgetPlayground.vue'
import TokensPage from './components/TokensPage.vue'
import StylesPage from './components/StylesPage.vue'
import { registry, getEntry, type RegistryEntry } from './registry'
import { buildSnippet, getCategory, type CatalogView } from './propTypes'
import PreviewCanvas from './components/PreviewCanvas.vue'
import { provideTheme } from '@/core/composables/useTheme'
import { provideIcons } from '@/core/composables/useIcons'
import { playgroundIcons } from './utils/icons'
import { provideLocale, type LocaleCode } from '@/core/composables/useLocale'
import { provideMaplibreWorker } from '@/map/composables/useMaplibreWorker'
import type { ThemeMode } from '@/core/types/theme'
import type { LocalizedText } from './types'
import { usePlaygroundText } from './utils/text'

const modes: ThemeMode[] = ['light', 'dark', 'auto']
const MODE_LABELS: Record<ThemeMode, LocalizedText> = {
  light: { es: 'Claro', en: 'Light' },
  dark: { es: 'Oscuro', en: 'Dark' },
  auto: { es: 'Auto', en: 'Auto' },
}
const TEXT = {
  viewSwitch: { es: 'Modo del playground', en: 'Playground mode' },
  language: { es: 'Idioma', en: 'Language' },
  theme: { es: 'Tema', en: 'Theme' },
  livePreview: { es: 'Vista previa en vivo', en: 'Live preview' },
  preview: { es: 'Vista previa', en: 'Preview' },
  drawnWith: { es: 'Dibujado con', en: 'Drawn with' },
  emittedEvents: { es: 'Eventos emitidos', en: 'Emitted events' },
  code: { es: 'Código', en: 'Code' },
  propsEditor: { es: 'Editor de props', en: 'Props editor' },
  slotContent: { es: 'Contenido (slot)', en: 'Content (slot)' },
  docs: { es: 'Documentación', en: 'Documentation' },
} satisfies Record<string, LocalizedText>
const locales: LocaleCode[] = ['es', 'en', 'en-US']

/**
 * Alterna entre los dos catálogos (la galería y los componentes básicos), el
 * compositor de widgets sobre un mapa, los tokens de diseño y el banco de
 * pruebas de estilos.
 */
type ViewMode = CatalogView | 'composer' | 'tokens' | 'styles'
/** Vistas, en el orden de la barra superior. */
const VIEW_MODES: ViewMode[] = ['gallery', 'composer', 'basics', 'tokens', 'styles']
const VIEW_LABELS: Record<ViewMode, LocalizedText> = {
  gallery: { es: 'Galería de componentes', en: 'Component gallery' },
  composer: { es: 'Compositor sobre mapa', en: 'Map composer' },
  basics: { es: 'Básicos', en: 'Basics' },
  tokens: { es: 'Tokens de diseño', en: 'Design tokens' },
  styles: { es: 'Estilos', en: 'Styles' },
}

// La vista (y, en los catálogos, el componente) va en el hash para poder enlazar
// directamente a ella: `#tokens`, `#composer`, `#gallery/gb-hydrograph-chart`,
// `#basics/gb-button`, `#styles/choropleth` (el banco de estilos escribe él mismo su preset).
const [hashView, hashEntry] = window.location.hash.slice(1).split('/')
/** Último componente visto en cada catálogo, para volver a él al cambiar de vista. */
const lastIds: Record<CatalogView, string> = {
  gallery: firstIdOf('gallery'),
  basics: firstIdOf('basics'),
}
let nextLogId = 0
const ENGINE_LABELS: Record<string, LocalizedText> = {
  echarts: { es: 'ECharts (un lienzo canvas)', en: 'ECharts (one canvas)' },
  chartjs: { es: 'Chart.js (un lienzo canvas por panel)', en: 'Chart.js (one canvas per panel)' },
}

const { mode, resolvedMode, setMode } = provideTheme('auto')

// Idioma de los textos y formatos de todos los componentes del playground.
const { locale, setLocale } = provideLocale('es')
const { tx } = usePlaygroundText(locale)
// Iconos por nombre ('mdi:layers', 'tabler:map', 'mdi-layers'), como en un proyecto.
provideIcons(playgroundIcons)
provideMaplibreWorker(maplibreWorkerUrl)

const viewMode = ref<ViewMode>(initialView())
const activeId = ref<string>(
  registry.find((entry) => entry.id === hashEntry)?.id ??
    lastIds[isCatalogView(viewMode.value) ? viewMode.value : 'gallery'],
)

/**
 * Valores de props del preview. Las claves declaradas en `propsSchema` son
 * primitivas y editables desde `PropsEditor`; `staticProps` puede añadir
 * además claves complejas no editables (arrays, objetos, `Date`...) que los
 * `bindings` del registro sincronizan en vivo con lo que emite el widget.
 */
const propValues = reactive<Record<string, unknown>>({})
const slotContent = ref('')
const logEntries = ref<LogEntry[]>([])

/**
 * Motor con el que se ha dibujado de verdad la gráfica (evento `ready`): los
 * dos motores se ven casi iguales a propósito, así que sin esto no se nota el cambio.
 */
const renderedWith = ref<string | null>(null)

const entry = computed(() => getEntry(activeId.value) ?? defined(registry[0]))
/** Alto propio de la vista previa, si la entrada lo pide (ver `RegistryEntry.stageHeight`). */
const stageStyle = computed(() =>
  entry.value.stageHeight ? { height: `${entry.value.stageHeight}px` } : undefined,
)
const category = computed(() => getCategory(entry.value.category))

const liveListeners = computed(() => entry.value.bindings?.(propValues, logEvent) ?? {})

const previewProps = computed(() => {
  const listeners = liveListeners.value as Record<
    string,
    ((...args: unknown[]) => void) | undefined
  >
  return {
    ...(entry.value.toProps ? entry.value.toProps(propValues) : propValues),
    ...listeners,
    ...(category.value.key === 'charts'
      ? {
          onReady: (event: unknown) => {
            renderedWith.value = (event as { library: string }).library
            listeners.onReady?.(event)
          },
        }
      : {}),
  }
})

const code = computed(
  () =>
    entry.value.toSnippet?.(propValues) ??
    entry.value.codeOverride ??
    buildSnippet(
      entry.value.name,
      entry.value.propsSchema,
      propValues,
      entry.value.slotDefault !== undefined ? slotContent.value : undefined,
    ),
)

watch([viewMode, activeId], ([view, id]) => {
  if (view === 'styles') return
  history.replaceState(null, '', isCatalogView(view) ? `#${view}/${id}` : `#${view}`)
})

watch(activeId, resetState, { immediate: true })
watch(activeId, () => (renderedWith.value = null))

function engineLabel(library: string): string {
  const label = ENGINE_LABELS[library]
  return label ? tx(label) : library
}

function isCatalogView(view: ViewMode): view is CatalogView {
  return view === 'gallery' || view === 'basics'
}

/** Catálogo en el que sale un componente, según su categoría. */
function catalogOf(entry: RegistryEntry): CatalogView {
  return getCategory(entry.category).view
}

function firstIdOf(view: CatalogView): string {
  return defined(registry.find((entry) => catalogOf(entry) === view)).id
}

/**
 * Vista del hash. En un enlace a un componente manda su catálogo: los
 * `#gallery/...` a los que hoy son básicos siguen funcionando.
 */
function initialView(): ViewMode {
  const view = VIEW_MODES.find((mode) => mode === hashView) ?? 'gallery'
  const linked = registry.find((entry) => entry.id === hashEntry)
  return isCatalogView(view) && linked ? catalogOf(linked) : view
}

function handleViewChange(view: ViewMode): void {
  lastIds[catalogOf(entry.value)] = activeId.value
  if (isCatalogView(view)) activeId.value = lastIds[view]
  viewMode.value = view
}

function resetState(): void {
  for (const key of Object.keys(propValues)) delete propValues[key]
  for (const field of entry.value.propsSchema.filter((f) => !f.docOnly)) {
    // Copia: el editor JSON no debe tocar los datos de ejemplo del registro.
    propValues[field.key] =
      typeof field.default === 'object' ? structuredClone(field.default) : field.default
  }
  Object.assign(propValues, entry.value.staticProps ?? {})
  slotContent.value = entry.value.slotDefault ?? ''
  logEntries.value = []
}

function updateField(key: string, value: unknown): void {
  propValues[key] = value
}

function logEvent(name: string, payload?: unknown): void {
  logEntries.value = [
    { id: nextLogId++, name, payload, time: new Date().toLocaleTimeString('es-ES') },
    ...logEntries.value,
  ].slice(0, 20)
}
</script>

<style scoped lang="scss">
/* La clase .gb-dark va aquí y no en <body>: el fondo y el texto se pintan aquí
   para que sigan al tema en todas las vistas. */
.pg-app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--pg-surface-muted);
  color: var(--pg-text);
}
.pg-view-switch {
  display: flex;
  gap: 8px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--pg-border);
  &__button {
    border: 1px solid var(--pg-border);
    background: none;
    color: var(--pg-text);
    border-radius: 8px;
    padding: 6px 14px;
    font-size: 0.8rem;
    cursor: pointer;

    &--active {
      background-color: var(--pg-primary);
      border-color: var(--pg-primary);
      color: var(--pg-primary-contrast);
    }
  }
}
.pg-app {
  &__body {
    flex: 1;
    display: grid;
    grid-template-columns: 220px 1fr;
    min-height: 0;
  }

  &__tokens,
  &__styles {
    grid-column: 1 / -1;
  }

  &__composer {
    grid-column: 1 / -1;
    padding: 20px 28px 40px;
    min-height: 0;
  }
}

.pg-main {
  padding: 20px 28px 40px;
  overflow-y: auto;
}

.pg-app__settings {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.pg-main {
  &__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 20px;
    gap: 16px;
    flex-wrap: wrap;
  }

  &__title {
    margin: 0;
    font-size: 1.5rem;
  }

  &__category {
    margin: 2px 0 0;
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--pg-text-muted);
  }
}

.pg-theme-toggle {
  display: inline-flex;
  border: 1px solid var(--pg-border);
  border-radius: 8px;
  overflow: hidden;
  &__button {
    border: none;
    background: none;
    color: var(--pg-text);
    padding: 6px 12px;
    font-size: 0.75rem;
    cursor: pointer;
    text-transform: capitalize;

    &--active {
      background-color: var(--pg-primary);
      color: var(--pg-primary-contrast);
    }
  }
}

.pg-main__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
}

.pg-card {
  background-color: var(--pg-surface);
  border: 1px solid var(--pg-border);
  border-radius: 12px;
  padding: 16px 18px;

  &--preview {
    grid-row: span 2;
  }

  &__heading {
    margin: 0 0 12px;
    font-size: 0.95rem;
  }

  &__subheading {
    margin: 16px 0 8px;
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--pg-text-muted);
  }
}

.pg-preview__stage {
  position: relative;
  height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  border-radius: 8px;
  background-image:
    linear-gradient(45deg, var(--pg-surface-muted) 25%, transparent 25%),
    linear-gradient(-45deg, var(--pg-surface-muted) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, var(--pg-surface-muted) 75%),
    linear-gradient(-45deg, transparent 75%, var(--pg-surface-muted) 75%);
  background-size: 20px 20px;
  background-position:
    0 0,
    0 10px,
    10px -10px,
    -10px 0px;
}

.pg-slot-editor {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 16px;

  &__label {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--pg-text-muted);
  }

  &__input {
    padding: 6px 8px;
    border-radius: 6px;
    border: 1px solid var(--pg-border);
    background-color: var(--pg-surface);
    color: var(--pg-text);
    font-size: 0.85rem;
  }
}

@media (max-width: 900px) {
  .pg-app__body {
    grid-template-columns: 1fr;
  }
  .pg-main__grid {
    grid-template-columns: 1fr;
  }
  .pg-card--preview {
    grid-row: auto;
  }
}

/* El lienzo de componentes no-mapa ocupa todo el ancho para poder probar escritorio. */
.pg-card--wide {
  grid-column: 1 / -1;
}
.pg-engine-badge {
  margin-left: 10px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--pg-surface-muted);
  border: 1px solid var(--pg-border);
  color: var(--pg-text-muted);
  font-size: 0.72rem;
  font-weight: 500;
  vertical-align: middle;
}
.pg-card__example-note {
  margin: 0 0 8px;
  font-size: 0.8rem;
  line-height: 1.45;
  color: var(--pg-text-muted);
}
</style>
