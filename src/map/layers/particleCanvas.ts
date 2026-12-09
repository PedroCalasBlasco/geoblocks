import type { AnimationFrame } from '@/map/utils/animationClock'
import {
  createParticleSystem,
  particleCount,
  stillParticleSegments,
  type ParticleSegment,
  type ParticleSystem,
  type ParticleSystemOptions,
  type ParticleView,
} from '@/map/utils/particles'
import { rasterizeFieldMask, type ViewMask } from '@/map/utils/fieldMask'
import type { VectorField } from '@/map/utils/vectorField'
import { particleColorScale, type ResolvedParticles } from './style/particles'
import type { ResolvedLayerAnimation } from './style/resolve'

/**
 * Pinta las partículas de una capa `'vectorfield'` en un canvas, igual en los
 * dos motores: Leaflet lo pone en el panel de la capa y MapLibre lo usa como
 * fuente `canvas`. Cada motor solo dice qué rectángulo de Mercator cubre
 * (`setView`) y le pasa los fotogramas del reloj del mapa.
 *
 * Las estelas salen de no borrar el canvas: en cada fotograma lo que había se
 * desvanece (`destination-in` con la opacidad `trail`) y se pinta encima el
 * tramo nuevo de cada partícula. En la versión quieta se pintan una vez unas
 * estelas cortas, que enseñan hacia dónde va el campo sin moverse.
 *
 * La máscara del campo (si la hay) se rasteriza una vez por vista, al
 * recolocar el canvas, y no en cada fotograma.
 */

/** Tope de partículas, para que una pantalla enorme no se atasque. */
export const MAX_PARTICLES = 8000

/** Opciones de {@link createParticleCanvas}. */
export interface ParticleCanvasOptions {
  /** El canvas donde se pinta. */
  canvas: HTMLCanvasElement
  /** El campo que siguen las partículas. */
  field: VectorField
  /** Las partículas resueltas de ahora (cambian al cambiar el tema). */
  particles: () => ResolvedParticles
  /** El control de animación de la capa. */
  animation: () => ResolvedLayerAnimation
  /** Píxeles del dispositivo por píxel CSS. @default window.devicePixelRatio */
  pixelRatio?: number
  /** Número al azar de 0 a 1 (fijo en los tests). @default Math.random */
  random?: () => number
}

/** El pintor de las partículas de una capa. */
export interface ParticleCanvas {
  /** Cambia lo que cubre el canvas: lo redimensiona, lo borra y vuelve a sembrar las partículas. */
  setView: (view: ParticleView) => void
  /**
   * Pinta un fotograma del reloj.
   *
   * @returns Si ha pintado algo nuevo (MapLibre solo sube el canvas entonces).
   */
  frame: (frame: AnimationFrame) => boolean
  /** Vuelve a leer las partículas (tema, estilo) y repinta en el siguiente fotograma. */
  restyle: () => void
}

/**
 * Crea el pintor de las partículas de un campo en un canvas.
 *
 * @param options - El canvas, el campo, el estilo y el control de animación.
 * @returns Cómo cambiar la vista, pintar fotogramas y repintar con otro estilo.
 */
export function createParticleCanvas(options: ParticleCanvasOptions): ParticleCanvas {
  const { canvas, field } = options
  const context = canvas.getContext('2d')
  let view: ParticleView | null = null
  let system: ParticleSystem | null = null
  let mask: ViewMask | null = null
  let scale = colorScale()
  let lastTime: number | null = null
  /** Si lo que hay pintado es la versión quieta de la vista y el estilo de ahora. */
  let isStillDrawn = false

  function pixelRatio(): number {
    return options.pixelRatio ?? (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1)
  }

  function setView(next: ParticleView): void {
    view = next
    const ratio = pixelRatio()
    canvas.width = Math.max(1, Math.round(next.width * ratio))
    canvas.height = Math.max(1, Math.round(next.height * ratio))
    context?.setTransform(ratio, 0, 0, ratio, 0, 0)
    mask = rasterizeFieldMask(field.mask, next)
    reseed()
  }

  function colorScale(): ReturnType<typeof particleColorScale> {
    const particles = options.particles()
    return particleColorScale(particles, field.ranges[particles.colorBy] ?? [0, 0])
  }

  function systemOptions(count: number): ParticleSystemOptions {
    return { count, random: options.random, mask, colorBy: options.particles().colorBy }
  }

  function reseed(): void {
    if (!view) return
    const count = particleCount(options.particles().density, view.width, view.height, MAX_PARTICLES)
    system = createParticleSystem(field, view, systemOptions(count))
    lastTime = null
    isStillDrawn = false
    clear()
  }

  function restyle(): void {
    scale = colorScale()
    reseed()
  }

  function frame({ time, isStill }: AnimationFrame): boolean {
    if (!context || !view || !system) return false
    const animation = options.animation()
    if (isStill || animation.isPaused) return drawStill(view)
    if (isStillDrawn) clear()
    isStillDrawn = false
    const elapsed = lastTime === null ? 0 : time - lastTime
    lastTime = time
    // Sin tiempo no hay tramo: con `lineCap: 'round'` pintaría un punto por partícula.
    if (!(elapsed > 0)) return false
    const particles = options.particles()
    fade(particles.trail)
    draw(system.step(elapsed, particles.speed * animation.speed), particles.width)
    return true
  }

  function drawStill(current: ParticleView): boolean {
    lastTime = null
    if (isStillDrawn) return false
    const particles = options.particles()
    const count = particleCount(particles.density, current.width, current.height, MAX_PARTICLES)
    clear()
    draw(
      stillParticleSegments(field, current, systemOptions(count), particles.speed),
      particles.width,
    )
    isStillDrawn = true
    return true
  }

  function clear(): void {
    if (!context || !view) return
    context.clearRect(0, 0, view.width, view.height)
  }

  /** Deja de lo pintado la fracción `trail`: así se desvanecen las estelas. */
  function fade(trail: number): void {
    if (!context || !view) return
    context.globalCompositeOperation = 'destination-in'
    context.fillStyle = `rgba(0, 0, 0, ${trail})`
    context.fillRect(0, 0, view.width, view.height)
    context.globalCompositeOperation = 'source-over'
  }

  /** Un trazo por tramo de color, en vez de uno por partícula. */
  function draw(segments: ParticleSegment[], width: number): void {
    if (!context) return
    const buckets = scale.colors.map((): ParticleSegment[] => [])
    for (const segment of segments) buckets[scale.bucketOf(segment.value)]?.push(segment)
    context.lineWidth = width
    context.lineCap = 'round'
    buckets.forEach((bucket, index) => {
      if (bucket.length === 0) return
      context.strokeStyle = scale.colors[index] ?? ''
      context.beginPath()
      for (const { x0, y0, x1, y1 } of bucket) {
        context.moveTo(x0, y0)
        context.lineTo(x1, y1)
      }
      context.stroke()
    })
  }

  return { setView, frame, restyle }
}
