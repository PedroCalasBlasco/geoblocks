<template>
  <div class="widget-playground">
    <aside class="widget-playground__left" :aria-label="tx(TEXT.settings)">
      <section class="widget-playground__section">
        <h2 class="widget-playground__heading">{{ tx(TEXT.mapEngine) }}</h2>
        <div
          class="widget-playground__radio-group"
          role="radiogroup"
          :aria-label="tx(TEXT.mapEngine)"
        >
          <label
            v-for="lib in ['leaflet', 'maplibre'] as const"
            :key="lib"
            class="widget-playground__radio"
          >
            <input v-model="mapLibrary" type="radio" name="map-library" :value="lib" />
            <span>{{ lib === 'leaflet' ? 'Leaflet' : 'MapLibre GL JS' }}</span>
          </label>
        </div>
      </section>

      <section class="widget-playground__section">
        <h2 class="widget-playground__heading">{{ tx(TEXT.chartEngine) }}</h2>
        <label class="widget-playground__field">
          <span>{{ tx(TEXT.featureChart) }}</span>
          <select v-model="chartLibrary">
            <option value="echarts">ECharts</option>
            <option value="chartjs">Chart.js</option>
          </select>
        </label>
      </section>

      <section class="widget-playground__section">
        <h2 class="widget-playground__heading">{{ tx(TEXT.addWidget) }}</h2>

        <label class="widget-playground__field">
          <span>Widget</span>
          <select v-model="widgetTypeToAdd">
            <option v-for="entry in widgetRegistry" :key="entry.id" :value="entry.id">
              {{ tx(entry.label) }}
            </option>
          </select>
        </label>

        <label class="widget-playground__field">
          <span>{{ tx(TEXT.position) }}</span>
          <select v-model="positionToAdd">
            <option v-for="position in positions" :key="position" :value="position">
              {{ position }}
            </option>
          </select>
        </label>

        <button type="button" class="widget-playground__add" @click="addWidget">
          + {{ tx(TEXT.addToMap) }}
        </button>
      </section>

      <section class="widget-playground__section">
        <h2 class="widget-playground__heading">{{ tx(TEXT.sampleLayers) }}</h2>
        <ul class="widget-playground__layer-list">
          <li v-for="example in layerExamples" :key="example.config.id">
            <label class="widget-playground__layer" :title="tx(example.description)">
              <input
                type="checkbox"
                :checked="activeLayerIds.has(example.config.id)"
                @change="toggleLayerExample(example.config.id)"
              />
              <span class="widget-playground__layer-name">
                {{ tx(LAYER_TYPE_LABELS[example.config.type]) }} — {{ example.config.name }}
              </span>
              <span
                v-if="layerStatus[example.config.id]"
                class="widget-playground__layer-status"
                :class="`widget-playground__layer-status--${layerStatus[example.config.id]!.state}`"
              >
                {{ layerStatus[example.config.id]!.state }}
              </span>
            </label>
            <p
              v-if="layerStatus[example.config.id]?.state === 'error'"
              class="widget-playground__layer-error"
            >
              {{ layerStatus[example.config.id]!.error }}
            </p>
            <p
              v-else-if="layerStatus[example.config.id]?.capabilities"
              class="widget-playground__layer-caps"
            >
              {{
                (
                  Object.entries(layerStatus[example.config.id]!.capabilities!).filter(
                    ([key, value]) => key !== 'timeRange' && value,
                  ) as [string, unknown][]
                )
                  .map(([key]) => key)
                  .join(', ') || tx(TEXT.noCapabilities)
              }}
            </p>
          </li>
        </ul>
      </section>
    </aside>

    <main class="widget-playground__main">
      <div class="widget-playground__canvas">
        <MapCanvas
          :map-library="mapLibrary"
          :placements="placements"
          :selected-id="selectedId"
          :layers="activeLayers"
          :basemaps="basemapExamples"
          :basemap="activeBasemap"
          @select="selectWidget"
          @log-event="handleLogEvent"
          @layer-loaded="handleLayerLoaded"
          @layer-error="handleLayerError"
          @layer-unloaded="handleLayerUnloaded"
          @capability-detected="handleCapabilityDetected"
          @update:basemap="handleBasemapChanged"
          @feature-selected="handleFeatureSelected"
        />
      </div>
      <FeatureSeriesPanel
        :feature="selectedFeature"
        :timeline="timeline"
        :current-time="currentTime"
        :chart-library="chartLibrary"
        @time-select="handleChartTimeSelect"
      />
    </main>

    <WidgetPanel
      class="widget-playground__right"
      :placements="placements"
      :selected-id="selectedId"
      :event-log="eventLog"
      @select="selectWidget"
      @remove="removeWidget"
      @update-prop="updateProp"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { defined } from '@/core/utils/defined'
import MapCanvas from './MapCanvas.vue'
import FeatureSeriesPanel from './FeatureSeriesPanel.vue'
import { nearestTimeIndex } from '@/core/utils/time'
import WidgetPanel from './WidgetPanel.vue'
import type { LogEntry } from './EventLog.vue'
import { widgetRegistry, getWidgetEntry } from '../utils/widgetRegistry'
import { LAYER_TYPE_LABELS, layerExamples } from '../utils/layerExamples'
import { basemapExamples } from '../utils/basemapExamples'
import type { LocalizedText, MapLibraryOption, WidgetPlacement } from '@/playground/types'
import { usePlaygroundText } from '../utils/text'
import type { WidgetPosition } from '@/core/types/common'
import type { ChartLibrary } from '@/charts/types/chart'
import type {
  FeatureSelectedEvent,
  LayerCapabilities,
  LayerConfig,
  LayerLoadedEvent,
} from '@/map/types/layers'
import type { LayerCapabilityName } from '@/map/components/GBMap.vue'

/**
 * Compositor de widgets sobre un mapa: permite elegir el motor de mapas,
 * añadir instancias de widgets del registro (`widgetRegistry.ts`) en una
 * esquina concreta, y editar sus props en vivo — todo sobre `GBMap` a
 * través de `MapCanvas`. Es el "contenedor principal" del playground de
 * composición, independiente de la galería de un solo componente.
 *
 * También deja activar/desactivar capas dinámicas de ejemplo (una por cada
 * tipo — GeoJSON, TopoJSON, KML, WMS, WFS, Tiles, WMTS, COG, MVT — más una de GeoServer
 * construida con el helper `geoServerLayer()`; ver `layerExamples.ts`) para
 * probar el sistema de capas de `GBMap` (`useLayerManager`) en el mismo sitio.
 */
/** Los mismos instantes que usan los controles de tiempo colocados, para poder enlazarlos. */
const timeline = (getWidgetEntry('time-controls')?.staticProps?.().timeline ?? []) as Date[]
let nextLogId = 0

/** Estado en vivo de cada capa de ejemplo activada (se rellena con los eventos de `GBMap`). */
interface LayerStatus {
  state: 'loading' | 'loaded' | 'error'
  capabilities?: LayerCapabilities
  error?: string
}

const TEXT = {
  settings: { es: 'Configuración del compositor', en: 'Composer settings' },
  mapEngine: { es: 'Motor de mapas', en: 'Map engine' },
  chartEngine: { es: 'Motor de gráficas', en: 'Chart engine' },
  featureChart: { es: 'Gráfica de la feature seleccionada', en: 'Chart of the selected feature' },
  addWidget: { es: 'Añadir widget', en: 'Add widget' },
  position: { es: 'Posición', en: 'Position' },
  addToMap: { es: 'Añadir al mapa', en: 'Add to the map' },
  sampleLayers: { es: 'Capas de ejemplo', en: 'Sample layers' },
  noCapabilities: { es: 'sin capacidades especiales', en: 'no special capabilities' },
} satisfies Record<string, LocalizedText>
const positions: WidgetPosition[] = [
  'top-left',
  'top-center',
  'top-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
]

const { tx } = usePlaygroundText()

const mapLibrary = ref<MapLibraryOption>('leaflet')

// ── Serie temporal de la feature seleccionada (ver FeatureSeriesPanel) ──
const chartLibrary = ref<ChartLibrary>('echarts')
const selectedFeature = ref<FeatureSelectedEvent | null>(null)
const placements = ref<WidgetPlacement[]>([])
const selectedId = ref<string | null>(null)
const eventLog = ref<LogEntry[]>([])

/** Basemap activo real del mapa (coloca un `GBMapBasemapsSelector` para cambiarlo). */
const activeBasemap = ref<string>(defined(basemapExamples[0]).id)
const activeLayerIds = ref<Set<string>>(new Set())
const layerStatus = ref<Record<string, LayerStatus>>({})

const widgetTypeToAdd = ref<string>(defined(widgetRegistry[0]).id)
const positionToAdd = ref<WidgetPosition>('top-left')

/** Los primeros controles de tiempo colocados (si hay): su instante se enlaza con la gráfica. */
const timeControls = computed(() =>
  placements.value.find((placement) => placement.widgetType === 'time-controls'),
)
const currentTime = computed(() => {
  const index = timeControls.value?.props.currentTimeIndex
  return typeof index === 'number' ? timeline[index] : undefined
})

const activeLayers = computed<LayerConfig[]>(() =>
  layerExamples
    .filter((example) => activeLayerIds.value.has(example.config.id))
    .map((example) => example.config),
)

function handleFeatureSelected(event: FeatureSelectedEvent): void {
  selectedFeature.value = event
  handleLogEvent('GBMap', 'feature-selected', {
    layerId: event.layerId,
    properties: event.properties,
  })
}
/** Clic en la gráfica → mover los controles de tiempo al instante más cercano. */
function handleChartTimeSelect(time: Date): void {
  handleLogEvent('GBChart', 'time-select', time)
  if (timeControls.value)
    timeControls.value.props.currentTimeIndex = nearestTimeIndex(timeline, time)
}

function handleBasemapChanged(id: string): void {
  activeBasemap.value = id
  handleLogEvent('GBMap', 'update:basemap', id)
}

function toggleLayerExample(id: string): void {
  const next = new Set(activeLayerIds.value)
  if (next.has(id)) {
    next.delete(id)
    delete layerStatus.value[id]
  } else {
    next.add(id)
    layerStatus.value[id] = { state: 'loading' }
  }
  activeLayerIds.value = next
}

function handleLayerLoaded(event: LayerLoadedEvent): void {
  layerStatus.value[event.layerId] = event.error
    ? { state: 'error', error: event.error.message }
    : { state: 'loaded', capabilities: event.capabilities }
  handleLogEvent('GBMap', 'layer-loaded', event)
}

function handleLayerError(event: { layerId: string; error: Error }): void {
  layerStatus.value[event.layerId] = { state: 'error', error: event.error.message }
  handleLogEvent('GBMap', 'layer-error', event)
}

function handleLayerUnloaded(event: { layerId: string }): void {
  delete layerStatus.value[event.layerId]
  handleLogEvent('GBMap', 'layer-unloaded', event)
}

function handleCapabilityDetected(event: {
  layerId: string
  capability: LayerCapabilityName
}): void {
  handleLogEvent('GBMap', 'capability-detected', event)
}

function addWidget(): void {
  const entry = getWidgetEntry(widgetTypeToAdd.value)
  if (!entry) return

  const placement: WidgetPlacement = {
    instanceId: crypto.randomUUID(),
    widgetType: entry.id,
    position: positionToAdd.value,
    props: Object.fromEntries(
      entry.propsSchema
        .filter((field) => !field.docOnly)
        .map((field) => [field.key, field.default]),
    ),
  }

  placements.value = [...placements.value, placement]
  selectedId.value = placement.instanceId
}

function removeWidget(instanceId: string): void {
  placements.value = placements.value.filter((placement) => placement.instanceId !== instanceId)
  if (selectedId.value === instanceId) selectedId.value = null
}

function selectWidget(instanceId: string): void {
  selectedId.value = instanceId
}

function updateProp(instanceId: string, key: string, value: unknown): void {
  const placement = placements.value.find((item) => item.instanceId === instanceId)
  if (placement) placement.props[key] = value
}

function handleLogEvent(widgetLabel: string, name: string, payload: unknown): void {
  eventLog.value = [
    {
      id: nextLogId++,
      name: `${widgetLabel} → ${name}`,
      payload,
      time: new Date().toLocaleTimeString('es-ES'),
    },
    ...eventLog.value,
  ].slice(0, 20)
}
</script>

<style scoped lang="scss">
.widget-playground {
  display: grid;
  grid-template-columns: 220px 1fr 300px;
  gap: 16px;
  height: 100%;
  min-height: 600px;

  &__left,
  &__right {
    background-color: var(--pg-surface);
    border: 1px solid var(--pg-border);
    border-radius: 12px;
    padding: 16px;
    overflow-y: auto;
  }

  &__main {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 0;
    overflow: auto;
  }

  &__canvas {
    flex: 1 0 400px;
    border: 1px solid var(--pg-border);
    border-radius: 12px;
    overflow: hidden;
    min-height: 400px;
  }

  &__section {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 20px;
  }

  &__heading {
    margin: 0;
    font-size: 0.85rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--pg-text-muted);
  }

  &__radio-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__radio {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.85rem;
    cursor: pointer;
  }

  &__field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--pg-text-muted);

    & select {
      padding: 6px 8px;
      border-radius: 6px;
      border: 1px solid var(--pg-border);
      background-color: var(--pg-surface);
      color: var(--pg-text);
      font-size: 0.85rem;
      font-weight: normal;
    }
  }

  &__add {
    margin-top: 4px;
    padding: 8px 12px;
    border-radius: 6px;
    border: 1px solid var(--pg-primary);
    background-color: var(--pg-primary);
    color: var(--pg-primary-contrast);
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;

    &:hover {
      filter: brightness(1.08);
    }
  }

  &__layer-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  &__layer {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.78rem;
    cursor: pointer;
  }

  &__layer-name {
    flex: 1;
    min-width: 0;
  }

  &__layer-status {
    flex-shrink: 0;
    padding: 1px 6px;
    border-radius: 999px;
    font-size: 0.65rem;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    background-color: var(--pg-surface-muted);
    color: var(--pg-text-muted);

    &--loaded {
      background-color: #16a34a;
      color: #fff;
    }

    &--error {
      background-color: #dc2626;
      color: #fff;
    }
  }

  &__layer-error,
  &__layer-caps {
    margin: 2px 0 0 22px;
    font-size: 0.7rem;
    color: var(--pg-text-muted);
  }
}

@media (max-width: 1100px) {
  .widget-playground {
    grid-template-columns: 1fr;
    grid-auto-rows: auto;
  }
}
</style>
