import type { ClimogramMonth } from '@/charts/types/ClimogramProps'

/**
 * Datos de ejemplo de `GBClimogramChart`: normales inventadas de tres
 * climas (mediterráneo con verano seco, oceánico sin periodo seco y
 * continental con heladas), para ver el periodo seco de Gaussen y un eje
 * de temperatura por debajo de 0 °C.
 */

/** Climas de ejemplo. */
export type DemoClimate = 'mediterranean' | 'oceanic' | 'continental'

interface ClimateTable {
  station: string
  precipitation: number[]
  temperature: number[]
  /** Oscilación diaria media de cada mes (máxima − mínima), en °C. */
  range: number[]
}

const CLIMATES: Record<DemoClimate, ClimateTable> = {
  mediterranean: {
    station: 'Valdeprado (costa)',
    precipitation: [45, 38, 35, 40, 35, 18, 6, 12, 45, 70, 60, 52],
    temperature: [10.5, 11.5, 13.5, 15.5, 19, 23, 26, 26.3, 23, 18.8, 14, 11.2],
    range: [8, 8.5, 9, 9, 9.5, 10, 10, 9.5, 9, 8.5, 8, 8],
  },
  oceanic: {
    station: 'Valdeprado (norte)',
    precipitation: [120, 95, 90, 95, 80, 55, 40, 50, 70, 110, 130, 125],
    temperature: [8, 8.5, 10, 11, 13.5, 16.5, 18.5, 19, 17.5, 14.5, 10.5, 8.5],
    range: [6, 6.5, 7, 7, 7.5, 7.5, 8, 8, 7.5, 7, 6.5, 6],
  },
  continental: {
    station: 'Valdeprado (meseta)',
    precipitation: [25, 22, 28, 40, 55, 45, 25, 22, 35, 40, 35, 30],
    temperature: [-1.5, 0.5, 4.5, 8.5, 13, 17.5, 21, 20.5, 16, 10, 4, 0],
    range: [9, 10, 11.5, 12, 13, 14, 15, 15, 13.5, 11.5, 9.5, 8.5],
  },
}

/** Opciones del selector de clima. */
export const DEMO_CLIMATES = Object.keys(CLIMATES) as DemoClimate[]

/**
 * Los 12 meses de un clima de ejemplo, con o sin las medias de máximas y mínimas.
 *
 * @param climate - El clima.
 * @param withRange - Si trae `temperatureMax` y `temperatureMin`.
 * @returns Los meses.
 */
export function demoClimogram(climate: DemoClimate, withRange: boolean): ClimogramMonth[] {
  const table = CLIMATES[climate]
  return table.temperature.map((temperature, index) => {
    const precipitation = table.precipitation[index] ?? null
    const half = (table.range[index] ?? 0) / 2
    const month: ClimogramMonth = { month: index + 1, precipitation, temperature }
    if (!withRange) return month
    return { ...month, temperatureMax: temperature + half, temperatureMin: temperature - half }
  })
}

/**
 * Nombre de la estación (inventada) de un clima de ejemplo.
 *
 * @param climate - El clima.
 * @returns El nombre.
 */
export function demoClimateStation(climate: DemoClimate): string {
  return CLIMATES[climate].station
}
