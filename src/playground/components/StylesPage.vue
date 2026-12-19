<template>
  <div class="st-page">
    <aside class="st-page__presets">
      <StylePresetCatalog :active-id="activePreset.id" @select="selectPreset" />
    </aside>

    <main class="st-page__main">
      <header class="st-page__header">
        <h1 class="st-page__title">{{ tx(activePreset.name) }}</h1>
        <p class="st-page__intro">
          <template v-for="(chunk, index) in descriptionChunks" :key="index">
            <code v-if="index % 2 === 1">{{ chunk }}</code>
            <template v-else>{{ chunk }}</template>
          </template>
        </p>
      </header>

      <div class="st-toolbar">
        <div class="st-toggle" role="group" :aria-label="tx(TEXT.engine)">
          <button
            v-for="mode in ENGINE_MODES"
            :key="mode"
            type="button"
            class="st-toggle__button"
            :class="{ 'st-toggle__button--active': engineMode === mode }"
            :aria-pressed="engineMode === mode"
            @click="engineMode = mode"
          >
            {{ tx(ENGINE_MODE_LABELS[mode]) }}
          </button>
        </div>
        <label class="st-toolbar__field">
          {{ tx(TEXT.data) }}
          <select v-model="dataset" class="st-toolbar__select">
            <option v-for="option in DATASETS" :key="option" :value="option">
              {{ tx(TESTBED_DATASET_LABELS[option]) }}
            </option>
          </select>
        </label>
        <label class="st-toolbar__field">
          {{ tx(TEXT.basemap) }}
          <select v-model="basemap" class="st-toolbar__select">
            <option v-for="option in basemaps" :key="option.id" :value="option.id">
              {{ option.name }}
            </option>
          </select>
        </label>
        <label class="st-toolbar__field">
          {{ tx(TEXT.opacity) }}
          <input v-model.number="opacity" type="range" min="0" max="1" step="0.05" />
          <output class="st-toolbar__value">{{ opacity.toFixed(2) }}</output>
        </label>
        <span class="st-toolbar__value">{{ tx(TEXT.zoom, { zoom: zoom.toFixed(1) }) }}</span>
      </div>

      <div class="st-page__maps" :class="{ 'st-page__maps--compare': libraries.length > 1 }">
        <StyleTestbedMap
          v-for="library in libraries"
          :key="library"
          v-model:center="center"
          v-model:zoom="zoom"
          v-model:pitch="pitch"
          :map-library="library"
          :layers="layers"
          :basemaps="basemaps"
          :basemap="basemap"
          @update:basemap="basemap = $event"
          @select="selected = $event"
        />
      </div>

      <section v-if="!isRaster" class="st-page__selection" :aria-label="tx(TEXT.selected)">
        <h2 class="st-page__heading">{{ tx(TEXT.selected) }}</h2>
        <pre v-if="selected" class="st-page__properties">{{ selectedProperties }}</pre>
        <p v-else class="st-page__hint">{{ tx(TEXT.selectHint) }}</p>
      </section>

      <CodePreview :code="code" />
    </main>

    <aside
      class="st-page__editor"
      :class="{ 'st-page__editor--with-controls': controlSections.length > 0 }"
      :aria-label="tx(TEXT.editor)"
    >
      <template v-if="controlSections.length > 0">
        <h2 class="st-page__heading">{{ tx(TEXT.controls) }}</h2>
        <StyleControls
          :style-value="style"
          :sections="controlSections"
          :properties="dataProperties"
          @change="handleStyleChange"
        />
      </template>
      <div class="st-page__editor-header">
        <h2 class="st-page__heading">
          <label for="st-style-json">LayerStyle (JSON)</label>
        </h2>
        <button type="button" class="st-toggle__button st-page__reset" @click="resetStyle">
          {{ tx(TEXT.reset) }}
        </button>
      </div>
      <JsonField id="st-style-json" :value="style" @change="handleStyleChange" />
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import CodePreview from './CodePreview.vue'
import JsonField from './JsonField.vue'
import StyleControls from './StyleControls.vue'
import StylePresetCatalog from './StylePresetCatalog.vue'
import StyleTestbedMap from './StyleTestbedMap.vue'
import type { FeatureSelectedEvent, LayerConfig } from '@/map/types/layers'
import type { MapLibraryOption } from '@/map/types/map'
import type { LayerStyle } from '@/map/types/style'
import type { LocalizedText } from '../types'
import { defined } from '@/core/utils/defined'
import { basemapExamples } from '../utils/basemapExamples'
import { STYLE_CONTROL_SECTIONS_BY_GROUP } from '../utils/styleControls'
import { getStylePreset } from '../utils/stylePresets'
import { summarizeProperties, vectorFieldProperties } from '../utils/styleDataControls'
import {
  TESTBED_CENTER,
  TESTBED_DATA,
  TESTBED_DATASET_LABELS,
  TESTBED_DATASET_VIEWS,
  TESTBED_FIELDS,
  TESTBED_IMAGE_LAYERS,
  TESTBED_ZOOM,
  isFieldDataset,
  isRasterDataset,
  type TestbedDataset,
} from '../utils/styleTestbedData'
import { localize, usePlaygroundText } from '../utils/text'

/**
 * Banco de pruebas de estilos (vista "Estilos" del playground): un catálogo
 * de `LayerStyle` sobre datos sintéticos, con el JSON editable en vivo, el
 * motor a elegir (o los dos lado a lado) y el `LayerConfig` resultante listo
 * para copiar. El tema y el idioma son los globales de la barra superior.
 */
/** Un motor, o los dos lado a lado con la vista sincronizada para ver si pintan igual. */
type EngineMode = MapLibraryOption | 'compare'
const ENGINE_MODES: EngineMode[] = ['leaflet', 'maplibre', 'compare']
const ENGINE_MODE_LABELS: Record<EngineMode, LocalizedText> = {
  leaflet: 'Leaflet',
  maplibre: 'MapLibre',
  compare: { es: 'Comparar', en: 'Compare' },
}
const TEXT = {
  engine: { es: 'Motor del mapa', en: 'Map engine' },
  data: { es: 'Datos', en: 'Data' },
  basemap: { es: 'Mapa base', en: 'Basemap' },
  opacity: { es: 'Opacidad de la capa', en: 'Layer opacity' },
  zoom: { es: 'Zoom {zoom}', en: 'Zoom {zoom}' },
  selected: { es: 'Elemento seleccionado', en: 'Selected feature' },
  selectHint: {
    es: 'Haz clic en un elemento del mapa para ver su estado seleccionado y sus propiedades.',
    en: 'Click a feature on the map to see its selected state and its properties.',
  },
  editor: { es: 'Editor del estilo', en: 'Style editor' },
  controls: { es: 'Controles', en: 'Controls' },
  reset: { es: 'Restablecer', en: 'Reset' },
} satisfies Record<string, LocalizedText>
const DATASETS = Object.keys(TESTBED_DATASET_LABELS) as TestbedDataset[]
/** Los mapas base de CARTO ya piden clave de API: aquí solo los que funcionan sin ella. */
const KEYED_BASEMAPS = new Set(['positron', 'dark-matter'])
const LAYER_ID = 'style-testbed'

const props = defineProps<{
  /** Preset con el que se abre (del hash `#styles/<id>`). */
  initialPresetId?: string
}>()

const { tx } = usePlaygroundText()

const activePreset = shallowRef(getStylePreset(props.initialPresetId ?? ''))
const style = shallowRef<LayerStyle>(structuredClone(activePreset.value.style))
const dataset = ref<TestbedDataset>(activePreset.value.dataset)
const engineMode = ref<EngineMode>('leaflet')
const opacity = ref(1)
const center = ref<[number, number]>([...TESTBED_CENTER])
const zoom = ref(TESTBED_ZOOM)
const pitch = ref(activePreset.value.pitch ?? 0)
const selected = shallowRef<FeatureSelectedEvent | null>(null)

const basemaps = basemapExamples.filter(({ id }) => !KEYED_BASEMAPS.has(id))
const basemap = ref(defined(basemaps[0], 'mapa base de ejemplo').id)

const libraries = computed<MapLibraryOption[]>(() =>
  engineMode.value === 'compare' ? ['leaflet', 'maplibre'] : [engineMode.value],
)

const layers = computed<LayerConfig[]>(() => {
  const common = {
    id: LAYER_ID,
    name: tx(activePreset.value.name),
    visible: true,
    opacity: opacity.value,
    style: style.value,
  }
  const source = dataset.value
  return [
    isRasterDataset(source)
      ? {
          ...common,
          type: TESTBED_IMAGE_LAYERS[source].type,
          options: TESTBED_IMAGE_LAYERS[source].options,
        }
      : { ...common, type: 'geojson', options: { data: TESTBED_DATA[source] } },
  ]
})

const isRaster = computed(() => isRasterDataset(dataset.value))
/** La capa de imagen del conjunto (teselas o campo de vectores), o `null` si es vectorial. */
const imageLayer = computed(() =>
  isRasterDataset(dataset.value) ? TESTBED_IMAGE_LAYERS[dataset.value] : null,
)
/** La descripción partida por las comillas invertidas: los trozos impares son código. */
// Cada grupo de presets enseña sus controles; los que no tienen se editan en el JSON.
const controlSections = computed(
  () => STYLE_CONTROL_SECTIONS_BY_GROUP[activePreset.value.group] ?? [],
)
// Las propiedades de los datos que se ven, para los modos que dependen de ellas.
// Un campo de vectores tiene la velocidad y sus bandas, de las que dependen las partículas.
const dataProperties = computed(() => {
  if (isFieldDataset(dataset.value)) return vectorFieldProperties(TESTBED_FIELDS[dataset.value])
  if (isRasterDataset(dataset.value)) return []
  return summarizeProperties(TESTBED_DATA[dataset.value].features)
})
const descriptionChunks = computed(() => tx(activePreset.value.description).split('`'))
const selectedProperties = computed(() => JSON.stringify(selected.value?.properties ?? {}, null, 2))

/** El ayudante del preset, mientras el estilo sea el que devuelve (sin editar). */
const helper = computed(() => {
  const presetHelper = activePreset.value.helper
  const isUntouched = JSON.stringify(style.value) === JSON.stringify(activePreset.value.style)
  return presetHelper && isUntouched ? presetHelper : null
})

const code = computed(() => {
  const styleCode =
    helper.value?.call ?? JSON.stringify(style.value, null, 2).replace(/\n/g, '\n  ')
  const importLine = helper.value
    ? `import { ${helper.value.name}, type LayerConfig } from '@pedrocalasblasco/geoblocks/map'`
    : "import type { LayerConfig } from '@pedrocalasblasco/geoblocks/map'"
  return [
    importLine,
    '',
    'const layer: LayerConfig = {',
    `  id: '${LAYER_ID}',`,
    `  type: '${imageLayer.value?.type ?? 'geojson'}',`,
    // El snippet, como todos, en español.
    `  name: '${localize(activePreset.value.name, 'es')}',`,
    '  visible: true,',
    `  opacity: ${opacity.value},`,
    imageLayer.value
      ? `  options: ${imageLayer.value.code},`
      : `  options: { data: ${dataset.value} },`,
    `  style: ${styleCode},`,
    '}',
  ].join('\n')
})

watch(activePreset, (preset) => history.replaceState(null, '', `#styles/${preset.id}`), {
  immediate: true,
})
// Otros datos u otro motor: la selección anterior ya no existe.
watch([dataset, engineMode], () => (selected.value = null))
// Los conjuntos que no están en torno a Zaragoza (el mar, la inundación) traen su encuadre.
watch(
  dataset,
  (next) => {
    const view = TESTBED_DATASET_VIEWS[next] ?? { center: TESTBED_CENTER, zoom: TESTBED_ZOOM }
    center.value = [...view.center]
    zoom.value = view.zoom
  },
  { immediate: true },
)

function selectPreset(id: string): void {
  activePreset.value = getStylePreset(id)
  resetStyle()
}

function resetStyle(): void {
  style.value = structuredClone(activePreset.value.style)
  dataset.value = activePreset.value.dataset
  pitch.value = activePreset.value.pitch ?? 0
  selected.value = null
}

function handleStyleChange(value: unknown): void {
  // El JSON es libre: un objeto se prueba tal cual (los errores del motor
  // salen abajo); cualquier otra cosa no es un estilo.
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return
  style.value = value as LayerStyle
}
</script>

<style scoped lang="scss">
.st-page {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr) minmax(280px, 380px);
  gap: 20px;
  padding: 20px 28px 40px;
  min-height: 0;

  /* El catálogo crece con cada preset: se queda a la vista con su propio scroll en vez de
     alargar la página. */
  &__presets {
    position: sticky;
    top: 12px;
    align-self: start;
    max-height: calc(100vh - 24px);
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-right: 6px;
    scrollbar-width: thin;
  }

  &__heading {
    margin: 0 0 8px;
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--pg-text-muted);
  }

  &__main {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 1.5rem;
  }

  &__intro code {
    font-size: 0.8rem;
  }

  &__intro,
  &__hint {
    margin: 4px 0 0;
    font-size: 0.85rem;
    line-height: 1.45;
    color: var(--pg-text-muted);
  }

  &__maps {
    display: grid;
    gap: 12px;

    &--compare {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  &__properties {
    margin: 0;
    padding: 8px 10px;
    border-radius: 6px;
    border: 1px solid var(--pg-border);
    background-color: var(--pg-surface);
    font-size: 0.75rem;
    overflow-x: auto;
  }

  &__editor {
    display: flex;
    flex-direction: column;
    gap: 8px;
    :deep(.pg-json-field__text) {
      min-height: 480px;
    }

    // Con los controles encima, el JSON cede altura para que quepan los dos.
    &--with-controls :deep(.pg-json-field__text) {
      min-height: 240px;
    }
  }

  &__editor-header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }

  &__reset {
    border: 1px solid var(--pg-border);
    border-radius: 8px;
  }
}

.st-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  font-size: 0.8rem;

  &__field {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  &__select {
    padding: 4px 6px;
    border: 1px solid var(--pg-border);
    border-radius: 6px;
    background-color: var(--pg-surface);
    color: var(--pg-text);
  }

  &__value {
    font-variant-numeric: tabular-nums;
    color: var(--pg-text-muted);
  }
}

.st-toggle {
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

    &--active {
      background-color: var(--pg-primary);
      color: var(--pg-primary-contrast);
    }
  }
}

@media (max-width: 1100px) {
  .st-page {
    grid-template-columns: 1fr;

    &__presets {
      position: static;
      max-height: 40vh;
    }
  }
}
</style>
