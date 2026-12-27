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
import { buildRatingCurve } from '@/charts/core/ratingCurveChart'
import type { ChartExposed } from '@/charts/types/chart'
import type { RatingCurveEmits, RatingCurveProps } from '@/charts/types/RatingCurveProps'
import { exposedOf } from '@/core/utils/componentRef'

/**
 * Curva de gasto (nivel–caudal): el caudal en X y el nivel en Y, con una o
 * varias curvas en tramos Q = a·(h − h0)^b (la resaltada, continua; las de
 * otras vigencias, discontinuas) y los aforos, cada uno del color de la
 * curva vigente en su fecha y con su desvío respecto a ella en el tooltip.
 * Si se piden, la banda de tolerancia y el nivel actual con su caudal.
 *
 * Es una configuración de `GBChart`: funciona con los dos motores y acepta
 * sus mismos props de zoom, exportación, tabla de datos...
 *
 * @example
 * ```vue
 * <GBRatingCurveChart :curves="curvas" :gaugings="aforos" :current="1.32" :tolerance="10" />
 * ```
 */
const props = withDefaults(defineProps<RatingCurveProps>(), {
  chartLibrary: 'echarts',
  curves: undefined,
  gaugings: undefined,
  activeCurve: undefined,
  current: undefined,
  tolerance: undefined,
  logScale: false,
  dischargeLabel: undefined,
  dischargeUnit: 'm³/s',
  levelLabel: undefined,
  levelUnit: 'm',
  xAxis: undefined,
  annotations: undefined,
  seriesOverrides: undefined,
  yAxisOverrides: undefined,
  toolbar: undefined,
  fileName: undefined,
  patterns: false,
  description: undefined,
  dataTable: true,
  syncGroup: undefined,
  tooltip: () => ({ mode: 'item' as const }),
  legend: 'bottom',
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

const emit = defineEmits<RatingCurveEmits>()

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

const chartProps = computed(() => buildRatingCurve(props, locale))

defineExpose(exposed)

/** Ref de función sobre un componente hijo: ver `exposedOf`. */
function setChart(instance: Element | ComponentPublicInstance | null): void {
  chart.value = exposedOf(instance)
}
</script>
