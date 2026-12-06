import type { ThemeTokens } from '@/core/types/theme'
import type { UnitSystem } from '@/core/utils/format'
import type { LatLng, MapImage, ScreenPoint } from '@/map/types/map'
import type { LegendItem, LegendRamp, LegendSymbol } from '@/map/types/legend'
import { distance } from './geodesy'
import { computeImperialScaleBar, computeMetricScaleBar } from './mapScale'

/**
 * Composición del PNG de `GBMapExport`: la imagen de la vista que da el motor
 * (`MapAdapter.captureImage`) con un título arriba, la escala y la leyenda
 * encima del mapa y la atribución al pie. Los widgets del mapa son HTML y
 * ningún motor los incluye en su imagen: aquí se vuelven a dibujar con el
 * canvas 2D, con los colores del tema.
 */

/** Colores CSS concretos (no `var()`) con que se dibujan los paneles. */
export interface ExportColors {
  /** Fondo de las bandas del título y la atribución. */
  surface: string
  /** Fondo de los paneles sobre el mapa (leyenda y escala). */
  panel: string
  text: string
  textMuted: string
  border: string
}

/** Una fila de la leyenda exportada. */
export type ExportLegendEntry =
  | { kind: 'symbol'; label: string; symbol: LegendSymbol }
  | { kind: 'image'; label: string; image: CanvasImageSource; width: number; height: number }
  | { kind: 'ramp'; colors: string[]; minLabel: string; maxLabel: string }
  | { kind: 'text'; label: string }

/** La leyenda de una capa: su nombre y sus filas. */
export interface ExportLegendSection {
  title: string
  entries: ExportLegendEntry[]
}

/** La regla de la escala: su ancho en px y su etiqueta ya formateada («500 m»). */
export interface ExportScale {
  widthPx: number
  label: string
}

/** Lo que entra en el PNG. */
export interface MapExportContent {
  map: MapImage
  /** Título de la imagen; sin él no hay banda de título. */
  title?: string
  /** Título del panel de la leyenda. */
  legendTitle: string
  /** Sin secciones no hay leyenda. */
  legend: ExportLegendSection[]
  scale: ExportScale | null
  /** Sin texto no hay pie. */
  attribution: string
  colors: ExportColors
  fontFamily: string
}

/** Medidas en px CSS (el lienzo se escala por `pixelRatio`). */
const PAD = 12
const TITLE_HEIGHT = 40
const FOOTER_HEIGHT = 22
const PANEL_PAD = 10
const ROW = 20
const SWATCH = 14
const SECTION_GAP = 6
const LEGEND_MAX_WIDTH = 240
const IMAGE_MAX_HEIGHT = 200
const RAMP_HEIGHT = 10
const RAMP_LABEL_HEIGHT = 16
const SCALE_TICK = 6
const PANEL_RADIUS = 6
const FONT_TITLE = 16
const FONT_BODY = 12
const FONT_SMALL = 11
const TEXT_BASELINE_OFFSET = 4
/** Desplazamiento en grados con que se mide la escala junto al centro. */
const SCALE_PROBE_DEGREES = 0.01
const FALLBACK_COLORS: Record<'light' | 'dark', ExportColors> = {
  light: {
    surface: '#ffffff',
    panel: 'rgba(255, 255, 255, 0.92)',
    text: '#0f172a',
    textMuted: '#475569',
    border: '#cbd5e1',
  },
  dark: {
    surface: '#18181b',
    panel: 'rgba(24, 24, 27, 0.85)',
    text: '#ffffff',
    textMuted: '#a1a1aa',
    border: 'rgba(255, 255, 255, 0.45)',
  },
}
const FALLBACK_FONT = 'system-ui, sans-serif'

/** Cómo mide el ancho de un texto el lienzo (`measureText`), para maquetar. */
type MeasureText = (text: string, size: number, isBold?: boolean) => number

/** Dónde va cada pieza, en px CSS. */
export interface ExportLayout {
  width: number
  height: number
  mapTop: number
  /** Panel de la leyenda (o `null` sin leyenda). `beside`: a la derecha del mapa, porque encima no cabe. */
  legend: { x: number; y: number; width: number; height: number; isBeside: boolean } | null
}

/**
 * Colores de los paneles a partir de los tokens del tema, con los de por
 * defecto del modo si no está cargado `tokens.css`.
 *
 * @param tokens - Tokens leídos del widget (`readTokens`).
 * @param theme - Modo del widget.
 * @returns Los colores.
 */
export function exportColors(tokens: ThemeTokens, theme: 'light' | 'dark'): ExportColors {
  const fallback = FALLBACK_COLORS[theme]
  return {
    surface: tokens.colorSurface || fallback.surface,
    panel: tokens.overlay.bg || fallback.panel,
    text: tokens.overlay.text || fallback.text,
    textMuted: tokens.overlay.textMuted || fallback.textMuted,
    border: tokens.overlay.border || fallback.border,
  }
}

/** Familia tipográfica del tema, o la del sistema. */
export function exportFont(tokens: ThemeTokens): string {
  return tokens.fontFamily || FALLBACK_FONT
}

/**
 * La regla de la escala para la vista: metros por píxel medidos en el centro
 * (vale también con la vista girada) y redondeados a una distancia bonita.
 *
 * @param center - Centro de la vista.
 * @param project - De coordenada a píxel de la pantalla (`MapAdapter.project`).
 * @param maxWidth - Ancho máximo de la regla, en px.
 * @param units - Sistema de unidades.
 * @returns El ancho de la regla y la distancia que mide, en metros; `null` sin mapa.
 */
export function scaleForView(
  center: LatLng,
  project: (latlng: LatLng) => ScreenPoint | null,
  maxWidth: number,
  units: UnitSystem,
): { widthPx: number; meters: number } | null {
  const probe = { lat: center.lat, lng: center.lng + SCALE_PROBE_DEGREES }
  const from = project(center)
  const to = project(probe)
  if (!from || !to) return null
  const pixels = Math.hypot(to.x - from.x, to.y - from.y)
  if (pixels === 0) return null
  const metersPerPx = distance(center, probe) / pixels
  const bar =
    units === 'imperial'
      ? computeImperialScaleBar(metersPerPx, maxWidth)
      : computeMetricScaleBar(metersPerPx, maxWidth)
  return { widthPx: bar.widthPx, meters: bar.widthPx * metersPerPx }
}

/**
 * Filas de la leyenda exportada de una capa, a partir de lo que da su
 * adapter de leyenda (`generateLegend`). Las imágenes del servidor (WMS
 * `GetLegendGraphic`) se cargan con CORS; si no se puede, queda su texto.
 *
 * @param result - La leyenda de la capa.
 * @param loadImage - Carga una imagen, o `null` si no se puede leer.
 * @returns Las filas.
 */
export async function toExportEntries(
  result: LegendItem[] | LegendRamp,
  loadImage: (url: string) => Promise<HTMLImageElement | null>,
): Promise<ExportLegendEntry[]> {
  if (!Array.isArray(result)) return [rampEntry(result)]
  return Promise.all(result.map((item) => toExportEntry(item, loadImage)))
}

async function toExportEntry(
  item: LegendItem,
  loadImage: (url: string) => Promise<HTMLImageElement | null>,
): Promise<ExportLegendEntry> {
  if (item.type === 'image' && item.image) {
    const image = await loadImage(item.image)
    if (image) {
      const { width, height } = fitImage(image.naturalWidth, image.naturalHeight)
      return { kind: 'image', label: item.label, image, width, height }
    }
  }
  if (item.symbol) return { kind: 'symbol', label: item.label, symbol: item.symbol }
  return { kind: 'text', label: item.label }
}

function rampEntry(ramp: LegendRamp): ExportLegendEntry {
  const colors = ramp.steps.map((step) => step.color).filter((color) => color !== undefined)
  return {
    kind: 'ramp',
    colors,
    minLabel: ramp.steps[0]?.label ?? String(ramp.min),
    maxLabel: ramp.steps.at(-1)?.label ?? String(ramp.max),
  }
}

/** Tamaño de una imagen de leyenda dentro del panel, sin deformarla. */
function fitImage(width: number, height: number): { width: number; height: number } {
  const maxWidth = LEGEND_MAX_WIDTH - 2 * PANEL_PAD
  const ratio = Math.min(1, maxWidth / Math.max(1, width), IMAGE_MAX_HEIGHT / Math.max(1, height))
  return { width: width * ratio, height: height * ratio }
}

/** Alto de una fila de la leyenda. */
function entryHeight(entry: ExportLegendEntry): number {
  if (entry.kind === 'image') return ROW + entry.height + SECTION_GAP
  if (entry.kind === 'ramp') return RAMP_HEIGHT + RAMP_LABEL_HEIGHT + SECTION_GAP
  return ROW
}

/** Ancho y alto del panel de la leyenda. */
function legendSize(
  title: string,
  sections: ExportLegendSection[],
  measure: MeasureText,
): { width: number; height: number } {
  let width = measure(title, FONT_BODY, true)
  let height = ROW
  for (const section of sections) {
    width = Math.max(width, measure(section.title, FONT_BODY, true))
    height += SECTION_GAP + ROW
    for (const entry of section.entries) {
      width = Math.max(width, entryWidth(entry, measure))
      height += entryHeight(entry)
    }
  }
  return {
    width: Math.min(LEGEND_MAX_WIDTH, width + 2 * PANEL_PAD),
    height: height + 2 * PANEL_PAD,
  }
}

function entryWidth(entry: ExportLegendEntry, measure: MeasureText): number {
  if (entry.kind === 'ramp') return LEGEND_MAX_WIDTH
  if (entry.kind === 'image') return Math.max(entry.width, measure(entry.label, FONT_BODY))
  const swatch = entry.kind === 'symbol' ? SWATCH + PANEL_PAD / 2 : 0
  return swatch + measure(entry.label, FONT_BODY)
}

/**
 * Maqueta el PNG: el título arriba, el mapa, la atribución al pie y la
 * leyenda en la esquina inferior derecha del mapa, o a su derecha si encima
 * no cabe (taparía más de la mitad del ancho o no entra de alto).
 *
 * @param content - Lo que entra en la imagen.
 * @param measure - Ancho de un texto.
 * @returns La posición de cada pieza.
 */
export function layoutExport(content: MapExportContent, measure: MeasureText): ExportLayout {
  const { map } = content
  const mapTop = content.title ? TITLE_HEIGHT : 0
  const footer = content.attribution ? FOOTER_HEIGHT : 0
  if (!content.legend.length) {
    return { width: map.width, height: mapTop + map.height + footer, mapTop, legend: null }
  }
  const size = legendSize(content.legendTitle, content.legend, measure)
  const fitsOver = size.height <= map.height - 2 * PAD && size.width <= map.width / 2
  if (fitsOver) {
    const x = map.width - PAD - size.width
    const y = mapTop + map.height - PAD - size.height
    const legend = { x, y, ...size, isBeside: false }
    return { width: map.width, height: mapTop + map.height + footer, mapTop, legend }
  }
  const legend = { x: map.width + PAD, y: mapTop + PAD, ...size, isBeside: true }
  const height = Math.max(mapTop + map.height, legend.y + size.height + PAD) + footer
  return { width: map.width + size.width + 2 * PAD, height, mapTop, legend }
}

/**
 * Dibuja el PNG completo.
 *
 * @param content - Lo que entra en la imagen.
 * @param canvas - Un canvas vacío; se le da el tamaño de la imagen.
 * @returns El mismo canvas, ya dibujado.
 */
export function composeMapExport(
  content: MapExportContent,
  canvas: HTMLCanvasElement,
): HTMLCanvasElement {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('El navegador no permite dibujar en un canvas 2D')
  const painter = createPainter(context, content)
  const layout = layoutExport(content, painter.measure)
  const ratio = content.map.pixelRatio
  canvas.width = Math.round(layout.width * ratio)
  canvas.height = Math.round(layout.height * ratio)
  context.scale(ratio, ratio)
  context.fillStyle = content.colors.surface
  context.fillRect(0, 0, layout.width, layout.height)
  context.drawImage(content.map.canvas, 0, layout.mapTop, content.map.width, content.map.height)
  if (content.title) painter.title(content.title, layout.width)
  if (content.scale) painter.scale(content.scale, layout.mapTop + content.map.height)
  if (layout.legend) painter.legend(layout.legend)
  if (content.attribution) painter.attribution(content.attribution, layout)
  return canvas
}

/** Las piezas que dibuja el PNG, con el contexto y el contenido ya ligados. */
interface Painter {
  measure: MeasureText
  title(text: string, width: number): void
  scale(scale: ExportScale, mapBottom: number): void
  legend(box: NonNullable<ExportLayout['legend']>): void
  attribution(text: string, layout: ExportLayout): void
}

function createPainter(context: CanvasRenderingContext2D, content: MapExportContent): Painter {
  const { colors } = content
  function font(size: number, isBold = false): string {
    return `${isBold ? '600 ' : ''}${size}px ${content.fontFamily}`
  }
  function measure(text: string, size: number, isBold = false): number {
    context.font = font(size, isBold)
    return context.measureText(text).width
  }
  function text(
    value: string,
    x: number,
    y: number,
    size: number,
    options: TextOptions = {},
  ): void {
    context.font = font(size, options.isBold)
    context.fillStyle = options.color ?? colors.text
    context.textAlign = options.align ?? 'left'
    context.textBaseline = 'alphabetic'
    const fitted = options.maxWidth ? ellipsize(value, options.maxWidth, size, measure) : value
    context.fillText(fitted, x, y)
  }
  return {
    measure,
    title: (value, width) => {
      text(value, PAD, TITLE_HEIGHT / 2 + FONT_TITLE / 2 - 2, FONT_TITLE, {
        isBold: true,
        maxWidth: width - 2 * PAD,
      })
    },
    scale: (scale, mapBottom) => drawScale(context, scale, mapBottom, { colors, text, measure }),
    legend: (box) => drawLegend(context, box, content, { colors, text, measure }),
    attribution: (value, layout) => {
      text(
        value,
        layout.width - PAD,
        layout.height - FOOTER_HEIGHT / 2 + TEXT_BASELINE_OFFSET,
        FONT_SMALL,
        {
          color: colors.textMuted,
          align: 'right',
          maxWidth: layout.width - 2 * PAD,
        },
      )
    },
  }
}

interface TextOptions {
  color?: string
  isBold?: boolean
  align?: CanvasTextAlign
  maxWidth?: number
}

/** Lo que comparten los dibujos de los paneles. */
interface PanelTools {
  colors: ExportColors
  text: (value: string, x: number, y: number, size: number, options?: TextOptions) => void
  measure: MeasureText
}

/**
 * Recorta un texto con «…» para que quepa en `maxWidth`.
 *
 * @param value - El texto.
 * @param maxWidth - Ancho máximo, en px.
 * @param size - Tamaño de letra.
 * @param measure - Ancho de un texto.
 * @returns El texto, entero si cabe.
 */
export function ellipsize(
  value: string,
  maxWidth: number,
  size: number,
  measure: MeasureText,
): string {
  if (measure(value, size) <= maxWidth) return value
  let end = value.length
  while (end > 0 && measure(`${value.slice(0, end)}…`, size) > maxWidth) end--
  return `${value.slice(0, end).trimEnd()}…`
}

function drawPanel(
  context: CanvasRenderingContext2D,
  box: { x: number; y: number; width: number; height: number },
  colors: ExportColors,
): void {
  context.beginPath()
  context.roundRect(box.x, box.y, box.width, box.height, PANEL_RADIUS)
  context.fillStyle = colors.panel
  context.fill()
  context.strokeStyle = colors.border
  context.lineWidth = 1
  context.stroke()
}

function drawScale(
  context: CanvasRenderingContext2D,
  scale: ExportScale,
  mapBottom: number,
  tools: PanelTools,
): void {
  const width = Math.max(scale.widthPx, tools.measure(scale.label, FONT_SMALL))
  const height = ROW + SCALE_TICK + PANEL_PAD
  const box = { x: PAD, y: mapBottom - PAD - height, width: width + 2 * PANEL_PAD, height }
  drawPanel(context, box, tools.colors)
  const left = box.x + PANEL_PAD
  const baseline = box.y + height - PANEL_PAD / 2
  tools.text(scale.label, left, box.y + PANEL_PAD / 2 + FONT_SMALL + 2, FONT_SMALL)
  context.beginPath()
  context.moveTo(left, baseline - SCALE_TICK)
  context.lineTo(left, baseline)
  context.lineTo(left + scale.widthPx, baseline)
  context.lineTo(left + scale.widthPx, baseline - SCALE_TICK)
  context.strokeStyle = tools.colors.text
  context.lineWidth = 2
  context.stroke()
}

function drawLegend(
  context: CanvasRenderingContext2D,
  box: NonNullable<ExportLayout['legend']>,
  content: MapExportContent,
  tools: PanelTools,
): void {
  drawPanel(context, box, tools.colors)
  const left = box.x + PANEL_PAD
  const maxWidth = box.width - 2 * PANEL_PAD
  let y = box.y + PANEL_PAD
  tools.text(content.legendTitle, left, y + ROW - 6, FONT_BODY, { isBold: true, maxWidth })
  y += ROW
  for (const section of content.legend) {
    y += SECTION_GAP
    tools.text(section.title, left, y + ROW - 6, FONT_BODY, {
      isBold: true,
      color: tools.colors.textMuted,
      maxWidth,
    })
    y += ROW
    for (const entry of section.entries) {
      drawEntry(context, entry, { left, y, maxWidth }, tools)
      y += entryHeight(entry)
    }
  }
}

function drawEntry(
  context: CanvasRenderingContext2D,
  entry: ExportLegendEntry,
  at: { left: number; y: number; maxWidth: number },
  tools: PanelTools,
): void {
  const textY = at.y + ROW - 6
  if (entry.kind === 'ramp') {
    drawRamp(context, entry, at, tools)
    return
  }
  if (entry.kind === 'image') {
    tools.text(entry.label, at.left, textY, FONT_BODY, { maxWidth: at.maxWidth })
    context.drawImage(entry.image, at.left, at.y + ROW, entry.width, entry.height)
    return
  }
  const indent = entry.kind === 'symbol' ? SWATCH + PANEL_PAD / 2 : 0
  if (entry.kind === 'symbol') drawSymbol(context, entry.symbol, at.left, at.y + (ROW - SWATCH) / 2)
  tools.text(entry.label, at.left + indent, textY, FONT_BODY, { maxWidth: at.maxWidth - indent })
}

function drawRamp(
  context: CanvasRenderingContext2D,
  entry: Extract<ExportLegendEntry, { kind: 'ramp' }>,
  at: { left: number; y: number; maxWidth: number },
  tools: PanelTools,
): void {
  const gradient = context.createLinearGradient(at.left, 0, at.left + at.maxWidth, 0)
  entry.colors.forEach((color, index) => {
    gradient.addColorStop(entry.colors.length > 1 ? index / (entry.colors.length - 1) : 0, color)
  })
  context.fillStyle = gradient
  context.fillRect(at.left, at.y, at.maxWidth, RAMP_HEIGHT)
  const labelY = at.y + RAMP_HEIGHT + RAMP_LABEL_HEIGHT - TEXT_BASELINE_OFFSET
  const muted = { color: tools.colors.textMuted }
  tools.text(entry.minLabel, at.left, labelY, FONT_SMALL, muted)
  tools.text(entry.maxLabel, at.left + at.maxWidth, labelY, FONT_SMALL, {
    ...muted,
    align: 'right',
  })
}

/** El símbolo de una fila, como en `GBMapLegend`: círculo, cuadrado, línea o polígono. */
function drawSymbol(
  context: CanvasRenderingContext2D,
  symbol: LegendSymbol,
  x: number,
  y: number,
): void {
  context.save()
  context.globalAlpha = symbol.opacity
  context.fillStyle = symbol.color
  context.strokeStyle = symbol.strokeColor ?? symbol.color
  context.lineWidth = symbol.strokeWidth ?? 1
  context.beginPath()
  if (symbol.type === 'circle')
    context.arc(x + SWATCH / 2, y + SWATCH / 2, SWATCH / 2, 0, Math.PI * 2)
  else if (symbol.type === 'line') {
    context.moveTo(x, y + SWATCH / 2)
    context.lineTo(x + SWATCH, y + SWATCH / 2)
    context.lineWidth = Math.max(2, symbol.strokeWidth ?? 2)
    context.strokeStyle = symbol.color
  } else context.rect(x, y, SWATCH, SWATCH)
  if (symbol.type !== 'line') context.fill()
  context.stroke()
  context.restore()
}

/**
 * El PNG del canvas.
 *
 * @param canvas - El canvas.
 * @returns El PNG.
 */
export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('El navegador no pudo crear el PNG'))
    }, 'image/png')
  })
}
