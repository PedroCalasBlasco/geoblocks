import type { LocaleContext } from '@/core/composables/useLocale'
import { curveAt, gaugingDeviation, ratingDischarge, ratingLevel } from './ratingCurve'
import type { Gauging, RatingSegment } from './ratingCurve'
import type {
  ChartPoint,
  ChartProps,
  ChartRangePoint,
  ChartSeries,
  ChartYAnnotation,
  ChartYAxis,
} from '@/charts/types/chart'
import type { RatingCurve, RatingCurveProps } from '@/charts/types/RatingCurveProps'

const LEVEL_AXIS = 'level'
const DEFAULT_DISCHARGE_UNIT = 'm³/s'
const DEFAULT_LEVEL_UNIT = 'm'
/** Niveles en que se muestrea cada curva para dibujarla. */
const CURVE_SAMPLES = 120
const PALETTE_SIZE = 8
/** Gris de contexto: los aforos fuera de toda vigencia y las curvas más allá de la paleta. */
const MUTED_COLOR = 'var(--gb-color-text-muted)'
const ACTIVE_WIDTH = 2.5
const INACTIVE_WIDTH = 1.5
const TOLERANCE_OPACITY = 0.15
/** Más allá, el límite inferior de la banda (caudal / (1 − t)) se dispara. */
const MAX_TOLERANCE = 90
const PERCENT = 100
/** En logarítmica, la curva se dibuja desde el menor caudal aforado entre este número. */
const LOG_FLOOR_RATIO = 10
const DATE_FORMAT = { month: 'short', year: 'numeric' } as const

/** Lo que el constructor necesita del idioma activo. */
export type RatingCurveLocale = Pick<LocaleContext, 't' | 'formatDate' | 'formatUnit'>

/** Una curva ya decidida: su color y si es la resaltada. */
interface PlacedCurve {
  curve: RatingCurve
  color: string
  isActive: boolean
}

/**
 * Construye los props de `GBChart` para una curva de gasto: el caudal en X
 * y el nivel en Y, con las curvas (la resaltada, continua; las demás,
 * discontinuas), los aforos del color de la curva vigente en su fecha y con
 * su desvío en el tooltip, y, si se piden, la banda de tolerancia y el nivel
 * actual. Función pura: se dibuja igual con cualquier motor.
 *
 * - Ejes: X numérico (caudal) y `level` (nivel), lineales o logarítmicos (`logScale`).
 * - Series: `'tolerance'`, `'curve-<id>'`, `'gaugings-<id>'`, `'gaugings-other'` y `'current'`.
 *
 * @param props - Las props de `GBRatingCurveChart`.
 * @param locale - Textos y formatos del idioma activo.
 * @returns Las props de `GBChart`.
 */
export function buildRatingCurve(props: RatingCurveProps, locale: RatingCurveLocale): ChartProps {
  const curves = placeCurves(props)
  const active = curves.find(({ isActive }) => isActive)
  const top = topLevel(props)
  const series = [
    ...toleranceSeries(props, active, top, locale),
    ...curves.map((placed) => curveSeries(props, placed, top, locale)),
    ...gaugingSeries(props, curves, locale),
    ...currentSeries(props, active, locale.t),
  ].map((generated) => ({
    ...generated,
    ...props.seriesOverrides?.[generated.id],
    id: generated.id,
    data: generated.data,
  }))
  return {
    ...passThrough(props),
    series,
    xAxis: {
      label: props.dischargeLabel ?? locale.t('rating.discharge'),
      ...props.xAxis,
      type: 'value',
      unit: props.dischargeUnit ?? DEFAULT_DISCHARGE_UNIT,
      scale: props.logScale ? 'log' : 'linear',
    },
    yAxes: [levelAxis(props, locale.t)],
    annotations: {
      x: props.annotations?.x,
      y: [...currentLine(props, active, locale), ...(props.annotations?.y ?? [])],
    },
  }
}

/** Color de cada curva (el suyo o el de su posición) y cuál se resalta. */
function placeCurves(props: RatingCurveProps): PlacedCurve[] {
  const curves = props.curves ?? []
  const activeId = props.activeCurve ?? latestCurve(curves)?.id
  return curves.map((curve, index) => ({
    curve,
    color:
      props.seriesOverrides?.[`curve-${curve.id}`]?.color ??
      curve.color ??
      (index < PALETTE_SIZE ? `var(--gb-data-cat-${index + 1})` : MUTED_COLOR),
    isActive: curve.id === activeId,
  }))
}

/** La de vigencia más reciente: la que empieza más tarde (sin fecha de inicio, la más antigua). */
function latestCurve(curves: readonly RatingCurve[]): RatingCurve | undefined {
  return curves.reduce<RatingCurve | undefined>((latest, curve) => {
    if (!latest) return curve
    return startOf(curve) >= startOf(latest) ? curve : latest
  }, undefined)
}

function startOf(curve: RatingCurve): number {
  return curve.validFrom?.getTime() ?? Number.NEGATIVE_INFINITY
}

/** El nivel más alto que hay que dibujar: el de los aforos, el actual o el techo de los tramos. */
function topLevel(props: RatingCurveProps): number | undefined {
  const levels = [
    ...(props.gaugings ?? []).map(({ level }) => level),
    ...(props.current === undefined ? [] : [props.current]),
    ...(props.curves ?? []).flatMap(({ segments }) => segments.flatMap(({ to }) => to ?? [])),
  ].filter(Number.isFinite)
  return levels.length ? Math.max(...levels) : undefined
}

/** Los puntos `[caudal, nivel]` de una curva, de su nivel más bajo al más alto. */
function curvePoints(
  props: RatingCurveProps,
  segments: readonly RatingSegment[],
  top: number | undefined,
): [number, number][] {
  const bottom = Math.min(...segments.map(({ from, h0 }) => from ?? h0))
  const isOpen = segments.some(({ to }) => to === undefined)
  const ceiling = isOpen ? top : Math.max(...segments.map(({ to }) => to ?? Number.NaN))
  if (ceiling === undefined || !(ceiling > bottom)) return []
  const step = (ceiling - bottom) / CURVE_SAMPLES
  const points: [number, number][] = []
  for (let i = 0; i <= CURVE_SAMPLES; i++) {
    const level = bottom + i * step
    const discharge = ratingDischarge(segments, level)
    if (discharge !== null && isDrawable(props, discharge, level)) points.push([discharge, level])
  }
  const floor = logFloor(props)
  return points.filter(([discharge]) => discharge >= floor).sort((a, b) => a[0] - b[0])
}

/**
 * En logarítmica, junto a h0 la curva cae a caudales minúsculos (0,01, 0,001...)
 * y su cola aplasta los aforos: se corta a una décima del menor caudal aforado.
 */
function logFloor(props: RatingCurveProps): number {
  if (!props.logScale) return Number.NEGATIVE_INFINITY
  const flows = (props.gaugings ?? []).map(({ discharge }) => discharge).filter((q) => q > 0)
  return flows.length ? Math.min(...flows) / LOG_FLOOR_RATIO : 0
}

function curveSeries(
  props: RatingCurveProps,
  { curve, color, isActive }: PlacedCurve,
  top: number | undefined,
  locale: RatingCurveLocale,
): ChartSeries {
  return {
    id: `curve-${curve.id}`,
    name: curve.name ?? validityName(curve, locale),
    type: 'line',
    data: curvePoints(props, curve.segments, top),
    yAxis: LEVEL_AXIS,
    color,
    lineWidth: isActive ? ACTIVE_WIDTH : INACTIVE_WIDTH,
    lineStyle: isActive ? 'solid' : 'dashed',
  }
}

/** La banda ±tolerancia alrededor de la curva resaltada: a cada caudal, los niveles que la limitan. */
function toleranceSeries(
  props: RatingCurveProps,
  active: PlacedCurve | undefined,
  top: number | undefined,
  { t, formatUnit }: RatingCurveLocale,
): ChartSeries[] {
  if (!active || !props.tolerance || props.tolerance <= 0) return []
  const tolerance = Math.min(props.tolerance, MAX_TOLERANCE)
  const share = tolerance / PERCENT
  const segments = active.curve.segments
  const data: ChartRangePoint[] = curvePoints(props, segments, top).map(([discharge]) => [
    discharge,
    ratingLevel(segments, discharge / (1 + share)),
    ratingLevel(segments, discharge / (1 - share)),
  ])
  return [
    {
      id: 'tolerance',
      name: t('rating.tolerance', { value: formatUnit(tolerance, '%') }),
      type: 'range',
      data,
      yAxis: LEVEL_AXIS,
      color: active.color,
      opacity: TOLERANCE_OPACITY,
    },
  ]
}

/** Los aforos, agrupados por la curva vigente en su fecha, con su desvío como nota del tooltip. */
function gaugingSeries(
  props: RatingCurveProps,
  curves: PlacedCurve[],
  locale: RatingCurveLocale,
): ChartSeries[] {
  const groups = new Map<PlacedCurve | undefined, Gauging[]>()
  for (const gauging of props.gaugings ?? []) {
    if (!isDrawable(props, gauging.discharge, gauging.level)) continue
    const owner = curves.find(({ curve }) => curve === curveAt(curvesOf(curves), gauging.date))
    groups.set(owner, [...(groups.get(owner) ?? []), gauging])
  }
  // En el orden de las curvas, y los de fuera de toda vigencia al final.
  const ordered = [...curves, undefined].filter((placed) => groups.has(placed))
  return ordered.map((placed) =>
    groupSeries(placed, groups.get(placed) ?? [], curves.length > 0, locale),
  )
}

function groupSeries(
  placed: PlacedCurve | undefined,
  gaugings: Gauging[],
  hasCurves: boolean,
  locale: RatingCurveLocale,
): ChartSeries {
  const sorted = [...gaugings].sort((a, b) => a.discharge - b.discharge)
  const { t } = locale
  return {
    id: placed ? `gaugings-${placed.curve.id}` : 'gaugings-other',
    name: placed
      ? t('rating.gaugingsOf', { name: placed.curve.name ?? validityName(placed.curve, locale) })
      : t(hasCurves ? 'rating.gaugingsOther' : 'rating.gaugings'),
    type: 'scatter',
    data: sorted.map(({ discharge, level }): ChartPoint => [discharge, level]),
    notes: placed ? sorted.map((gauging) => deviationNote(gauging, placed, locale)) : undefined,
    yAxis: LEVEL_AXIS,
    color: placed?.color ?? MUTED_COLOR,
  }
}

function deviationNote(
  gauging: Gauging,
  placed: PlacedCurve,
  { t, formatUnit }: RatingCurveLocale,
): string | null {
  const deviation = gaugingDeviation(gauging, placed.curve.segments)
  if (deviation === null) return null
  return t('rating.deviation', { value: formatUnit(deviation, '%', { signDisplay: 'exceptZero' }) })
}

/** El nivel actual sobre la curva resaltada, con su caudal. */
function currentSeries(
  props: RatingCurveProps,
  active: PlacedCurve | undefined,
  t: RatingCurveLocale['t'],
): ChartSeries[] {
  const discharge = currentDischarge(props, active)
  if (discharge === null || props.current === undefined) return []
  return [
    {
      id: 'current',
      name: t('rating.current'),
      type: 'scatter',
      data: [[discharge, props.current]],
      yAxis: LEVEL_AXIS,
      color: active?.color ?? MUTED_COLOR,
    },
  ]
}

/** Una línea horizontal en el nivel actual: "Ahora: 1,32 m · 18,4 m³/s". */
function currentLine(
  props: RatingCurveProps,
  active: PlacedCurve | undefined,
  { t, formatUnit }: RatingCurveLocale,
): ChartYAnnotation[] {
  if (props.current === undefined) return []
  const level = formatUnit(props.current, props.levelUnit ?? DEFAULT_LEVEL_UNIT)
  const discharge = currentDischarge(props, active)
  const label =
    discharge === null
      ? t('rating.currentLevel', { level })
      : t('rating.currentLabel', {
          level,
          discharge: formatUnit(discharge, props.dischargeUnit ?? DEFAULT_DISCHARGE_UNIT),
        })
  return [{ yAxis: LEVEL_AXIS, value: props.current, label }]
}

function currentDischarge(props: RatingCurveProps, active: PlacedCurve | undefined): number | null {
  if (props.current === undefined || !active) return null
  const discharge = ratingDischarge(active.curve.segments, props.current)
  return discharge !== null && isDrawable(props, discharge, props.current) ? discharge : null
}

/** En logarítmica no caben ceros ni negativos. */
function isDrawable(props: RatingCurveProps, discharge: number, level: number): boolean {
  if (!Number.isFinite(discharge) || !Number.isFinite(level)) return false
  return !props.logScale || (discharge > 0 && level > 0)
}

/** Su vigencia como nombre: "mar 2015 – ene 2021", "Desde ene 2021", "Hasta mar 2015". */
function validityName(curve: RatingCurve, { t, formatDate }: RatingCurveLocale): string {
  const from = curve.validFrom && formatDate(curve.validFrom, DATE_FORMAT)
  const to = curve.validTo && formatDate(curve.validTo, DATE_FORMAT)
  if (from && to) return t('rating.validRange', { from, to })
  if (from) return t('rating.validFrom', { from })
  if (to) return t('rating.validTo', { to })
  return t('rating.curve')
}

function curvesOf(curves: PlacedCurve[]): RatingCurve[] {
  return curves.map(({ curve }) => curve)
}

function levelAxis(props: RatingCurveProps, t: RatingCurveLocale['t']): ChartYAxis {
  return {
    id: LEVEL_AXIS,
    position: 'left',
    label: props.levelLabel ?? t('rating.level'),
    unit: props.levelUnit ?? DEFAULT_LEVEL_UNIT,
    scale: props.logScale ? 'log' : 'linear',
    beginAtZero: false,
    ...props.yAxisOverrides?.[LEVEL_AXIS],
  }
}

/** Lo que pasa tal cual a `GBChart`, con los valores por defecto de esta gráfica. */
function passThrough(props: RatingCurveProps): Omit<ChartProps, 'series'> {
  return {
    chartLibrary: props.chartLibrary,
    tooltip: props.tooltip ?? { mode: 'item' },
    legend: props.legend ?? 'bottom',
    zoom: props.zoom,
    toolbar: props.toolbar,
    fileName: props.fileName,
    patterns: props.patterns,
    description: props.description,
    dataTable: props.dataTable,
    syncGroup: props.syncGroup,
    height: props.height,
    animation: props.animation,
    loading: props.loading,
    emptyText: props.emptyText,
    error: props.error,
    theme: props.theme,
    ariaLabel: props.ariaLabel,
    nativeOptions: props.nativeOptions,
  }
}
