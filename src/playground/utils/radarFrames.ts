import type { ImageFrame } from '@/map/types/layers'
import type { LegendItem } from '@/map/types/legend'
import { formatNumber, formatUnit } from '@/core/utils/format'
import { encodePng } from './pngEncode'

/**
 * Radar sintético para las capas `'frames'` del playground (sin red): una
 * línea de tormentas que cruza el valle del Ebro de noroeste a sureste en una
 * hora, con un núcleo que se intensifica y se deshace. Cada fotograma es un
 * PNG generado aquí, con la escala de colores habitual de los radares de
 * precipitación (colores fijos: un dato ráster se ve igual en claro y en oscuro).
 */

/** Extensión de las imágenes: el valle del Ebro con margen alrededor de Zaragoza. */
export const RADAR_BBOX: [number, number, number, number] = [-3, 40.5, 1.5, 43]
/** Tamaño de cada imagen, en píxeles. */
const WIDTH = 120
const HEIGHT = 80
/** Fotogramas y minutos entre uno y el siguiente. */
const FRAME_COUNT = 12
const FRAME_MINUTES = 10
/** Instante del primer fotograma. */
const START = Date.UTC(2026, 11, 8, 15, 0)
/** Escala de colores por intensidad (mm/h): verde, amarillo, naranja, rojo y magenta. */
const RAIN_COLORS: [number, [number, number, number]][] = [
  [0.5, [120, 200, 255]],
  [2, [40, 160, 70]],
  [8, [250, 220, 40]],
  [20, [245, 130, 30]],
  [40, [220, 40, 40]],
  [70, [190, 40, 200]],
]
/** Por debajo de esto no llueve: el píxel queda transparente. */
const MIN_RAIN = 0.5
const RAIN_ALPHA = 200
/** Tamaño del cuadrado de color de cada clase de la leyenda, en píxeles. */
const LEGEND_SWATCH_SIZE = 14
const CHANNEL_MAX = 255
/** Núcleos de la tormenta: posición inicial (0 a 1 de la imagen), radio (fracción del ancho) y lluvia máxima. */
const CELLS = [
  { x: 0.1, y: 0.2, radius: 0.08, rain: 45 },
  { x: 0.18, y: 0.32, radius: 0.06, rain: 25 },
  { x: 0.02, y: 0.38, radius: 0.1, rain: 12 },
]
/** Desplazamiento de la tormenta en toda la secuencia, en fracciones de la imagen. */
const DRIFT = { x: 0.7, y: 0.4 }

/**
 * Los fotogramas del radar sintético.
 *
 * @returns 12 fotogramas de imagen cada 10 minutos, en orden.
 */
export function createRadarFrames(): ImageFrame[] {
  return Array.from({ length: FRAME_COUNT }, (_, index) => ({
    time: new Date(START + index * FRAME_MINUTES * 60_000).toISOString(),
    image: encodePng(WIDTH, HEIGHT, radarPixels(index / (FRAME_COUNT - 1))),
    bbox: RADAR_BBOX,
  }))
}

/**
 * La leyenda del radar: una fila por clase de `RAIN_COLORS`, con el mismo
 * color y transparencia que los píxeles. Va en `options.legend`, porque unas
 * imágenes no dicen qué significa cada color.
 *
 * @returns Una fila por clase, de menos a más lluvia.
 */
export function createRadarLegend(): LegendItem[] {
  const opacity = RAIN_ALPHA / CHANNEL_MAX
  return RAIN_COLORS.map(([threshold, rgb], index) => {
    const color = `#${rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
    return {
      id: `rain-${index}`,
      label: rainClassLabel(threshold, RAIN_COLORS[index + 1]?.[0]),
      type: 'symbol',
      color,
      opacity,
      symbol: { type: 'square', color, size: LEGEND_SWATCH_SIZE, opacity },
    }
  })
}

/** «0,5–2 mm/h», o «≥ 70 mm/h» en la última clase. */
function rainClassLabel(from: number, to: number | undefined): string {
  if (to === undefined) return `≥ ${formatUnit(from, 'mm/h')}`
  return `${formatNumber(from)}–${formatUnit(to, 'mm/h')}`
}

/** Los píxeles RGBA de un instante, de 0 (principio) a 1 (final). */
function radarPixels(progress: number): number[] {
  // La tormenta crece hasta la mitad de la secuencia y después se deshace.
  const strength = 0.4 + 0.6 * Math.sin(progress * Math.PI)
  const pixels: number[] = []
  for (let row = 0; row < HEIGHT; row++) {
    for (let column = 0; column < WIDTH; column++) {
      const rain = rainAt(column / WIDTH, row / HEIGHT, progress) * strength
      pixels.push(...rainColor(rain))
    }
  }
  return pixels
}

/** Lluvia en un punto de la imagen: la suma de los núcleos, cada uno una campana. */
function rainAt(x: number, y: number, progress: number): number {
  const aspect = HEIGHT / WIDTH
  return CELLS.reduce((sum, cell) => {
    const dx = x - (cell.x + DRIFT.x * progress)
    const dy = (y - (cell.y + DRIFT.y * progress)) * aspect
    return sum + cell.rain * Math.exp(-(dx * dx + dy * dy) / (cell.radius * cell.radius))
  }, 0)
}

function rainColor(rain: number): [number, number, number, number] {
  if (rain < MIN_RAIN) return [0, 0, 0, 0]
  let color = RAIN_COLORS[0]?.[1] ?? [0, 0, 0]
  for (const [threshold, stop] of RAIN_COLORS) if (rain >= threshold) color = stop
  return [...color, RAIN_ALPHA]
}
