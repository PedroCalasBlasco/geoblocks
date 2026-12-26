<template>
  <GBChart
    :ref="setChart"
    v-bind="chartProps"
    @point-click="emit('point-click', $event)"
    @x-click="emit('x-click', $event)"
    @range-change="emit('range-change', $event)"
    @ready="emit('ready', $event)"
    @time-select="emit('time-select', $event)"
    @update:current-time="emit('update:currentTime', $event)"
    @toolbar-action="emit('toolbar-action', $event)"
    @toolbar-change="emit('toolbar-change', $event)"
  >
    <template v-if="$slots['toolbar-start']" #toolbar-start><slot name="toolbar-start" /></template>
    <template v-if="$slots['toolbar-end']" #toolbar-end><slot name="toolbar-end" /></template>
  </GBChart>
</template>

<script setup lang="ts">
import { computed, shallowRef, type ComponentPublicInstance } from 'vue'
import GBChart from './GBChart.vue'
import { useLocale } from '@/core/composables/useLocale'
import { buildSeasonal, DEFAULT_SEASONAL_BANDS } from '@/charts/core/seasonalChart'
import type { ChartExposed } from '@/charts/types/chart'
import type { SeasonalEmits, SeasonalProps } from '@/charts/types/SeasonalProps'
import { exposedOf } from '@/core/utils/componentRef'

/**
 * Gráfica estacional de una variable (caudal, nivel, volumen, nieve,
 * precipitación u otra): el año hidrológico en curso frente a bandas de
 * percentiles y la mediana de los años anteriores, día a día, para ver si
 * va por encima o por debajo de lo normal. Con escala logarítmica si se
 * pide y, opcionalmente, el año anterior.
 *
 * El histórico sale de `history` (una serie larga, diaria o semanal) o
 * llega ya calculado en `statistics`. Es una configuración de `GBChart`:
 * funciona con los dos motores y acepta sus mismos props de zoom,
 * exportación, tabla de datos...
 *
 * @example
 * ```vue
 * <GBSeasonalChart :history="caudales" log-scale previous-year />
 * ```
 */
const props = withDefaults(defineProps<SeasonalProps>(), {
  chartLibrary: 'echarts',
  variable: 'flow',
  label: undefined,
  unit: undefined,
  current: undefined,
  history: undefined,
  statistics: undefined,
  statisticsYears: undefined,
  year: undefined,
  yearStart: 10,
  bands: () => DEFAULT_SEASONAL_BANDS.map(([low, high]) => [low, high] as const),
  median: true,
  logScale: false,
  previousYear: false,
  now: false,
  xAxis: undefined,
  annotations: undefined,
  seriesOverrides: undefined,
  yAxisOverrides: undefined,
  toolbar: undefined,
  fileName: undefined,
  patterns: false,
  description: undefined,
  dataTable: true,
  currentTime: undefined,
  syncGroup: undefined,
  tooltip: true,
  legend: 'bottom',
  legendValues: false,
  zoom: false,
  height: 400,
  animation: true,
  loading: false,
  emptyText: undefined,
  error: undefined,
  theme: undefined,
  ariaLabel: undefined,
  nativeOptions: undefined,
})

const emit = defineEmits<SeasonalEmits>()

const locale = useLocale()

const chart = shallowRef<ChartExposed | null>(null)

/** Los mismos métodos que `GBChart` (exportar imagen y datos, pantalla completa...). */
const exposed: ChartExposed = {
  exportImage: (format) => chart.value?.exportImage(format) ?? Promise.resolve(''),
  exportData: (options) => chart.value?.exportData(options) ?? '',
  download: (format) => chart.value?.download(format) ?? Promise.resolve(),
  toggleFullscreen: () => chart.value?.toggleFullscreen() ?? Promise.resolve(),
  resetZoom: () => chart.value?.resetZoom(),
  getInstance: () => chart.value?.getInstance(),
  refresh: () => chart.value?.refresh(),
}

const chartProps = computed(() => buildSeasonal(props, locale))

defineExpose(exposed)

/** Ref de función sobre un componente hijo: ver `exposedOf`. */
function setChart(instance: Element | ComponentPublicInstance | null): void {
  chart.value = exposedOf(instance)
}
</script>
