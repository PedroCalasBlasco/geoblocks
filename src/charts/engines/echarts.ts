import {
  drawIndexToPoint,
  type ResolvedChartSpec,
  type ResolvedSeries,
} from '@/charts/core/resolveSpec'
import { extent as valueExtent } from '@/charts/core/extent'
import { withAlpha } from '@/charts/core/color'
import { defined } from '@/core/utils/defined'
import { patternTile } from '@/core/utils/patterns'
import { tooltipHtml } from '@/charts/core/tooltip'
import type { ChartX } from '@/charts/types/chart'
import {
  fittedAxisTitle,
  layoutPanels,
  niceRound,
  niceTickCount,
  ticksForHeight,
  Y_AXIS_WIDTH,
  type ChartEngine,
} from './types'
import { createFrame, renderLegend } from './panels'
import {
  POLAR_BAR_FILL,
  polarCategories,
  polarAngle,
  polarHit,
  polarLayout,
  polarPoint,
  polarSeries,
  polarValue,
  type PolarLayout,
} from './polar'
import { composeImage } from './exportImage'
import {
  CALENDAR_CELL_GAP,
  calendarDayNames,
  calendarMonthNames,
  calendarHit,
  calendarEntries,
  calendarLayout,
  dayCell,
  type CalendarLayout,
} from './calendar'
import { startOfDay } from '@/charts/core/calendar'

type Option = Record<string, unknown>

/**
 * Rango de un eje con umbrales (`include`): los datos de sus series, los
 * umbrales y el 0 si lo pide, redondeados a valores "bonitos" según el rango.
 */
function fixedScale(
  spec: ResolvedChartSpec,
  axis: ResolvedChartSpec['yAxes'][number],
): { min: number; max: number } | undefined {
  const range = valueExtent(
    (function* () {
      for (const s of spec.series.filter((s) => s.yAxis === axis.id)) {
        if (s.type === 'range') for (const [, low, high] of s.ranges) yield* [low, high]
        else for (const [, y] of s.points) yield y
      }
      yield* axis.include
      if (axis.beginAtZero) yield 0
    })(),
  )
  if (!range) return undefined
  const span = range[1] - range[0]
  return { min: niceRound(range[0], 'down', span), max: niceRound(range[1], 'up', span) }
}
type EChartsInstance = import('echarts/core').ECharts

const X_LABELS_SPACE = 26
const SLIDER_SPACE = 34
const PANEL_GAP = 18
const EDGE = 12

/** Punto y raya no tiene nombre en ECharts: se pasa el patrón (raya, hueco, punto, hueco). */
const LINE_TYPE = {
  solid: 'solid',
  dashed: 'dashed',
  dotted: 'dotted',
  dashdot: [8, 3, 2, 3],
} as const

/** Sufijos de las series auxiliares que no son series del usuario. */
const BAND_LOW = '__low'
const ANNOTATION_PREFIX = '__annotations'
/** Grados de una vuelta y de un cuarto de vuelta (el 90 de ECharts es arriba). */
const FULL_TURN = 360
const QUARTER_TURN = 90
/** Opacidad de la sombra del sector bajo el cursor (polar). */
const POLAR_SHADOW_OPACITY = 0.12
/** Halo del color de la superficie que separa los textos de las barras (como en Chart.js). */
const POLAR_HALO_WIDTH = 3
/** Grosor (px) de la línea que separa los sectores (como en Chart.js). */
const POLAR_SEPARATOR = 1
/** El texto del centro, por encima de las barras. */
const POLAR_LABEL_Z = 100
/** Sufijo de la serie de cada año de un calendario (`id__p0`, `id__p1`...). */
const PERIOD_SUFFIX = '__p'
/** Separación entre el calendario y sus textos (px), como en Chart.js. */
const CALENDAR_LABEL_GAP = 4
/** Borde de la casilla bajo el cursor (px), como en Chart.js. */
const CALENDAR_HOVER_WIDTH = 2

/**
 * Traduce la especificación a la opción de ECharts. Pura (sin DOM), para
 * poder testearla. `height` es el alto real del contenedor en px.
 *
 * - Paneles: un `grid` por panel, cada uno con su eje X; los ejes X se
 *   enlazan (cursor y zoom compartidos) y solo el último muestra etiquetas.
 * - Bandas (`range`): dos series apiladas, la inferior invisible y la
 *   superior con relleno (el truco habitual de ECharts para áreas entre curvas).
 * - Anotaciones: `markLine`/`markArea` en series auxiliares vacías.
 */
export function toEChartsOption(spec: ResolvedChartSpec, height: number): Option {
  const { theme } = spec
  // La leyenda es HTML y va fuera del lienzo (ver renderLegend): aquí solo
  // se reserva el sitio de las etiquetas de los ejes, la barra de zoom y "Ahora".
  const top = EDGE + 18
  const bottom = EDGE + X_LABELS_SPACE + (spec.zoom && spec.zoom.slider ? SLIDER_SPACE : 0)
  const left = EDGE + spec.maxAxesPerSide.left * Y_AXIS_WIDTH
  const right =
    EDGE + spec.maxAxesPerSide.right * Y_AXIS_WIDTH + (spec.maxAxesPerSide.right ? 0 : 8)
  const layouts = layoutPanels(
    spec.panels.map((panel) => panel.fraction),
    height - top - bottom,
    top,
    PANEL_GAP,
  )
  const lastPanel = spec.panels.length - 1
  const axisTextStyle = {
    color: theme.textMuted,
    fontFamily: theme.fontFamily,
    fontSize: theme.fontSize,
  }

  const grid = layouts.map((layout) => ({ left, right, top: layout.top, height: layout.height }))

  const xAxis = spec.panels.map((panel) => ({
    type: spec.xAxis.scale === 'log' ? 'log' : spec.xAxis.type,
    gridIndex: panel.index,
    min: spec.xAxis.min,
    max: spec.xAxis.max,
    name: panel.index === lastPanel ? spec.xAxis.label : undefined,
    nameLocation: 'middle',
    nameGap: 28,
    nameTextStyle: axisTextStyle,
    axisLabel: {
      show: panel.index === lastPanel,
      ...axisTextStyle,
      hideOverlap: true,
      formatter: (value: number | string) => spec.xAxis.formatTick(value),
    },
    axisLine: { lineStyle: { color: theme.axis } },
    axisTick: { show: panel.index === lastPanel, lineStyle: { color: theme.axis } },
    splitLine: { show: false },
    // No ensanchar el eje para que quepan las barras de los extremos: el rango X
    // tiene que ser el de los datos, igual en todos los paneles, gráficas de un
    // syncGroup y motores (en Chart.js las barras de los extremos también se cortan).
    containShape: false,
    // Cruceta vertical también sin tooltip (para los valores en la leyenda).
    axisPointer: {
      show: Boolean(spec.tooltip || (spec.legend && spec.legend.values)),
      type: 'line',
      triggerTooltip: Boolean(spec.tooltip),
      label: { show: false },
      lineStyle: { color: theme.axis },
    },
  }))

  const yAxis = spec.yAxes.map((axis) => {
    // Con umbrales, el eje se amplía hasta incluirlos, redondeando a valores
    // "bonitos" (si no, acabaría en el dato exacto, p. ej. 212,7), con un
    // intervalo que divide el rango justo: así el máximo cae en una marca.
    const scale = axis.include.length ? fixedScale(spec, axis) : undefined
    const layout = defined(layouts[axis.panelIndex], 'panel del eje')
    const splitNumber = ticksForHeight(layout.height)
    const interval =
      scale && axis.min === undefined && axis.max === undefined && axis.scale !== 'log'
        ? (scale.max - scale.min) / niceTickCount(scale.min, scale.max, splitNumber)
        : undefined
    return {
      type: axis.scale === 'log' ? 'log' : 'value',
      gridIndex: axis.panelIndex,
      position: axis.position,
      offset: axis.slot * Y_AXIS_WIDTH,
      inverse: axis.inverse,
      min: axis.min ?? scale?.min,
      max: axis.max ?? scale?.max,
      interval: axis.step ?? interval,
      scale: !axis.beginAtZero,
      // En paneles bajos: menos marcas y sin título si no cabe entero.
      name: fittedAxisTitle(axis, layout.height),
      splitNumber,
      nameLocation: 'middle',
      nameGap: Y_AXIS_WIDTH - 18,
      nameRotate: axis.position === 'left' ? 90 : -90,
      nameTextStyle: axisTextStyle,
      axisLabel: {
        ...axisTextStyle,
        formatter: (value: number) => axis.formatTick(value),
        // Si dos marcas quedan demasiado juntas (paneles bajos), no se montan sus etiquetas.
        hideOverlap: true,
      },
      axisLine: { show: true, lineStyle: { color: theme.axis } },
      splitLine: { show: axis.grid, lineStyle: { color: theme.grid } },
    }
  })

  const series: Option[] = []
  for (const s of spec.series) {
    const common = {
      id: s.id,
      name: s.name,
      xAxisIndex: s.panelIndex,
      yAxisIndex: s.yAxisIndex,
      animation: spec.animation,
    }
    if (s.type === 'range') {
      const stack = `${s.id}__band`
      const hidden = { lineStyle: { opacity: 0 }, symbol: 'none', showSymbol: false }
      series.push({
        ...common,
        ...hidden,
        id: `${s.id}${BAND_LOW}`,
        type: 'line',
        stack,
        data: s.ranges.map(([x, low, high]) => [x, low === null || high === null ? null : low]),
        silent: true,
        tooltip: { show: false },
      })
      series.push({
        ...common,
        ...hidden,
        type: 'line',
        stack,
        data: s.ranges.map(([x, low, high]) => [
          x,
          low === null || high === null ? null : high - low,
        ]),
        areaStyle: fill(s),
        itemStyle: { color: s.color },
      })
      continue
    }
    const line = {
      lineStyle: { color: s.color, width: s.lineWidth, type: LINE_TYPE[s.lineStyle] },
      itemStyle: { color: s.color },
      showSymbol: s.showPoints,
      symbolSize: s.type === 'scatter' ? 8 : 6,
      // En columnas, los escalones ya están en `drawPoints`.
      step: s.drawPoints ? undefined : s.step || undefined,
      connectNulls: false,
      // Con más puntos que píxeles, dibuja una muestra LTTB (conserva picos y forma):
      // con series de 100 000 puntos aligera cada redibujado.
      // En columnas no: la muestra se comería los laterales de las columnas.
      sampling: s.drawPoints ? undefined : 'lttb',
    }
    if (s.type === 'bar') {
      series.push({
        ...common,
        type: 'bar',
        stack: s.stack,
        data: s.points,
        barMaxWidth: 14,
        itemStyle: { ...fill(s), borderRadius: 0 },
      })
    } else if (s.type === 'scatter') {
      series.push({
        ...common,
        type: 'scatter',
        data: s.points,
        symbolSize: 8,
        itemStyle: { color: s.color },
      })
    } else {
      series.push({
        ...common,
        ...line,
        type: 'line',
        stack: s.stack,
        data: s.drawPoints ?? s.points,
        areaStyle: s.type === 'area' ? fill(s) : undefined,
      })
    }
  }

  // ── Anotaciones X: una serie auxiliar por panel (etiqueta solo en el primero) ──
  if (spec.annotations.x.length) {
    for (const panel of spec.panels) {
      const firstAxis = defined(
        spec.yAxes.find((axis) => axis.panelIndex === panel.index) ?? spec.yAxes[0],
        'eje Y',
      )
      // La etiqueta va arriba del todo: en un eje invertido, el "principio" de la línea es el de arriba.
      const labelAtTop = firstAxis.inverse ? 'start' : 'end'
      series.push(
        annotationSeries(`${ANNOTATION_PREFIX}-x-${panel.index}`, panel.index, firstAxis.index, {
          markLine: {
            symbol: ['none', 'none'],
            silent: true,
            data: spec.annotations.x
              .filter((a) => a.kind === 'line')
              .map((a) => ({
                xAxis: a.value,
                lineStyle: { color: a.color, type: LINE_TYPE[a.lineStyle], width: 1.5 },
                label: {
                  show: panel.index === 0 && Boolean(a.label),
                  formatter: a.label ?? '',
                  // Horizontal, encima del extremo superior de la línea.
                  position: labelAtTop,
                  color: a.color,
                  fontFamily: theme.fontFamily,
                },
              })),
          },
          markArea: {
            silent: true,
            data: spec.annotations.x
              .filter((a) => a.kind === 'range')
              .map((a) => [
                {
                  xAxis: a.from,
                  itemStyle: { color: a.fill },
                  label: { show: panel.index === 0, formatter: a.label ?? '', color: a.color },
                },
                { xAxis: a.to },
              ]),
          },
        }),
      )
    }
  }

  // ── Anotaciones Y: una serie auxiliar por eje con umbrales ──
  for (const axis of spec.yAxes) {
    const own = spec.annotations.y.filter((a) => a.yAxisIndex === axis.index)
    if (!own.length) continue
    series.push(
      annotationSeries(`${ANNOTATION_PREFIX}-y-${axis.index}`, axis.panelIndex, axis.index, {
        markLine: {
          symbol: ['none', 'none'],
          silent: true,
          data: own
            .filter((a) => a.kind === 'line')
            .map((a) => ({
              yAxis: a.value,
              lineStyle: { color: a.color, type: LINE_TYPE[a.lineStyle], width: 1.5 },
              label: {
                show: Boolean(a.label),
                formatter: a.label ?? '',
                position: 'insideStartTop',
                color: a.color,
                fontFamily: theme.fontFamily,
              },
            })),
        },
        markArea: {
          silent: true,
          data: own
            .filter((a) => a.kind === 'range')
            .map((a) => [
              {
                yAxis: a.from,
                itemStyle: { color: a.fill },
                label: { formatter: a.label ?? '', color: a.color },
              },
              { yAxis: a.to },
            ]),
        },
      }),
    )
  }

  const allXAxes = spec.panels.map((panel) => panel.index)
  const option: Option = {
    backgroundColor: 'transparent',
    animation: spec.animation,
    textStyle: { fontFamily: theme.fontFamily, color: theme.text },
    grid,
    xAxis,
    yAxis,
    series,
    axisPointer: { link: [{ xAxisIndex: 'all' }], lineStyle: { color: theme.axis } },
    // Leyenda invisible: la que se ve es la HTML común a los dos motores; esta
    // solo existe para poder ocultar/mostrar series por nombre (legendSelect).
    legend: {
      show: false,
      // Un nombre puede repetirse en varios paneles (p. ej. "Observado"): una sola entrada.
      data: [...new Set(spec.series.filter((s) => s.legend).map((s) => s.name))],
    },
    tooltip: tooltipOption(spec),
    dataZoom: spec.zoom
      ? [
          { type: 'inside', xAxisIndex: allXAxes, filterMode: 'none' },
          ...(spec.zoom.slider
            ? [
                {
                  type: 'slider',
                  xAxisIndex: allXAxes,
                  filterMode: 'none',
                  bottom: EDGE,
                  height: 18,
                  left,
                  right,
                  borderColor: theme.border,
                  textStyle: { color: theme.textMuted },
                  labelFormatter: (value: number | string) => spec.xAxis.formatTick(value),
                },
              ]
            : []),
        ]
      : [],
    // Sin toolbox nativo: la barra de herramientas es común a los dos motores (GBChart).
    toolbox: { show: false },
  }
  return option
}

/**
 * Opción de ECharts en coordenadas polares (`spec.polar`): el eje angular
 * son las categorías (la primera arriba, en sentido horario) y el radial, el
 * primer eje Y. Centro, radios y escala salen de `polarLayout`, la misma
 * geometría con la que Chart.js dibuja la suya. Pura, como `toEChartsOption`.
 */
export function toEChartsPolarOption(
  spec: ResolvedChartSpec,
  width: number,
  height: number,
): Option {
  const { theme } = spec
  const layout = polarLayout(spec, width, height)
  const categories = polarCategories(spec)
  const sector = FULL_TURN / Math.max(categories.length, 1)
  const textStyle = {
    color: theme.textMuted,
    fontFamily: theme.fontFamily,
    fontSize: theme.fontSize,
  }
  return {
    backgroundColor: 'transparent',
    animation: spec.animation,
    textStyle: { fontFamily: theme.fontFamily, color: theme.text },
    polar: { center: [layout.cx, layout.cy], radius: [layout.inner, layout.outer] },
    angleAxis: {
      type: 'category',
      data: categories,
      // El eje empieza en el borde del primer sector: así su centro queda arriba.
      startAngle: QUARTER_TURN + sector / 2,
      clockwise: true,
      axisLabel: { ...textStyle, formatter: (value: string) => spec.xAxis.formatTick(value) },
      axisLine: { lineStyle: { color: theme.axis } },
      axisTick: { show: false },
      splitLine: { show: true, lineStyle: { color: theme.grid } },
    },
    radiusAxis: polarRadiusAxis(spec, layout, textStyle),
    series: polarSeries(spec).map((s) => ({
      id: s.id,
      name: s.name,
      type: 'bar',
      coordinateSystem: 'polar',
      stack: s.stack,
      data: categories.map((category) => polarValue(s, category)),
      barCategoryGap: `${Math.round((1 - POLAR_BAR_FILL) * 100)}%`,
      barGap: '0%',
      // Una línea del color del fondo separa las series apiladas (p. ej. clases de una paleta secuencial).
      itemStyle: { ...fill(s), borderColor: spec.theme.surface, borderWidth: POLAR_SEPARATOR },
      animation: spec.animation,
    })),
    graphic: polarCenterLabel(spec, layout),
    legend: {
      show: false,
      data: [...new Set(spec.series.filter((s) => s.legend).map((s) => s.name))],
    },
    tooltip: tooltipOption(spec),
    toolbox: { show: false },
  }
}

function polarRadiusAxis(
  spec: ResolvedChartSpec,
  layout: PolarLayout,
  textStyle: Record<string, unknown>,
): Record<string, unknown> {
  const axis = spec.yAxes[0]
  return {
    min: 0,
    max: layout.max,
    interval: layout.ticks[0],
    axisLabel: {
      ...textStyle,
      textBorderColor: spec.theme.surface,
      textBorderWidth: POLAR_HALO_WIDTH,
      // Sin la etiqueta del anillo exterior, que chocaría con la de la primera categoría
      showMaxLabel: false,
      formatter: (value: number) =>
        value === 0 ? '' : (axis?.formatValue(value) ?? String(value)),
    },
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { show: true, lineStyle: { color: spec.theme.grid } },
  }
}

/** El texto del centro (p. ej. las calmas de una rosa de vientos). */
function polarCenterLabel(spec: ResolvedChartSpec, layout: PolarLayout): Record<string, unknown>[] {
  const text = spec.polar ? spec.polar.centerLabel : undefined
  if (!text) return []
  return [
    {
      type: 'text',
      x: layout.cx,
      y: layout.cy,
      z: POLAR_LABEL_Z,
      silent: true,
      style: {
        text,
        fill: spec.theme.textMuted,
        stroke: spec.theme.surface,
        lineWidth: POLAR_HALO_WIDTH,
        font: `${spec.theme.fontSize}px ${spec.theme.fontFamily}`,
        textAlign: 'center',
        textVerticalAlign: 'middle',
      },
    },
  ]
}

/**
 * Opción de ECharts para un calendario de calor (`spec.calendar`): un
 * calendario nativo por año, colocado y con el tamaño de casilla de
 * `calendarLayout` (la geometría con la que Chart.js dibuja el suyo), y
 * cada serie como cuadrados de su color en las casillas de sus días (un
 * `scatter` por año: el `heatmap` de ECharts exige un `visualMap`).
 */
export function toEChartsCalendarOption(
  spec: ResolvedChartSpec,
  width: number,
  height: number,
): Option {
  const { theme } = spec
  const layout = calendarLayout(spec, width, height)
  return {
    backgroundColor: 'transparent',
    animation: spec.animation,
    textStyle: { fontFamily: theme.fontFamily, color: theme.text },
    calendar: calendarComponents(spec, layout),
    series: calendarSeries(spec, layout),
    legend: {
      show: false,
      data: [...new Set(spec.series.filter((s) => s.legend).map((s) => s.name))],
    },
    tooltip: tooltipOption(spec),
    toolbox: { show: false },
  }
}

/** Un calendario nativo por año, con los nombres del idioma y los colores del tema. */
function calendarComponents(spec: ResolvedChartSpec, layout: CalendarLayout): Option[] {
  const { theme } = spec
  const calendar = spec.calendar
  if (!calendar) return []
  const textStyle = {
    color: theme.textMuted,
    fontFamily: theme.fontFamily,
    fontSize: theme.fontSize,
  }
  const isHorizontal = layout.orient === 'horizontal'
  return layout.periods.map((period) => ({
    orient: layout.orient,
    left: period.x,
    top: period.y,
    cellSize: [layout.cell, layout.cell],
    range: [isoDay(period.start), isoDay(period.end)],
    itemStyle: { color: theme.grid, borderColor: theme.surface, borderWidth: CALENDAR_CELL_GAP },
    splitLine: { show: true, lineStyle: { color: theme.axis, width: 1 } },
    dayLabel: {
      ...textStyle,
      firstDay: calendar.firstDay,
      nameMap: calendarDayNames(calendar, layout, theme.fontSize),
      margin: CALENDAR_LABEL_GAP,
    },
    monthLabel: {
      ...textStyle,
      nameMap: calendarMonthNames(calendar, layout, theme.fontSize),
      margin: CALENDAR_LABEL_GAP,
      align: isHorizontal ? 'left' : 'right',
    },
    yearLabel: { ...textStyle, fontWeight: 'normal', formatter: () => period.label },
  }))
}

/** Cada serie, como cuadrados de su color: una serie de ECharts por año (`id__pN`). */
function calendarSeries(spec: ResolvedChartSpec, layout: CalendarLayout): Option[] {
  const size = Math.max(layout.cell - CALENDAR_CELL_GAP, 1)
  return spec.series
    .filter((s) => s.type !== 'range')
    .flatMap((s) =>
      layout.periods.map((period) => ({
        id: `${s.id}${PERIOD_SUFFIX}${period.index}`,
        name: s.name,
        type: 'scatter',
        coordinateSystem: 'calendar',
        calendarIndex: period.index,
        symbol: 'rect',
        symbolSize: size,
        data: s.points.filter(
          ([x, y]) =>
            y !== null && typeof x === 'number' && x >= period.start && startOfDay(x) <= period.end,
        ),
        itemStyle: fill(s),
        emphasis: {
          scale: false,
          itemStyle: { borderColor: spec.theme.text, borderWidth: CALENDAR_HOVER_WIDTH },
        },
        animation: spec.animation,
      })),
    )
}

/** Fecha local `aaaa-mm-dd` de un instante (el formato de `range` de ECharts, no un texto visible). */
function isoDay(ms: number): string {
  const date = new Date(ms)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** Tooltip HTML común; en polar, la cruceta es la sombra del sector. */
function tooltipOption(spec: ResolvedChartSpec): Record<string, unknown> {
  if (!spec.tooltip) return { show: false }
  const { theme } = spec
  return {
    show: true,
    trigger: spec.tooltip.mode === 'shared' ? 'axis' : 'item',
    axisPointer: spec.polar
      ? { type: 'shadow', shadowStyle: { color: withAlpha(theme.axis, POLAR_SHADOW_OPACITY) } }
      : { type: 'line', lineStyle: { color: theme.axis } },
    backgroundColor: theme.surface,
    borderColor: theme.border,
    textStyle: { color: theme.text, fontFamily: theme.fontFamily, fontSize: theme.fontSize },
    confine: true,
    formatter: (params: unknown) => tooltipContent(spec, params),
  }
}

/** El HTML del tooltip para los parámetros que pasa ECharts (un punto o los de un instante). */
function tooltipContent(spec: ResolvedChartSpec, params: unknown): string {
  const list = Array.isArray(params) ? params : [params]
  const first = list[0] as
    { axisValue?: number | string; value?: unknown; name?: string; seriesId?: string } | undefined
  if (!first) return ''
  if (spec.tooltip && spec.tooltip.mode === 'item') {
    // En polar, los datos son solo valores: la categoría va en `name`.
    const x = spec.polar ? (first.name ?? '') : (first.value as [number | string])[0]
    return tooltipHtml(spec, x, originalSeriesId(first.seriesId ?? ''))
  }
  return tooltipHtml(spec, first.axisValue as number | string)
}

/**
 * Relleno de una serie: su color con su opacidad, o la tesela del patrón
 * (que ya lleva la opacidad) si hay `patterns`. La tesela se dibuja al doble
 * de resolución y se reduce a la mitad, para que sea nítida.
 */
function fill(s: ResolvedSeries): { color: unknown; opacity: number } {
  const tile = s.pattern ? patternTile(s.pattern.kind, s.pattern, 2) : null
  if (tile)
    return { color: { image: tile, repeat: 'repeat', scaleX: 0.5, scaleY: 0.5 }, opacity: 1 }
  if (s.gradient) {
    return {
      color: {
        type: 'linear',
        x: 0,
        y: 0,
        x2: 0,
        y2: 1,
        colorStops: [
          { offset: 0, color: withAlpha(s.color, s.gradient.from) },
          { offset: 1, color: withAlpha(s.color, s.gradient.to) },
        ],
      },
      opacity: 1,
    }
  }
  return { color: s.color, opacity: s.opacity }
}

/**
 * Copia de la opción con las teselas de los patrones como data URL y su
 * tamaño: el renderizador SVG no sabe medir un canvas y dejaría el
 * `<pattern>` sin ancho ni alto (SVG inválido).
 */
function withPatternUrls<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withPatternUrls) as T
  if (!value || typeof value !== 'object' || value instanceof HTMLElement) return value
  const object = value as Record<string, unknown>
  if (object.image instanceof HTMLCanvasElement) {
    const { image } = object
    return {
      ...object,
      image: image.toDataURL('image/png'),
      imageWidth: image.width,
      imageHeight: image.height,
    } as T
  }
  return Object.fromEntries(
    Object.entries(object).map(([key, entry]) => [key, withPatternUrls(entry)]),
  ) as T
}

function annotationSeries(
  id: string,
  xAxisIndex: number,
  yAxisIndex: number,
  marks: Option,
): Option {
  return {
    id,
    name: id,
    type: 'line',
    xAxisIndex,
    yAxisIndex,
    data: [],
    silent: true,
    tooltip: { show: false },
    ...marks,
  }
}

/** Id de la serie del usuario a la que pertenece una serie interna (bandas, años de un calendario). */
function originalSeriesId(id: string): string {
  if (id.endsWith(BAND_LOW)) return id.slice(0, -BAND_LOW.length)
  const period = id.lastIndexOf(PERIOD_SUFFIX)
  return period >= 0 && /^\d+$/.test(id.slice(period + PERIOD_SUFFIX.length))
    ? id.slice(0, period)
    : id
}

function toChartX(value: number | string, spec: ResolvedChartSpec): ChartX {
  return spec.xAxis.type === 'time' && typeof value === 'number' ? new Date(value) : value
}

export const echartsEngine: ChartEngine = {
  library: 'echarts',
  packages: ['echarts'],
  async mount(element, initialSpec, handlers, nativeOptions) {
    const [core, charts, components, renderers] = await Promise.all([
      import('echarts/core'),
      import('echarts/charts'),
      import('echarts/components'),
      import('echarts/renderers'),
    ])
    core.use([
      charts.LineChart,
      charts.BarChart,
      charts.ScatterChart,
      components.GridComponent,
      components.TooltipComponent,
      components.LegendComponent,
      components.DataZoomComponent,
      components.MarkLineComponent,
      components.MarkAreaComponent,
      components.AxisPointerComponent,
      components.ToolboxComponent,
      components.PolarComponent,
      components.CalendarComponent,
      components.GraphicComponent,
      renderers.CanvasRenderer,
      // Solo para exportar a SVG (con una instancia aparte, en modo SSR).
      renderers.SVGRenderer,
    ])

    let spec = initialSpec
    /** Nombres de serie ocultos desde la leyenda (se conservan al redibujar). */
    const hidden = new Set<string>()
    const frame = createFrame(element)
    let setLegendValues: (x: number | string | null) => void = () => {}
    const chart: EChartsInstance = core.init(frame.host, null, { renderer: 'canvas' })

    function drawLegend(): void {
      setLegendValues = renderLegend(element, frame.legend, spec, hidden, (name) => {
        const nowHidden = !hidden.has(name)
        if (nowHidden) hidden.add(name)
        else hidden.delete(name)
        chart.dispatchAction({ type: nowHidden ? 'legendUnSelect' : 'legendSelect', name })
        drawLegend()
      })
    }

    /** Primer panel (px), para colocar el tooltip de `showCursor` sin leer la opción del gráfico. */
    let firstGrid = { top: 0, height: 0 }
    function render(): void {
      drawLegend()
      chart.resize()
      const option = spec.polar
        ? toEChartsPolarOption(spec, chart.getWidth(), chart.getHeight())
        : spec.calendar
          ? toEChartsCalendarOption(spec, chart.getWidth(), chart.getHeight())
          : toEChartsOption(spec, chart.getHeight())
      firstGrid = (option.grid as { top: number; height: number }[] | undefined)?.[0] ?? firstGrid
      chart.setOption(
        (nativeOptions ? nativeOptions(option, 'echarts') : option) as Parameters<
          EChartsInstance['setOption']
        >[0],
        { notMerge: true },
      )
      hidden.forEach((name) => chart.dispatchAction({ type: 'legendUnSelect', name }))
    }
    render()

    chart.on('updateAxisPointer', (event) => {
      const info = (event as { axesInfo?: { value: number | string }[] }).axesInfo?.[0]
      // En el eje angular (polar), ECharts da el índice de la categoría.
      const value =
        info && spec.polar && typeof info.value === 'number'
          ? (polarCategories(spec)[info.value] ?? null)
          : (info?.value ?? null)
      setLegendValues(value)
      handlers.onHover(value === null ? null : toChartX(value, spec))
    })
    // En un calendario no hay cruceta (`updateAxisPointer`): el día sale de la casilla bajo el cursor.
    let hoveredDay: number | null = null
    chart.getZr().on('globalout', () => {
      hoveredDay = null
      setLegendValues(null)
      handlers.onHover(null)
    })
    chart.getZr().on('mousemove', (event) => {
      if (!spec.calendar) return
      const day = calendarHit(currentCalendar(), event.offsetX, event.offsetY)
      if (day === hoveredDay) return
      hoveredDay = day
      setLegendValues(day === null ? null : (calendarEntries(spec, hidden).get(day)?.x ?? day))
      handlers.onHover(day === null ? null : new Date(day))
    })

    chart.on('click', (params) => {
      const id = String(params.seriesId ?? '')
      if (!id || id.startsWith(ANNOTATION_PREFIX)) return
      const seriesId = originalSeriesId(id)
      if (spec.polar) {
        const y = typeof params.value === 'number' ? params.value : null
        handlers.onPointClick({ seriesId, x: String(params.name), y })
        return
      }
      const source = spec.series.find((s) => s.id === seriesId)
      // En columnas, el clic cae en la geometría de dibujo: se devuelve el punto real.
      const value = (
        source?.drawPoints
          ? source.points[drawIndexToPoint(source, params.dataIndex)]
          : params.value
      ) as [number | string, number | null]
      const point = source?.type === 'range' ? source.ranges[params.dataIndex] : undefined
      handlers.onPointClick({
        seriesId,
        x: toChartX(value[0], spec),
        y: point ? point[2] : (value[1] ?? null),
      })
    })
    chart.getZr().on('click', (event) => {
      if (spec.calendar) {
        const day = calendarHit(currentCalendar(), event.offsetX, event.offsetY)
        if (day !== null) handlers.onXClick(new Date(day))
        return
      }
      if (spec.polar) {
        const layout = polarLayout(spec, chart.getWidth(), chart.getHeight())
        const category = polarHit(spec, layout, event.offsetX, event.offsetY)
        if (category !== null) handlers.onXClick(category)
        return
      }
      const pixel = [event.offsetX, event.offsetY]
      const panel = spec.panels.find((p) => chart.containPixel({ gridIndex: p.index }, pixel))
      if (!panel) return
      // Con `xAxisIndex`, convertFromPixel recibe y devuelve un solo valor (no un par).
      const x = chart.convertFromPixel({ xAxisIndex: panel.index }, defined(pixel[0])) as number
      handlers.onXClick(toChartX(spec.xAxis.type === 'category' ? x : Math.round(x), spec))
    })
    chart.on('datazoom', () => {
      const model = (
        chart as unknown as {
          getModel: () => {
            getComponent: (
              t: string,
              i: number,
            ) => { axis: { scale: { getExtent: () => [number, number] } } }
          }
        }
      ).getModel()
      const [start, end] = model.getComponent('xAxis', 0).axis.scale.getExtent()
      handlers.onRangeChange({ start: toChartX(start, spec), end: toChartX(end, spec) })
    })

    function currentCalendar(): CalendarLayout {
      return calendarLayout(spec, chart.getWidth(), chart.getHeight())
    }

    /** Tooltip en la casilla de un día: para el teclado y la sincronización. */
    function showCalendarTip(x: number | string): void {
      const layout = currentCalendar()
      const cell = dayCell(layout, startOfDay(Number(x)))
      if (!cell) return
      const middle = layout.cell / 2
      chart.dispatchAction({ type: 'showTip', x: cell.x + middle, y: cell.y + middle })
    }

    /** Tooltip en el sector de una categoría (a media altura de su barra): para el teclado y la sincronización. */
    function showPolarTip(category: number | string): void {
      const layout = polarLayout(spec, chart.getWidth(), chart.getHeight())
      const angle = polarAngle(spec, String(category))
      if (angle === null) return
      const point = polarPoint(layout, (layout.inner + layout.outer) / 2, angle)
      chart.dispatchAction({ type: 'showTip', x: point.x, y: point.y })
    }

    return {
      native: chart,
      update(next) {
        spec = next
        render()
      },
      resize() {
        chart.resize()
        render()
      },
      resetZoom() {
        chart.dispatchAction({ type: 'dataZoom', start: 0, end: 100 })
      },
      showCursor(x) {
        setLegendValues(x)
        if (x === null) {
          chart.dispatchAction({ type: 'hideTip' })
          chart.dispatchAction({ type: 'updateAxisPointer', currTrigger: 'leave' })
          return
        }
        if (spec.polar) {
          showPolarTip(x)
          return
        }
        if (spec.calendar) {
          showCalendarTip(x)
          return
        }
        // Como si el cursor estuviera en ese instante, a media altura del primer panel.
        // Con `xAxisIndex`, convertToPixel recibe y devuelve un solo valor (no un par).
        const px = chart.convertToPixel({ xAxisIndex: 0 }, x) as number
        // No `chart.getOption()`: copia la opción entera, con todos los datos (~60 ms
        // con 500 000 puntos en cada movimiento del cursor).
        chart.dispatchAction({ type: 'showTip', x: px, y: firstGrid.top + firstGrid.height / 2 })
      },
      zoomTo(range) {
        if (!range) chart.dispatchAction({ type: 'dataZoom', start: 0, end: 100 })
        else
          chart.dispatchAction({ type: 'dataZoom', startValue: range.start, endValue: range.end })
      },
      dispose() {
        chart.dispose()
        element.replaceChildren()
      },
      async exportImage(format) {
        const width = chart.getWidth()
        const height = chart.getHeight()
        if (format === 'svg') {
          // El lienzo es canvas: para un SVG vectorial se redibuja la misma opción
          // (con el zoom y las series ocultas actuales) con el renderizador SVG.
          const svg = core.init(null, null, { renderer: 'svg', ssr: true, width, height })
          svg.setOption({ ...withPatternUrls(chart.getOption()), animation: false })
          const markup = svg.renderToSVGString()
          svg.dispose()
          return composeImage([{ kind: 'svg', src: markup, width, height }], 'svg', spec, hidden)
        }
        const src = chart.getDataURL({ type: 'png', pixelRatio: 2 })
        return composeImage([{ kind: 'png', src, width, height }], 'png', spec, hidden)
      },
    }
  },
}
