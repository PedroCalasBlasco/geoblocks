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
import { buildClimogram } from '@/charts/core/climogramChart'
import type { ChartExposed } from '@/charts/types/chart'
import type { ClimogramEmits, ClimogramProps } from '@/charts/types/ClimogramProps'
import { exposedOf } from '@/core/utils/componentRef'

/**
 * Climograma: la precipitación de cada mes en barras y la temperatura media
 * en línea, con dos ejes, y la banda de máximas y mínimas si llegan. Con
 * `gaussen`, el eje de precipitación vale el doble que el de temperatura
 * (escala de Gaussen) y se sombrea el periodo seco.
 *
 * Recibe los 12 meses ya calculados (una normal climatológica);
 * `climateNormals` los calcula desde series diarias. Es una configuración
 * de `GBChart`: funciona con los dos motores y acepta sus mismos props de
 * exportación, tabla de datos...
 *
 * @example
 * ```vue
 * <GBClimogramChart :months="normales" gaussen />
 * ```
 */
const props = withDefaults(defineProps<ClimogramProps>(), {
  chartLibrary: 'echarts',
  gaussen: false,
  yearStart: 1,
  annotations: undefined,
  seriesOverrides: undefined,
  yAxisOverrides: undefined,
  toolbar: undefined,
  fileName: undefined,
  patterns: false,
  description: undefined,
  dataTable: true,
  tooltip: true,
  legend: 'bottom',
  legendValues: false,
  height: 360,
  animation: true,
  loading: false,
  emptyText: undefined,
  error: undefined,
  theme: undefined,
  ariaLabel: undefined,
  nativeOptions: undefined,
})

const emit = defineEmits<ClimogramEmits>()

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

const chartProps = computed(() => buildClimogram(props, locale))

defineExpose(exposed)

/** Ref de función sobre un componente hijo: ver `exposedOf`. */
function setChart(instance: Element | ComponentPublicInstance | null): void {
  chart.value = exposedOf(instance)
}
</script>
