import type { CloudsLook } from '@/map/types/style'

/**
 * La textura de los velos (`LayerStyle.clouds`): ruido de valor con octavas,
 * anclado a los píxeles del mundo para que no «nade» al desplazar el mapa, y
 * movido con el viento por un mapa de flujo: dos capas de la textura que
 * avanzan con el viento de cada punto durante un ciclo y se funden, de modo
 * que cada una vuelve a empezar cuando no se ve. Así la textura sigue los
 * giros del campo sin estirarse sin fin.
 */

/** Segundos que avanza cada capa de la textura antes de volver a empezar. */
export const CLOUD_CYCLE = 2.5
/** Píxeles por segundo que avanza la textura donde el campo llega a su máximo (a velocidad 1). */
export const CLOUD_PIXELS_PER_SECOND = 25
/** Lado de una celda de la textura, en píxeles de la vista. */
export const CLOUD_CELL = 4
/** Densidad por debajo de la que no hay velo. */
export const MIN_DENSITY = 0.03
/** Instante que se pinta quieto: las dos capas a medio camino, con su mezcla. */
export const CLOUD_STILL_TIME = CLOUD_CYCLE * 0.25

/** Octavas del ruido de cada aspecto: las nubes tienen más detalle que la calima. */
const OCTAVES: Record<CloudsLook, number> = { clouds: 4, haze: 3 }
/** Contraste de la textura de las nubes: separa los grumos del cielo. */
const CLOUDS_CONTRAST = 2.4
/** Con `'haze'`, los grumos miden esto de largo, en el sentido del viento, por cada uno de ancho. */
const HAZE_STRETCH = 3
/** Desfase de cada capa de la textura, para que no sean la misma. */
const LAYER_SHIFT: readonly [number, number][] = [
  [0, 0],
  [31.7, -12.4],
]
/** Cuánto sube la frecuencia de una octava a la siguiente (no 2, para que no se alineen). */
const LACUNARITY = 2.03

/** Las dos capas de la textura en un instante. */
export interface FlowPhases {
  /** Fracción del ciclo que lleva cada capa, de 0 a 1. */
  first: number
  second: number
  /** Peso de la segunda en la mezcla: 1 cuando la primera vuelve a empezar. */
  weight: number
}

/**
 * En qué punto de su ciclo va cada capa de la textura.
 *
 * @param time - Segundos de animación (ya por la velocidad).
 * @returns Las fracciones de las dos capas y el peso de la segunda.
 */
export function flowPhases(time: number): FlowPhases {
  const first = (((time / CLOUD_CYCLE) % 1) + 1) % 1
  const second = (first + 0.5) % 1
  return { first, second, weight: Math.abs(1 - 2 * first) }
}

/**
 * Ruido de valor suavizado con octavas, de 0 a 1, determinista.
 *
 * @param x - Coordenada en unidades de grumo.
 * @param y - Coordenada en unidades de grumo.
 * @param octaves - Capas de detalle.
 */
export function fbm(x: number, y: number, octaves: number): number {
  let sum = 0
  let amplitude = 0.5
  let frequency = 1
  let norm = 0
  for (let octave = 0; octave < octaves; octave++) {
    sum += amplitude * valueNoise(x * frequency + octave * 17.3, y * frequency - octave * 9.1)
    norm += amplitude
    amplitude *= 0.5
    frequency *= LACUNARITY
  }
  return norm > 0 ? sum / norm : 0
}

/**
 * La textura de una capa en un punto del mundo.
 *
 * @param look - Aspecto del velo.
 * @param x - Píxel del mundo (ya desplazado por el viento).
 * @param y - Píxel del mundo.
 * @param layer - 0 o 1: cuál de las dos capas.
 * @param scale - Tamaño de los grumos, en píxeles.
 * @param direction - Dirección unitaria del viento medio en pantalla (para estirar la calima).
 * @returns De 0 a 1.
 */
export function cloudNoise(
  look: CloudsLook,
  [x, y]: [number, number],
  layer: number,
  scale: number,
  [ax, ay]: [number, number],
): number {
  const [sx, sy] = LAYER_SHIFT[layer] ?? [0, 0]
  if (look === 'clouds') {
    return contrast(fbm(x / scale + sx, y / scale + sy, OCTAVES.clouds), CLOUDS_CONTRAST)
  }
  // Con el viento medio de la vista y no el de cada punto: con el local, la
  // textura se abriría en abanico donde el viento gira.
  const along = x * ax + y * ay
  const across = -x * ay + y * ax
  return fbm(along / (scale * HAZE_STRETCH) + sx, across / scale + sy, OCTAVES.haze)
}

/**
 * Cuánto avanza la textura por segundo con un viento, en píxeles de pantalla.
 *
 * @param u - Hacia el este, en las unidades de los datos.
 * @param v - Hacia el norte.
 * @param maxSpeed - La velocidad máxima del campo.
 * @returns `[x, y]`, con la y de pantalla hacia abajo (el viento hacia el norte sube).
 */
export function cloudDrift(u: number, v: number, maxSpeed: number): [number, number] {
  const toPixels = maxSpeed > 0 ? CLOUD_PIXELS_PER_SECOND / maxSpeed : 0
  return [u * toPixels, -v * toPixels]
}

/**
 * La textura en un punto, mezclando las dos capas, cada una movida con el
 * viento del punto lo que lleva de su ciclo.
 *
 * @param look - Aspecto del velo.
 * @param point - Píxel del mundo.
 * @param drift - Avance por segundo en el punto ({@link cloudDrift}).
 * @param phases - En qué punto de su ciclo va cada capa ({@link flowPhases}).
 * @param scale - Tamaño de los grumos.
 * @param direction - Dirección del viento medio (para estirar la calima).
 * @returns De 0 a 1.
 */
export function blendedNoise(
  look: CloudsLook,
  [x, y]: [number, number],
  [driftX, driftY]: [number, number],
  phases: FlowPhases,
  scale: number,
  direction: [number, number],
): number {
  // Lo que se ve ahora es la textura que estaba contra el viento hace un rato.
  const first = cloudNoise(
    look,
    [x - driftX * CLOUD_CYCLE * phases.first, y - driftY * CLOUD_CYCLE * phases.first],
    0,
    scale,
    direction,
  )
  const second = cloudNoise(
    look,
    [x - driftX * CLOUD_CYCLE * phases.second, y - driftY * CLOUD_CYCLE * phases.second],
    1,
    scale,
    direction,
  )
  return first * (1 - phases.weight) + second * phases.weight
}

/**
 * Opacidad del velo en un punto, antes de multiplicarla por `opacity`.
 *
 * Con `'clouds'` la textura se recorta con un umbral que baja cuanto más
 * densidad hay: al máximo, casi todo tapado; con poca, jirones sueltos. Con
 * `'haze'` la densidad manda y la textura solo la hace variar un poco.
 *
 * @param look - Aspecto del velo.
 * @param density - Densidad de 0 a 1.
 * @param noise - La textura en el punto, de 0 a 1.
 * @returns De 0 a 1.
 */
export function cloudAlpha(look: CloudsLook, density: number, noise: number): number {
  if (!(density >= MIN_DENSITY)) return 0
  if (look === 'clouds') {
    return clamp01((noise - (1 - density) + 0.08) / 0.22) * (0.58 + 0.42 * density)
  }
  return clamp01(density * (0.9 + 0.9 * (noise - 0.5)))
}

/**
 * Densidad de 0 a 1 de un valor de la banda.
 *
 * @param value - Valor de la banda (`NaN` sin dato).
 * @param range - Valores de densidad 0 y 1.
 */
export function densityOf(value: number, [min, max]: [number, number]): number {
  if (!Number.isFinite(value)) return 0
  if (!(max > min)) return value >= max ? 1 : 0
  return clamp01((value - min) / (max - min))
}

function contrast(value: number, factor: number): number {
  return clamp01((value - 0.5) * factor + 0.5)
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value
}

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const u = smooth(x - xi)
  const v = smooth(y - yi)
  const a = hash(xi, yi)
  const b = hash(xi + 1, yi)
  const c = hash(xi, yi + 1)
  const d = hash(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t)
}

/** Número de 0 a 1 que solo depende de la celda entera (x, y). */
function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
