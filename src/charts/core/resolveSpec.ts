import type { AlertTokens, ThemeTokens } from '@/core/types/theme'
import type { LocaleContext } from '@/core/composables/useLocale'
import { parseColor } from '@/core/utils/contrast'
import { isAlertLevel } from '@/core/utils/alert'
import { defined } from '@/core/utils/defined'
import { warnOnce } from '@/core/utils/warn'
import { resolveCalendar, type ResolvedCalendar } from './calendar'
import { withAlpha } from './color'
import { extent } from './extent'
import { PATTERN_KINDS } from '@/core/utils/patterns'
import { patternColors, type ChartPatternKind } from './patterns'
import type {
  ChartLibrary,
  ChartLineStyle,
  ChartPolarCenter,
  ChartProps,
  ChartRangePoint,
  ChartSeriesType,
  ChartX,
} from '@/charts/types/chart'

/**
 * Especificación de una gráfica ya resuelta: colores, ejes, formatos y
 * anotaciones decididos a partir de los props, los tokens del tema y el
 * idioma. Es lo único que reciben los motores (echarts/chartjs),
 * así que los dos dibujan exactamente la misma gráfica.
 */
export interface ResolvedChartSpec {
  library: ChartLibrary
  xAxis: {
    type: 'time' | 'category' | 'value'
    label?: string
    /** Unidad de un eje numérico (ya formateada en `formatTick` y `formatTooltip`). */
    unit?: string
    /** Escala del eje: `'log'` solo en ejes numéricos. */
    scale: 'linear' | 'log'
    min?: number | string
    max?: number | string
    /** Etiqueta del eje X. */
    formatTick: (x: number | string) => string
    /** Cabecera del tooltip (más detallada). */
    formatTooltip: (x: number | string) => string
  }
  panels: ResolvedPanel[]
  yAxes: ResolvedYAxis[]
  series: ResolvedSeries[]
  annotations: { x: ResolvedXAnnotation[]; y: ResolvedYAnnotation[] }
  /**
   * Coordenadas polares: el eje X (de categorías) es el ángulo y el primer
   * eje Y, el radio. `hole` es el hueco central en fracción del radio.
   */
  polar: false | { centerLabel?: string; center?: ChartPolarCenter; hole: number }
  /**
   * Calendario de calor: cada punto es un día y su casilla toma el color de
   * su serie. Ver `core/calendar.ts` y la geometría en `engines/calendar.ts`.
   */
  calendar: false | ResolvedCalendar
  tooltip: false | { mode: 'shared' | 'item'; content: 'values' | 'time' }
  legend: false | { position: 'top' | 'bottom' | 'left' | 'right'; values: boolean }
  zoom: false | { slider: boolean }
  animation: boolean
  /** Ejes por lado del panel que más tiene: los motores con un lienzo por panel reservan ese hueco en todos para alinear el eje X. */
  maxAxesPerSide: { left: number; right: number }
  theme: {
    text: string
    textMuted: string
    grid: string
    axis: string
    surface: string
    border: string
    fontFamily: string
    fontSize: number
  }
  /** Textos de interfaz que dibujan los propios motores. */
  texts: { resetZoom: string }
  /** Etiqueta BCP 47 del idioma activo (p. ej. `'es-ES'`), para los nombres de meses y días de los motores. */
  intlLocale: string
}

export interface ResolvedPanel {
  id: string
  index: number
  /** Fracción del alto total (los pesos normalizados suman 1). */
  fraction: number
}

export interface ResolvedYAxis {
  id: string
  index: number
  panel: string
  panelIndex: number
  position: 'left' | 'right'
  /** 0 = pegado al área de dibujo; 1 = desplazado hacia fuera (3.º y 4.º eje). */
  slot: number
  label?: string
  /** Título a dibujar: la etiqueta con la unidad, p. ej. "Caudal (m³/s)". */
  title?: string
  unit?: string
  min?: number
  max?: number
  /** Distancia fija entre marcas; sin ella, la elige el motor. */
  step?: number
  inverse: boolean
  scale: 'linear' | 'log'
  beginAtZero: boolean
  grid: boolean
  /**
   * Valores que el eje debe mostrar aunque ninguna serie llegue a ellos
   * (umbrales y franjas anotadas): sin esto, un umbral por encima de los
   * datos quedaría fuera de la gráfica.
   */
  include: number[]
  formatTick: (value: number) => string
  formatValue: (value: number | null) => string
}

export interface ResolvedSeries {
  id: string
  name: string
  type: ChartSeriesType
  color: string
  lineStyle: ChartLineStyle
  lineWidth: number
  step: false | 'start' | 'middle' | 'end'
  showPoints: boolean
  opacity: number
  stack?: string
  legend: boolean
  /** Grupo de la leyenda (su propia línea). */
  legendGroup?: string
  /** Texto en la leyenda (por defecto, `name`). */
  legendLabel: string
  tooltip: boolean
  yAxis: string
  yAxisIndex: number
  panelIndex: number
  /** Nota de cada punto para el tooltip, en el orden de `points`. */
  notes?: (string | null)[]
  /**
   * Trama del relleno (con `patterns`, solo en barras, áreas y bandas): tipo
   * y colores de la tesela, comunes a los dos motores y a la leyenda.
   */
  pattern?: { kind: ChartPatternKind; background: string; stroke: string }
  /**
   * Degradado del relleno de un área (de `from` junto a la línea a `to` en
   * la base). Sin él, relleno liso; con `pattern`, no se usa.
   */
  gradient?: { from: number; to: number }
  /**
   * Geometría solo de dibujo de las series con `columns`: cuatro puntos por
   * valor (su columna sube de la base y vuelve a ella). Los motores dibujan
   * esto; el resto (tooltip, leyenda, tabla, CSV) usa `points`. Ver
   * `drawIndexToPoint`.
   */
  drawPoints?: [number, number | null][]
  /** `[x, y]` (o `[x, low, high]` en `range`), con X normalizado: ms en ejes temporales. */
  points: [number | string, number | null][]
  ranges: [number | string, number | null, number | null][]
}

export interface ResolvedXAnnotation {
  kind: 'line' | 'range'
  value?: number | string
  from?: number | string
  to?: number | string
  label?: string
  color: string
  fill: string
  lineStyle: ChartLineStyle
}

export interface ResolvedYAnnotation {
  kind: 'line' | 'range'
  yAxis: string
  yAxisIndex: number
  panelIndex: number
  value?: number
  from?: number
  to?: number
  label?: string
  color: string
  fill: string
  lineStyle: ChartLineStyle
}

/** Lo que `resolveSpec` necesita del idioma activo. */
export type SpecLocale = Pick<
  LocaleContext,
  't' | 'formatDate' | 'formatNumber' | 'formatUnit' | 'intlLocale'
>

const MAX_Y_AXES = 4

export { withAlpha }

/** Gris de contexto del tema (p. ej. el histórico de un embalse, detrás del año actual). */
const MUTED_COLOR_VAR = 'var(--gb-color-text-muted)'
/** Primer paso de la paleta secuencial y distancia entre pasos (`--gb-data-seq-100`, `-150`… `-700`). */
const SEQUENTIAL_FIRST = 100
const SEQUENTIAL_STEP = 50
/** Pasos de la paleta divergente, en el orden de `tokens.data.diverging`. */
const DIVERGING_STEPS = ['cool-3', 'cool-2', 'cool-1', 'mid', 'warm-1', 'warm-2', 'warm-3']

/**
 * Sustituye las referencias a los tokens por su color real en el tema
 * actual: la paleta, `var(--gb-data-cat-N)` (N de 1 a 8), la divergente,
 * `var(--gb-data-div-*)` (`cool-3` a `warm-3`), la secuencial,
 * `var(--gb-data-seq-N)` (N de 100 a 700, de 50 en 50), los niveles de aviso,
 * `var(--gb-alert-<nivel>)` (y sus variantes `-text` y `-strong`), y el gris
 * de contexto, `var(--gb-color-text-muted)`. Los motores dibujan en canvas y
 * necesitan colores concretos, no variables CSS.
 */
export function resolveColor(color: string, tokens: ThemeTokens): string {
  const trimmed = color.trim()
  if (trimmed === MUTED_COLOR_VAR) return tokens.colorTextMuted
  const diverging = /^var\(--gb-data-div-([a-z]+(?:-\d)?)\)$/.exec(trimmed)
  if (diverging) {
    return tokens.data.diverging[DIVERGING_STEPS.indexOf(diverging[1] ?? '')] ?? color
  }
  const alert = /^var\(--gb-alert-([a-z]+)(?:-(text|strong))?\)$/.exec(trimmed)
  if (alert) {
    const level = alert[1]
    return isAlertLevel(level) ? tokens.alert[level][alertVariant(alert[2])] : color
  }
  const sequential = /^var\(--gb-data-seq-(\d{3})\)$/.exec(trimmed)
  if (sequential) {
    const step = (Number(sequential[1]) - SEQUENTIAL_FIRST) / SEQUENTIAL_STEP
    return (Number.isInteger(step) && tokens.data.sequential[step]) || color
  }
  const match = /^var\(--gb-data-cat-(\d)\)$/.exec(trimmed)
  return match ? (tokens.data.categorical[Number(match[1]) - 1] ?? color) : color
}

/** La variante de un token de aviso: el relleno sin sufijo, o `text` / `strong`. */
function alertVariant(suffix: string | undefined): keyof AlertTokens {
  return suffix === 'text' || suffix === 'strong' ? suffix : 'fill'
}

/** ¿Es oscuro el color? (luminancia percibida por debajo de la mitad). */
function isDarkColor(color: string): boolean {
  try {
    const [r, g, b] = parseColor(color)
    return (r * 299 + g * 587 + b * 114) / 1000 < 128
  } catch {
    return false
  }
}

function normalizeX(x: ChartX, type: 'time' | 'category' | 'value'): number | string {
  if (type === 'category') return String(x)
  if (x instanceof Date) return x.getTime()
  if (typeof x === 'string' && type === 'time') return Date.parse(x)
  return x
}

/** Fracción del intervalo que queda libre entre dos columnas (`columns`). */
const COLUMN_GAP = 0.15

/** Puntos de dibujo por valor en `columnGeometry` (base, arriba, arriba, base). */
const COLUMN_STRIDE = 4

/**
 * Columnas de un área con `columns`: cada valor, un bloque que ocupa el
 * intervalo que termina en su punto (desde el anterior; el primero, con el
 * intervalo típico, la mediana), estrechado por `gap`. Cada bloque sube de
 * la base y vuelve a ella (cuatro puntos por valor, ver `drawIndexToPoint`):
 * entre columnas el área queda a 0, así que se separan sin cortar el área
 * con `null` y el trazo marca los laterales de cada una. Un hueco en los datos, a 0.
 * Sin X numéricas (ejes de categorías), no hay columnas.
 */
export function columnGeometry(
  points: readonly [number | string, number | null][],
  { gap = COLUMN_GAP, width: fixed }: { gap?: number; width?: number } = {},
): [number, number | null][] | undefined {
  if (points.some(([x]) => typeof x !== 'number')) return undefined
  const xs = points.map(([x]) => x as number)
  const diffs = xs.slice(1).map((x, index) => x - defined(xs[index]))
  const positive = diffs.filter((diff) => diff > 0).sort((a, b) => a - b)
  // Sin diferencias positivas el índice es -1 y cae en el valor por defecto.
  const typical = positive[Math.floor((positive.length - 1) / 2)] ?? 3_600_000
  const free = Math.min(Math.max(gap, 0), 0.9)
  return points.flatMap(([rawX, value], index): [number, number | null][] => {
    const x = rawX as number
    const previous = index > 0 ? diffs[index - 1] : undefined
    const width =
      fixed && fixed > 0 ? fixed : previous !== undefined && previous > 0 ? previous : typical
    const inset = (width * free) / 2
    const start = x - width + inset
    const end = x - inset
    const y = value ?? 0
    return [
      [start, 0],
      [start, y],
      [end, y],
      [end, 0],
    ]
  })
}

/** Índice en `points` del punto de `drawPoints` número `index` (para los clics). */
export function drawIndexToPoint(series: { drawPoints?: unknown[] }, index: number): number {
  return series.drawPoints ? Math.floor(index / COLUMN_STRIDE) : index
}

/** Opacidad del degradado de un área junto a la línea y en la base. */
const GRADIENT_FROM = 0.5
const GRADIENT_TO = 0.05

const DEFAULT_OPACITY: Record<ChartSeriesType, number> = {
  line: 1,
  scatter: 1,
  bar: 1,
  area: 0.25,
  range: 0.2,
}

/**
 * Resuelve los props de `GBChart` en la especificación que dibujan los
 * motores. Pura: mismos props, tokens e idioma → misma especificación.
 */
export function resolveSpec(
  props: ChartProps,
  tokens: ThemeTokens,
  locale: SpecLocale,
  now: () => Date = () => new Date(),
): ResolvedChartSpec {
  const polar = resolvePolar(props)
  // Cada casilla de un calendario es un día: sin hora en las fechas.
  const isCalendar = Boolean(props.calendar) && !polar
  // En polar, el ángulo son las categorías del eje X: un rumbo por categoría.
  const xType = polar ? 'category' : isCalendar ? 'time' : (props.xAxis?.type ?? 'time')
  const dateFormat = props.xAxis?.format ?? (isCalendar ? 'date' : 'datetimeShort')
  const tooltipFormat = props.xAxis?.tooltipFormat ?? (isCalendar ? 'dateMedium' : 'datetime')

  // ── Paneles ──
  const panelInputs = props.panels?.length ? props.panels : [{ id: 'main' }]
  const totalWeight = panelInputs.reduce((sum, panel) => sum + (panel.weight ?? 1), 0)
  const panels: ResolvedPanel[] = panelInputs.map((panel, index) => ({
    id: panel.id,
    index,
    fraction: (panel.weight ?? 1) / totalWeight,
  }))
  function panelIndexOf(id: string | undefined): number {
    return Math.max(
      panels.findIndex((panel) => panel.id === id),
      0,
    )
  }

  // ── Ejes Y ──
  const axisInputs = props.yAxes?.length ? props.yAxes : [{ id: 'y' }]
  if (axisInputs.length > MAX_Y_AXES) {
    warnOnce('warn.chartMaxYAxes', { max: MAX_Y_AXES })
  }
  const slotsUsed = new Map<string, number>()
  const yAxes: ResolvedYAxis[] = axisInputs.slice(0, MAX_Y_AXES).map((axis, index) => {
    const panelIndex = panelIndexOf(axis.panel)
    const position = axis.position ?? (index % 2 === 0 ? 'left' : 'right')
    const slotKey = `${panelIndex}-${position}`
    const slot = slotsUsed.get(slotKey) ?? 0
    slotsUsed.set(slotKey, slot + 1)
    const isFirstInPanel =
      axisInputs.findIndex((a) => panelIndexOf(a.panel) === panelIndex) === index
    const decimals = axis.decimals
    return {
      id: axis.id,
      index,
      panel: defined(panels[panelIndex], 'panel del eje').id,
      panelIndex,
      position,
      slot,
      label: axis.label,
      title: axis.label ? (axis.unit ? `${axis.label} (${axis.unit})` : axis.label) : undefined,
      unit: axis.unit,
      min: axis.min,
      max: axis.max,
      step: axis.step,
      inverse: axis.inverse ?? false,
      scale: axis.scale ?? 'linear',
      beginAtZero: axis.beginAtZero ?? true,
      grid: axis.grid ?? isFirstInPanel,
      include: [],
      formatTick: (value) =>
        locale.formatNumber(
          value,
          decimals === undefined ? {} : { maximumFractionDigits: decimals },
        ),
      formatValue: (value) =>
        axis.unit
          ? locale.formatUnit(value, axis.unit)
          : locale.formatNumber(
              value,
              decimals === undefined ? {} : { maximumFractionDigits: decimals },
            ),
    }
  })
  function axisIndexOf(id: string | undefined): number {
    return Math.max(
      yAxes.findIndex((axis) => axis.id === id),
      0,
    )
  }

  const maxAxesPerSide = { left: 0, right: 0 }
  for (const [key, count] of slotsUsed) {
    const side = key.endsWith('left') ? 'left' : 'right'
    maxAxesPerSide[side] = Math.max(maxAxesPerSide[side], count)
  }

  // ── Series: color de la paleta categórica, en orden, para las que no traen uno ──
  // Sobre superficies oscuras, los rellenos translúcidos se ven mucho menos:
  // se refuerza su opacidad para que bandas y barras previstas sigan leyéndose.
  const darkSurface = isDarkColor(tokens.colorSurface)
  function fillOpacity(opacity: number): number {
    return darkSurface && opacity < 1 ? Math.min(opacity * 1.6, 1) : opacity
  }
  let paletteIndex = 0
  let patternIndex = 0
  const series: ResolvedSeries[] = props.series.map((input) => {
    const yAxisIndex = axisIndexOf(input.yAxis)
    const axis = defined(yAxes[yAxisIndex], 'eje Y de la serie')
    const color = input.color
      ? resolveColor(input.color, tokens)
      : (tokens.data.categorical[paletteIndex++ % tokens.data.categorical.length] ??
        tokens.colorPrimary)
    const isRange = input.type === 'range'
    const opacity = fillOpacity(input.opacity ?? DEFAULT_OPACITY[input.type])
    const filled = input.type === 'bar' || input.type === 'area' || isRange
    const pattern =
      props.patterns && filled
        ? {
            kind: defined(PATTERN_KINDS[patternIndex++ % PATTERN_KINDS.length]),
            ...patternColors(color, opacity, tokens.colorSurface),
          }
        : undefined
    return {
      id: input.id,
      name: input.name,
      type: input.type,
      color,
      lineStyle: input.lineStyle ?? 'solid',
      lineWidth: input.lineWidth ?? 2,
      // En columnas, cada valor ocupa el tramo que termina en su punto: el
      // tooltip busca el valor como en un escalón `'start'`.
      step: input.step ?? (input.columns && input.type === 'area' ? 'start' : false),
      showPoints: input.showPoints ?? input.type === 'scatter',
      opacity,
      pattern,
      gradient:
        input.type === 'area' && input.gradient && !pattern
          ? {
              from: fillOpacity(
                (typeof input.gradient === 'object' && input.gradient.from) ||
                  input.opacity ||
                  GRADIENT_FROM,
              ),
              to:
                (typeof input.gradient === 'object' ? input.gradient.to : undefined) ?? GRADIENT_TO,
            }
          : undefined,
      stack: input.stack,
      legend: input.legend ?? true,
      legendGroup: input.legendGroup,
      legendLabel: input.legendLabel ?? input.name,
      tooltip: input.tooltip ?? true,
      yAxis: axis.id,
      yAxisIndex,
      panelIndex: axis.panelIndex,
      notes: input.notes,
      points: isRange
        ? []
        : (input.data as [ChartX, number | null][]).map(([x, y]) => [normalizeX(x, xType), y]),
      ranges: isRange
        ? (input.data as ChartRangePoint[]).map(([x, low, high]) => [
            normalizeX(x, xType),
            low,
            high,
          ])
        : [],
    }
  })

  // ── Columnas (hietograma): geometría solo de dibujo ──
  series.forEach((resolved, index) => {
    const columns = defined(props.series[index]).columns
    if (!columns || resolved.type !== 'area') return
    resolved.drawPoints = columnGeometry(resolved.points, columns === true ? {} : columns)
  })

  // ── Anotaciones ──
  const xAnnotations: ResolvedXAnnotation[] = (props.annotations?.x ?? []).map((annotation) => {
    const color = annotation.color ?? tokens.colorTextMuted
    const base = {
      label: annotation.label,
      color,
      fill: withAlpha(color, 0.12),
      lineStyle: annotation.lineStyle ?? ('dashed' as const),
    }
    return annotation.type === 'range'
      ? {
          ...base,
          kind: 'range' as const,
          from: normalizeX(annotation.from, xType),
          to: normalizeX(annotation.to, xType),
        }
      : { ...base, kind: 'line' as const, value: normalizeX(annotation.value, xType) }
  })
  if (props.now) {
    const instant = props.now === true ? now() : props.now
    xAnnotations.push({
      kind: 'line',
      value: normalizeX(instant, xType),
      label: locale.t('chart.now'),
      color: tokens.colorText,
      fill: withAlpha(tokens.colorText, 0.12),
      lineStyle: 'solid',
    })
  }

  // Instante seleccionado (p. ej. el de GBMapTimeControls): línea con el color
  // principal, sin etiqueta, para distinguirla de "Ahora".
  if (props.currentTime !== undefined && xType === 'time') {
    xAnnotations.push({
      kind: 'line',
      value: normalizeX(props.currentTime, xType),
      color: tokens.colorPrimary,
      fill: withAlpha(tokens.colorPrimary, 0.12),
      lineStyle: 'solid',
    })
  }

  const alertTokens = tokens.alert as Record<string, ThemeTokens['alert']['rojo'] | undefined>
  const yAnnotations: ResolvedYAnnotation[] = (props.annotations?.y ?? []).map((annotation) => {
    const yAxisIndex = axisIndexOf(annotation.yAxis)
    const axis = defined(yAxes[yAxisIndex], 'eje Y de la anotación')
    const alert = annotation.level ? alertTokens[annotation.level] : undefined
    const color = annotation.color ?? alert?.strong ?? tokens.colorTextMuted
    const base = {
      yAxis: axis.id,
      yAxisIndex,
      panelIndex: axis.panelIndex,
      label: annotation.label,
      color,
      fill: withAlpha(alert?.fill ?? color, 0.18),
      lineStyle: annotation.lineStyle ?? ('dashed' as const),
    }
    return annotation.type === 'range'
      ? { ...base, kind: 'range' as const, from: annotation.from, to: annotation.to }
      : { ...base, kind: 'line' as const, value: annotation.value }
  })

  // Sobre la entrada (unión discriminada), donde `from`/`to`/`value` ya son obligatorios.
  for (const annotation of props.annotations?.y ?? []) {
    const values =
      annotation.type === 'range' ? [annotation.from, annotation.to] : [annotation.value]
    defined(yAxes[axisIndexOf(annotation.yAxis)], 'eje Y de la anotación').include.push(...values)
  }

  // Rango X común a todos los paneles: si cada panel calculara el suyo, un
  // mismo instante (p. ej. "ahora") caería en sitios distintos de cada panel.
  let xMin: number | undefined
  let xMax: number | undefined
  const xScale = xType === 'value' && props.xAxis?.scale === 'log' ? 'log' : 'linear'
  if (xType !== 'category') {
    function* xs(): Generator<number, void, undefined> {
      for (const s of series) {
        for (const [x] of s.points) yield x as number
        for (const [x] of s.ranges) yield x as number
      }
      for (const a of xAnnotations)
        yield* (a.kind === 'range' ? [a.from, a.to] : [a.value]) as number[]
    }
    // En logarítmica no hay cero: el rango empieza en el menor valor positivo.
    const xValues = xScale === 'log' ? [...xs()].filter((x) => x > 0) : xs()
    ;[xMin, xMax] = extent(xValues) ?? []
  }

  const calendar = isCalendar && resolveCalendar(props, calendarXs(series), locale)

  const legendSeries = series.filter((s) => s.legend)
  // Con valores en la leyenda, la leyenda se muestra aunque haya una sola serie.
  const legendOption = props.legend ?? (legendSeries.length >= 2 || Boolean(props.legendValues))
  const xUnit = xType === 'value' ? props.xAxis?.unit : undefined
  function formatX(x: number | string, format: Parameters<SpecLocale['formatDate']>[1]): string {
    if (typeof x !== 'number') return String(x)
    if (xType === 'time') return locale.formatDate(x, format)
    if (xType !== 'value') return String(x)
    return xUnit ? locale.formatUnit(x, xUnit) : locale.formatNumber(x)
  }

  return {
    library: props.chartLibrary ?? 'echarts',
    xAxis: {
      type: xType,
      label: props.xAxis?.label,
      unit: xUnit,
      scale: xScale,
      min: props.xAxis?.min === undefined ? xMin : normalizeX(props.xAxis.min, xType),
      max: props.xAxis?.max === undefined ? xMax : normalizeX(props.xAxis.max, xType),
      formatTick: (x) => formatX(x, dateFormat),
      formatTooltip: (x) => formatX(x, tooltipFormat),
    },
    panels,
    yAxes,
    series,
    annotations: polar || calendar ? { x: [], y: [] } : { x: xAnnotations, y: yAnnotations },
    polar: polar && withCenterText(polar, yAxes[0]),
    calendar,
    tooltip:
      props.tooltip === false
        ? false
        : {
            // En un calendario, el tooltip es el de la casilla: no hay instante compartido.
            mode: calendar
              ? 'item'
              : (typeof props.tooltip === 'object' && props.tooltip.mode) || 'shared',
            content:
              props.tooltip === 'time'
                ? 'time'
                : (typeof props.tooltip === 'object' && props.tooltip.content) || 'values',
          },
    legend:
      legendOption === false
        ? false
        : {
            position:
              typeof legendOption === 'string'
                ? legendOption
                : (typeof legendOption === 'object' && legendOption.position) || 'top',
            values: props.legendValues ?? false,
          },
    zoom:
      polar || calendar || props.zoom === undefined || props.zoom === false
        ? false
        : { slider: typeof props.zoom === 'object' ? (props.zoom.slider ?? true) : true },
    animation: props.animation ?? true,
    maxAxesPerSide,
    theme: {
      text: tokens.colorText,
      textMuted: tokens.colorTextMuted,
      grid: tokens.data.grid,
      axis: tokens.data.axis,
      surface: tokens.colorSurface,
      border: tokens.colorBorder,
      fontFamily: tokens.fontFamily,
      fontSize: 12,
    },
    texts: { resetZoom: locale.t('chart.resetZoom') },
    intlLocale: locale.intlLocale.value,
  }
}

/** Hueco central por defecto con texto en el centro, en fracción del radio. */
const POLAR_HOLE_WITH_LABEL = 0.26
const MAX_POLAR_HOLE = 0.5

/** Las coordenadas polares, si se piden: el hueco central y su texto. */
function resolvePolar(props: ChartProps): ResolvedChartSpec['polar'] {
  if (!props.polar) return false
  const config = props.polar === true ? {} : props.polar
  if (props.series.some((series) => series.type !== 'bar')) warnOnce('warn.chartPolarBars')
  const hole = config.hole ?? (config.centerLabel || config.center ? POLAR_HOLE_WITH_LABEL : 0)
  return {
    centerLabel: config.centerLabel,
    center: config.center,
    hole: Math.min(Math.max(hole, 0), MAX_POLAR_HOLE),
  }
}

/** El texto del centro: `centerLabel` o, si no lo hay, `center` con el formato del primer eje Y. */
function withCenterText(
  polar: Exclude<ResolvedChartSpec['polar'], false>,
  axis: ResolvedYAxis | undefined,
): Exclude<ResolvedChartSpec['polar'], false> {
  if (polar.centerLabel || !polar.center) return polar
  const value = axis ? axis.formatValue(polar.center.value) : String(polar.center.value)
  return { ...polar, centerLabel: `${polar.center.label}\n${value}` }
}

/** Los X (ms) de los puntos con valor: los días que cubre un calendario. */
function calendarXs(series: readonly ResolvedSeries[]): number[] {
  return series.flatMap((s) => s.points.filter(([, y]) => y !== null).map(([x]) => x as number))
}

/** Valor de una serie en un X dado (para tooltips construidos a mano). */
export function valueAt(series: ResolvedSeries, x: number | string): number | null | undefined {
  return series.points.find(([px]) => px === x)?.[1]
}
