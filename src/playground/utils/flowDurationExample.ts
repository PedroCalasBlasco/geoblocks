import { hydroYearLabel, hydroYearOf, hydroYearPoints } from '@/charts/core/hydroYear'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import { DEMO_FLOW_HISTORY } from './seasonalExample'

/**
 * Datos de ejemplo de `GBFlowDurationChart`: los caudales diarios de la
 * estación inventada de `GBSeasonalChart` (desde octubre de 2000) y, para
 * comparar, su año hidrológico más seco y el más húmedo (por caudal medio),
 * solo entre los años completos.
 */

/** Un año hidrológico de la serie, con su nombre. */
export interface DemoFlowYear {
  label: string
  values: HydroPoint[]
}

/** Días que tiene que tener un año para contar como completo. */
const FULL_YEAR_DAYS = 365

const years = completeYears()

/** Caudales diarios de toda la serie, en m³/s. */
export const DEMO_FLOW_SERIES: HydroPoint[] = DEMO_FLOW_HISTORY

/** El año hidrológico con menos caudal medio. */
export const DEMO_DRY_YEAR: DemoFlowYear = extremeYear(years, (a, b) => a < b)

/** El año hidrológico con más caudal medio. */
export const DEMO_WET_YEAR: DemoFlowYear = extremeYear(years, (a, b) => a > b)

function completeYears(): { year: number; values: HydroPoint[]; mean: number }[] {
  const starts = new Set(DEMO_FLOW_HISTORY.map(([date]) => hydroYearOf(date)))
  return [...starts]
    .map((year) => {
      const values = hydroYearPoints(DEMO_FLOW_HISTORY, year)
      const flows = values.flatMap(([, value]) => (value === null ? [] : [value]))
      return { year, values, mean: flows.reduce((sum, value) => sum + value, 0) / flows.length }
    })
    .filter(({ values }) => values.length >= FULL_YEAR_DAYS)
}

function extremeYear(
  candidates: { year: number; values: HydroPoint[]; mean: number }[],
  isBetter: (a: number, b: number) => boolean,
): DemoFlowYear {
  const best = candidates.reduce((current, next) =>
    isBetter(next.mean, current.mean) ? next : current,
  )
  return { label: hydroYearLabel(best.year), values: best.values }
}
