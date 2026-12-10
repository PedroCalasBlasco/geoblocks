import type * as L from 'leaflet'
import type { MapImage } from '@/map/types/map'
import { createCaptureCanvas, readAttribution } from './capture'

/**
 * Captura de la vista en Leaflet. A diferencia de MapLibre, Leaflet no pinta
 * en un único canvas: cada tesela es un `<img>`, las capas vectoriales van en
 * un `<svg>`, los COG en `<canvas>` por tesela y los marcadores son `<img>`.
 * Aquí se recorren esas piezas en el orden en que se ven (z-index de sus
 * panes y, a igualdad, orden del DOM) y se dibujan en un canvas en su sitio
 * de la pantalla, con su opacidad, el recorte de `GBMapSwipe` (`clip-path`) y
 * los ajustes de color de las capas ráster (el `<feColorMatrix>` que
 * `leafletRaster.ts` pone a su pane, que un canvas no aplica solo).
 *
 * Quedan fuera los popups, los tooltips y los iconos HTML (`divIcon`), que no
 * son imágenes; y las imágenes de otro origen sin CORS, que «ensuciarían» el
 * canvas y harían imposible exportarlo.
 */

/** Panes que no son parte del mapa sino de su interfaz. */
const EXCLUDED_PANES = '.leaflet-tooltip-pane, .leaflet-popup-pane'
const ATTRIBUTION_SELECTOR = '.leaflet-control-attribution'
const POLYGON_PATTERN = /^polygon\((.*)\)$/
const SVG_NS = 'http://www.w3.org/2000/svg'
/** El `filter: url(#id)` que pone `applyLeafletRasterStyle` al pane de una capa ráster. */
const FILTER_URL_PATTERN = /^url\("?#([^")]+)"?\)$/
/** Valores de un `<feColorMatrix type="matrix">`: 4 filas de 5. */
const COLOR_MATRIX_LENGTH = 20
const MATRIX_ROW = 5
const CHANNEL_MAX = 255

/** Una pieza que dibujar, ya en coordenadas del contenedor (px CSS). */
interface Drawable {
  source: CanvasImageSource
  x: number
  y: number
  width: number
  height: number
  opacity: number
  /** Polígonos de recorte (en px del contenedor); se aplican todos a la vez. */
  clips: [number, number][][]
  /** Matriz de color del pane (ajustes de `LayerStyle.raster`), o `null`. */
  colorMatrix: number[] | null
  /** Si se amplía sin suavizar (`raster.resampling: 'nearest'`). */
  isPixelated: boolean
}

/**
 * Dibuja la vista de un mapa de Leaflet en un canvas.
 *
 * @param map - El mapa.
 * @returns La imagen de la vista, con la atribución.
 */
export async function captureLeafletView(map: L.Map): Promise<MapImage> {
  const container = map.getContainer()
  const width = container.clientWidth
  const height = container.clientHeight
  const pixelRatio = window.devicePixelRatio || 1
  const { canvas, context } = createCaptureCanvas(width * pixelRatio, height * pixelRatio)
  context.scale(pixelRatio, pixelRatio)
  const drawables = await collectDrawables(map.getPane('mapPane') ?? container, container)
  for (const drawable of drawables) drawPiece(context, drawable)
  return {
    canvas,
    width,
    height,
    pixelRatio,
    attribution: readAttribution(container, ATTRIBUTION_SELECTOR),
  }
}

/**
 * Las piezas visibles del mapa, en orden de pintado. Los SVG se convierten
 * antes a imagen (es asíncrono), todos a la vez.
 */
async function collectDrawables(root: HTMLElement, container: HTMLElement): Promise<Drawable[]> {
  const origin = container.getBoundingClientRect()
  const elements = [...root.querySelectorAll<HTMLElement | SVGElement>('img, canvas, svg')]
    .filter((element) => isDrawableElement(element))
    .map((element, order) => ({ element, order, key: stackKey(element, root) }))
    .sort((a, b) => compareKeys(a.key, b.key) || a.order - b.order)
  const pieces = await Promise.all(
    elements.map(({ element }) => toDrawable(element, container, origin)),
  )
  return pieces.filter((piece): piece is Drawable => piece !== null)
}

function isDrawableElement(element: Element): boolean {
  if (element.closest(EXCLUDED_PANES)) return false
  // Un `<svg>` dentro de otro se dibuja con su padre.
  if (element instanceof SVGElement && element.parentElement?.closest('svg')) return false
  if (element instanceof HTMLImageElement) return isReadableImage(element)
  if (element instanceof HTMLCanvasElement) return element.width > 0 && element.height > 0
  return true
}

/** Una imagen cargada que se puede dibujar sin ensuciar el canvas. */
function isReadableImage(image: HTMLImageElement): boolean {
  if (!image.complete || image.naturalWidth === 0) return false
  const url = new URL(image.currentSrc || image.src, window.location.href)
  if (url.protocol === 'data:' || url.protocol === 'blob:') return true
  return url.origin === window.location.origin || image.crossOrigin !== null
}

/**
 * Z-index de los ancestros que crean contexto de apilamiento, de fuera
 * adentro (el del pane primero). Los que no lo fijan cuentan como 0.
 */
function stackKey(element: Element, root: Element): number[] {
  const key: number[] = []
  for (let node: Element | null = element; node && node !== root; node = node.parentElement) {
    const zIndex = Number.parseInt(window.getComputedStyle(node).zIndex, 10)
    if (Number.isFinite(zIndex)) key.unshift(zIndex)
  }
  return key
}

function compareKeys(a: number[], b: number[]): number {
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0)
    if (difference !== 0) return difference
  }
  return 0
}

async function toDrawable(
  element: HTMLElement | SVGElement,
  container: HTMLElement,
  origin: DOMRect,
): Promise<Drawable | null> {
  const style = visibleStyle(element, container)
  if (!style) return null
  const box = element.getBoundingClientRect()
  if (box.width === 0 || box.height === 0) return null
  const source =
    element instanceof SVGElement
      ? await svgToImage(element, box.width, box.height)
      : (element as HTMLImageElement | HTMLCanvasElement)
  if (!source) return null
  return {
    source,
    x: box.left - origin.left,
    y: box.top - origin.top,
    width: box.width,
    height: box.height,
    ...style,
  }
}

/**
 * Opacidad acumulada y recortes de un elemento y sus ancestros hasta el
 * contenedor, o `null` si alguno lo oculta.
 */
function visibleStyle(
  element: Element,
  container: HTMLElement,
): Pick<Drawable, 'opacity' | 'clips' | 'colorMatrix' | 'isPixelated'> | null {
  if (window.getComputedStyle(element).visibility === 'hidden') return null
  const origin = container.getBoundingClientRect()
  let opacity = 1
  const clips: [number, number][][] = []
  let colorMatrix: number[] | null = null
  let isPixelated = false
  for (let node: Element | null = element; node && node !== container; node = node.parentElement) {
    const style = window.getComputedStyle(node)
    if (style.display === 'none') return null
    const nodeOpacity = Number.parseFloat(style.opacity)
    if (Number.isFinite(nodeOpacity)) opacity *= nodeOpacity
    const clip = node instanceof HTMLElement ? parsePolygon(node.style.clipPath) : null
    if (clip) {
      const box = node.getBoundingClientRect()
      const dx = box.left - origin.left
      const dy = box.top - origin.top
      clips.push(clip.map(([x, y]) => [x + dx, y + dy]))
    }
    if (node instanceof HTMLElement) {
      colorMatrix ??= readColorMatrix(node, container)
      isPixelated ||= node.style.imageRendering === 'pixelated'
    }
  }
  return opacity > 0 ? { opacity, clips, colorMatrix, isPixelated } : null
}

/** La matriz del filtro de color de un elemento, si lo tiene y está en el contenedor. */
function readColorMatrix(element: HTMLElement, container: HTMLElement): number[] | null {
  const id = FILTER_URL_PATTERN.exec(element.style.filter)?.[1]
  if (!id) return null
  // Por id y no con un selector: el id podría tener caracteres que habría que escapar.
  const filter = [...container.querySelectorAll('filter')].find((element) => element.id === id)
  const matrix = filter?.querySelector('feColorMatrix')
  const values = (matrix?.getAttribute('values') ?? '').trim().split(/\s+/).map(Number)
  return values.length === COLOR_MATRIX_LENGTH && values.every(Number.isFinite) ? values : null
}

/**
 * Aplica una matriz de `<feColorMatrix>` a unos píxeles RGBA sin premultiplicar
 * (los de `getImageData`), como hace el navegador con el filtro del pane.
 *
 * @param data - Los píxeles; se cambian en su sitio.
 * @param matrix - Los 20 valores de la matriz, por filas.
 */
export function applyColorMatrix(data: Uint8ClampedArray, matrix: readonly number[]): void {
  const pixel = [0, 0, 0, 0]
  for (let offset = 0; offset < data.length; offset += 4) {
    for (let channel = 0; channel < 4; channel++)
      pixel[channel] = (data[offset + channel] ?? 0) / CHANNEL_MAX
    for (let row = 0; row < 4; row++) {
      const base = row * MATRIX_ROW
      let value = matrix[base + 4] ?? 0
      for (let column = 0; column < 4; column++) {
        value += (matrix[base + column] ?? 0) * (pixel[column] ?? 0)
      }
      // Uint8ClampedArray ya recorta a 0..255 y redondea.
      data[offset + row] = value * CHANNEL_MAX
    }
  }
}

/**
 * Lee un `clip-path: polygon(...)` en píxeles, como los que pone el recorte
 * de capas (`leafletClip.ts`). Otros valores (porcentajes, formas) no se
 * entienden y se ignoran.
 *
 * @param value - El valor de `clip-path`.
 * @returns Los vértices, en px desde la esquina del elemento, o `null`.
 */
export function parsePolygon(value: string): [number, number][] | null {
  const match = POLYGON_PATTERN.exec(value.trim())
  if (!match?.[1]) return null
  const points: [number, number][] = []
  for (const pair of match[1].split(',')) {
    const [x, y] = pair.trim().split(/\s+/)
    if (!x?.endsWith('px') || !y?.endsWith('px')) return null
    points.push([Number.parseFloat(x), Number.parseFloat(y)])
  }
  return points.length >= 3 ? points : null
}

/**
 * Marcado autónomo de un `<svg>` del mapa, al tamaño con que se ve. Las
 * capas de Leaflet ponen el estilo de cada trazo en atributos, así que viaja
 * con el marcado sin depender de la hoja de estilos de la página.
 *
 * @param svg - El SVG.
 * @param width - Ancho en pantalla, en px.
 * @param height - Alto en pantalla, en px.
 * @returns El marcado SVG.
 */
export function serializeSvg(svg: SVGElement, width: number, height: number): string {
  const copy = svg.cloneNode(true) as SVGElement
  copy.setAttribute('xmlns', SVG_NS)
  copy.setAttribute('width', String(width))
  copy.setAttribute('height', String(height))
  copy.removeAttribute('style')
  return new XMLSerializer().serializeToString(copy)
}

/** Carga un SVG como imagen; `null` si el navegador no puede (no se corta la exportación por ello). */
async function svgToImage(
  svg: SVGElement,
  width: number,
  height: number,
): Promise<HTMLImageElement | null> {
  const image = new Image()
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('SVG no válido'))
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serializeSvg(svg, width, height))}`
    })
    return image
  } catch {
    return null
  }
}

function drawPiece(context: CanvasRenderingContext2D, piece: Drawable): void {
  context.save()
  context.globalAlpha = piece.opacity
  for (const polygon of piece.clips) {
    context.beginPath()
    for (const [x, y] of polygon) context.lineTo(x, y)
    context.closePath()
    context.clip()
  }
  context.imageSmoothingEnabled = !piece.isPixelated
  const source = piece.colorMatrix ? filteredSource(piece.source, piece.colorMatrix) : piece.source
  context.drawImage(source, piece.x, piece.y, piece.width, piece.height)
  context.restore()
}

/**
 * La imagen con la matriz de color aplicada, en un canvas de su tamaño. Si el
 * navegador no deja leer sus píxeles, la imagen tal cual: mejor sin ajustes
 * que sin exportar.
 */
function filteredSource(source: CanvasImageSource, matrix: number[]): CanvasImageSource {
  // Las piezas son `<img>` (también los SVG, ya convertidos) o `<canvas>` (COG).
  if (!(source instanceof HTMLImageElement || source instanceof HTMLCanvasElement)) return source
  const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width
  const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height
  if (!(width > 0 && height > 0)) return source
  try {
    const { canvas, context } = createCaptureCanvas(width, height)
    context.drawImage(source, 0, 0, width, height)
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
    applyColorMatrix(pixels.data, matrix)
    context.putImageData(pixels, 0, 0)
    return canvas
  } catch {
    return source
  }
}
