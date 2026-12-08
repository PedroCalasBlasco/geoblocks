import type { ColorValue, ParticlesStyle } from '@/map/types/style'
import { evaluateStyleValue, mapStyleValue } from '@/map/utils/styleExpressions'

/**
 * Resolución de `LayerStyle.particles` (capa `'vectorfield'`): valores por
 * defecto, comprobaciones y la escala de colores por velocidad, comunes a los
 * dos motores, que pintan las partículas en el mismo canvas.
 */

/** Valores por defecto de las partículas. */
export const PARTICLES_DEFAULTS = {
  color: 'var(--gb-color-text, #0f172a)',
  width: 1.5,
  density: 30,
  trail: 0.9,
  speed: 1,
} as const

/** Única propiedad de la que puede depender el color de una partícula. */
export const PARTICLE_SPEED_PROPERTY = 'speed'
/**
 * Tramos de velocidad en que se reparte la escala de colores: cada fotograma
 * pinta un trazo por tramo, en vez de uno por partícula, y con 16 la rampa
 * ya se ve continua.
 */
export const PARTICLE_COLOR_BUCKETS = 16

/** Las partículas de una capa, con todo resuelto. */
export interface ResolvedParticles {
  /** Color, con los colores ya resueltos para el tema; puede depender de `'speed'`. */
  color: ColorValue
  width: number
  density: number
  trail: number
  speed: number
}

/** Los colores de las partículas por tramos de velocidad. */
export interface ParticleColorScale {
  /** Color de cada tramo, de la velocidad 0 a la máxima. */
  colors: string[]
  /** El tramo de una velocidad. */
  bucketOf: (speed: number) => number
}

/**
 * Resuelve las partículas de una capa.
 *
 * @param particles - `LayerStyle.particles`.
 * @param resolveColor - Cómo convertir los colores CSS (también `var(--gb-*)`) para el tema.
 * @returns Las partículas con sus valores por defecto.
 * @throws Si el grosor, la densidad o la velocidad no son válidos, si la estela
 *   no está entre 0 y 1 (sin llegar) o si el color depende de algo que no sea `'speed'`.
 */
export function resolveParticles(
  particles: ParticlesStyle | undefined,
  resolveColor: (color: string) => string,
): ResolvedParticles {
  const own = particles ?? {}
  const width = own.width ?? PARTICLES_DEFAULTS.width
  if (!(width > 0) || !Number.isFinite(width)) {
    throw new Error('El grosor de las partículas (`particles.width`) tiene que ser mayor que 0.')
  }
  const density = own.density ?? PARTICLES_DEFAULTS.density
  if (!(density > 0) || !Number.isFinite(density)) {
    throw new Error(
      'La densidad de las partículas (`particles.density`) tiene que ser mayor que 0.',
    )
  }
  const trail = own.trail ?? PARTICLES_DEFAULTS.trail
  if (!(trail >= 0 && trail < 1)) {
    throw new Error(
      'La estela de las partículas (`particles.trail`) tiene que ir de 0 a menos de 1.',
    )
  }
  const speed = own.speed ?? PARTICLES_DEFAULTS.speed
  if (!(speed >= 0) || !Number.isFinite(speed)) {
    throw new Error('La velocidad de las partículas (`particles.speed`) no puede ser negativa.')
  }
  const color = own.color ?? PARTICLES_DEFAULTS.color
  const input = typeof color !== 'object' ? null : 'property' in color ? color.property : 'zoom'
  if (input !== null && input !== PARTICLE_SPEED_PROPERTY) {
    throw new Error(
      `El color de las partículas solo puede depender de '${PARTICLE_SPEED_PROPERTY}', ` +
        `no de '${input}'.`,
    )
  }
  return { color: mapStyleValue(color, resolveColor), width, density, trail, speed }
}

/**
 * Reparte el color de las partículas en tramos de velocidad, de 0 a la
 * velocidad máxima del campo. Un color fijo da un solo tramo.
 *
 * @param color - El color resuelto (`ResolvedParticles.color`).
 * @param maxSpeed - La velocidad máxima del campo.
 * @returns El color de cada tramo y cómo saber el tramo de una velocidad.
 */
export function particleColorScale(color: ColorValue, maxSpeed: number): ParticleColorScale {
  if (typeof color !== 'object' || !(maxSpeed > 0)) {
    const only = evaluateStyleValue(color, { [PARTICLE_SPEED_PROPERTY]: 0 }, 0)
    return { colors: [only], bucketOf: () => 0 }
  }
  const step = maxSpeed / PARTICLE_COLOR_BUCKETS
  // Cada tramo toma el color de su centro.
  const colors = Array.from({ length: PARTICLE_COLOR_BUCKETS }, (_, index) =>
    evaluateStyleValue(color, { [PARTICLE_SPEED_PROPERTY]: (index + 0.5) * step }, 0),
  )
  return {
    colors,
    bucketOf: (speed) =>
      Math.min(PARTICLE_COLOR_BUCKETS - 1, Math.max(0, Math.floor(speed / step))),
  }
}
