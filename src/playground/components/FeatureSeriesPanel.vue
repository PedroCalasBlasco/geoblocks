<template>
  <section class="feature-series" :aria-label="tx(TEXT.label)">
    <p v-if="!props.feature" class="feature-series__hint">
      {{ tx(TEXT.hintBefore) }} <strong>{{ tx(TEXT.timeControls) }}</strong
      >{{ tx(TEXT.hintAfter) }}
    </p>
    <template v-else>
      <h3 class="feature-series__title">
        {{ title }}
        <span class="feature-series__layer">{{ props.feature.layerId }}</span>
      </h3>
      <GBChart
        :chart-library="props.chartLibrary"
        :series="flowSeries"
        :y-axes="flowAxes"
        :current-time="props.currentTime"
        sync-group="feature"
        :height="200"
        @time-select="handleTimeSelect"
      />
      <GBChart
        :chart-library="props.chartLibrary"
        :series="rainSeries"
        :y-axes="rainAxes"
        :current-time="props.currentTime"
        sync-group="feature"
        :height="150"
        @time-select="handleTimeSelect"
      />
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GBChart from '@/charts/components/GBChart.vue'
import { usePlaygroundText } from '../utils/text'
import type { ChartLibrary, ChartSeries, ChartYAxis } from '@/charts/types/chart'
import type { FeatureSelectedEvent } from '@/map/types/layers'
import type { LocalizedText } from '../types'

/**
 * Serie temporal de la feature seleccionada en el mapa del compositor:
 * ejemplo del patrón "feature-selected → gráfica" y de los grupos de
 * sincronización. Las dos gráficas (caudal y lluvia) comparten cursor,
 * tooltip y zoom (`sync-group`), marcan el instante de los controles de
 * tiempo (`current-time`) y, al hacer clic, lo cambian (`time-select`).
 *
 * Los datos son sintéticos pero estables: salen de la propia feature, así
 * que cada feature tiene "su" serie.
 */
const TEXT = {
  label: {
    es: 'Serie temporal de la feature seleccionada',
    en: 'Time series of the selected feature',
  },
  hintBefore: {
    es: 'Activa una capa vectorial (p. ej. "GeoJSON" en Capas de ejemplo) y pulsa una de sus features para ver aquí su serie temporal. Si colocas unos',
    en: 'Turn on a vector layer (e.g. "GeoJSON" in Sample layers) and click one of its features to see its time series here. If you place some',
  },
  timeControls: { es: 'Controles de tiempo', en: 'Time controls' },
  hintAfter: {
    es: ', la gráfica marca su instante y, al hacer clic en ella, lo mueve.',
    en: ', the chart marks their instant and, when clicked, moves it.',
  },
  featureOf: { es: 'Feature de', en: 'Feature of' },
  flow: { es: 'Caudal', en: 'Flow' },
  rain: { es: 'Precipitación', en: 'Precipitation' },
} satisfies Record<string, LocalizedText>

const props = defineProps<{
  feature: FeatureSelectedEvent | null
  /** Instantes de la serie (los mismos que los de los controles de tiempo, para poder enlazarlos). */
  timeline: Date[]
  /** Instante actual de los controles de tiempo, si hay alguno colocado. */
  currentTime?: Date
  chartLibrary: ChartLibrary
}>()

const emit = defineEmits<{
  'time-select': [time: Date]
}>()

const { tx } = usePlaygroundText()

/** Número estable a partir de la feature, para que cada una tenga datos distintos pero repetibles. */
const seed = computed(() => {
  const feature = props.feature
  if (!feature) return 0
  const text = `${feature.layerId}:${JSON.stringify(feature.properties)}:${feature.coordinates.join(',')}`
  let hash = 0
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return Math.abs(hash)
})

const title = computed(() => {
  const properties = props.feature?.properties ?? {}
  const name = properties.name ?? properties.nombre ?? properties.id
  return name ? String(name) : `${tx(TEXT.featureOf)} ${props.feature?.layerId}`
})

const flowAxes = computed<ChartYAxis[]>(() => [{ id: 'y', label: tx(TEXT.flow), unit: 'm³/s' }])
const rainAxes = computed<ChartYAxis[]>(() => [{ id: 'y', label: tx(TEXT.rain), unit: 'mm' }])

const flowSeries = computed<ChartSeries[]>(() => {
  const base = 20 + (seed.value % 60)
  const peak = 40 + (seed.value % 90)
  const peakAt = seed.value % props.timeline.length
  return [
    {
      id: 'flow',
      name: tx(TEXT.flow),
      type: 'line',
      showPoints: true,
      data: props.timeline.map((time, index) => [
        time,
        Math.round((base + peak * Math.exp(-(((index - peakAt) / 3) ** 2))) * 10) / 10,
      ]),
    },
  ]
})

const rainSeries = computed<ChartSeries[]>(() => [
  {
    id: 'rain',
    name: tx(TEXT.rain),
    type: 'bar',
    color: 'var(--gb-data-cat-3)',
    data: props.timeline.map((time, index) => [
      time,
      Math.round(Math.max(0, 6 * Math.sin((index + (seed.value % 5)) / 2)) * 10) / 10,
    ]),
  },
])

function handleTimeSelect(event: { time: Date }): void {
  emit('time-select', event.time)
}
</script>

<style scoped lang="scss">
.feature-series {
  padding: 12px 16px;
  border: 1px solid var(--pg-border);
  border-radius: 12px;
  background: var(--pg-surface);

  &__hint {
    margin: 0;
    font-size: 0.85rem;
    color: var(--pg-text-muted);
  }

  &__title {
    margin: 0 0 8px;
    font-size: 0.95rem;
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  &__layer {
    font-size: 0.75rem;
    font-weight: 400;
    color: var(--pg-text-muted);
  }
}
</style>
