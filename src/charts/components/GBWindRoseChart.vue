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
import { buildWindRose } from '@/charts/core/windRoseChart'
import type { ChartExposed } from '@/charts/types/chart'
import type { WindRoseEmits, WindRoseProps } from '@/charts/types/WindRoseProps'
import { exposedOf } from '@/core/utils/componentRef'

/**
 * Rosa de vientos: en cada rumbo (N, NNE…; el norte arriba), una barra con
 * el % del tiempo en que el viento viene de ahí, repartida en clases de
 * velocidad apiladas hacia fuera (más oscura, más velocidad), y el % de
 * calmas en el centro.
 *
 * Calcula la rosa desde las observaciones (`observations`, con
 * `windRoseTable`) o dibuja una ya calculada (`table`). Es una configuración
 * de `GBChart` en coordenadas polares: funciona con los dos motores y acepta
 * sus mismos props de exportación, tabla de datos...
 *
 * @example
 * ```vue
 * <GBWindRoseChart :observations="viento" :sectors="8" unit="km/h" />
 * ```
 */
const props = withDefaults(defineProps<WindRoseProps>(), {
  chartLibrary: 'echarts',
  observations: undefined,
  table: undefined,
  sectors: 16,
  speedClasses: undefined,
  unit: 'm/s',
  calm: undefined,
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
  height: 400,
  animation: true,
  loading: false,
  emptyText: undefined,
  error: undefined,
  theme: undefined,
  ariaLabel: undefined,
  nativeOptions: undefined,
})

const emit = defineEmits<WindRoseEmits>()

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

const chartProps = computed(() => buildWindRose(props, locale))

defineExpose(exposed)

/** Ref de función sobre un componente hijo: ver `exposedOf`. */
function setChart(instance: Element | ComponentPublicInstance | null): void {
  chart.value = exposedOf(instance)
}
</script>
