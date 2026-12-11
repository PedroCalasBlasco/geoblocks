import type { ChartLibrary } from '@/charts/types/chart'
import type { ChartEngine } from './types'

/**
 * Registro de motores, cargados bajo demanda: un proyecto que solo use
 * ECharts nunca descarga el código de Chart.js (y no necesita
 * tenerlo instalado). Mismo patrón que `getLayerRegistry` en
 * `src/map/layers/index.ts`.
 */
const ENGINES: Record<ChartLibrary, () => Promise<ChartEngine>> = {
  echarts: () => import('./echarts').then((module) => module.echartsEngine),
  chartjs: () => import('./chartjs').then((module) => module.chartjsEngine),
}

/** Paquetes npm que necesita cada motor (para el mensaje de error si faltan). */
export const ENGINE_PACKAGES: Record<ChartLibrary, string[]> = {
  echarts: ['echarts'],
  chartjs: [
    'chart.js',
    'chartjs-plugin-annotation',
    'chartjs-plugin-zoom',
    'chartjs-adapter-date-fns',
  ],
}

export function loadChartEngine(library: ChartLibrary): Promise<ChartEngine> {
  return ENGINES[library]()
}

export type { ChartEngine, ChartEngineInstance, ChartEngineHandlers } from './types'
