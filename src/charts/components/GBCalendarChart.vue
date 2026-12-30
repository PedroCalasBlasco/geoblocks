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
import { buildCalendar } from '@/charts/core/calendarChart'
import type { ChartExposed } from '@/charts/types/chart'
import type { CalendarChartEmits, CalendarChartProps } from '@/charts/types/CalendarChartProps'
import { exposedOf } from '@/core/utils/componentRef'

/**
 * Calendario de calor: un año por fila (o por columna), con las semanas en
 * columnas y una casilla por día del color de su clase. Junta los valores de
 * cada día (`aggregate`: suma, media, máximo o mínimo) y los reparte en
 * clases por umbrales: redondos según los datos, los de `thresholds` o las
 * clases de `classes`, con su nombre y color (p. ej. niveles de aviso).
 *
 * Es controlado: dibuja los `values` que recibe. Es una configuración de
 * `GBChart` con `calendar`: funciona con los dos motores y acepta sus mismos
 * props de exportación, tabla de datos...
 *
 * @example
 * ```vue
 * <GBCalendarChart :values="lluvia" :thresholds="[1, 10, 30]" unit="mm" :start-month="10" />
 * ```
 */
const props = withDefaults(defineProps<CalendarChartProps>(), {
  chartLibrary: 'echarts',
  values: undefined,
  aggregate: 'sum',
  thresholds: undefined,
  classes: undefined,
  unit: undefined,
  startMonth: 1,
  firstDay: undefined,
  orient: 'auto',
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
  height: 320,
  animation: true,
  loading: false,
  emptyText: undefined,
  error: undefined,
  theme: undefined,
  ariaLabel: undefined,
  nativeOptions: undefined,
})

const emit = defineEmits<CalendarChartEmits>()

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

const chartProps = computed(() => buildCalendar(props, locale))

defineExpose(exposed)

/** Ref de función sobre un componente hijo: ver `exposedOf`. */
function setChart(instance: Element | ComponentPublicInstance | null): void {
  chart.value = exposedOf(instance)
}
</script>
