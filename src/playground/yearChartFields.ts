import { hydroYearLabel, hydroYearOf } from '@/charts/core/hydroYear'
import type { LocalizedText } from './types'
import type { PropField } from './propTypes'
import { EXAMPLE_NOW } from './utils/chartExamples'

/**
 * Campos y ayudas comunes a las gráficas que dibujan un año hidrológico
 * sobre el histórico (`GBReservoirChart`, `GBSeasonalChart`): el año, el
 * periodo del histórico, las props que pasan tal cual y los atributos del snippet.
 */

type Values = Record<string, unknown>

/** Alto por defecto de estas gráficas. */
export const YEAR_CHART_HEIGHT = 400
/** Año hidrológico en curso de los ejemplos, y los dos anteriores para el selector. */
const CURRENT_HYDRO_YEAR = hydroYearOf(EXAMPLE_NOW)
const YEAR_OPTIONS = [0, 1, 2].map((back) => String(CURRENT_HYDRO_YEAR - back))
/** Periodos del histórico en los ejemplos: dos tramos de 15 años. */
export const STATISTICS_PERIODS: Record<string, { from: number; to: number }> = {
  '2000-2014': { from: 2000, to: 2014 },
  '2010-2024': { from: 2010, to: 2024 },
}

export const HYDRO_YEAR_FIELD: PropField = {
  key: 'year',
  label: { es: 'Año hidrológico (year)', en: 'Hydrological year (year)' },
  type: 'select',
  options: ['', ...YEAR_OPTIONS],
  optionLabels: Object.fromEntries(
    YEAR_OPTIONS.map((year) => {
      const label = hydroYearLabel(Number(year))
      return [year, { es: label, en: label }]
    }),
  ),
  default: '',
  docType: 'number',
  description: {
    es: 'El año en que empieza (2025 para 2025-26). Vacío: el de la última lectura.',
    en: 'The year it starts (2025 for 2025-26). Empty: that of the last reading.',
  },
}

export const NOW_FIELD: PropField = {
  key: 'now',
  label: { es: 'Línea de hoy', en: 'Today line' },
  type: 'boolean',
  default: false,
}

export const HEIGHT_FIELD: PropField = {
  key: 'height',
  label: { es: 'Alto (px)', en: 'Height (px)' },
  type: 'number',
  default: YEAR_CHART_HEIGHT,
  min: 260,
  max: 800,
  step: 20,
}

/**
 * El selector del periodo del histórico.
 *
 * @param docType - El tipo que se documenta.
 * @param description - Qué entra en ese periodo.
 * @returns El campo.
 */
export function statisticsYearsField(docType: string, description: LocalizedText): PropField {
  return {
    key: 'statisticsYears',
    label: { es: 'Periodo del histórico', en: 'History period' },
    type: 'select',
    options: ['', ...Object.keys(STATISTICS_PERIODS)],
    default: '',
    docType,
    description,
  }
}

/**
 * El interruptor del año anterior.
 *
 * @param description - Qué dibuja.
 * @returns El campo.
 */
export function previousYearField(description: LocalizedText): PropField {
  return {
    key: 'previousYear',
    label: { es: 'Año anterior', en: 'Previous year' },
    type: 'boolean',
    default: false,
    docType: 'boolean | HydroPoint[]',
    description,
  }
}

/** Prop que solo se documenta (datos que enlaza el ejemplo). */
export function docField(
  key: string,
  docType: string,
  defaultText: string,
  description: LocalizedText,
): PropField {
  return {
    key,
    label: { es: key, en: key },
    type: 'string',
    default: defaultText,
    docType,
    description,
    docOnly: true,
  }
}

/**
 * Las props comunes, desde los valores del formulario del playground.
 *
 * @param values - Los valores del formulario.
 * @returns Las props del componente, salvo las suyas propias.
 */
export function yearChartProps(values: Values): Record<string, unknown> {
  return {
    chartLibrary: values.chartLibrary,
    previousYear: values.previousYear,
    year: values.year ? Number(values.year) : undefined,
    statisticsYears: STATISTICS_PERIODS[String(values.statisticsYears)],
    now: values.now,
    tooltip: values.tooltip === 'time' ? 'time' : values.tooltip !== 'false',
    legend: values.legend,
    legendValues: values.legendValues,
    zoom: values.zoom,
    toolbar: values.toolbar,
    fileName: values.fileName || undefined,
    patterns: values.patterns,
    dataTable: values.dataTable,
    ariaLabel: values.ariaLabel || undefined,
    description: values.description || undefined,
    animation: values.animation,
    height: values.height,
    theme: values.theme || undefined,
  }
}

/**
 * Los atributos comunes del snippet que cambian algo respecto a los valores
 * por defecto (el año, el periodo, la leyenda...).
 *
 * @param values - Los valores del formulario.
 * @returns Los atributos.
 */
export function yearChartAttributes(values: Values): string[] {
  const period = STATISTICS_PERIODS[String(values.statisticsYears)]
  const flags: [unknown, string][] = [
    [values.previousYear, 'previous-year'],
    [values.year, `:year="${String(values.year)}"`],
    [period, `:statistics-years="{ from: ${period?.from}, to: ${period?.to} }"`],
    [values.now, 'now'],
    [values.toolbar, 'toolbar'],
    [values.zoom, 'zoom'],
    [values.legend !== 'bottom', `legend="${String(values.legend)}"`],
    [values.tooltip === 'time', 'tooltip="time"'],
    [values.tooltip === 'false', ':tooltip="false"'],
    [values.legendValues, 'legend-values'],
    [values.patterns, 'patterns'],
    [values.height !== YEAR_CHART_HEIGHT, `:height="${String(values.height)}"`],
    [values.theme, `theme="${String(values.theme)}"`],
  ]
  return flags.filter(([isOn]) => Boolean(isOn)).map(([, attribute]) => attribute)
}
