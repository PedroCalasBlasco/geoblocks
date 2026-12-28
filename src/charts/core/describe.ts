import type { ChartSeries, ChartSeriesType } from '@/charts/types/chart'
import type { ResolvedChartSpec, SpecLocale } from './resolveSpec'
import { tooltipRows } from './tooltip'
import { extent } from './extent'
import { defined } from '@/core/utils/defined'

/**
 * Textos accesibles generados a partir de la especificación: el nombre de
 * la gráfica (`aria-label`), su descripción (tipo, series, rango de X y de
 * cada serie, umbrales) y lo que se anuncia al recorrerla con el teclado.
 */

type Translate = SpecLocale['t']

const TYPE_KEYS = {
  line: 'chart.typeLine',
  area: 'chart.typeArea',
  bar: 'chart.typeBar',
  range: 'chart.typeRange',
  scatter: 'chart.typeScatter',
} as const satisfies Record<ChartSeriesType, string>

/** "a, b y c" en el idioma de la gráfica. */
function list(items: string[], intlLocale: string): string {
  return new Intl.ListFormat(intlLocale, { type: 'conjunction' }).format(items)
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)]
}

/**
 * Nombre accesible: "Gráfica de líneas y barras: Caudal, Precipitación".
 * Sale de los props (no de la especificación) para tenerlo desde el primer render.
 */
export function chartAriaLabel(
  series: Pick<ChartSeries, 'type' | 'name' | 'legend'>[],
  intlLocale: string,
  t: Translate,
): string {
  const types = unique(series.map((s) => t(TYPE_KEYS[s.type])))
  // Las series sin leyenda (p. ej. las bandas del hidrograma) son detalle: no van en el nombre.
  const names = unique(series.filter((s) => s.legend !== false).map((s) => s.name))
  return t('chart.ariaLabel', {
    types: list(types, intlLocale),
    series: (names.length ? names : unique(series.map((s) => s.name))).join(', '),
  })
}

/**
 * Descripción para lectores de pantalla: rango del eje X, mínimo y máximo
 * de cada serie (con el instante del máximo) y umbrales con nombre.
 */
export function chartDescription(spec: ResolvedChartSpec, t: Translate): string {
  const sentences: string[] = []
  const xs = spec.series.flatMap((series) => [...series.points, ...series.ranges].map(([x]) => x))
  const range: [number | string, number | string] | undefined =
    spec.xAxis.type === 'category'
      ? xs.length
        ? [defined(xs[0]), defined(xs.at(-1))]
        : undefined
      : extent(xs as number[])
  if (range) {
    sentences.push(
      t('chart.describeX', {
        from: spec.xAxis.formatTooltip(range[0]),
        to: spec.xAxis.formatTooltip(range[1]),
      }),
    )
  }

  for (const series of spec.series) {
    const axis = defined(spec.yAxes[series.yAxisIndex], 'eje Y de la serie')
    if (series.type === 'range') {
      const lows = extent(series.ranges.map(([, low]) => low))
      const highs = extent(series.ranges.map(([, , high]) => high))
      if (!lows || !highs) continue
      sentences.push(
        t('chart.describeRange', {
          name: series.name,
          min: axis.formatValue(lows[0]),
          max: axis.formatValue(highs[1]),
        }),
      )
      continue
    }
    const valid = series.points.filter((point): point is [number | string, number] =>
      Number.isFinite(point[1]),
    )
    if (!valid.length) continue
    const min = valid.reduce((a, b) => (b[1] < a[1] ? b : a))
    const max = valid.reduce((a, b) => (b[1] > a[1] ? b : a))
    sentences.push(
      t('chart.describeSeries', {
        name: series.name,
        min: axis.formatValue(min[1]),
        max: axis.formatValue(max[1]),
        at: spec.xAxis.formatTooltip(max[0]),
      }),
    )
  }

  for (const annotation of spec.annotations.y) {
    if (!annotation.label || annotation.kind !== 'line') continue
    sentences.push(
      t('chart.describeThreshold', {
        label: annotation.label,
        value: defined(spec.yAxes[annotation.yAxisIndex], 'eje Y de la anotación').formatValue(
          defined(annotation.value, 'valor del umbral'),
        ),
      }),
    )
  }
  const center = spec.polar ? spec.polar.center : undefined
  if (center) {
    sentences.push(
      t('chart.describeCenter', {
        label: center.label,
        value: spec.yAxes[0]?.formatValue(center.value) ?? String(center.value),
      }),
    )
  }
  return sentences.join(' ')
}

/** Lo que se anuncia al llegar a `x` con el teclado: "18/10/2026, 20:00: Caudal 69,2 m³/s, Lluvia 0,8 mm". */
export function chartAnnouncement(
  spec: ResolvedChartSpec,
  x: number | string,
  t: Translate,
): string {
  const rows = tooltipRows(spec, x)
  const values = rows.length
    ? rows.map((row) => `${row.name} ${row.text}`).join(', ')
    : t('chart.noValues')
  return `${spec.xAxis.formatTooltip(x)}: ${values}`
}
