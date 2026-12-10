/**
 * Geometría del símbolo de un grupo de puntos: un círculo con borde y, si la
 * capa lo pide, un anillo con cuántos puntos hay de cada categoría. Leaflet
 * lo pinta como SVG y MapLibre como imagen (solo con anillo: sin él usa una
 * capa `circle`), a partir de la misma descripción.
 */

/** Un trozo del anillo: los puntos de una categoría y su color. */
export interface ClusterRingSegment {
  count: number
  color: string
}

/** Un grupo, listo para pintar. */
export interface ClusterSymbol {
  /** Radio del círculo, en píxeles (sin el borde). */
  radius: number
  /** Color del círculo (el del interior, con anillo). */
  color: string
  /** Opacidad del círculo; el borde y el anillo son opacos. */
  opacity: number
  strokeColor: string
  /** Grosor del borde, centrado en el radio; `0` sin borde. */
  strokeWidth: number
  /** Anillo, de fuera hacia dentro `width` píxeles, o `null` sin anillo. */
  ring: { width: number; segments: ClusterRingSegment[] } | null
}

/** Prefijo del id de imagen de un grupo con anillo, en MapLibre. */
export const CLUSTER_IMAGE_PREFIX = 'gb-cluster'
/** Separador de los campos del id. */
export const CLUSTER_IMAGE_SEPARATOR = '|'
/** Separador entre el número y el color de cada trozo del anillo. */
export const CLUSTER_SEGMENT_SEPARATOR = '~'

const FULL_TURN = 2 * Math.PI
/** Píxel de margen alrededor de la imagen, para que el borde no se corte. */
const IMAGE_MARGIN = 1

/**
 * Lado de la caja del símbolo, en píxeles: el círculo con su borde y un
 * margen. El centro de la caja es el del grupo.
 *
 * @param symbol - El grupo.
 * @returns El ancho (y alto) de la caja.
 */
export function clusterBoxSize(symbol: ClusterSymbol): number {
  return Math.ceil(2 * (symbol.radius + symbol.strokeWidth / 2 + IMAGE_MARGIN))
}

/** Un trozo del anillo con sus ángulos, en radianes desde arriba y en el sentido del reloj. */
interface RingArc {
  start: number
  end: number
  color: string
}

/** Los trozos del anillo con puntos, repartidos en proporción a su número. */
function ringArcs(segments: ClusterRingSegment[]): RingArc[] {
  const total = segments.reduce((sum, segment) => sum + Math.max(0, segment.count), 0)
  if (total <= 0) return []
  const arcs: RingArc[] = []
  let start = 0
  for (const segment of segments) {
    if (segment.count <= 0) continue
    const end = start + (segment.count / total) * FULL_TURN
    arcs.push({ start, end, color: segment.color })
    start = end
  }
  return arcs
}

function polar(center: number, radius: number, angle: number): string {
  const x = center + radius * Math.sin(angle)
  const y = center - radius * Math.cos(angle)
  return `${round(x)} ${round(y)}`
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000
}

/** Trazado SVG de un trozo de corona (entre `inner` y `outer`). */
function sectorPath(center: number, outer: number, inner: number, arc: RingArc): string {
  // Un arco SVG de una vuelta entera no se dibuja: se parte en dos mitades.
  if (arc.end - arc.start >= FULL_TURN - 1e-9) {
    const half = { ...arc, end: arc.start + Math.PI }
    const rest = { ...arc, start: arc.start + Math.PI }
    return `${sectorPath(center, outer, inner, half)} ${sectorPath(center, outer, inner, rest)}`
  }
  const large = arc.end - arc.start > Math.PI ? 1 : 0
  return [
    `M${polar(center, outer, arc.start)}`,
    `A${outer} ${outer} 0 ${large} 1 ${polar(center, outer, arc.end)}`,
    `L${polar(center, inner, arc.end)}`,
    `A${inner} ${inner} 0 ${large} 0 ${polar(center, inner, arc.start)}`,
    'Z',
  ].join(' ')
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * El SVG del grupo (sin el número, que va encima como texto), con el centro
 * en el de su caja.
 *
 * @param symbol - El grupo.
 * @returns El elemento `<svg>`, como texto.
 */
export function clusterSvg(symbol: ClusterSymbol): string {
  const size = clusterBoxSize(symbol)
  const center = size / 2
  const inner = symbol.ring ? Math.max(0, symbol.radius - symbol.ring.width) : symbol.radius
  const parts = [
    `<circle cx="${center}" cy="${center}" r="${round(inner)}" fill="${escapeXml(symbol.color)}" fill-opacity="${symbol.opacity}"/>`,
  ]
  for (const arc of ringArcs(symbol.ring?.segments ?? [])) {
    parts.push(
      `<path d="${sectorPath(center, symbol.radius, inner, arc)}" fill="${escapeXml(arc.color)}"/>`,
    )
  }
  if (symbol.strokeWidth > 0) {
    parts.push(
      `<circle cx="${center}" cy="${center}" r="${symbol.radius}" fill="none" stroke="${escapeXml(symbol.strokeColor)}" stroke-width="${symbol.strokeWidth}"/>`,
    )
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">${parts.join('')}</svg>`
}

/**
 * Dibuja el grupo en un canvas del tamaño de su caja por `pixelRatio`.
 *
 * @param context - Contexto 2D del canvas.
 * @param symbol - El grupo.
 * @param pixelRatio - Píxeles físicos por píxel CSS.
 */
export function drawCluster(
  context: CanvasRenderingContext2D,
  symbol: ClusterSymbol,
  pixelRatio: number,
): void {
  const center = (clusterBoxSize(symbol) / 2) * pixelRatio
  const outer = symbol.radius * pixelRatio
  const inner = symbol.ring ? Math.max(0, symbol.radius - symbol.ring.width) * pixelRatio : outer
  context.globalAlpha = symbol.opacity
  context.fillStyle = symbol.color
  context.beginPath()
  context.arc(center, center, inner, 0, FULL_TURN)
  context.fill()
  context.globalAlpha = 1
  // El canvas mide los ángulos desde la derecha: los del anillo, desde arriba.
  const offset = -Math.PI / 2
  for (const arc of ringArcs(symbol.ring?.segments ?? [])) {
    context.fillStyle = arc.color
    context.beginPath()
    context.arc(center, center, outer, arc.start + offset, arc.end + offset)
    context.arc(center, center, inner, arc.end + offset, arc.start + offset, true)
    context.closePath()
    context.fill()
  }
  if (symbol.strokeWidth <= 0) return
  context.strokeStyle = symbol.strokeColor
  context.lineWidth = symbol.strokeWidth * pixelRatio
  context.beginPath()
  context.arc(center, center, outer, 0, FULL_TURN)
  context.stroke()
}

/**
 * Id de la imagen de un grupo con anillo. MapLibre lo construye con una
 * expresión con los mismos campos, en el mismo orden.
 *
 * @param symbol - El grupo (con anillo).
 * @returns El id.
 */
export function clusterImageId(symbol: ClusterSymbol): string {
  const segments = (symbol.ring?.segments ?? []).map(
    (segment) => `${segment.count}${CLUSTER_SEGMENT_SEPARATOR}${segment.color}`,
  )
  return [
    CLUSTER_IMAGE_PREFIX,
    symbol.radius,
    symbol.color,
    symbol.opacity,
    symbol.strokeColor,
    symbol.strokeWidth,
    symbol.ring?.width ?? 0,
    ...segments,
  ].join(CLUSTER_IMAGE_SEPARATOR)
}

/**
 * Lee el id de la imagen de un grupo.
 *
 * @param id - Id que pide MapLibre.
 * @returns El grupo, o `null` si el id no es de un grupo o está mal formado.
 */
export function parseClusterImageId(id: string): ClusterSymbol | null {
  const [prefix, radius, color, opacity, strokeColor, strokeWidth, width, ...segments] =
    id.split(CLUSTER_IMAGE_SEPARATOR)
  if (prefix !== CLUSTER_IMAGE_PREFIX || !color || !strokeColor) return null
  const numbers = [radius, opacity, strokeWidth, width].map(Number)
  if (numbers.some((value) => !Number.isFinite(value))) return null
  const [radiusValue = 0, opacityValue = 1, strokeWidthValue = 0, widthValue = 0] = numbers
  const ring = segments.map((segment) => {
    const [count, segmentColor = ''] = segment.split(CLUSTER_SEGMENT_SEPARATOR)
    return { count: Number(count) || 0, color: segmentColor }
  })
  return {
    radius: radiusValue,
    color,
    opacity: opacityValue,
    strokeColor,
    strokeWidth: strokeWidthValue,
    ring: ring.length > 0 ? { width: widthValue, segments: ring } : null,
  }
}
