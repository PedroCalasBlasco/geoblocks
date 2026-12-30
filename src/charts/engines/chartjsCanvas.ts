import type { ResolvedChartSpec, ResolvedSeries } from '@/charts/core/resolveSpec'
import { withAlpha } from '@/charts/core/color'
import { tooltipHtml } from '@/charts/core/tooltip'
import type { ChartLibrary, ChartX } from '@/charts/types/chart'
import { patternTile } from '@/core/utils/patterns'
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
 * Gráficas que Chart.js no sabe dibujar (coordenadas polares apiladas,
 * calendario): Chart.js solo pone el lienzo (tamaño, densidad de píxeles,
 * redimensión y eventos) y un plugin lo dibuja todo con la geometría común
 * de cada una (`polar.ts`, `calendar.ts`). Aquí va lo que comparten: la
 * leyenda, el tooltip, el cursor, los clics y la exportación.
 */

/** Lo que se usa de una instancia de Chart.js (así no se importa su tipo). */
export interface CanvasChart {
  width: number
  height: number
  ctx: CanvasRenderingContext2D
  canvas: HTMLCanvasElement
  draw: () => void
  resize: () => void
  destroy: () => void
}

/** La clase `Chart` de Chart.js, ya registrada. */
export type CanvasChartConstructor = new (canvas: HTMLCanvasElement, config: unknown) => CanvasChart

/** Lo que el plugin necesita en cada dibujo (cambia sin rehacer el gráfico). */
export interface CanvasState<K extends number | string> {
  spec: ResolvedChartSpec
  hidden: Set<string>
  /** Lo que está bajo el cursor (una categoría, un día): se resalta. */
  hovered: K | null
}

/** Lo que hay bajo el cursor. */
export interface CanvasTarget<K extends number | string> {
  /** Lo que se resalta (`CanvasState.hovered`). */
  key: K
  /** X normalizado para el tooltip y los valores de la leyenda. */
  x: number | string
  /** La serie del elemento bajo el cursor, si hay uno. */
  seriesId?: string
  value?: number | null
}

/** Cómo se dibuja y se recorre una gráfica de lienzo propio. */
export interface CanvasDrawing<K extends number | string> {
  /** Id del plugin de Chart.js. */
  id: string
  draw: (
    ctx: CanvasRenderingContext2D,
    state: CanvasState<K>,
    size: { width: number; height: number },
  ) => void
  target: (
    state: CanvasState<K>,
    size: { width: number; height: number },
    x: number,
    y: number,
  ) => CanvasTarget<K> | null
  /** Lo que hay en un X normalizado (cursor remoto o teclado) y dónde va su tooltip (px). */
  anchor: (
    state: CanvasState<K>,
    size: { width: number; height: number },
    x: number | string,
  ) => { target: CanvasTarget<K>; x: number; y: number } | null
  /** X de los eventos (`x-click`, `hover`...). */
  toChartX: (x: number | string) => ChartX
}

/** Alto del lienzo si el contenedor aún no lo tiene (px). */
const FALLBACK_HEIGHT = 320
/** Las teselas de las tramas se dibujan al doble de resolución, para que sean nítidas. */
const TILE_SCALE = 2

/**
 * Configuración de Chart.js para un lienzo propio: sin datos ni ejes (lo
 * dibuja el plugin) y sin animación. Pura, para poder testearla.
 */
export function toChartJsCanvasConfig<K extends number | string>(
  state: CanvasState<K>,
  drawing: Pick<CanvasDrawing<K>, 'id' | 'draw'>,
): Record<string, unknown> {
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
      { id: drawing.id, afterDraw: (chart: CanvasChart) => drawing.draw(chart.ctx, state, chart) },
    ],
  }
}

/** Monta en `element` una gráfica de lienzo propio de Chart.js. */
export function mountChartJsCanvas<K extends number | string>(
  Chart: CanvasChartConstructor,
  element: HTMLElement,
  initialSpec: ResolvedChartSpec,
  handlers: ChartEngineHandlers,
  drawing: CanvasDrawing<K>,
  nativeOptions?: (options: unknown, library: ChartLibrary) => unknown,
): ChartEngineInstance {
  const state: CanvasState<K> = { spec: initialSpec, hidden: new Set(), hovered: null }
  const frame = createFrame(element)
  const tooltip = createTooltipElement(element, state.spec)
  let setLegendValues: (x: number | string | null) => void = () => {}
  let chart: CanvasChart | null = null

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
    const config = withHandlers(toChartJsCanvasConfig(state, drawing), container)
    chart = new Chart(canvas, nativeOptions ? nativeOptions(config, 'chartjs') : config)
    canvas.addEventListener('mouseleave', () => show(null))
  }

  /** Engancha el cursor y los clics a la configuración pura. */
  function withHandlers(
    config: Record<string, unknown>,
    container: HTMLElement,
  ): Record<string, unknown> {
    const options = config.options as Record<string, unknown>
    options.onHover = (event: PointerAt, _: unknown, c: CanvasChart) => hover(event, c, container)
    options.onClick = (event: PointerAt, _: unknown, c: CanvasChart) => click(event, c)
    return config
  }

  function hover(event: PointerAt, c: CanvasChart, container: HTMLElement): void {
    if (event.x === null || event.y === null) return
    const target = drawing.target(state, c, event.x, event.y)
    show(target)
    if (!target || tooltip.style.display === 'none') return
    placeTooltip(
      tooltip,
      element,
      frame.host.offsetLeft + event.x,
      frame.host.offsetTop + container.offsetTop + event.y,
    )
  }

  function click(event: PointerAt, c: CanvasChart): void {
    if (event.x === null || event.y === null) return
    const target = drawing.target(state, c, event.x, event.y)
    if (!target) return
    const x = drawing.toChartX(target.x)
    if (target.seriesId)
      handlers.onPointClick({ seriesId: target.seriesId, x, y: target.value ?? null })
    handlers.onXClick(x)
  }

  /** Resalta lo que hay bajo el cursor, muestra sus valores y el tooltip (o lo quita todo con `null`). */
  function show(target: CanvasTarget<K> | null): void {
    const key = target?.key ?? null
    if (key !== state.hovered) {
      state.hovered = key
      chart?.draw()
      handlers.onHover(target ? drawing.toChartX(target.x) : null)
    }
    setLegendValues(target?.x ?? null)
    const isItem = state.spec.tooltip && state.spec.tooltip.mode === 'item'
    if (!target || !state.spec.tooltip || (isItem && !target.seriesId)) {
      tooltip.style.display = 'none'
      return
    }
    tooltip.innerHTML = tooltipHtml(state.spec, target.x, isItem ? target.seriesId : undefined)
    tooltip.style.display = tooltip.innerHTML ? 'block' : 'none'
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
      const anchor = x === null || !chart ? null : drawing.anchor(state, chart, x)
      show(anchor?.target ?? null)
      if (!anchor || tooltip.style.display === 'none') return
      placeTooltip(
        tooltip,
        element,
        frame.host.offsetLeft + anchor.x,
        frame.host.offsetTop + anchor.y,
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

/** El color de la serie con su opacidad, o su trama con `patterns`. */
export function seriesFill(
  ctx: CanvasRenderingContext2D,
  series: ResolvedSeries,
): string | CanvasPattern {
  const tile = series.pattern ? patternTile(series.pattern.kind, series.pattern, TILE_SCALE) : null
  const pattern = tile ? ctx.createPattern(tile, 'repeat') : null
  if (!pattern) return withAlpha(series.color, series.opacity)
  pattern.setTransform(new DOMMatrix().scale(1 / TILE_SCALE))
  return pattern
}

interface PointerAt {
  x: number | null
  y: number | null
}
