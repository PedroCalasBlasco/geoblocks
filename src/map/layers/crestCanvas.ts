import { parseColor } from '@/core/utils/contrast'
import type { AnimationFrame } from '@/map/utils/animationClock'
import {
  DEFAULT_COAST_WIDTH,
  coastDistanceField,
  metersToViewPixels,
  rasterizeFieldMask,
} from '@/map/utils/fieldMask'
import type { ParticleView } from '@/map/utils/particles'
import type { VectorField } from '@/map/utils/vectorField'
import {
  CREST_CELL,
  PERIOD_TO_SCREEN,
  breakingWidth,
  buildCrestGrid,
  crestAmplitude,
  crestPhase,
  crestProfile,
  crestSegments,
  crestTravelTimes,
  depthOf,
  foamNoise,
  type CrestGrid,
} from '@/map/utils/waveCrests'
import { devicePixelRatio, type FieldPainter } from './fieldPainter'
import type { ResolvedCrests } from './style/crests'
import { particleColorScale } from './style/particles'
import type { ResolvedLayerAnimation } from './style/resolve'

/**
 * Pinta las crestas del oleaje de una capa `'vectorfield'` en su canvas,
 * igual en los dos motores (el mismo canvas que las partículas).
 *
 * Al cambiar la vista se muestrea el campo en celdas de 3 px y se calcula
 * el tiempo de llegada del frente a cada una (`waveCrests.ts`). En cada
 * fotograma, la textura se escribe en un canvas pequeño (un píxel por celda)
 * que se dibuja estirado y suavizado, y las líneas de cresta se trazan
 * encima a resolución completa. La espuma se acumula donde rompen las
 * crestas y se deshace con el tiempo. Quieto, se pinta una vez un instante
 * con la espuma de unos segundos.
 */

/** Paso más largo que se simula de una vez, en segundos (tras una pausa o una pestaña oculta). */
const MAX_STEP = 0.1
/** Lo que queda de la espuma tras un fotograma a 60 fps. */
const FOAM_DECAY = 0.965
/** Espuma máxima acumulada, y lo que suma cada cresta que rompe (por su fuerza). */
const FOAM_MAX = 1.4
const FOAM_GAIN = 0.35
/** Fuerza de la cresta a partir de la que rompe, si está en la rompiente. */
const BREAKING_CREST = 0.55
/** Opacidad de la textura de las crestas (la espuma llega a 1). */
const CREST_OPACITY = 0.8
/** Instante que se pinta quieto, y los pasos de 1/30 s con que se acumula su espuma. */
const STILL_TIME = 1.7
const STILL_FOAM_STEPS = 90
/** Tramos de cercanía a la costa en que se agrupan las líneas de cresta (un trazo por tramo). */
const NEAR_BUCKETS = 4

/** Opciones de {@link createCrestCanvas}. */
export interface CrestCanvasOptions {
  /** El canvas donde se pinta. */
  canvas: HTMLCanvasElement
  /** El campo del oleaje, con su máscara. */
  field: VectorField
  /** Las crestas resueltas de ahora (cambian con el tema y el estilo). */
  crests: () => ResolvedCrests
  /** El control de animación de la capa. */
  animation: () => ResolvedLayerAnimation
  /** Píxeles del dispositivo por píxel CSS. @default window.devicePixelRatio */
  pixelRatio?: number
  /** Número al azar de 0 a 1, para el ruido de la espuma (fijo en los tests). @default Math.random */
  random?: () => number
  /** Crea el canvas pequeño de la textura (uno falso en los tests). @default document.createElement */
  createCanvas?: () => HTMLCanvasElement
}

/** Lo que se prepara para una vista: la rejilla, los tiempos de llegada y la espuma. */
interface CrestScene {
  view: ParticleView
  grid: CrestGrid
  travel: Float32Array
  /** Anchura de la franja somera, en píxeles. */
  shallow: number
  foam: Float32Array
  noise: Float32Array
  texture: { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D; image: ImageData } | null
}

/** Los colores de las crestas por tramos, ya en RGB para escribir píxeles. */
interface CrestColors {
  rgb: [number, number, number][]
  bucketOf: (value: number) => number
}

/**
 * Crea el pintor de las crestas de un campo en un canvas.
 *
 * @param options - El canvas, el campo, el estilo y el control de animación.
 * @returns Cómo cambiar la vista, pintar fotogramas y repintar con otro estilo.
 */
export function createCrestCanvas(options: CrestCanvasOptions): FieldPainter {
  const { canvas, field } = options
  const context = canvas.getContext('2d')
  const random = options.random ?? Math.random
  let view: ParticleView | null = null
  let scene: CrestScene | null = null
  let colors = colorsOf()
  let phaseTime = 0
  let lastTime: number | null = null
  let isStillDrawn = false

  function setView(next: ParticleView): void {
    view = next
    const ratio = devicePixelRatio(options.pixelRatio)
    canvas.width = Math.max(1, Math.round(next.width * ratio))
    canvas.height = Math.max(1, Math.round(next.height * ratio))
    context?.setTransform(ratio, 0, 0, ratio, 0, 0)
    prepare()
  }

  function restyle(): void {
    colors = colorsOf()
    prepare()
  }

  function prepare(): void {
    lastTime = null
    isStillDrawn = false
    scene = view ? buildScene(view) : null
    clear()
  }

  function buildScene(current: ParticleView): CrestScene | null {
    const crests = options.crests()
    const shallowMeters = crests.shallow ?? field.mask?.coast?.width ?? DEFAULT_COAST_WIDTH
    const shallow = metersToViewPixels(shallowMeters, current)
    const grid = buildCrestGrid(field, current, {
      cell: CREST_CELL,
      mask: rasterizeFieldMask(field.mask, current),
      coastDistance: coastDistanceField(field.mask, current, CREST_CELL, shallow + CREST_CELL),
      height: crests.height,
      period: crests.period,
      colorBy: crests.colorBy,
    })
    const travel = crestTravelTimes(grid, shallow)
    if (!travel || !(grid.period > 0)) return null
    const size = grid.columns * grid.rows
    return {
      view: current,
      grid,
      travel,
      shallow,
      foam: new Float32Array(size),
      noise: foamNoise(grid.columns, grid.rows, random),
      texture: createTexture(grid),
    }
  }

  function createTexture(grid: CrestGrid): CrestScene['texture'] {
    const small = options.createCanvas?.() ?? document.createElement('canvas')
    small.width = grid.columns
    small.height = grid.rows
    const smallContext = small.getContext('2d')
    if (!smallContext) return null
    return {
      canvas: small,
      context: smallContext,
      image: smallContext.createImageData(grid.columns, grid.rows),
    }
  }

  function frame({ time, isStill }: AnimationFrame): boolean {
    if (!context || !view) return false
    if (isStill || options.animation().isPaused) return drawStill()
    isStillDrawn = false
    const elapsed = lastTime === null ? 0 : Math.min(MAX_STEP, Math.max(0, time - lastTime))
    lastTime = time
    if (!scene) return false
    phaseTime += elapsed * options.crests().speed * options.animation().speed
    advance(scene, phaseTime, elapsed)
    paint(scene, phaseTime)
    return true
  }

  function drawStill(): boolean {
    lastTime = null
    if (isStillDrawn) return false
    isStillDrawn = true
    if (!scene) return true
    scene.foam.fill(0)
    const step = 1 / 30
    for (let index = 0; index < STILL_FOAM_STEPS; index++) {
      advance(scene, STILL_TIME - (STILL_FOAM_STEPS - index) * step, step)
    }
    advance(scene, STILL_TIME, step)
    paint(scene, STILL_TIME)
    return true
  }

  /** Escribe la textura de un instante y acumula y deshace la espuma. */
  function advance(current: CrestScene, time: number, elapsed: number): void {
    const crests = options.crests()
    if (crests.mode === 'lines' && !crests.foam) return
    const wave = { spacing: spacingOf(current), shift: shiftOf(current, time) }
    const data = current.texture?.image.data
    const { grid, foam } = current
    for (let index = 0; index < grid.hasData.length; index++) {
      const alpha = grid.hasData[index] === 1 ? cellAlpha(current, index, wave, crests) : 0
      if (data) writePixel(data, index * 4, colorAt(grid, index), alpha)
    }
    const decay = FOAM_DECAY ** (elapsed * 60)
    for (let index = 0; index < foam.length; index++) foam[index] = (foam[index] ?? 0) * decay
  }

  /** Opacidad de una celda: la cresta que pasa o la espuma, y suma espuma si la cresta rompe. */
  function cellAlpha(
    current: CrestScene,
    index: number,
    { spacing, shift }: { spacing: number; shift: number },
    crests: ResolvedCrests,
  ): number {
    const { grid, travel, foam, noise } = current
    const height = numberOr(grid.height[index], 1)
    const arrival = travel[index] ?? Number.POSITIVE_INFINITY
    const crest = crestProfile(Number.isFinite(arrival) ? crestPhase(arrival, shift, spacing) : 0.5)
    const amplitude = crestAmplitude(height, depthOf(grid, index, current.shallow))
    const distance = grid.distance?.[index] ?? Number.POSITIVE_INFINITY
    if (crests.foam && distance < breakingWidth(height) && crest > BREAKING_CREST) {
      foam[index] = Math.min(FOAM_MAX, (foam[index] ?? 0) + FOAM_GAIN * amplitude)
    }
    // El ruido rompe la espuma en jirones; restar un poco deja huecos limpios.
    const froth = (foam[index] ?? 0) * (0.55 + (noise[index] ?? 0) * 0.9) - 0.15
    const crestAlpha = crests.mode === 'lines' ? 0 : crest * amplitude * CREST_OPACITY
    return Math.max(0, Math.min(1, Math.max(crestAlpha, froth)))
  }

  function paint(current: CrestScene, time: number): void {
    if (!context) return
    clear()
    const crests = options.crests()
    const { texture } = current
    if (texture && (crests.mode !== 'lines' || crests.foam)) {
      texture.context.putImageData(texture.image, 0, 0)
      context.imageSmoothingEnabled = true
      context.drawImage(texture.canvas, 0, 0, current.view.width, current.view.height)
    }
    if (crests.mode !== 'texture') paintLines(current, time, crests)
  }

  /** Un trazo por color y tramo de cercanía a la costa: más gruesas y opacas junto a la orilla. */
  function paintLines(current: CrestScene, time: number, crests: ResolvedCrests): void {
    if (!context) return
    const segments = crestSegments(
      current.grid,
      current.travel,
      shiftOf(current, time),
      spacingOf(current),
      current.shallow,
    )
    const groups = new Map<string, typeof segments>()
    for (const segment of segments) {
      const near = Math.min(NEAR_BUCKETS - 1, Math.floor(segment.near * NEAR_BUCKETS))
      const key = `${colors.bucketOf(current.grid.colorValue[segment.cell] ?? NaN)}:${near}`
      const group = groups.get(key)
      if (group) group.push(segment)
      else groups.set(key, [segment])
    }
    context.lineCap = 'round'
    for (const [key, group] of groups) {
      const [bucket = 0, near = 0] = key.split(':').map(Number)
      const nearness = (near + 0.5) / NEAR_BUCKETS
      const opacity = (crests.mode === 'both' ? 0.35 : 0.55) + 0.4 * nearness
      const [r, g, b] = colors.rgb[Math.max(0, bucket)] ?? [255, 255, 255]
      context.strokeStyle = `rgba(${r}, ${g}, ${b}, ${opacity})`
      context.lineWidth = crests.width * (1 + nearness * 1.2)
      context.beginPath()
      for (const { x0, y0, x1, y1 } of group) {
        context.moveTo(x0, y0)
        context.lineTo(x1, y1)
      }
      context.stroke()
    }
  }

  function spacingOf(current: CrestScene): number {
    return (options.crests().spacing * current.grid.period) / current.grid.cell
  }

  function shiftOf(current: CrestScene, time: number): number {
    return (time / (current.grid.period * PERIOD_TO_SCREEN)) * spacingOf(current)
  }

  function colorAt(grid: CrestGrid, index: number): [number, number, number] {
    const bucket = colors.bucketOf(grid.colorValue[index] ?? NaN)
    return colors.rgb[Math.max(0, bucket)] ?? [255, 255, 255]
  }

  function colorsOf(): CrestColors {
    const crests = options.crests()
    const scale = particleColorScale(crests, field.ranges[crests.colorBy] ?? [0, 0])
    return { rgb: scale.colors.map(toRgb), bucketOf: scale.bucketOf }
  }

  /** RGB de un color CSS: el contexto lo normaliza (nombres, `hsl()`...) antes de leerlo. */
  function toRgb(color: string): [number, number, number] {
    try {
      if (context) context.fillStyle = color
      return parseColor(context ? String(context.fillStyle) : color)
    } catch {
      return [255, 255, 255]
    }
  }

  function clear(): void {
    if (!context || !view) return
    context.clearRect(0, 0, view.width, view.height)
  }

  /** Rehace la rejilla de crestas con los valores nuevos, sin volver a empezar el reloj. */
  function fieldChanged(): void {
    scene = view ? buildScene(view) : null
    isStillDrawn = false
  }

  return { setView, frame, restyle, fieldChanged }
}

function writePixel(
  data: Uint8ClampedArray,
  offset: number,
  [r, g, b]: [number, number, number],
  alpha: number,
): void {
  data[offset] = r
  data[offset + 1] = g
  data[offset + 2] = b
  data[offset + 3] = Math.round(alpha * 255)
}

function numberOr(value: number | undefined, fallback: number): number {
  return value === undefined || Number.isNaN(value) ? fallback : value
}
