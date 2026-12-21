<template>
  <article class="demo-station">
    <GBDetailHeader
      title="3E01"
      subtitle="Tajo en Aranjuez"
      :tags="DEMO_TAGS"
      :loading="props.loading"
      @close="emit('close')"
    />
    <div class="demo-station__body">
      <div class="demo-station__row">
        <GBAlertStatus
          :series="[DEMO_OBSERVED]"
          :thresholds="DEMO_THRESHOLDS"
          :loading="props.loading"
          :theme="props.theme"
        />
        <GBAlertStatus
          :series="DEMO_FORECASTS"
          :thresholds="DEMO_THRESHOLDS"
          mode="max"
          :loading="props.loading"
          :theme="props.theme"
        />
        <GBObservedSummary
          :series="[DEMO_OBSERVED]"
          :thresholds="DEMO_THRESHOLDS"
          :loading="props.loading"
          :theme="props.theme"
        />
        <GBThresholdSummary
          :series="DEMO_FORECASTS"
          :thresholds="DEMO_THRESHOLDS"
          mode="forecast"
          :loading="props.loading"
          :theme="props.theme"
        />
      </div>

      <GBThresholdLegend
        :thresholds="DEMO_THRESHOLDS"
        unit="m³/s"
        :selected="selected"
        :loading="props.loading"
        :theme="props.theme"
        @update:selected="select"
      />

      <GBCard :title="tx(HYDROGRAPH_TITLE)" :theme="props.theme">
        <GBHydrographChart
          :discharge="exampleDischarge"
          :precipitation="examplePrecipitation"
          :thresholds="chartThresholds"
          :loading="props.loading"
          :theme="props.theme"
          :height="360"
        />
      </GBCard>

      <GBValueMatrix
        v-model:aggregate="aggregate"
        :series="[DEMO_OBSERVED, ...DEMO_FORECASTS, ...DEMO_PERCENTILES]"
        :thresholds="DEMO_THRESHOLDS"
        :days="4"
        :loading="props.loading"
        :theme="props.theme"
      />
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import GBHydrographChart from '@/charts/components/GBHydrographChart.vue'
import GBCard from '@/detail/components/GBCard.vue'
import GBDetailHeader from '@/detail/components/GBDetailHeader.vue'
import GBAlertStatus from '@/detail/components/GBAlertStatus.vue'
import GBObservedSummary from '@/detail/components/GBObservedSummary.vue'
import GBThresholdSummary from '@/detail/components/GBThresholdSummary.vue'
import GBValueMatrix from '@/detail/components/GBValueMatrix.vue'
import GBThresholdLegend from '@/detail/components/GBThresholdLegend.vue'
import type { AggregateKind, ExceededLevel } from '@/detail/types/hydro'
import { exampleDischarge, examplePrecipitation, exampleThresholds } from '../utils/chartExamples'
import {
  DEMO_FORECASTS,
  DEMO_OBSERVED,
  DEMO_PERCENTILES,
  DEMO_TAGS,
  DEMO_THRESHOLDS,
} from '../utils/detailExample'
import { usePlaygroundText } from '../utils/text'
import type { LocalizedText } from '../types'

/**
 * Ficha de estación de ejemplo para el playground: la cabecera, las tarjetas
 * del dominio `detail` y el hidrograma.
 * Pulsar un umbral de la leyenda lo resalta en el hidrograma.
 */
const HYDROGRAPH_TITLE: LocalizedText = { es: 'Hidrograma', en: 'Hydrograph' }

const props = defineProps<{ loading?: boolean; theme?: 'light' | 'dark' }>()
const emit = defineEmits<{
  close: []
  'update:selectedThreshold': [level: ExceededLevel | null]
}>()

const { tx } = usePlaygroundText()

const selected = ref<ExceededLevel | null>(null)
const aggregate = ref<AggregateKind>('max')

/** Con un umbral resaltado, el hidrograma solo dibuja ese. */
const chartThresholds = computed(() =>
  selected.value ? exampleThresholds.filter((t) => t.level === selected.value) : exampleThresholds,
)

function select(level: ExceededLevel | null): void {
  selected.value = level
  emit('update:selectedThreshold', level)
}
</script>

<style scoped lang="scss">
.demo-station {
  display: flex;
  flex-direction: column;
  max-height: 760px;
  overflow-y: auto;
  border-radius: var(--gb-radius-sm, 4px);
  background-color: var(--gb-app-panel-bg, light-dark(#e7e7e7, #212121));

  &__body {
    display: flex;
    flex-direction: column;
    gap: var(--gb-space-3, 12px);
    padding: var(--gb-space-3, 12px);
  }

  &__row {
    display: grid;
    align-items: start;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: var(--gb-space-3, 12px);
  }
}
</style>
