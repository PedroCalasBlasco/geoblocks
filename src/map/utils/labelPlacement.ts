import type { LabelPosition } from '@/map/types/style'

/**
 * Colocación de las etiquetas en Leaflet, en píxeles: dónde va la de una
 * línea o un polígono, qué caja ocupa cada una y cuáles se ocultan porque
 * chocan. Es lo que MapLibre hace por su cuenta, con los mismos criterios.
 */

/** Un punto en píxeles (proyectado). */
export type PixelPoint = [x: number, y: number]

/** Una caja en píxeles. */
export interface LabelBox {
  x: number
  y: number
  width: number
  height: number
}

/** Dónde va la etiqueta de una línea: su centro y el giro del texto, en grados. */
export interface LineLabelAnchor {
  point: PixelPoint
  /** Giro, entre -90 y 90: el texto nunca queda boca abajo. */
  angle: number
}

/** Una etiqueta candidata: su caja y si se pinta aunque choque. */
export interface LabelCandidate {
  box: LabelBox
  allowOverlap: boolean
}

/** Píxeles libres alrededor de cada etiqueta (`text-padding` de MapLibre). */
export const LABEL_PADDING = 2

/** Alto de una línea de texto respecto al tamaño de letra. */
export const LABEL_LINE_HEIGHT = 1.2

/** Iteraciones máximas del polo de inaccesibilidad: de sobra para un píxel. */
const MAX_POLE_CELLS = 10_000

/**
 * El centro de una línea medido a lo largo de ella, y la dirección del tramo
 * en que cae: lo mismo que `symbol-placement: line-center` en MapLibre.
 *
 * @param points - Vértices de la línea, en píxeles.
 * @returns El centro y el giro, o `null` si la línea no tiene longitud.
 */
export function lineLabelAnchor(points: PixelPoint[]): LineLabelAnchor | null {
  const lengths = points.slice(1).map((point, index) => distance(points[index] ?? point, point))
  const total = lengths.reduce((sum, length) => sum + length, 0)
  if (total === 0) return null
  let remaining = total / 2
  for (const [index, length] of lengths.entries()) {
    const start = points[index]
    const end = points[index + 1]
    if (!start || !end) break
    if (remaining <= length && length > 0) {
      const ratio = remaining / length
      const point: PixelPoint = [
        start[0] + (end[0] - start[0]) * ratio,
        start[1] + (end[1] - start[1]) * ratio,
      ]
      return { point, angle: uprightAngle(end[0] - start[0], end[1] - start[1]) }
    }
    remaining -= length
  }
  return null
}

/** El giro de un tramo, llevado a [-90, 90] para que el texto se lea de izquierda a derecha. */
function uprightAngle(dx: number, dy: number): number {
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI
  if (angle > 90) return angle - 180
  if (angle < -90) return angle + 180
  return angle
}

function distance(a: PixelPoint, b: PixelPoint): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1])
}

/**
 * Polo de inaccesibilidad de un polígono: el punto interior más alejado de su
 * borde, donde MapLibre pone la etiqueta. Búsqueda por cuadrículas que se
 * subdividen solo donde todavía puede haber un punto mejor.
 *
 * @param rings - Anillo exterior y huecos, en píxeles.
 * @param precision - Tolerancia, en las mismas unidades.
 * @returns El polo, o `null` si el polígono no tiene área.
 */
export function poleOfInaccessibility(rings: PixelPoint[][], precision = 1): PixelPoint | null {
  const queue = initialCells(rings)
  if (queue.length === 0) return null
  let best = centroidCell(rings)
  for (let count = 0; queue.length > 0 && count < MAX_POLE_CELLS; count++) {
    queue.sort((a, b) => a.max - b.max)
    const cell = queue.pop()
    if (!cell) break
    if (cell.distance > best.distance) best = cell
    if (cell.max - best.distance <= precision) continue
    const half = cell.half / 2
    for (const [dx, dy] of CHILD_OFFSETS) {
      queue.push(poleCell(cell.x + dx * half, cell.y + dy * half, half, rings))
    }
  }
  return [best.x, best.y]
}

/** Cuadrícula inicial: celdas cuadradas del lado menor de la caja del polígono. Vacía si no tiene área. */
function initialCells(rings: PixelPoint[][]): PoleCell[] {
  const outer = rings[0] ?? []
  if (outer.length < 3) return []
  const xs = outer.map(([x]) => x)
  const ys = outer.map(([, y]) => y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const width = Math.max(...xs) - minX
  const height = Math.max(...ys) - minY
  const cellSize = Math.min(width, height)
  if (cellSize === 0) return []
  const cells: PoleCell[] = []
  for (let x = minX; x < minX + width; x += cellSize) {
    for (let y = minY; y < minY + height; y += cellSize) {
      cells.push(poleCell(x + cellSize / 2, y + cellSize / 2, cellSize / 2, rings))
    }
  }
  return cells
}

const CHILD_OFFSETS: PixelPoint[] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
]

/** Una celda de la búsqueda: su centro, su distancia al borde y la mayor que puede haber dentro. */
interface PoleCell {
  x: number
  y: number
  half: number
  distance: number
  max: number
}

function poleCell(x: number, y: number, half: number, rings: PixelPoint[][]): PoleCell {
  const distance = signedDistance([x, y], rings)
  return { x, y, half, distance, max: distance + half * Math.SQRT2 }
}

/** El centroide como primera candidata (en polígonos regulares ya es el polo). */
function centroidCell(rings: PixelPoint[][]): PoleCell {
  const outer = rings[0] ?? []
  let area = 0
  let x = 0
  let y = 0
  for (const [index, a] of outer.entries()) {
    const b = outer[(index + 1) % outer.length] ?? a
    const cross = a[0] * b[1] - b[0] * a[1]
    x += (a[0] + b[0]) * cross
    y += (a[1] + b[1]) * cross
    area += cross * 3
  }
  const first = outer[0] ?? [0, 0]
  const center: PixelPoint = area === 0 ? first : [x / area, y / area]
  return poleCell(center[0], center[1], 0, rings)
}

/** Distancia de un punto al borde del polígono: positiva dentro y negativa fuera. */
function signedDistance(point: PixelPoint, rings: PixelPoint[][]): number {
  let isInside = false
  let minSquared = Infinity
  for (const ring of rings) {
    for (const [index, a] of ring.entries()) {
      const b = ring[(index + 1) % ring.length] ?? a
      const crosses = a[1] > point[1] !== b[1] > point[1]
      if (crosses && point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0]) {
        isInside = !isInside
      }
      minSquared = Math.min(minSquared, segmentDistanceSquared(point, a, b))
    }
  }
  const distance = Math.sqrt(minSquared)
  return isInside ? distance : -distance
}

function segmentDistanceSquared(point: PixelPoint, a: PixelPoint, b: PixelPoint): number {
  let [x, y] = a
  const dx = b[0] - x
  const dy = b[1] - y
  if (dx !== 0 || dy !== 0) {
    const t = ((point[0] - x) * dx + (point[1] - y) * dy) / (dx * dx + dy * dy)
    if (t > 1) [x, y] = b
    else if (t > 0) [x, y] = [x + dx * t, y + dy * t]
  }
  return (point[0] - x) ** 2 + (point[1] - y) ** 2
}

/**
 * La caja de la etiqueta de un punto: junto a él en `position`, a `offset`
 * píxeles (como `text-anchor` y `text-radial-offset` en MapLibre).
 *
 * @param point - El punto, en píxeles.
 * @param size - Ancho y alto del texto.
 * @param position - Dónde va la etiqueta.
 * @param offset - Separación con el punto.
 */
export function pointLabelBox(
  point: PixelPoint,
  size: { width: number; height: number },
  position: LabelPosition,
  offset: number,
): LabelBox {
  const [x, y] = point
  const { width, height } = size
  const corner: Record<LabelPosition, PixelPoint> = {
    center: [x - width / 2, y - height / 2],
    top: [x - width / 2, y - offset - height],
    bottom: [x - width / 2, y + offset],
    left: [x - offset - width, y - height / 2],
    right: [x + offset, y - height / 2],
  }
  const [left, top] = corner[position]
  return { x: left, y: top, width, height }
}

/**
 * La caja que ocupa un texto centrado en un punto y girado: la que lo
 * envuelve sin girar, como la que usa MapLibre para las colisiones.
 *
 * @param point - Centro del texto.
 * @param size - Ancho y alto del texto.
 * @param angle - Giro, en grados.
 */
export function rotatedLabelBox(
  point: PixelPoint,
  size: { width: number; height: number },
  angle: number,
): LabelBox {
  const radians = (angle * Math.PI) / 180
  const cos = Math.abs(Math.cos(radians))
  const sin = Math.abs(Math.sin(radians))
  const width = size.width * cos + size.height * sin
  const height = size.width * sin + size.height * cos
  return { x: point[0] - width / 2, y: point[1] - height / 2, width, height }
}

/**
 * Decide qué etiquetas se pintan, en orden: cada una se pinta si no choca con
 * las ya colocadas (con `LABEL_PADDING` alrededor). Las de `allowOverlap` se
 * pintan siempre y no apartan a las demás (`text-allow-overlap` y
 * `text-ignore-placement` en MapLibre).
 *
 * @param candidates - Las etiquetas, por prioridad.
 * @returns Si se pinta cada una, en el mismo orden.
 */
export function placeLabels(candidates: LabelCandidate[]): boolean[] {
  const placed: LabelBox[] = []
  return candidates.map(({ box, allowOverlap }) => {
    if (allowOverlap) return true
    const padded = pad(box, LABEL_PADDING)
    if (placed.some((other) => overlaps(padded, other))) return false
    placed.push(padded)
    return true
  })
}

function pad(box: LabelBox, padding: number): LabelBox {
  return {
    x: box.x - padding,
    y: box.y - padding,
    width: box.width + padding * 2,
    height: box.height + padding * 2,
  }
}

function overlaps(a: LabelBox, b: LabelBox): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}
