import type { PixelPoint } from './lineArrow'

/**
 * Troceo de una línea según su progreso (la fracción de su longitud que se
 * ha recorrido), como `line-progress` en MapLibre: Leaflet no tiene
 * degradados a lo largo de un trazado, así que el degradado de una línea se
 * pinta con un trozo de cada color.
 */

/** Un trozo de una línea. */
export interface LinePiece {
  /** Vértices del trozo, en las mismas coordenadas que la línea. */
  points: PixelPoint[]
  /** Progreso en el centro del trozo, de 0 a 1. */
  progress: number
}

/**
 * Parte una línea en `count` trozos de la misma longitud, con los vértices
 * de la línea que caen dentro de cada uno.
 *
 * @param points - Vértices de la línea, en coordenadas planas (p. ej. proyectadas).
 * @param count - Número de trozos (al menos 1).
 * @returns Los trozos en orden, o ninguno si la línea no tiene longitud.
 */
export function splitByProgress(points: readonly PixelPoint[], count: number): LinePiece[] {
  const lengths = segmentLengths(points)
  const total = lengths.reduce((sum, length) => sum + length, 0)
  const pieces = Math.max(1, Math.floor(count))
  if (!(total > 0)) return []
  const result: LinePiece[] = []
  let segment = 0
  let travelled = 0
  let current = [pointAt(points, 0)]
  for (let piece = 1; piece <= pieces; piece++) {
    const end = (total * piece) / pieces
    // Los vértices que caen antes del final del trozo entran enteros.
    while (segment < lengths.length && travelled + (lengths[segment] ?? 0) < end) {
      travelled += lengths[segment] ?? 0
      segment++
      current.push(pointAt(points, segment))
    }
    const boundary =
      piece === pieces
        ? pointAt(points, points.length - 1)
        : pointInSegment(points, segment, (end - travelled) / (lengths[segment] ?? 1))
    current.push(boundary)
    result.push({ points: current, progress: (piece - 0.5) / pieces })
    current = [boundary]
  }
  return result
}

/** El punto de un tramo a una fracción de su longitud. */
function pointInSegment(points: readonly PixelPoint[], segment: number, ratio: number): PixelPoint {
  const from = pointAt(points, segment)
  const to = pointAt(points, segment + 1)
  return { x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio }
}

function segmentLengths(points: readonly PixelPoint[]): number[] {
  return points.slice(1).map((to, index) => {
    const from = pointAt(points, index)
    return Math.hypot(to.x - from.x, to.y - from.y)
  })
}

function pointAt(points: readonly PixelPoint[], index: number): PixelPoint {
  return points[index] ?? points[points.length - 1] ?? { x: 0, y: 0 }
}
