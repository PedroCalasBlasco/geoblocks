import type { PrecipitationLook } from '@/map/types/style'

/**
 * Las gotas y los copos de `LayerStyle.precipitation`. En vista cenital,
 * «caer» es bajar un poco por la pantalla mientras el viento los arrastra:
 * así la inclinación de los trazos cuenta de dónde sopla. Nacen al azar
 * según la intensidad, viven poco (para no salirse de donde llueve) y
 * vuelven a nacer.
 */

/** Lado de las celdas en que se lee la intensidad, en píxeles de la vista. */
export const PRECIPITATION_CELL = 8
/** Gotas por píxel donde la intensidad es máxima (con `density: 1`). */
export const DROPS_PER_PIXEL = 0.014
/** Gotas o copos como mucho en una vista, para que una pantalla grande no se atasque. */
export const MAX_DROPS = 8000
/** Píxeles por segundo que arrastra el viento donde el campo llega a su máximo. */
export const DRIFT_PIXELS_PER_SECOND = 30
/** Escalones de opacidad: cada uno es un trazo por aspecto y fotograma. */
export const DROP_ALPHA_STEPS = 8

/** Cómo se mueve y vive cada aspecto. */
const MOTION: Record<
  PrecipitationLook,
  { fall: number; drift: number; share: number; life: [number, number] }
> = {
  // La lluvia cae deprisa y la arrastra más el viento (gotas que caen inclinadas).
  rain: { fall: 70, drift: 1.6, share: 1, life: [0.25, 0.45] },
  // La nieve baja despacio y hay menos copos que gotas, pero viven más.
  snow: { fall: 16, drift: 0.45, share: 0.6, life: [2, 4] },
}
/** Balanceo de los copos: amplitud (px/s) y ritmo (rad/s). */
const SNOW_SWAY = { amplitude: 9, rate: 1.7 }
/** Intensidad (de 0 a 1) por debajo de la que no cae nada. */
const MIN_STRENGTH = 0.01
/** Probabilidad de nacer con la intensidad más floja: la llovizna también se ve. */
const WEIGHT_FLOOR = 0.12
/** Largo de un trazo de lluvia: fijo más una parte según la intensidad (px). */
const STREAK = { base: 7, extra: 9 }
/** Opacidad de un trazo de lluvia: base más una parte según la intensidad. */
const RAIN_ALPHA = { base: 0.35, extra: 0.55 }
/** Radio de un copo: base, variación al azar y una parte según la intensidad (px). */
const FLAKE = { base: 1.1, random: 0.8, extra: 0.9 }

/**
 * Intensidad de 0 a 1 de un valor de la banda.
 *
 * @param value - Valor de la banda (`NaN` sin dato).
 * @param range - Valores sin precipitación y con la máxima.
 */
export function strengthOf(value: number, [min, max]: [number, number]): number {
  if (!Number.isFinite(value) || !(value > min)) return 0
  return max > min ? Math.min(1, (value - min) / (max - min)) : 1
}

/**
 * Probabilidad relativa de que una gota nazca en una celda, de 0 a 1. Con la
 * raíz, la llovizna se ve y un chaparrón no lo tapa todo.
 *
 * @param strength - Intensidad de 0 a 1.
 * @param look - Aspecto de la celda: la nieve tiene menos copos que gotas la lluvia.
 */
export function spawnWeight(strength: number, look: PrecipitationLook): number {
  if (!(strength >= MIN_STRENGTH)) return 0
  return (WEIGHT_FLOOR + (1 - WEIGHT_FLOOR) * Math.sqrt(Math.min(1, strength))) * MOTION[look].share
}

/**
 * Cuántas gotas y copos hay en la vista.
 *
 * @param totalWeight - Suma de {@link spawnWeight} de todas las celdas.
 * @param density - `precipitation.density`.
 */
export function dropCount(totalWeight: number, density: number): number {
  const count = totalWeight * PRECIPITATION_CELL ** 2 * DROPS_PER_PIXEL * density
  return Math.min(MAX_DROPS, Math.round(count))
}

/**
 * Cuánto arrastra el viento por segundo, en píxeles de pantalla.
 *
 * @param u - Hacia el este, en las unidades de los datos.
 * @param v - Hacia el norte.
 * @param maxSpeed - La velocidad máxima del campo.
 * @returns `[x, y]`, con la y de pantalla hacia abajo.
 */
export function windDrift(u: number, v: number, maxSpeed: number): [number, number] {
  const toPixels = maxSpeed > 0 ? DRIFT_PIXELS_PER_SECOND / maxSpeed : 0
  return [u * toPixels, -v * toPixels]
}

/**
 * Velocidad de una gota o un copo en pantalla: cae hacia abajo y el viento
 * lo arrastra; los copos, además, se balancean.
 *
 * @param look - Lluvia o nieve.
 * @param drift - Arrastre del viento ({@link windDrift}).
 * @param time - Segundos de animación (para el balanceo).
 * @param seed - Fase propia del copo, en radianes.
 * @returns Píxeles por segundo, `[x, y]`.
 */
export function dropVelocity(
  look: PrecipitationLook,
  [driftX, driftY]: [number, number],
  time: number,
  seed: number,
): [number, number] {
  const motion = MOTION[look]
  const sway = look === 'snow' ? SNOW_SWAY.amplitude * Math.sin(time * SNOW_SWAY.rate + seed) : 0
  return [driftX * motion.drift + sway, driftY * motion.drift + motion.fall]
}

/**
 * El trazo de una gota: de dónde sale hasta la gota, contra su velocidad.
 *
 * @param velocity - Velocidad de la gota ({@link dropVelocity}).
 * @param strength - Intensidad de 0 a 1: con más, trazos más largos.
 * @returns Lo que hay que restar a la posición de la gota para llegar a la cola.
 */
export function rainStreak([vx, vy]: [number, number], strength: number): [number, number] {
  const speed = Math.hypot(vx, vy) || 1
  const length = STREAK.base + STREAK.extra * strength
  return [(vx / speed) * length, (vy / speed) * length]
}

/**
 * Opacidad de una gota o un copo: aparece y se apaga al empezar y acabar su
 * vida, en {@link DROP_ALPHA_STEPS} escalones.
 *
 * @param look - Lluvia o nieve.
 * @param age - Segundos que lleva.
 * @param life - Segundos que vive.
 * @param strength - Intensidad de 0 a 1: la lluvia fuerte es más opaca.
 * @returns De 0 a 1.
 */
export function dropAlpha(
  look: PrecipitationLook,
  age: number,
  life: number,
  strength: number,
): number {
  if (!(life > 0)) return 0
  const t = Math.min(1, Math.max(0, age / life))
  const fade = look === 'rain' ? Math.min(1, t * 5, (1 - t) * 4) : Math.min(1, t * 4, (1 - t) * 4)
  const base = look === 'rain' ? RAIN_ALPHA.base + RAIN_ALPHA.extra * strength : 1
  return Math.round(fade * base * DROP_ALPHA_STEPS) / DROP_ALPHA_STEPS
}

/**
 * Cuánto vive una gota o un copo.
 *
 * @param look - Lluvia o nieve.
 * @param random - Número al azar de 0 a 1.
 */
export function dropLife(look: PrecipitationLook, random: number): number {
  const [min, max] = MOTION[look].life
  return min + (max - min) * random
}

/**
 * Radio de un copo: algo al azar y más grande donde nieva más.
 *
 * @param strength - Intensidad de 0 a 1.
 * @param random - Número al azar de 0 a 1.
 */
export function flakeRadius(strength: number, random: number): number {
  return FLAKE.base + FLAKE.random * random + FLAKE.extra * strength
}
