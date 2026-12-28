import { csvDate, csvNumber, csvSeparators, csvText, joinCsv } from '@/core/utils/csv'
import type { ChartCsvOptions } from '@/charts/types/chart'
import type { ResolvedChartSpec, SpecLocale } from './resolveSpec'

/**
 * Los datos de una gráfica como tabla: una fila por valor de X y una
 * columna por serie (dos en las bandas: inferior y superior). Es la base
 * común del CSV (`exportData()`) y de la tabla alternativa para lectores de
 * pantalla, así que los dos cuentan lo mismo.
 */
export interface ChartDataTable {
  /** Cabecera de la columna X (título del eje, o "Fecha y hora" en ejes temporales). */
  xLabel: string
  /** Unidad de un eje X numérico (p. ej. `'%'`), para la cabecera del CSV. */
  xUnit?: string
  columns: ChartDataColumn[]
  /** Ordenadas por X (en categorías, en el orden en que aparecen). */
  rows: { x: number | string; values: (number | null)[] }[]
  /** Un valor aparte, tras las filas: el del centro de una gráfica polar (`polar.center`, p. ej. las calmas). */
  footer?: { label: string; value: number }
}

export interface ChartDataColumn {
  seriesId: string
  /** Nombre de la serie (en bandas, con "inferior"/"superior"). */
  label: string
  /** Unidad del eje de la serie. */
  unit?: string
  /** Índice del eje Y de la serie, para formatear sus valores. */
  yAxisIndex: number
}

type Translate = SpecLocale['t']

/** Tabla con todos los datos de la gráfica (incluidas las series sin leyenda ni tooltip). */
export function chartDataTable(spec: ResolvedChartSpec, t: Translate): ChartDataTable {
  const columns: ChartDataColumn[] = []
  const lookups: Map<number | string, number | null>[] = []
  const xs: (number | string)[] = []
  const seen = new Set<number | string>()
  function addX(x: number | string): void {
    if (seen.has(x)) return
    seen.add(x)
    xs.push(x)
  }

  for (const series of spec.series) {
    const base = {
      seriesId: series.id,
      unit: spec.yAxes[series.yAxisIndex]?.unit,
      yAxisIndex: series.yAxisIndex,
    }
    if (series.type === 'range') {
      columns.push(
        { ...base, label: t('chart.dataLower', { name: series.name }) },
        { ...base, label: t('chart.dataUpper', { name: series.name }) },
      )
      lookups.push(
        new Map(series.ranges.map(([x, low]) => [x, low])),
        new Map(series.ranges.map(([x, , high]) => [x, high])),
      )
      series.ranges.forEach(([x]) => addX(x))
    } else {
      columns.push({ ...base, label: series.name })
      lookups.push(new Map(series.points))
      series.points.forEach(([x]) => addX(x))
    }
  }

  // En categorías se respeta el orden de los datos; en el resto, de menor a mayor.
  if (spec.xAxis.type !== 'category') xs.sort((a, b) => Number(a) - Number(b))

  return {
    xLabel: spec.xAxis.label ?? t(spec.xAxis.type === 'time' ? 'chart.dataTime' : 'chart.dataX'),
    xUnit: spec.xAxis.unit,
    columns,
    rows: xs.map((x) => ({ x, values: lookups.map((lookup) => lookup.get(x) ?? null) })),
    footer: spec.polar ? spec.polar.center : undefined,
  }
}

/**
 * Los datos de la gráfica en CSV:
 *
 * - Una columna X y una por serie (dos en las bandas), con la unidad en la
 *   cabecera: `Caudal (m³/s)`.
 * - Separadores del idioma activo, para que Excel lo abra bien con doble
 *   clic: en español `;` entre columnas y coma decimal; en inglés `,` y punto.
 * - Fechas en hora local como `aaaa-mm-dd hh:mm` (con segundos si alguno
 *   los tiene): las entiende cualquier hoja de cálculo y se ordenan como texto.
 * - Números sin separador de miles y con hasta 6 decimales; huecos vacíos.
 * - Filas separadas con CRLF (RFC 4180).
 */
export function chartToCsv(
  spec: ResolvedChartSpec,
  t: Translate,
  options: ChartCsvOptions = {},
): string {
  const table = chartDataTable(spec, t)
  const { separator, decimal } = csvSeparators(spec.intlLocale, options)
  const withSeconds =
    spec.xAxis.type === 'time' && table.rows.some(({ x }) => Number(x) % 60_000 !== 0)
  function xCell(x: number | string): string {
    if (spec.xAxis.type === 'time') return csvDate(Number(x), withSeconds)
    if (spec.xAxis.type === 'value') return csvNumber(Number(x), decimal)
    return csvText(String(x), separator)
  }

  const header = [
    csvText(table.xUnit ? `${table.xLabel} (${table.xUnit})` : table.xLabel, separator),
    ...table.columns.map((column) =>
      csvText(column.unit ? `${column.label} (${column.unit})` : column.label, separator),
    ),
  ]
  const rows = table.rows.map(({ x, values }) => [
    xCell(x),
    ...values.map((value) => csvNumber(value, decimal)),
  ])
  // El valor del centro (p. ej. las calmas), en una fila propia con su nombre.
  const footer = table.footer
    ? [[csvText(table.footer.label, separator), csvNumber(table.footer.value, decimal)]]
    : []
  return joinCsv([header, ...rows, ...footer], separator)
}
