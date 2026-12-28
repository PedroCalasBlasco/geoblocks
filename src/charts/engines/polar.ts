import type { ResolvedChartSpec, ResolvedSeries } from '@/charts/core/resolveSpec'
import { niceTickCount } from './types'

/**
 * Geometría común de las gráficas polares (`polar` de `GBChart`): la usan
 * los dos motores para que la rosa salga igual. ECharts recibe de aquí el
 * centro, los radios y la escala; Chart.js, que no apila en polar, dibuja
 * además los sectores con `polarWedges`.
 *
 * Ángulos en grados desde el norte (arriba) y en el sentido de las agujas
 * del reloj, como los rumbos: la categoría `i` de `n` está centrada en `i·360/n`.
 */

/** Centro, radios (px) y escala del radio de una gráfica polar. */
export interface PolarLayout {
  cx: number
  cy: number
  /** Radio del hueco central. */
  inner: number
  outer: number
  /** Valor en el borde exterior. */
  max: number
  /** Valores de los anillos (sin el 0), de dentro afuera. */
  ticks: number[]
  /** Ángulo (grados) donde van las etiquetas de los anillos: el borde entre la última categoría y la primera. */
  labelAngle: number
}

/** Un sector de barra, ya colocado. */
export interface PolarWedge {
  series: ResolvedSeries
  category: string
  /** Ángulos inicial y final (grados desde el norte, sentido horario). */
  start: number
  end: number
  /** Radios interior y exterior (px). */
  r0: number
  r1: number
  value: number
}

/** Espacio alrededor del círculo para los nombres de las categorías (px). */
export const POLAR_LABEL_SPACE = 26
/** Margen hasta el borde del lienzo (px). */
const EDGE = 8
const MIN_RADIUS = 10
/** Parte de cada sector que ocupan las barras (el resto, hueco entre sectores). */
export const POLAR_BAR_FILL = 0.8
/** Anillos como mucho. */
const MAX_RINGS = 5
/** Pasos "redondos" de los anillos, por cada potencia de 10. */
const NICE_STEPS = [1, 2, 2.5, 5, 10]
const PRECISION = 12
const FULL_TURN = 360
const HALF = 2

/** Las categorías del eje angular, en el orden en que aparecen en las series. */
export function polarCategories(spec: ResolvedChartSpec): string[] {
  const seen = new Set<string>()
  for (const series of polarSeries(spec)) {
    for (const [x] of series.points) seen.add(String(x))
  }
  return [...seen]
}

/** Las series que se dibujan en polar: solo las barras. */
export function polarSeries(spec: ResolvedChartSpec): ResolvedSeries[] {
  return spec.series.filter((series) => series.type === 'bar')
}

/**
 * Centro, radios y escala de la rosa en un lienzo de `width` × `height` px.
 * El máximo es el del primer eje Y si lo fija, o la mayor barra (apilada)
 * redondeada al siguiente anillo, con anillos de un paso "redondo" (1, 2,
 * 2,5 o 5 por una potencia de 10).
 */
export function polarLayout(spec: ResolvedChartSpec, width: number, height: number): PolarLayout {
  const outer = Math.max(Math.min(width, height) / HALF - POLAR_LABEL_SPACE - EDGE, MIN_RADIUS)
  const hole = spec.polar ? spec.polar.hole : 0
  const { max, ticks } = polarScale(spec)
  const categories = polarCategories(spec).length
  return {
    cx: width / HALF,
    cy: height / HALF,
    inner: outer * hole,
    outer,
    max,
    ticks,
    labelAngle: categories ? -FULL_TURN / categories / HALF : 0,
  }
}

/** Valor del borde y de los anillos: los del primer eje Y si fija el máximo; si no, de paso "redondo". */
function polarScale(spec: ResolvedChartSpec): { max: number; ticks: number[] } {
  const fixed = spec.yAxes[0]?.max
  if (fixed !== undefined && fixed > 0) {
    const count = niceTickCount(0, fixed, MAX_RINGS)
    return { max: fixed, ticks: rings(fixed / count, count) }
  }
  const largest = largestStack(spec)
  if (!(largest > 0)) return { max: 1, ticks: [1] }
  const step = niceStep(largest / MAX_RINGS)
  const count = Math.ceil(Number((largest / step).toPrecision(PRECISION)))
  return { max: Number((step * count).toPrecision(PRECISION)), ticks: rings(step, count) }
}

/** El paso "redondo" más pequeño que no baja de `raw`. */
function niceStep(raw: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const nice = NICE_STEPS.find((step) => step * magnitude >= raw * (1 - 1e-9)) ?? 1
  return nice * magnitude
}

function rings(step: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => Number(((i + 1) * step).toPrecision(PRECISION)))
}

/** Radio (px) de un valor. */
export function polarRadius(layout: PolarLayout, value: number): number {
  const share = Math.min(Math.max(value / layout.max, 0), 1)
  return layout.inner + (layout.outer - layout.inner) * share
}

/**
 * Los sectores de todas las barras visibles: cada categoría ocupa su porción
 * del círculo; dentro, cada grupo de apilado (`stack`, o la serie sola) su
 * parte, y las series de un grupo se apilan hacia fuera.
 */
export function polarWedges(
  spec: ResolvedChartSpec,
  layout: PolarLayout,
  hidden: ReadonlySet<string> = new Set(),
): PolarWedge[] {
  const categories = polarCategories(spec)
  const visible = polarSeries(spec).filter((series) => !hidden.has(series.name))
  const groups = stackGroups(visible)
  const sector = FULL_TURN / Math.max(categories.length, 1)
  const slice = (sector * POLAR_BAR_FILL) / Math.max(groups.length, 1)
  const wedges: PolarWedge[] = []
  categories.forEach((category, index) => {
    const first = index * sector - (sector * POLAR_BAR_FILL) / HALF
    groups.forEach((group, groupIndex) => {
      const start = first + groupIndex * slice
      wedges.push(...stackWedges(group, category, start, start + slice, layout))
    })
  })
  return wedges
}

/** La categoría bajo un punto (px), o `null` fuera del círculo o en el hueco central. */
export function polarHit(
  spec: ResolvedChartSpec,
  layout: PolarLayout,
  x: number,
  y: number,
): string | null {
  const dx = x - layout.cx
  const dy = y - layout.cy
  const distance = Math.hypot(dx, dy)
  if (distance > layout.outer || distance < layout.inner) return null
  const categories = polarCategories(spec)
  if (!categories.length) return null
  const sector = FULL_TURN / categories.length
  const angle = (toDegrees(Math.atan2(dx, -dy)) + FULL_TURN + sector / HALF) % FULL_TURN
  return categories[Math.floor(angle / sector)] ?? null
}

/** Un punto (px) a una distancia y un ángulo del centro: para colocar textos y el tooltip. */
export function polarPoint(
  layout: PolarLayout,
  radius: number,
  angle: number,
): { x: number; y: number } {
  const radians = toRadians(angle)
  return { x: layout.cx + radius * Math.sin(radians), y: layout.cy - radius * Math.cos(radians) }
}

/** Ángulo central (grados) de una categoría. */
export function polarAngle(spec: ResolvedChartSpec, category: string): number | null {
  const categories = polarCategories(spec)
  const index = categories.indexOf(category)
  return index < 0 ? null : (index * FULL_TURN) / categories.length
}

/** Ángulo de canvas (radianes desde el eje X, sentido horario) de un rumbo. */
export function canvasAngle(angle: number): number {
  return toRadians(angle - FULL_TURN / 4)
}

function stackWedges(
  group: ResolvedSeries[],
  category: string,
  start: number,
  end: number,
  layout: PolarLayout,
): PolarWedge[] {
  let base = 0
  const wedges: PolarWedge[] = []
  for (const series of group) {
    const value = polarValue(series, category)
    if (!(value > 0)) continue
    wedges.push({
      series,
      category,
      start,
      end,
      r0: polarRadius(layout, base),
      r1: polarRadius(layout, base + value),
      value,
    })
    base += value
  }
  return wedges
}

/** Grupos de apilado: las series con el mismo `stack` juntas; sin él, cada una sola. */
function stackGroups(series: readonly ResolvedSeries[]): ResolvedSeries[][] {
  const groups = new Map<string, ResolvedSeries[]>()
  for (const entry of series) {
    const key = entry.stack ?? `__${entry.id}`
    groups.set(key, [...(groups.get(key) ?? []), entry])
  }
  return [...groups.values()]
}

/** La mayor barra: la suma de cada grupo de apilado en cada categoría. */
function largestStack(spec: ResolvedChartSpec): number {
  const groups = stackGroups(polarSeries(spec))
  let largest = 0
  for (const category of polarCategories(spec)) {
    for (const group of groups) {
      const total = group.reduce(
        (sum, series) => sum + Math.max(polarValue(series, category), 0),
        0,
      )
      largest = Math.max(largest, total)
    }
  }
  return largest
}

/** El valor de una serie en una categoría (0 si no tiene). */
export function polarValue(series: ResolvedSeries, category: string): number {
  return series.points.find(([x]) => String(x) === category)?.[1] ?? 0
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / (FULL_TURN / HALF)
}

function toDegrees(radians: number): number {
  return (radians * (FULL_TURN / HALF)) / Math.PI
}
