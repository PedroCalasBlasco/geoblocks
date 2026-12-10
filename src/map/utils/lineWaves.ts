import { defined } from '@/core/utils/defined'

/**
 * Cuentas del oleaje de las líneas (`LineStyle.waves`), comunes a los dos
 * motores: `count` ondas separadas `spacing` píxeles que salen del borde de
 * la línea, se alejan y se desvanecen. En cada vuelta (`cyclePhase`) cada onda
 * ocupa el sitio de la siguiente, así que el ciclo empalma sin saltos.
 */

/** Opacidad de la onda al salir de la línea (con la de la línea); en la última, casi 0. */
export const WAVE_MAX_OPACITY = 0.8
/**
 * Inglete máximo al desplazar una esquina, en múltiplos de la distancia: más
 * allá se corta en bisel (como `line-miter-limit`, 2 por defecto en MapLibre).
 */
export const WAVE_MITER_LIMIT = 2

/** Una onda en una fase: dónde está y cuánto se ve. */
export interface WaveRing {
  /** Píxeles desde el borde de la línea. */
  distance: number
  /** Factor de la opacidad de la línea. */
  fade: number
}

/** Un punto en píxeles de pantalla (y hacia abajo). */
export interface WavePoint {
  x: number
  y: number
}

/**
 * Las ondas en una fase: la `k` está a `(k + fase) · spacing` píxeles del
 * borde y se desvanece de forma lineal hasta la última.
 *
 * @param phase - Fase del ciclo (`cycleFramePhase`).
 * @param count - Ondas a la vez.
 * @param spacing - Píxeles entre ondas.
 * @returns Una entrada por onda, de la más cercana a la más lejana.
 */
export function waveRings(phase: number, count: number, spacing: number): WaveRing[] {
  return Array.from({ length: count }, (_, index) => {
    const position = index + phase
    return { distance: position * spacing, fade: WAVE_MAX_OPACITY * (1 - position / count) }
  })
}

/**
 * Una línea desplazada `distance` píxeles a su derecha (según el sentido en
 * que está dibujada; con distancia negativa, a la izquierda), como
 * `line-offset` de MapLibre: cada tramo se mueve en paralelo y las esquinas
 * se unen en inglete, o en bisel si el inglete pasa de {@link WAVE_MITER_LIMIT}.
 *
 * @param points - Vértices en píxeles de pantalla (y hacia abajo).
 * @param distance - Píxeles a la derecha.
 * @returns Los vértices de la línea desplazada.
 */
export function offsetPolyline(points: readonly WavePoint[], distance: number): WavePoint[] {
  const path = withoutRepeats(points)
  const normals = path
    .slice(1)
    .map((point, index) => rightNormal(defined(path[index], 'vértice de la línea'), point))
  if (normals.length === 0) return path.map((point) => ({ ...point }))
  return path.flatMap((point, index) => {
    const before = normals[index - 1]
    const after = normals[index]
    if (!before || !after) {
      const normal = defined(before ?? after, 'normal del tramo')
      return [shift(point, normal, distance)]
    }
    return joinCorner(point, before, after, distance)
  })
}

/** La esquina entre dos tramos: un punto en inglete, o dos en bisel si queda muy larga. */
function joinCorner(
  point: WavePoint,
  before: WavePoint,
  after: WavePoint,
  distance: number,
): WavePoint[] {
  const sum = { x: before.x + after.x, y: before.y + after.y }
  const length = Math.hypot(sum.x, sum.y)
  // Tramos opuestos (la línea vuelve sobre sí misma): no hay inglete.
  if (length < 1e-9) return [shift(point, before, distance), shift(point, after, distance)]
  const miter = { x: sum.x / length, y: sum.y / length }
  // Lo que hay que alargar el inglete para que los dos tramos queden a `distance`.
  const scale = 1 / (miter.x * before.x + miter.y * before.y)
  if (scale > WAVE_MITER_LIMIT) {
    return [shift(point, before, distance), shift(point, after, distance)]
  }
  return [shift(point, miter, distance * scale)]
}

/** La normal unitaria a la derecha de un tramo, en pantalla (y hacia abajo). */
function rightNormal(from: WavePoint, to: WavePoint): WavePoint {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  return { x: -dy / length, y: dx / length }
}

function shift(point: WavePoint, normal: WavePoint, distance: number): WavePoint {
  return { x: point.x + normal.x * distance, y: point.y + normal.y * distance }
}

/** Sin vértices repetidos seguidos: un tramo sin largo no tiene normal. */
function withoutRepeats(points: readonly WavePoint[]): WavePoint[] {
  return points.filter((point, index) => {
    const previous = points[index - 1]
    return !previous || previous.x !== point.x || previous.y !== point.y
  })
}
