import { parseColor } from './styleExpressions'

/**
 * Cálculo del mapa de calor, el mismo que hace MapLibre en sus shaders: cada
 * punto suma a su alrededor una campana de Gauss que llega a cero (casi) en
 * su radio, y la densidad acumulada, recortada entre 0 y 1, se colorea con
 * una rampa de 256 colores. Leaflet lo usa para pintar en un canvas y verse
 * igual que MapLibre.
 */

/** Coeficiente de la normal estándar (1 / √(2π)), el de MapLibre. */
export const HEATMAP_GAUSS_COEF = 0.3989422804014327
/** Densidad por debajo de la cual un punto ya no aporta nada (la de MapLibre). */
export const HEATMAP_ZERO = 1 / 255 / 16
/** Colores de la rampa: los mismos que muestrea MapLibre. */
export const HEATMAP_PALETTE_SIZE = 256

/** En MapLibre, la campana es `exp(-½ · 3² · d²)`, con `d` la distancia en radios. */
const SPREAD = 3
const CHANNELS = 4
const MAX_CHANNEL = 255

/** Un punto ya proyectado, en píxeles del canvas. */
export interface HeatmapPoint {
  x: number
  y: number
  /** Peso del punto (ya multiplicado por la intensidad). */
  weight: number
}

/**
 * Lo que aporta un punto a la densidad a una distancia.
 *
 * @param distance - Distancia al punto, en píxeles.
 * @param radius - Radio del mapa de calor, en píxeles.
 * @param weight - Peso del punto por la intensidad.
 * @returns La densidad que suma, o 0 fuera de su alcance.
 */
export function heatmapKernel(distance: number, radius: number, weight: number): number {
  if (radius <= 0 || weight <= 0) return 0
  if (distance > heatmapExtent(radius, weight)) return 0
  const d = distance / radius
  return weight * HEATMAP_GAUSS_COEF * Math.exp(-0.5 * SPREAD * SPREAD * d * d)
}

/**
 * Hasta dónde llega un punto: la distancia a la que su aportación baja de
 * {@link HEATMAP_ZERO}. Con más peso llega más lejos, como en MapLibre.
 *
 * @param radius - Radio del mapa de calor, en píxeles.
 * @param weight - Peso del punto por la intensidad.
 * @returns La distancia, en píxeles (0 sin peso).
 */
export function heatmapExtent(radius: number, weight: number): number {
  const ratio = HEATMAP_ZERO / weight / HEATMAP_GAUSS_COEF
  if (radius <= 0 || weight <= 0 || ratio >= 1) return 0
  return (Math.sqrt(-2 * Math.log(ratio)) / SPREAD) * radius
}

/**
 * Suma la densidad de unos puntos en una cuadrícula de píxeles.
 *
 * @param density - Densidad de cada píxel, fila a fila (`width × height`); se modifica.
 * @param width - Ancho de la cuadrícula.
 * @param height - Alto de la cuadrícula.
 * @param points - Puntos, en píxeles de la cuadrícula.
 * @param radius - Radio del mapa de calor, en píxeles.
 */
export function accumulateHeatmap(
  density: Float32Array,
  width: number,
  height: number,
  points: readonly HeatmapPoint[],
  radius: number,
): void {
  // `heatmapKernel` desplegado: con miles de puntos, este bucle es todo el coste.
  const falloff = (0.5 * SPREAD * SPREAD) / (radius * radius)
  for (const point of points) {
    const extent = heatmapExtent(radius, point.weight)
    if (extent <= 0) continue
    const reach = extent * extent
    const peak = point.weight * HEATMAP_GAUSS_COEF
    const left = Math.max(0, Math.floor(point.x - extent))
    const right = Math.min(width - 1, Math.ceil(point.x + extent))
    const top = Math.max(0, Math.floor(point.y - extent))
    const bottom = Math.min(height - 1, Math.ceil(point.y + extent))
    for (let y = top; y <= bottom; y++) {
      // El centro del píxel, como en el shader.
      const dy = y + 0.5 - point.y
      for (let x = left; x <= right; x++) {
        const dx = x + 0.5 - point.x
        const squared = dx * dx + dy * dy
        if (squared > reach) continue
        const index = y * width + x
        density[index] = (density[index] ?? 0) + peak * Math.exp(-falloff * squared)
      }
    }
  }
}

/**
 * La rampa de colores de la densidad, en RGBA. Los canales se mezclan tal
 * cual, sin premultiplicar por la opacidad, como hace la expresión
 * `interpolate` de MapLibre.
 *
 * @param stops - Paradas `[densidad, color]`, ordenadas, con colores ya resueltos.
 * @returns {@link HEATMAP_PALETTE_SIZE} colores seguidos, 4 bytes por color.
 */
export function heatmapPalette(stops: readonly [number, string][]): Uint8ClampedArray {
  const parsed = stops.map(([density, color]) => ({
    density,
    ...(parseColor(color) ?? { r: 0, g: 0, b: 0, a: 0 }),
  }))
  const palette = new Uint8ClampedArray(HEATMAP_PALETTE_SIZE * CHANNELS)
  for (let index = 0; index < HEATMAP_PALETTE_SIZE; index++) {
    const color = colorAt(parsed, index / (HEATMAP_PALETTE_SIZE - 1))
    const offset = index * CHANNELS
    palette[offset] = color.r
    palette[offset + 1] = color.g
    palette[offset + 2] = color.b
    palette[offset + 3] = color.a * MAX_CHANNEL
  }
  return palette
}

interface ColorStop {
  density: number
  r: number
  g: number
  b: number
  a: number
}

/** El color de una densidad: interpolación lineal entre sus dos paradas. */
function colorAt(stops: ColorStop[], density: number): ColorStop {
  const first = stops[0]
  const last = stops[stops.length - 1]
  if (!first || !last) return { density, r: 0, g: 0, b: 0, a: 0 }
  if (density <= first.density) return first
  if (density >= last.density) return last
  const nextIndex = stops.findIndex((stop) => stop.density >= density)
  const next = stops[nextIndex] ?? last
  const previous = stops[nextIndex - 1] ?? first
  const span = next.density - previous.density
  const ratio = span > 0 ? (density - previous.density) / span : 1
  function mix(a: number, b: number): number {
    return a + (b - a) * ratio
  }
  return {
    density,
    r: mix(previous.r, next.r),
    g: mix(previous.g, next.g),
    b: mix(previous.b, next.b),
    a: mix(previous.a, next.a),
  }
}

/**
 * Colorea la densidad con la rampa.
 *
 * @param density - Densidad de cada píxel.
 * @param palette - Rampa de {@link heatmapPalette}.
 * @param pixels - Píxeles RGBA de destino (`ImageData.data`), del mismo tamaño; se modifican.
 */
export function colorizeHeatmap(
  density: Float32Array,
  palette: Uint8ClampedArray,
  pixels: Uint8ClampedArray,
): void {
  const last = HEATMAP_PALETTE_SIZE - 1
  for (let index = 0; index < density.length; index++) {
    const value = Math.min(1, Math.max(0, density[index] ?? 0))
    const from = Math.round(value * last) * CHANNELS
    const to = index * CHANNELS
    pixels[to] = palette[from] ?? 0
    pixels[to + 1] = palette[from + 1] ?? 0
    pixels[to + 2] = palette[from + 2] ?? 0
    pixels[to + 3] = palette[from + 3] ?? 0
  }
}
