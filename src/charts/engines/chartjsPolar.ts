import type { ResolvedChartSpec, ResolvedSeries } from '@/charts/core/resolveSpec'
import { withAlpha } from '@/charts/core/color'
import { tooltipHtml } from '@/charts/core/tooltip'
import type { ChartLibrary } from '@/charts/types/chart'
import { patternTile } from '@/core/utils/patterns'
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
  createFrame,
  createTooltipElement,
  panelContainers,
  placeTooltip,
  renderLegend,
  styleTooltip,
} from './panels'
import { composeImage } from './exportImage'
import type { ChartEngineHandlers, ChartEngineInstance } from './types'

/**
 * Coordenadas polares en Chart.js. Chart.js no apila barras en polar, así
 * que aquí solo pone el lienzo (tamaño, densidad de píxeles, redimensión) y
 * un plugin dibuja los anillos, los radios, los sectores y los textos con la
 * geometría común de `polar.ts`: la misma con la que ECharts coloca los suyos.
 * El cursor y los clics se resuelven por ángulo y distancia al centro.
 */

/** Lo que se usa de una instancia de Chart.js (así no se importa su tipo). */
interface PolarChart {
  width: number
  height: number
  ctx: CanvasRenderingContext2D
  canvas: HTMLCanvasElement
  draw: () => void
  resize: () => void
  destroy: () => void
}

/** La clase `Chart` de Chart.js, ya registrada. */
export type PolarChartConstructor = new (canvas: HTMLCanvasElement, config: unknown) => PolarChart

/** Lo que el plugin necesita en cada dibujo (cambia sin rehacer el gráfico). */
interface PolarState {
  spec: ResolvedChartSpec
  hidden: Set<string>
  /** Categoría bajo el cursor: su sector se sombrea. */
  hovered: string | null
}

/** Alto del lienzo si el contenedor aún no lo tiene (px). */
const FALLBACK_HEIGHT = 320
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

/**
 * Configuración de Chart.js para el lienzo polar: sin datos ni ejes propios
 * (lo dibuja el plugin `gbPolar`) y sin animación. Pura, para poder testearla.
 */
export function toChartJsPolarConfig(state: PolarState): Record<string, unknown> {
  return {
    type: 'scatter',
    data: { datasets: [] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      events: ['mousemove', 'mouseout', 'click'],
      layout: { padding: 0 },
      scales: { x: { display: false }, y: { display: false } },
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
    },
    plugins: [
      { id: 'gbPolar', afterDraw: (chart: PolarChart) => drawPolar(chart.ctx, state, chart) },
    ],
  }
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
  const state: PolarState = { spec: initialSpec, hidden: new Set(), hovered: null }
  const frame = createFrame(element)
  const tooltip = createTooltipElement(element, state.spec)
  let setLegendValues: (x: number | string | null) => void = () => {}
  let chart: PolarChart | null = null

  function drawLegend(): void {
    setLegendValues = renderLegend(element, frame.legend, state.spec, state.hidden, (name) => {
      if (state.hidden.has(name)) state.hidden.delete(name)
      else state.hidden.add(name)
      drawLegend()
      chart?.draw()
    })
  }

  function build(): void {
    chart?.destroy()
    drawLegend()
    const [container] = panelContainers(frame.host, [frame.host.clientHeight || FALLBACK_HEIGHT])
    if (!container) return
    container.replaceChildren()
    const canvas = document.createElement('canvas')
    container.appendChild(canvas)
    const config = withHandlers(toChartJsPolarConfig(state), container)
    chart = new Chart(canvas, nativeOptions ? nativeOptions(config, 'chartjs') : config)
    canvas.addEventListener('mouseleave', leave)
  }

  /** Engancha el cursor y los clics a la configuración pura. */
  function withHandlers(
    config: Record<string, unknown>,
    container: HTMLElement,
  ): Record<string, unknown> {
    const options = config.options as Record<string, unknown>
    options.onHover = (event: { x: number | null; y: number | null }, _: unknown, c: PolarChart) =>
      hover(event, c, container)
    options.onClick = (event: { x: number | null; y: number | null }, _: unknown, c: PolarChart) =>
      click(event, c)
    return config
  }

  function hover(
    event: { x: number | null; y: number | null },
    c: PolarChart,
    container: HTMLElement,
  ): void {
    if (event.x === null || event.y === null) return
    const target = polarTarget(state, c, event.x, event.y)
    showCategory(target?.category ?? null, target?.wedge?.series.id)
    if (!target || tooltip.style.display === 'none') return
    placeTooltip(
      tooltip,
      element,
      frame.host.offsetLeft + event.x,
      frame.host.offsetTop + container.offsetTop + event.y,
    )
  }

  function click(event: { x: number | null; y: number | null }, c: PolarChart): void {
    if (event.x === null || event.y === null) return
    const target = polarTarget(state, c, event.x, event.y)
    if (!target) return
    if (target.wedge) {
      handlers.onPointClick({
        seriesId: target.wedge.series.id,
        x: target.category,
        y: target.wedge.value,
      })
    }
    handlers.onXClick(target.category)
  }

  /** Sombrea la categoría, muestra sus valores y el tooltip (o lo quita todo con `null`). */
  function showCategory(category: string | null, seriesId?: string): void {
    if (category !== state.hovered) {
      state.hovered = category
      chart?.draw()
      handlers.onHover(category)
    }
    setLegendValues(category)
    const isItem = state.spec.tooltip && state.spec.tooltip.mode === 'item'
    if (category === null || !state.spec.tooltip || (isItem && !seriesId)) {
      tooltip.style.display = 'none'
      return
    }
    tooltip.innerHTML = tooltipHtml(state.spec, category, isItem ? seriesId : undefined)
    tooltip.style.display = tooltip.innerHTML ? 'block' : 'none'
  }

  function leave(): void {
    showCategory(null)
  }

  build()

  return {
    get native() {
      return chart
    },
    update(next) {
      state.spec = next
      styleTooltip(tooltip, next)
      build()
    },
    resize() {
      panelContainers(frame.host, [frame.host.clientHeight || FALLBACK_HEIGHT])
      chart?.resize()
    },
    dispose() {
      chart?.destroy()
      chart = null
      element.replaceChildren()
    },
    resetZoom() {},
    zoomTo() {},
    showCursor(x) {
      const category = x === null ? null : String(x)
      showCategory(category)
      if (category === null || !chart || tooltip.style.display === 'none') return
      const layout = polarLayout(state.spec, chart.width, chart.height)
      const angle = polarAngle(state.spec, category) ?? 0
      const point = polarPoint(layout, (layout.inner + layout.outer) / HALF, angle)
      placeTooltip(
        tooltip,
        element,
        frame.host.offsetLeft + point.x,
        frame.host.offsetTop + point.y,
      )
    },
    async exportImage(format) {
      if (!chart) return ''
      const part = {
        kind: 'png' as const,
        src: chart.canvas.toDataURL('image/png'),
        width: chart.width,
        height: chart.height,
      }
      return composeImage([part], format, state.spec, state.hidden)
    },
  }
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
  ctx.fillStyle = wedgeFill(ctx, wedge.series)
  sectorPath(ctx, layout, wedge.start, wedge.end, wedge.r0, wedge.r1)
  ctx.fill()
  ctx.strokeStyle = separator
  ctx.lineWidth = LINE_WIDTH
  ctx.stroke()
}

/** El color de la serie con su opacidad, o su trama con `patterns`. */
function wedgeFill(ctx: CanvasRenderingContext2D, series: ResolvedSeries): string | CanvasPattern {
  const tile = series.pattern ? patternTile(series.pattern.kind, series.pattern, HALF) : null
  const pattern = tile ? ctx.createPattern(tile, 'repeat') : null
  if (!pattern) return withAlpha(series.color, series.opacity)
  pattern.setTransform(new DOMMatrix().scale(1 / HALF))
  return pattern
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
