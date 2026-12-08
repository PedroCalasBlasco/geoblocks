import type { LayerStyle, RasterResampling } from '@/map/types/style'

/**
 * Resolución común de `LayerStyle.raster`: valores por defecto, comprobaciones
 * y su traducción a cada motor. MapLibre los pinta con sus propiedades
 * `raster-*`; Leaflet, con un filtro SVG cuya matriz reproduce paso a paso el
 * shader ráster de MapLibre (`raster.fragment.glsl`), así que los dos motores
 * dan el mismo color.
 */

/** Los ajustes de una capa ráster, con todo resuelto en los términos de MapLibre. */
export interface ResolvedRaster {
  /** Valor al que se lleva el negro, de 0 a 1 (`raster-brightness-min`). */
  brightnessMin: number
  /** Valor al que se lleva el blanco, de 0 a 1 (`raster-brightness-max`). */
  brightnessMax: number
  contrast: number
  saturation: number
  hueRotate: number
  resampling: RasterResampling
}

/** Las propiedades `raster-*` de MapLibre que salen de {@link ResolvedRaster}. */
export interface MaplibreRasterPaint {
  'raster-brightness-min': number
  'raster-brightness-max': number
  'raster-contrast': number
  'raster-saturation': number
  'raster-hue-rotate': number
  'raster-resampling': RasterResampling
}

/** Sin ajustes: la imagen tal cual. */
export const NEUTRAL_RASTER: ResolvedRaster = {
  brightnessMin: 0,
  brightnessMax: 1,
  contrast: 0,
  saturation: 0,
  hueRotate: 0,
  resampling: 'linear',
}

const RESAMPLINGS: readonly RasterResampling[] = ['linear', 'nearest']
/** Límite de brillo, contraste y saturación (en valor absoluto). */
const ADJUSTMENT_LIMIT = 1
const DEGREES_TO_RADIANS = Math.PI / 180
/** Gris medio, el punto fijo del contraste. */
const MID_GREY = 0.5
const CHANNELS = 3
/**
 * Contraste máximo en la matriz. Con 1, el factor de MapLibre es infinito (un
 * umbral puro), que una matriz SVG no admite: con 0.999 (factor 1000) el
 * resultado ya es el mismo en 8 bits.
 */
const MAX_MATRIX_CONTRAST = 0.999

/**
 * Resuelve los ajustes ráster de una capa.
 *
 * @param style - Estilo de la capa (sin él, sin ajustes).
 * @returns Los ajustes, con los valores por defecto donde falten.
 * @throws Si el brillo, el contraste o la saturación no están entre -1 y 1, si
 * el giro del tono no es un número o si el remuestreo no es uno de los válidos.
 */
export function resolveRasterStyle(style: LayerStyle | undefined): ResolvedRaster {
  const raster = style?.raster
  if (!raster) return NEUTRAL_RASTER
  const brightness = adjustment(raster.brightness, 'brightness')
  const resampling = raster.resampling ?? NEUTRAL_RASTER.resampling
  if (!RESAMPLINGS.includes(resampling)) {
    throw new Error(
      `raster.resampling tiene que ser 'linear' o 'nearest', y es ${JSON.stringify(resampling)}.`,
    )
  }
  const hueRotate = raster.hueRotate ?? 0
  if (!Number.isFinite(hueRotate)) {
    throw new Error(
      `raster.hueRotate tiene que ser un número de grados, y es ${String(hueRotate)}.`,
    )
  }
  return {
    // El brillo positivo sube el negro y el negativo baja el blanco.
    brightnessMin: Math.max(0, brightness),
    brightnessMax: 1 + Math.min(0, brightness),
    contrast: adjustment(raster.contrast, 'contrast'),
    saturation: adjustment(raster.saturation, 'saturation'),
    hueRotate,
    resampling,
  }
}

function adjustment(value: number | undefined, name: string): number {
  const resolved = value ?? 0
  if (!Number.isFinite(resolved) || Math.abs(resolved) > ADJUSTMENT_LIMIT) {
    throw new Error(`raster.${name} tiene que estar entre -1 y 1, y es ${String(resolved)}.`)
  }
  return resolved
}

/** Si los ajustes cambian el color (el remuestreo no cuenta: no es un color). */
export function changesRasterColor(raster: ResolvedRaster): boolean {
  return (
    raster.brightnessMin !== NEUTRAL_RASTER.brightnessMin ||
    raster.brightnessMax !== NEUTRAL_RASTER.brightnessMax ||
    raster.contrast !== 0 ||
    raster.saturation !== 0 ||
    raster.hueRotate !== 0
  )
}

/**
 * Las propiedades de pintado de una capa `raster` de MapLibre.
 *
 * @param raster - Los ajustes resueltos.
 * @returns Las propiedades `raster-*`, sin la opacidad.
 */
export function maplibreRasterPaint(raster: ResolvedRaster): MaplibreRasterPaint {
  return {
    'raster-brightness-min': raster.brightnessMin,
    'raster-brightness-max': raster.brightnessMax,
    'raster-contrast': raster.contrast,
    'raster-saturation': raster.saturation,
    'raster-hue-rotate': raster.hueRotate,
    'raster-resampling': raster.resampling,
  }
}

/**
 * La matriz de un `<feColorMatrix type="matrix">` que da el mismo color que el
 * shader ráster de MapLibre. Cada paso del shader (giro del tono, saturación,
 * contraste y brillo) es lineal en el color, así que juntos son una sola
 * matriz; y, como en el shader, solo se recorta a 0..1 al final.
 *
 * @param raster - Los ajustes resueltos.
 * @returns Los 20 valores de la matriz, por filas (R, G, B y A).
 */
export function rasterColorMatrix(raster: ResolvedRaster): number[] {
  const spin = spinMatrix(raster.hueRotate)
  const saturation = saturationFactor(raster.saturation)
  const contrast = contrastFactor(Math.min(raster.contrast, MAX_MATRIX_CONTRAST))
  const range = raster.brightnessMax - raster.brightnessMin
  const offset = raster.brightnessMin + range * MID_GREY * (1 - contrast)
  const rows = spin.map((row) => [
    // La saturación mezcla con la media del color original (antes del giro), como el shader.
    ...row.map((weight) => range * contrast * ((1 - saturation) * weight + saturation / CHANNELS)),
    0,
    offset,
  ])
  return [...rows.flat(), 0, 0, 0, 1, 0]
}

/** Matriz del giro del tono (`spinWeights` de MapLibre, rotada en cada fila). */
function spinMatrix(degrees: number): number[][] {
  const angle = degrees * DEGREES_TO_RADIANS
  const sin = Math.sin(angle)
  const cos = Math.cos(angle)
  const x = (2 * cos + 1) / 3
  const y = (-Math.sqrt(3) * sin - cos + 1) / 3
  const z = (Math.sqrt(3) * sin - cos + 1) / 3
  return [
    [x, y, z],
    [z, x, y],
    [y, z, x],
  ]
}

/** `contrastFactor` de MapLibre. */
function contrastFactor(contrast: number): number {
  return contrast > 0 ? 1 / (1 - contrast) : 1 + contrast
}

/** `saturationFactor` de MapLibre (el 1.001 evita dividir entre 0 en la saturación 1). */
function saturationFactor(saturation: number): number {
  return saturation > 0 ? 1 - 1 / (1.001 - saturation) : -saturation
}

/** Valor máximo de un canal de color de 8 bits. */
const CHANNEL_MAX = 255
const MATRIX_ROW = 5

/**
 * Un color con los ajustes aplicados, el mismo que pintan los dos motores: para
 * que la leyenda de una capa ráster enseñe los colores que se ven en el mapa.
 *
 * @param color - Rojo, verde y azul, de 0 a 255.
 * @param raster - Los ajustes resueltos.
 * @returns El color ajustado, de 0 a 255 y redondeado.
 */
export function adjustRasterColor(
  color: readonly [number, number, number],
  raster: ResolvedRaster,
): [number, number, number] {
  if (!changesRasterColor(raster)) return [color[0], color[1], color[2]]
  const matrix = rasterColorMatrix(raster)
  const rgb = color.map((channel) => channel / CHANNEL_MAX)
  return [
    matrixChannel(matrix, 0, rgb),
    matrixChannel(matrix, 1, rgb),
    matrixChannel(matrix, 2, rgb),
  ]
}

/** Un canal (`row`: 0 rojo, 1 verde, 2 azul) del color por la matriz, recortado y en 8 bits. */
function matrixChannel(matrix: number[], row: number, rgb: number[]): number {
  const [mr = 0, mg = 0, mb = 0, , offset = 0] = matrix.slice(row * MATRIX_ROW)
  const [r = 0, g = 0, b = 0] = rgb
  const value = mr * r + mg * g + mb * b + offset
  return Math.round(Math.min(1, Math.max(0, value)) * CHANNEL_MAX)
}
