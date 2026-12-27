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
import { buildAnomaly } from '@/charts/core/anomalyChart'
import type { ChartExposed } from '@/charts/types/chart'
import type { AnomalyEmits, AnomalyProps } from '@/charts/types/AnomalyProps'
import { exposedOf } from '@/core/utils/componentRef'

/**
 * Gráfica de anomalías: cada periodo (mes o año) como una barra que sube o
 * baja desde la normal, en color cálido o frío según el signo (qué signo es
 * cálido lo decide la variable: más calor, rojo; más lluvia, azul), y, si
 * se pide, la media móvil. En la unidad de la variable o en % de la normal.
 *
 * Calcula la anomalía desde `values` y `normal` (un valor o 12 mensuales) o
 * la recibe ya calculada en `anomalies`. Es una configuración de `GBChart`:
 * funciona con los dos motores y acepta sus mismos props de zoom,
 * exportación, tabla de datos...
 *
 * @example
 * ```vue
 * <GBAnomalyChart :values="temperaturasAnuales" :normal="15.2" :running-mean="10" />
 * ```
 */
const props = withDefaults(defineProps<AnomalyProps>(), {
  chartLibrary: 'echarts',
  values: undefined,
  normal: undefined,
  anomalies: undefined,
  mode: 'difference',
  variable: 'temperature',
  label: undefined,
  unit: undefined,
  polarity: undefined,
  runningMean: undefined,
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
  height: 360,
  animation: true,
  loading: false,
  emptyText: undefined,
  error: undefined,
  theme: undefined,
  ariaLabel: undefined,
  nativeOptions: undefined,
})

const emit = defineEmits<AnomalyEmits>()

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

const chartProps = computed(() => buildAnomaly(props, locale))

defineExpose(exposed)

/** Ref de función sobre un componente hijo: ver `exposedOf`. */
function setChart(instance: Element | ComponentPublicInstance | null): void {
  chart.value = exposedOf(instance)
}
</script>
