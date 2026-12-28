import type { ResolvedChartSpec } from '@/charts/core/resolveSpec'
import { withAlpha } from '@/charts/core/color'
import type { ChartLibrary } from '@/charts/types/chart'
import {
  canvasAngle,
  POLAR_LABEL_SPACE,
  polarAngle,
  polarCategories,
  polarHit,
  polarLayout,
  polarPoint,
  polarRadius,
  polarWedges,
  type PolarLayout,
  type PolarWedge,
} from './polar'
import {
  mountChartJsCanvas,
  seriesFill,
  toChartJsCanvasConfig,
  type CanvasChartConstructor,
  type CanvasDrawing,
  type CanvasState,
} from './chartjsCanvas'
import type { ChartEngineHandlers, ChartEngineInstance } from './types'

/**
 * Coordenadas polares en Chart.js. Chart.js no apila barras en polar, así
 * que un plugin dibuja los anillos, los radios, los sectores y los textos
 * con la geometría común de `polar.ts`: la misma con la que ECharts coloca
 * los suyos. El cursor y los clics se resuelven por ángulo y distancia al
 * centro; el resto (lienzo, leyenda, tooltip) es el común de `chartjsCanvas.ts`.
 */

/** La clase `Chart` de Chart.js, ya registrada. */
export type PolarChartConstructor = CanvasChartConstructor

/** Lo que el plugin necesita en cada dibujo: lo resaltado es una categoría. */
type PolarState = CanvasState<string>

const SHADOW_OPACITY = 0.12
const RING_LABEL_OFFSET = 4
const CATEGORY_LABEL_GAP = 12
const LINE_WIDTH = 1
const HALF = 2
const FULL_TURN = 360
const HALF_TURN = 180
/** Grosor del halo del color de la superficie que separa los textos de las barras. */
const HALO_WIDTH = 3
/** Interlineado del texto del centro, en múltiplos del tamaño de letra. */
const LINE_HEIGHT = 1.2

/** La rosa, para el lienzo común de Chart.js (`chartjsCanvas.ts`). */
const POLAR_DRAWING: CanvasDrawing<string> = {
  id: 'gbPolar',
  draw: drawPolar,
  target(state, size, x, y) {
    const target = polarTarget(state, size, x, y)
    if (!target) return null
    const { category, wedge } = target
    return { key: category, x: category, seriesId: wedge?.series.id, value: wedge?.value }
  },
  anchor(state, size, x) {
    const category = String(x)
    const layout = polarLayout(state.spec, size.width, size.height)
    const angle = polarAngle(state.spec, category) ?? 0
    const point = polarPoint(layout, (layout.inner + layout.outer) / HALF, angle)
    return { target: { key: category, x: category }, ...point }
  },
  toChartX: (x) => x,
}

/**
 * Configuración de Chart.js para el lienzo polar: sin datos ni ejes propios
 * (lo dibuja el plugin `gbPolar`) y sin animación. Pura, para poder testearla.
 */
export function toChartJsPolarConfig(state: PolarState): Record<string, unknown> {
  return toChartJsCanvasConfig(state, POLAR_DRAWING)
}

/** Dibuja la rosa entera en el contexto, con el tamaño (CSS px) del lienzo. */
export function drawPolar(
  ctx: CanvasRenderingContext2D,
  state: PolarState,
  size: { width: number; height: number },
): void {
  const { spec } = state
  const layout = polarLayout(spec, size.width, size.height)
  ctx.save()
  if (state.hovered !== null) drawShadow(ctx, spec, layout, state.hovered)
  drawGrid(ctx, spec, layout)
  for (const wedge of polarWedges(spec, layout, state.hidden)) {
    drawWedge(ctx, layout, wedge, spec.theme.surface)
  }
  drawLabels(ctx, spec, layout)
  ctx.restore()
}

/** La categoría y, si cae sobre una barra, el sector bajo un punto (px). */
export function polarTarget(
  state: PolarState,
  size: { width: number; height: number },
  x: number,
  y: number,
): { category: string; wedge?: PolarWedge } | null {
  const layout = polarLayout(state.spec, size.width, size.height)
  const category = polarHit(state.spec, layout, x, y)
  if (category === null) return null
  const distance = Math.hypot(x - layout.cx, y - layout.cy)
  const wedge = polarWedges(state.spec, layout, state.hidden).find(
    (candidate) =>
      candidate.category === category &&
      distance >= candidate.r0 &&
      distance <= candidate.r1 &&
      isWithinAngle(candidate, layout, x, y),
  )
  return { category, wedge }
}

/** Monta la gráfica polar de Chart.js en `element`. */
export function mountChartJsPolar(
  Chart: PolarChartConstructor,
  element: HTMLElement,
  initialSpec: ResolvedChartSpec,
  handlers: ChartEngineHandlers,
  nativeOptions?: (options: unknown, library: ChartLibrary) => unknown,
): ChartEngineInstance {
  return mountChartJsCanvas(Chart, element, initialSpec, handlers, POLAR_DRAWING, nativeOptions)
}

/** Sombra del sector de una categoría, de dentro afuera. */
function drawShadow(
  ctx: CanvasRenderingContext2D,
  spec: ResolvedChartSpec,
  layout: PolarLayout,
  category: string,
): void {
  const angle = polarAngle(spec, category)
  if (angle === null) return
  const half = HALF_TURN / polarCategories(spec).length
  ctx.fillStyle = withAlpha(spec.theme.axis, SHADOW_OPACITY)
  sectorPath(ctx, layout, angle - half, angle + half, layout.inner, layout.outer)
  ctx.fill()
}

/** Anillos de la escala y radios entre categorías. */
function drawGrid(
  ctx: CanvasRenderingContext2D,
  spec: ResolvedChartSpec,
  layout: PolarLayout,
): void {
  ctx.lineWidth = LINE_WIDTH
  ctx.strokeStyle = spec.theme.grid
  for (const tick of layout.ticks) {
    ctx.beginPath()
    ctx.arc(layout.cx, layout.cy, polarRadius(layout, tick), 0, Math.PI * HALF)
    ctx.stroke()
  }
  const categories = polarCategories(spec)
  const sector = FULL_TURN / Math.max(categories.length, 1)
  categories.forEach((_, index) => {
    const from = polarPoint(layout, layout.inner, index * sector - sector / HALF)
    const to = polarPoint(layout, layout.outer, index * sector - sector / HALF)
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
  })
  ctx.strokeStyle = spec.theme.axis
  ctx.beginPath()
  ctx.arc(layout.cx, layout.cy, layout.outer, 0, Math.PI * HALF)
  ctx.stroke()
}

/** Un sector, con una línea del color del fondo que lo separa de los vecinos (como en ECharts). */
function drawWedge(
  ctx: CanvasRenderingContext2D,
  layout: PolarLayout,
  wedge: PolarWedge,
  separator: string,
): void {
  ctx.fillStyle = seriesFill(ctx, wedge.series)
  sectorPath(ctx, layout, wedge.start, wedge.end, wedge.r0, wedge.r1)
  ctx.fill()
  ctx.strokeStyle = separator
  ctx.lineWidth = LINE_WIDTH
  ctx.stroke()
}

/** Nombres de las categorías alrededor, valores de los anillos y texto del centro. */
function drawLabels(
  ctx: CanvasRenderingContext2D,
  spec: ResolvedChartSpec,
  layout: PolarLayout,
): void {
  const { theme } = spec
  ctx.fillStyle = theme.textMuted
  ctx.font = `${theme.fontSize}px ${theme.fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const categories = polarCategories(spec)
  const labelRadius = layout.outer + Math.min(CATEGORY_LABEL_GAP, POLAR_LABEL_SPACE / HALF)
  categories.forEach((category, index) => {
    const point = polarPoint(layout, labelRadius, (index * FULL_TURN) / categories.length)
    ctx.fillText(spec.xAxis.formatTick(category), point.x, point.y)
  })
  ctx.textAlign = 'left'
  ctx.strokeStyle = theme.surface
  ctx.lineWidth = HALO_WIDTH
  ctx.lineJoin = 'round'
  const axis = spec.yAxes[0]
  // Sin la etiqueta del anillo exterior, que chocaría con la de la primera categoría
  for (const tick of layout.ticks.filter((value) => value < layout.max)) {
    const point = polarPoint(layout, polarRadius(layout, tick), layout.labelAngle)
    haloText(ctx, axis?.formatValue(tick) ?? String(tick), point.x + RING_LABEL_OFFSET, point.y)
  }
  drawCenterLabel(ctx, spec, layout)
}

/** Texto con un halo del color de la superficie, para que se lea sobre las barras. */
function haloText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  ctx.strokeText(text, x, y)
  ctx.fillText(text, x, y)
}

/** El texto del centro, una línea por cada salto (`\n`), centrado en el hueco. */
function drawCenterLabel(
  ctx: CanvasRenderingContext2D,
  spec: ResolvedChartSpec,
  layout: PolarLayout,
): void {
  const center = spec.polar ? spec.polar.centerLabel : undefined
  if (!center) return
  const lines = center.split('\n')
  const lineHeight = spec.theme.fontSize * LINE_HEIGHT
  const top = layout.cy - ((lines.length - 1) * lineHeight) / HALF
  ctx.textAlign = 'center'
  lines.forEach((line, index) => haloText(ctx, line, layout.cx, top + index * lineHeight))
}

/** Trazado de un sector de corona entre dos ángulos (grados) y dos radios (px). */
function sectorPath(
  ctx: CanvasRenderingContext2D,
  layout: PolarLayout,
  start: number,
  end: number,
  r0: number,
  r1: number,
): void {
  ctx.beginPath()
  ctx.arc(layout.cx, layout.cy, r1, canvasAngle(start), canvasAngle(end))
  ctx.arc(layout.cx, layout.cy, r0, canvasAngle(end), canvasAngle(start), true)
  ctx.closePath()
}

/** ¿Cae el punto dentro del arco del sector? (la categoría ya está comprobada; falta el grupo). */
function isWithinAngle(wedge: PolarWedge, layout: PolarLayout, x: number, y: number): boolean {
  const angle = (Math.atan2(x - layout.cx, layout.cy - y) * HALF_TURN) / Math.PI
  const normalized = (((angle - wedge.start) % FULL_TURN) + FULL_TURN) % FULL_TURN
  return normalized <= wedge.end - wedge.start
}
