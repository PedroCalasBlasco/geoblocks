import type { COGColorScale, RasterRampName } from '@/map/types/layers'
import { defined } from '@/core/utils/defined'

/**
 * Colores de los GeoTIFF de una banda (`COGOptions.colorScale`), comunes a los
 * dos motores: el `pixelValuesToColorFn` de Leaflet
 * (`georaster-layer-for-leaflet`), el `setColorFunction` de MapLibre
 * (`@geomatico/maplibre-cog-protocol`) y la leyenda usan la misma función, así
 * que el mismo GeoTIFF sale con los mismos colores en todas partes.
 */

/** Un color de píxel: rojo, verde, azul y alfa, de 0 a 255. */
export type PixelColor = [number, number, number, number]

type Rgb = [number, number, number]

/**
 * Rampas con nombre. Son hexadecimales fijos y no `var(--gb-*)`: el color se
 * calcula píxel a píxel fuera del DOM, donde no hay variables CSS, y un dato
 * ráster debe pintarse igual en claro y en oscuro (como una foto). `seq` y
 * `div` son los colores del modo claro de `--gb-data-seq-*` y
 * `--gb-data-div-*`, para que casen con las capas vectoriales.
 */
export const RASTER_RAMPS: Record<RasterRampName, readonly string[]> = {
  seq: ['#cde2fb', '#9ec5f4', '#6da7ec', '#3987e5', '#256abf', '#184f95', '#0d366b'],
  div: ['#0e61bb', '#4893f1', '#9dc7fe', '#eeeeee', '#ffaba4', '#e3645f', '#ac3031'],
  precipitacion: ['#e8f4fb', '#a6d8f0', '#5fb3e3', '#2a7fd4', '#2f4fb0', '#5b2c9e', '#8e1a8c'],
  temperatura: ['#313695', '#4575b4', '#74add1', '#e0f3f8', '#fee090', '#f46d43', '#a50026'],
  elevacion: ['#2e7d32', '#8bc34a', '#e6d97a', '#c8a165', '#8d6e63', '#f5f5f5'],
}

const DEFAULT_COLORS: readonly string[] = ['#000000', '#ffffff']
const HEX_COLOR = /^#[0-9a-f]{6}$/i
const OPAQUE = 255
/** Paradas mínimas de una rampa: con una sola no hay nada que interpolar. */
const MIN_STOPS = 2

/** Una escala ya comprobada: una rampa continua o una clase por intervalo. */
type ResolvedScale =
  | { kind: 'ramp'; min: number; max: number; stops: Rgb[] }
  | { kind: 'classes'; breaks: number[]; colors: Rgb[] }

/**
 * Resuelve una escala de color una sola vez y devuelve la función que colorea
 * cada píxel: una rampa continua entre `min` y `max` o, con `breaks`, una clase
 * de color fijo por intervalo (`[umbral, siguiente umbral)`).
 *
 * @param scale - La escala de la capa.
 * @returns El color de cada valor.
 * @throws Si un color no es `#rrggbb`, si el nombre de la rampa no existe, si
 * `min` no es menor que `max`, si los umbrales no van de menor a mayor o si la
 * lista de colores de unas clases no tiene un color más que umbrales.
 */
export function createColorScale(scale: COGColorScale): (value: number) => PixelColor {
  const resolved = resolveScale(scale)
  if (resolved.kind === 'ramp') {
    const { min, max, stops } = resolved
    return (value) => interpolate(stops, (value - min) / (max - min))
  }
  const { breaks, colors } = resolved
  return (value) => {
    const index = breaks.findIndex((threshold) => value < threshold)
    const [r, g, b] = defined(colors[index === -1 ? breaks.length : index], 'color de la clase')
    return [r, g, b, OPAQUE]
  }
}

/**
 * El color de un valor en una escala. Para muchos píxeles, mejor
 * {@link createColorScale}, que resuelve la escala una sola vez.
 *
 * @param value - Valor del píxel.
 * @param scale - La escala de la capa.
 * @returns `[r, g, b, a]`, de 0 a 255.
 */
export function interpolateColorScale(value: number, scale: COGColorScale): PixelColor {
  return createColorScale(scale)(value)
}

/**
 * Los colores de las clases de una escala con `breaks`, de la primera a la
 * última, en `#rrggbb`.
 *
 * @param scale - Una escala con `breaks`.
 * @returns Un color por clase (uno más que umbrales), o `[]` si no tiene `breaks`.
 */
export function colorScaleClasses(scale: COGColorScale): string[] {
  const resolved = resolveScale(scale)
  return resolved.kind === 'classes' ? resolved.colors.map(rgbToHex) : []
}

function resolveScale(scale: COGColorScale): ResolvedScale {
  if (!(scale.min < scale.max)) {
    throw new Error(`colorScale.min (${scale.min}) tiene que ser menor que max (${scale.max}).`)
  }
  const stops = rampStops(scale.colors)
  const breaks = scale.breaks
  if (!breaks) return { kind: 'ramp', min: scale.min, max: scale.max, stops }
  const isAscending = breaks.every(
    (threshold, index) =>
      Number.isFinite(threshold) && (index === 0 || threshold > (breaks[index - 1] ?? -Infinity)),
  )
  if (breaks.length === 0 || !isAscending) {
    throw new Error(
      `colorScale.breaks tiene que ser una lista de números de menor a mayor, y es ${JSON.stringify(breaks)}.`,
    )
  }
  return { kind: 'classes', breaks, colors: classColorsOf(stops, breaks.length + 1, scale.colors) }
}

/** `#rrggbb` de un color de píxel. */
export function rgbToHex([r, g, b]: Rgb | PixelColor): string {
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

function rampStops(colors: COGColorScale['colors']): Rgb[] {
  if (typeof colors === 'string') {
    const ramp = RASTER_RAMPS[colors]
    if (!ramp) {
      const names = Object.keys(RASTER_RAMPS).join(', ')
      throw new Error(`colorScale.colors: no hay una rampa '${colors}'. Las que hay: ${names}.`)
    }
    return ramp.map(hexToRgb)
  }
  return (colors && colors.length >= MIN_STOPS ? colors : DEFAULT_COLORS).map(hexToRgb)
}

/**
 * Con tantos colores como clases, uno por clase tal cual; si no (una rampa con
 * nombre u otra cantidad), muestras de la rampa repartidas de la primera a la
 * última clase.
 */
function classColorsOf(stops: Rgb[], count: number, colors: COGColorScale['colors']): Rgb[] {
  if (Array.isArray(colors) && colors.length === count) return stops
  if (Array.isArray(colors) && colors.length >= MIN_STOPS) {
    throw new Error(
      `colorScale: con ${count - 1} umbrales hacen falta ${count} colores (o una rampa con nombre), y hay ${colors.length}.`,
    )
  }
  return Array.from({ length: count }, (_, index) => {
    const [r, g, b] = interpolate(stops, count === 1 ? 0 : index / (count - 1))
    return [r, g, b]
  })
}

function interpolate(stops: Rgb[], position: number): PixelColor {
  const t = Math.min(1, Math.max(0, position))
  const segment = t * (stops.length - 1)
  const index = Math.min(stops.length - 2, Math.floor(segment))
  const localT = segment - index
  const [r1, g1, b1] = defined(stops[index], 'color de la escala')
  const [r2, g2, b2] = defined(stops[index + 1], 'color de la escala')
  return [
    Math.round(r1 + (r2 - r1) * localT),
    Math.round(g1 + (g2 - g1) * localT),
    Math.round(b1 + (b2 - b1) * localT),
    OPAQUE,
  ]
}

/** Rojo, verde y azul (de 0 a 255) de un color `#rrggbb`. */
export function hexToRgb(hex: string): [number, number, number] {
  if (!HEX_COLOR.test(hex)) {
    throw new Error(`colorScale.colors: '${hex}' no es un color #rrggbb.`)
  }
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
}
