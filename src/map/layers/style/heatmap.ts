import type { HeatmapColorStop, LayerStyle, StyleValue } from '@/map/types/style'
import { isStyleZoom, parseColor, sortStops } from '@/map/utils/styleExpressions'

/**
 * Resolución común de `LayerStyle.heatmap`: valores por defecto, colores
 * resueltos para el tema y las comprobaciones que hacen falta para que los
 * dos motores pinten lo mismo.
 */

/** Valores por defecto del mapa de calor, los mismos en los dos motores. */
export const HEATMAP_DEFAULTS = { radius: 20, weight: 1, intensity: 1, opacity: 0.8 } as const

/**
 * Rampa por defecto: la secuencial del tema, que empieza transparente (ver
 * {@link resolveHeatmap}). En oscuro la rampa se invierte, así que lo denso
 * es lo más claro.
 */
export const DEFAULT_HEATMAP_COLORS: HeatmapColorStop[] = [
  [0.15, 'var(--gb-data-seq-200, #9ec5f4)'],
  [0.35, 'var(--gb-data-seq-300, #6da7ec)'],
  [0.55, 'var(--gb-data-seq-400, #3987e5)'],
  [0.75, 'var(--gb-data-seq-500, #256abf)'],
  [1, 'var(--gb-data-seq-700, #0d366b)'],
]

/** Sin color (el inicio de la rampa si su primer color no se puede leer). */
const TRANSPARENT = 'rgba(0, 0, 0, 0)'
/** Paradas mínimas de la rampa: con una sola no hay nada que interpolar. */
const MIN_COLOR_STOPS = 2

/** El mapa de calor de una capa, con todo resuelto. */
export interface ResolvedHeatmap {
  radius: StyleValue<number>
  weight: StyleValue<number>
  intensity: StyleValue<number>
  opacity: StyleValue<number>
  /** Paradas `[densidad, color]` ordenadas, con los colores resueltos. */
  colors: HeatmapColorStop[]
  /** Zoom desde el que se pintan los elementos, o `null` si siempre es mapa de calor. */
  maxZoom: number | null
}

/**
 * Resuelve el mapa de calor de una capa.
 *
 * @param style - Estilo de la capa.
 * @param resolveColor - Cómo convertir los colores CSS para el tema del mapa.
 * @returns El mapa de calor, o `null` si la capa no lo tiene.
 * @throws Si se combina con `cluster`, si el radio, la intensidad o la opacidad
 * dependen de los datos (MapLibre solo los admite por zoom) o si la rampa no
 * tiene al menos dos paradas entre 0 y 1.
 */
export function resolveHeatmap(
  style: LayerStyle,
  resolveColor: (color: string) => string,
): ResolvedHeatmap | null {
  if (!style.heatmap) return null
  if (style.cluster) {
    throw new Error('Una capa no puede tener a la vez grupos de puntos y mapa de calor.')
  }
  const heatmap = style.heatmap === true ? {} : style.heatmap
  const radius = heatmap.radius ?? HEATMAP_DEFAULTS.radius
  const intensity = heatmap.intensity ?? HEATMAP_DEFAULTS.intensity
  const opacity = heatmap.opacity ?? HEATMAP_DEFAULTS.opacity
  for (const value of [radius, intensity, opacity]) assertZoomOnly(value)
  return {
    radius,
    weight: heatmap.weight ?? HEATMAP_DEFAULTS.weight,
    intensity,
    opacity,
    colors: heatmap.colors
      ? resolveColors(heatmap.colors, resolveColor)
      : withTransparentStart(resolveColors(DEFAULT_HEATMAP_COLORS, resolveColor)),
    maxZoom: heatmap.maxZoom ?? null,
  }
}

/**
 * La rampa por defecto empieza en su primer color con opacidad 0. Desde un
 * negro transparente, el borde de cada mancha se vería gris: los motores
 * mezclan los colores sin premultiplicar.
 */
function withTransparentStart(colors: HeatmapColorStop[]): HeatmapColorStop[] {
  const first = colors[0]?.[1] ?? ''
  const rgba = parseColor(first)
  const start = rgba ? `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, 0)` : TRANSPARENT
  return [[0, start], ...colors]
}

function assertZoomOnly(value: StyleValue<number>): void {
  if (typeof value === 'object' && !isStyleZoom(value)) {
    throw new Error(
      'El radio, la intensidad y la opacidad del mapa de calor solo pueden depender del zoom.',
    )
  }
}

function resolveColors(
  colors: HeatmapColorStop[],
  resolveColor: (color: string) => string,
): HeatmapColorStop[] {
  if (colors.length < MIN_COLOR_STOPS) {
    throw new Error('La rampa del mapa de calor necesita al menos dos paradas.')
  }
  if (colors.some(([density]) => !(density >= 0 && density <= 1))) {
    throw new Error('Las densidades de la rampa del mapa de calor van de 0 a 1.')
  }
  return sortStops(colors).map(([density, color]) => [density, resolveColor(color)])
}
