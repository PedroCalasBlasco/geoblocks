import type { ColorValue, ParticlesStyle } from '@/map/types/style'
import { evaluateStyleValue, mapStyleValue } from '@/map/utils/styleExpressions'
import { hasFieldBand, type VectorField } from '@/map/utils/vectorField'
import { SPEED_BAND } from '@/map/utils/vectorFieldBands'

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

/** La velocidad de la partícula: la propiedad de la que depende el color si no es una banda. */
export const PARTICLE_SPEED_PROPERTY = SPEED_BAND
/**
 * Tramos de velocidad en que se reparte la escala de colores: cada fotograma
 * pinta un trazo por tramo, en vez de uno por partícula, y con 16 la rampa
 * ya se ve continua.
 */
export const PARTICLE_COLOR_BUCKETS = 16

/** Las partículas de una capa, con todo resuelto. */
export interface ResolvedParticles {
  /** Color, con los colores ya resueltos para el tema; puede depender de `'speed'` o de una banda. */
  color: ColorValue
  /** La propiedad de la que depende el color (`'speed'` si es fijo). */
  colorBy: string
  width: number
  density: number
  trail: number
  speed: number
}

/** Los colores de las partículas por tramos de velocidad. */
export interface ParticleColorScale {
  /** Color de cada tramo, del valor mínimo al máximo. */
  colors: string[]
  /** El tramo de un valor; `-1` si no es un número (no se pinta). */
  bucketOf: (value: number) => number
}

/**
 * Resuelve las partículas de una capa.
 *
 * @param particles - `LayerStyle.particles`.
 * @param resolveColor - Cómo convertir los colores CSS (también `var(--gb-*)`) para el tema.
 * @returns Las partículas con sus valores por defecto.
 * @throws Si el grosor, la densidad o la velocidad no son válidos, si la estela
 *   no está entre 0 y 1 (sin llegar) o si el color depende del zoom.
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
  if (input === 'zoom') {
    throw new Error(
      `El color de las partículas puede depender de '${PARTICLE_SPEED_PROPERTY}' o de una ` +
        'banda del campo, no del zoom.',
    )
  }
  const colorBy = input ?? PARTICLE_SPEED_PROPERTY
  return { color: mapStyleValue(color, resolveColor), colorBy, width, density, trail, speed }
}

/**
 * Comprueba que el campo tiene la banda de la que depende el color. Se llama
 * al tener los datos: hasta entonces no se sabe qué bandas trae.
 *
 * @param particles - Las partículas resueltas.
 * @param field - El campo ya leído.
 * @throws Si el color depende de una banda que el campo no tiene.
 */
export function assertParticleBand(particles: ResolvedParticles, field: VectorField): void {
  if (hasFieldBand(field, particles.colorBy)) return
  const known = [PARTICLE_SPEED_PROPERTY, ...Object.keys(field.bands)].join(', ')
  throw new Error(
    `El color de las partículas depende de '${particles.colorBy}', que no es una banda del ` +
      `campo (hay: ${known}).`,
  )
}

/**
 * Reparte el color de las partículas en tramos del valor del que depende
 * (la velocidad o una banda), de su mínimo a su máximo en el campo. Un color
 * fijo, o un rango sin anchura, da un solo tramo.
 *
 * @param particles - El color resuelto y la propiedad de la que depende.
 * @param range - `[mín, máx]` de esa propiedad en el campo (`VectorField.ranges`).
 * @returns El color de cada tramo y cómo saber el tramo de un valor.
 */
export function particleColorScale(
  { color, colorBy }: Pick<ResolvedParticles, 'color' | 'colorBy'>,
  [min, max]: [number, number],
): ParticleColorScale {
  if (typeof color !== 'object' || !(max > min)) {
    const only = evaluateStyleValue(color, { [colorBy]: min }, 0)
    return { colors: [only], bucketOf: (value) => (Number.isNaN(value) ? -1 : 0) }
  }
  const step = (max - min) / PARTICLE_COLOR_BUCKETS
  // Cada tramo toma el color de su centro.
  const colors = Array.from({ length: PARTICLE_COLOR_BUCKETS }, (_, index) =>
    evaluateStyleValue(color, { [colorBy]: min + (index + 0.5) * step }, 0),
  )
  return {
    colors,
    bucketOf: (value) =>
      Number.isNaN(value)
        ? -1
        : Math.min(PARTICLE_COLOR_BUCKETS - 1, Math.max(0, Math.floor((value - min) / step))),
  }
}
