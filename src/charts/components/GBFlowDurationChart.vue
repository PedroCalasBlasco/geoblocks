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
import { buildFlowDuration } from '@/charts/core/flowDurationChart'
import type { ChartExposed } from '@/charts/types/chart'
import type { FlowDurationEmits, FlowDurationProps } from '@/charts/types/FlowDurationProps'
import { exposedOf } from '@/core/utils/componentRef'

/**
 * Curva de caudales clasificados: para cada % del tiempo (de 0 a 100 %), el
 * caudal que se supera durante ese tiempo, sobre un eje de caudal
 * logarítmico, con los caudales característicos (Q10, Q50, Q90) marcados y,
 * si se pide, otras curvas para comparar (otro periodo, un año seco, otra
 * estación).
 *
 * Calcula las curvas desde las series de caudales (`values` y `compare`).
 * Es una configuración de `GBChart`: funciona con los dos motores y acepta
 * sus mismos props de zoom, exportación, tabla de datos...
 *
 * @example
 * ```vue
 * <GBFlowDurationChart :values="caudalesDiarios" :quantiles="[5, 50, 95]" />
 * ```
 */
const props = withDefaults(defineProps<FlowDurationProps>(), {
  chartLibrary: 'echarts',
  values: undefined,
  name: undefined,
  compare: undefined,
  quantiles: () => [10, 50, 90],
  logScale: true,
  label: undefined,
  unit: 'm³/s',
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
  tooltip: true,
  legend: 'bottom',
  legendValues: false,
  zoom: false,
  height: 360,
  animation: true,
  loading: false,
  emptyText: undefined,
  error: undefined,
  theme: undefined,
  ariaLabel: undefined,
  nativeOptions: undefined,
})

const emit = defineEmits<FlowDurationEmits>()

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

const chartProps = computed(() => buildFlowDuration(props, locale))

defineExpose(exposed)

/** Ref de función sobre un componente hijo: ver `exposedOf`. */
function setChart(instance: Element | ComponentPublicInstance | null): void {
  chart.value = exposedOf(instance)
}
</script>
