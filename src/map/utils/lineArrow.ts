/**
 * Las flechas de las líneas (`LineStyle.arrows`), iguales en los dos motores:
 * la misma punta de flecha, dibujada en un canvas para la imagen de MapLibre
 * y en SVG para los marcadores de Leaflet, y su colocación a lo largo de la
 * línea en píxeles de pantalla.
 */

/** Lado de la caja de la flecha, en píxeles CSS: su tamaño sin escalar. */
export const ARROW_BOX = 24

/** Punta de flecha que apunta a la derecha (el sentido de la línea), centrada en su caja. */
export const ARROW_PATH = 'M7 5L19 12L7 19L10.5 12Z'

/** Prefijo de los ids de imagen de las flechas en MapLibre. */
export const ARROW_IMAGE_PREFIX = 'gb-line-arrow'

const ARROW_IMAGE_SEPARATOR = '|'
const DEGREES_PER_RADIAN = 180 / Math.PI

/** Lo que usa {@link drawArrow} de un contexto 2D. */
export type ArrowCanvasContext = Pick<CanvasRenderingContext2D, 'scale' | 'fill' | 'fillStyle'>

/** Un punto en píxeles. */
export interface PixelPoint {
  x: number
  y: number
}

/** Dónde va una flecha: su centro y su giro. */
export interface ArrowPlacement extends PixelPoint {
  /** Giro en grados, en el sentido de las agujas del reloj desde la derecha (la `y` crece hacia abajo). */
  angle: number
}

/**
 * Id de la imagen de una flecha de un color: MapLibre la pide por él y se
 * dibuja la primera vez (ver `maplibreMarkers.ts`).
 *
 * @param color - Color CSS de la flecha.
 */
export function arrowImageId(color: string): string {
  return `${ARROW_IMAGE_PREFIX}${ARROW_IMAGE_SEPARATOR}${color}`
}

/**
 * Lee el color de un id de imagen de flecha.
 *
 * @param id - Id que pide MapLibre.
 * @returns El color, o `null` si el id no es de una flecha.
 */
export function parseArrowImageId(id: string): string | null {
  const prefix = `${ARROW_IMAGE_PREFIX}${ARROW_IMAGE_SEPARATOR}`
  if (!id.startsWith(prefix)) return null
  const color = id.slice(prefix.length)
  return color === '' ? null : color
}

/**
 * Dibuja una flecha en un canvas de `ARROW_BOX * pixelRatio` de lado.
 *
 * @param context - Contexto 2D del canvas.
 * @param color - Color de la flecha.
 * @param pixelRatio - Píxeles físicos por píxel CSS.
 * @param createPath - Cómo crear un `Path2D` (inyectable en los tests).
 */
export function drawArrow(
  context: ArrowCanvasContext,
  color: string,
  pixelRatio: number,
  createPath: (d: string) => Path2D = (d) => new Path2D(d),
): void {
  context.scale(pixelRatio, pixelRatio)
  context.fillStyle = color
  context.fill(createPath(ARROW_PATH))
}

/**
 * SVG de una flecha, para el icono de un marcador de Leaflet.
 *
 * @param color - Color de la flecha.
 * @param size - Lado, en píxeles.
 * @param angle - Giro, en grados.
 */
export function arrowSvg(color: string, size: number, angle: number): string {
  const rotation = `rotate(${round(angle)}deg)`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${round(size)}" height="${round(size)}" ` +
    `viewBox="0 0 ${ARROW_BOX} ${ARROW_BOX}" style="display:block;transform:${rotation}">` +
    `<path d="${ARROW_PATH}" fill="${escapeAttribute(color)}"/></svg>`
  )
}

/**
 * Reparte flechas a lo largo de una línea: una cada `spacing` píxeles,
 * empezando a media separación del principio para que queden centradas en
 * los tramos cortos, cada una girada según el tramo en que cae.
 *
 * @param points - Vértices de la línea, en píxeles de pantalla.
 * @param spacing - Píxeles entre flechas (mayor que cero).
 * @returns Las flechas, en orden.
 */
export function placeAlongLine(points: readonly PixelPoint[], spacing: number): ArrowPlacement[] {
  if (!(spacing > 0)) return []
  const placements: ArrowPlacement[] = []
  let next = spacing / 2
  let travelled = 0
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1]
    const to = points[index]
    if (!from || !to) continue
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    if (length === 0) continue
    const angle = Math.atan2(to.y - from.y, to.x - from.x) * DEGREES_PER_RADIAN
    while (next <= travelled + length) {
      const ratio = (next - travelled) / length
      placements.push({
        x: from.x + (to.x - from.x) * ratio,
        y: from.y + (to.y - from.y) * ratio,
        angle,
      })
      next += spacing
    }
    travelled += length
  }
  return placements
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}
