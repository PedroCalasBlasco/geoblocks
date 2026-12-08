import { fromMercator, sampleVectorField, type VectorField } from './vectorField'

/**
 * Partículas que siguen un campo de vectores (capa `'vectorfield'`), en
 * píxeles de un canvas que cubre un rectángulo de Mercator con el norte
 * arriba. Cada una nace en un sitio al azar con dato, avanza con la velocidad
 * del campo durante unos segundos y vuelve a nacer. Es independiente del
 * motor de mapas y del canvas: devuelve los tramos que hay que pintar.
 */

/** Píxeles por segundo que avanza una partícula por cada unidad de velocidad (m/s), con `speed` 1. */
export const PARTICLE_PIXELS_PER_UNIT = 4
/** Vida de una partícula, en segundos: al azar entre estos dos. */
export const PARTICLE_MIN_LIFE = 1
export const PARTICLE_MAX_LIFE = 3
/** Intentos de nacer en un sitio con dato antes de esperar al siguiente fotograma. */
const SPAWN_ATTEMPTS = 8
/** Paso más largo que se simula de una vez, en segundos (tras una pausa o una pestaña oculta). */
const MAX_STEP = 0.1
/** Pasos y duración de cada uno de las estelas de la versión quieta. */
export const STILL_STEPS = 12
const STILL_STEP_SECONDS = 1 / 15

/** Lo que cubre el canvas: un rectángulo de Mercator normalizado y su tamaño en píxeles. */
export interface ParticleView {
  /** Esquina noroeste y sureste, en Mercator normalizado (`y` hacia el sur). */
  x0: number
  y0: number
  x1: number
  y1: number
  width: number
  height: number
}

/** Un tramo que ha recorrido una partícula, en píxeles del canvas, y su velocidad. */
export interface ParticleSegment {
  x0: number
  y0: number
  x1: number
  y1: number
  speed: number
}

/** Partículas que se mueven por un campo dentro de una vista. */
export interface ParticleSystem {
  /** Cuántas partículas hay. */
  count: number
  /**
   * Avanza todas las partículas.
   *
   * @param seconds - Tiempo transcurrido.
   * @param speed - Multiplicador de la velocidad.
   * @returns Los tramos recorridos (las que acaban de nacer no pintan).
   */
  step: (seconds: number, speed: number) => ParticleSegment[]
}

/** Opciones de {@link createParticleSystem}. */
export interface ParticleSystemOptions {
  /** Cuántas partículas. */
  count: number
  /** Número al azar de 0 a 1 (`Math.random` por defecto; fijo en los tests). */
  random?: () => number
}

interface Particle {
  x: number
  y: number
  age: number
  life: number
}

/**
 * Crea las partículas de un campo en una vista, cada una en un sitio con dato.
 *
 * @param field - El campo.
 * @param view - Lo que cubre el canvas.
 * @param options - Cuántas y de dónde sale el azar.
 * @returns Cómo avanzarlas.
 */
export function createParticleSystem(
  field: VectorField,
  view: ParticleView,
  options: ParticleSystemOptions,
): ParticleSystem {
  const random = options.random ?? Math.random
  const particles: Particle[] = Array.from({ length: options.count }, () => {
    const particle = { x: 0, y: 0, age: 0, life: 0 }
    spawn(particle)
    // Edades repartidas: si no, todas renacerían a la vez.
    particle.age = random() * particle.life
    return particle
  })

  function spawn(particle: Particle): void {
    particle.age = 0
    particle.life = PARTICLE_MIN_LIFE + random() * (PARTICLE_MAX_LIFE - PARTICLE_MIN_LIFE)
    for (let attempt = 0; attempt < SPAWN_ATTEMPTS; attempt++) {
      particle.x = random() * view.width
      particle.y = random() * view.height
      if (velocityAt(field, view, particle.x, particle.y)) return
    }
    // Sin dato cerca: lo vuelve a intentar en el siguiente paso.
    particle.age = particle.life
  }

  function step(seconds: number, speed: number): ParticleSegment[] {
    const elapsed = Math.min(Math.max(seconds, 0), MAX_STEP)
    const scale = PARTICLE_PIXELS_PER_UNIT * speed * elapsed
    const segments: ParticleSegment[] = []
    for (const particle of particles) {
      particle.age += elapsed
      const velocity =
        particle.age < particle.life && velocityAt(field, view, particle.x, particle.y)
      if (!velocity) {
        spawn(particle)
        continue
      }
      const [u, v] = velocity
      const x1 = particle.x + u * scale
      const y1 = particle.y - v * scale
      segments.push({ x0: particle.x, y0: particle.y, x1, y1, speed: Math.hypot(u, v) })
      particle.x = x1
      particle.y = y1
      if (x1 < 0 || y1 < 0 || x1 > view.width || y1 > view.height) particle.age = particle.life
    }
    return segments
  }

  return { count: particles.length, step }
}

/**
 * Las estelas de la versión quieta: unas partículas nuevas avanzadas unos
 * pasos de golpe, para pintarlas una vez sin animar. Enseñan hacia dónde va
 * el campo sin moverse.
 *
 * @param field - El campo.
 * @param view - Lo que cubre el canvas.
 * @param options - Cuántas y de dónde sale el azar.
 * @param speed - Multiplicador de la velocidad, para que el largo sea el de la animación.
 * @returns Los tramos de todas las estelas.
 */
export function stillParticleSegments(
  field: VectorField,
  view: ParticleView,
  options: ParticleSystemOptions,
  speed = 1,
): ParticleSegment[] {
  // Las que renacen a medio camino no pintan su salto: solo dejan una estela más corta.
  const system = createParticleSystem(field, view, options)
  const segments: ParticleSegment[] = []
  for (let index = 0; index < STILL_STEPS; index++) {
    segments.push(...system.step(STILL_STEP_SECONDS, speed))
  }
  return segments
}

/**
 * Cuántas partículas caben en una vista con una densidad.
 *
 * @param density - Partículas por cada 100 × 100 píxeles.
 * @param width - Ancho de la vista, en píxeles.
 * @param height - Alto de la vista, en píxeles.
 * @param max - Tope, para que una pantalla enorme no se atasque.
 */
export function particleCount(density: number, width: number, height: number, max: number): number {
  return Math.min(max, Math.max(0, Math.round((density * width * height) / 10_000)))
}

/** La velocidad del campo en un píxel del canvas, o `null` sin dato. */
function velocityAt(
  field: VectorField,
  view: ParticleView,
  x: number,
  y: number,
): [number, number] | null {
  const [lng, lat] = fromMercator({
    x: view.x0 + (x / view.width) * (view.x1 - view.x0),
    y: view.y0 + (y / view.height) * (view.y1 - view.y0),
  })
  return sampleVectorField(field, lng, lat)
}
