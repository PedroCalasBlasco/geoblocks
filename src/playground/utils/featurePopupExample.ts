import type { ChartSeries } from '@/charts/types/chart'

/** Días de historia de volumen en el popup de un embalse. */
const HISTORY_DAYS = 30
const DAY_MS = 86_400_000
/** Último día de la serie: fijo, para que la demo sea igual en cada carga. */
const LAST_DAY = Date.UTC(2026, 11, 5)

/**
 * Volumen sintético de un embalse en los últimos 30 días, que acaba en su
 * volumen actual: una subida suave con algo de oscilación, distinta para
 * cada embalse (sale de su nombre). Para la minigráfica de la demo del
 * popup de `GBMap`.
 *
 * @param properties - Atributos del embalse (`name`, `volume`).
 * @returns Una serie de línea para `GBChart`.
 */
export function reservoirHistory(properties: Record<string, unknown>): ChartSeries[] {
  const name = String(properties.name ?? '')
  const volume = Number(properties.volume ?? 0)
  const seed = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  const data = Array.from({ length: HISTORY_DAYS }, (_, index): [Date, number] => {
    const daysAgo = HISTORY_DAYS - 1 - index
    const trend = 1 - daysAgo * 0.004
    const wave = Math.sin((index + seed) / 3) * 0.015
    return [
      new Date(LAST_DAY - daysAgo * DAY_MS),
      round(volume * (trend + wave * (daysAgo / HISTORY_DAYS))),
    ]
  })
  return [{ id: 'volume', name: 'Volumen', type: 'area', data }]
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}
