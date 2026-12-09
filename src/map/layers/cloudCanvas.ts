import { parseColor } from '@/core/utils/contrast'
import type { AnimationFrame } from '@/map/utils/animationClock'
import {
  CLOUD_CELL,
  CLOUD_STILL_TIME,
  MIN_DENSITY,
  blendedNoise,
  cloudAlpha,
  cloudDrift,
  densityOf,
  flowPhases,
  type FlowPhases,
} from '@/map/utils/cloudTexture'
import { isMaskAllowed, rasterizeFieldMask } from '@/map/utils/fieldMask'
import type { ParticleView } from '@/map/utils/particles'
import {
  fromMercator,
  sampleFieldBand,
  sampleVectorField,
  type VectorField,
} from '@/map/utils/vectorField'
import { devicePixelRatio, type FieldPainter } from './fieldPainter'
import type { ResolvedClouds } from './style/clouds'
import type { ResolvedLayerAnimation } from './style/resolve'

/**
 * Pinta el velo de una capa `'vectorfield'` (nubes o calima) en su canvas,
 * igual en los dos motores (el mismo canvas que las partículas).
 *
 * Al cambiar la vista o el estilo se lee, en celdas de 4 px, la densidad de
 * la banda y cuánto avanza la textura por segundo con el viento de cada
 * una. En cada fotograma se calcula la textura de cada celda con algo de
 * velo (`cloudTexture.ts`) en un canvas pequeño, un píxel por celda, que se
 * dibuja estirado y suavizado, con la sombra debajo si la lleva. Quieto, se
 * pinta una vez un instante fijo.
 */

/** Paso más largo que se avanza de una vez, en segundos (tras una pausa o una pestaña oculta). */
const MAX_STEP = 0.1
/** Color y opacidad de la sombra de las nubes: oscura en los dos temas, como la de verdad. */
const SHADOW_RGB: [number, number, number] = [15, 23, 42]
const SHADOW_OPACITY = 0.3
/** Desplazamiento de la sombra, en píxeles: hacia abajo y a la derecha, con luz del noroeste. */
const SHADOW_OFFSET: [number, number] = [3, 4]

/** Opciones de {@link createCloudCanvas}. */
export interface CloudCanvasOptions {
  /** El canvas donde se pinta. */
  canvas: HTMLCanvasElement
  /** El campo, con su máscara. */
  field: VectorField
  /** El velo resuelto de ahora (cambia con el tema y el estilo). */
  clouds: () => ResolvedClouds
  /** El control de animación de la capa. */
  animation: () => ResolvedLayerAnimation
  /** Píxeles del dispositivo por píxel CSS. @default window.devicePixelRatio */
  pixelRatio?: number
  /** Crea los canvas pequeños de la textura (falsos en los tests). @default document.createElement */
  createCanvas?: () => HTMLCanvasElement
}

/** Un canvas pequeño, un píxel por celda, con su imagen. */
interface Texture {
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  image: ImageData
}

/** Lo que se prepara para una vista y un estilo. */
interface CloudScene {
  view: ParticleView
  columns: number
  rows: number
  /** Densidad de cada celda, de 0 a 1 (0 fuera de la máscara o sin dato). */
  density: Float32Array
  /** Píxeles por segundo que avanza la textura en cada celda, en pantalla (y hacia abajo). */
  driftX: Float32Array
  driftY: Float32Array
  /** Píxel del mundo de la esquina de la vista: ancla la textura al terreno. */
  origin: [number, number]
  /** Dirección unitaria del viento medio de la vista, en pantalla. */
  direction: [number, number]
  /** El color del velo, en RGB. */
  rgb: [number, number, number]
  texture: Texture | null
  shadow: Texture | null
}

/**
 * Crea el pintor del velo de un campo en un canvas.
 *
 * @param options - El canvas, el campo, el estilo y el control de animación.
 * @returns Cómo cambiar la vista, pintar fotogramas y repintar con otro estilo.
 */
export function createCloudCanvas(options: CloudCanvasOptions): FieldPainter {
  const { canvas, field } = options
  const context = canvas.getContext('2d')
  let view: ParticleView | null = null
  let scene: CloudScene | null = null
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
    prepare()
  }

  function prepare(): void {
    lastTime = null
    isStillDrawn = false
    scene = view ? buildScene(view, options.clouds()) : null
    if (context && view) context.clearRect(0, 0, view.width, view.height)
  }

  function frame({ time, isStill }: AnimationFrame): boolean {
    if (!context || !view) return false
    if (isStill || options.animation().isPaused) return drawStill()
    isStillDrawn = false
    const elapsed = lastTime === null ? 0 : Math.min(MAX_STEP, Math.max(0, time - lastTime))
    lastTime = time
    if (!scene) return false
    phaseTime += elapsed * options.clouds().speed * options.animation().speed
    paint(context, scene, phaseTime)
    return true
  }

  function drawStill(): boolean {
    lastTime = null
    if (isStillDrawn || !context) return false
    isStillDrawn = true
    if (scene) paint(context, scene, CLOUD_STILL_TIME)
    return true
  }

  function buildScene(current: ParticleView, clouds: ResolvedClouds): CloudScene {
    const columns = Math.max(1, Math.ceil(current.width / CLOUD_CELL))
    const rows = Math.max(1, Math.ceil(current.height / CLOUD_CELL))
    const worldSize = current.width / (current.x1 - current.x0)
    const sampled = sampleCells(current, clouds, columns, rows)
    return {
      view: current,
      columns,
      rows,
      ...sampled,
      origin: [current.x0 * worldSize, current.y0 * worldSize],
      rgb: rgbOf(clouds.color),
      texture: createTexture(columns, rows),
      shadow: clouds.shadow ? createTexture(columns, rows) : null,
    }
  }

  /** La densidad y el avance de cada celda, y el viento medio de las que tienen velo. */
  function sampleCells(
    current: ParticleView,
    clouds: ResolvedClouds,
    columns: number,
    rows: number,
  ): Pick<CloudScene, 'density' | 'driftX' | 'driftY' | 'direction'> {
    const size = columns * rows
    const density = new Float32Array(size)
    const driftX = new Float32Array(size)
    const driftY = new Float32Array(size)
    const mask = rasterizeFieldMask(field.mask, current)
    const range = rangeOf(clouds)
    let sumX = 0
    let sumY = 0
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = (column + 0.5) * CLOUD_CELL
        const y = (row + 0.5) * CLOUD_CELL
        if (!isMaskAllowed(mask, x, y)) continue
        const [lng, lat] = fromMercator({
          x: current.x0 + (x / current.width) * (current.x1 - current.x0),
          y: current.y0 + (y / current.height) * (current.y1 - current.y0),
        })
        const velocity = sampleVectorField(field, lng, lat)
        if (!velocity) continue
        const index = row * columns + column
        density[index] = densityAt(clouds, range, lng, lat)
        const [x0, y0] = cloudDrift(velocity[0], velocity[1], field.maxSpeed)
        driftX[index] = x0
        driftY[index] = y0
        if ((density[index] ?? 0) < MIN_DENSITY) continue
        sumX += velocity[0]
        sumY -= velocity[1]
      }
    }
    const length = Math.hypot(sumX, sumY)
    const direction: [number, number] = length > 0 ? [sumX / length, sumY / length] : [1, 0]
    return { density, driftX, driftY, direction }
  }

  function densityAt(
    clouds: ResolvedClouds,
    range: [number, number],
    lng: number,
    lat: number,
  ): number {
    if (clouds.band === null) return 1
    return densityOf(sampleFieldBand(field, clouds.band, lng, lat) ?? Number.NaN, range)
  }

  function rangeOf(clouds: ResolvedClouds): [number, number] {
    if (clouds.range) return clouds.range
    return clouds.band === null ? [0, 1] : (field.ranges[clouds.band] ?? [0, 1])
  }

  function createTexture(columns: number, rows: number): Texture | null {
    const small = options.createCanvas?.() ?? document.createElement('canvas')
    small.width = columns
    small.height = rows
    const smallContext = small.getContext('2d')
    if (!smallContext) return null
    return {
      canvas: small,
      context: smallContext,
      image: smallContext.createImageData(columns, rows),
    }
  }

  /** RGB de un color CSS: el contexto lo normaliza (nombres, `hsl()`...) antes de leerlo. */
  function rgbOf(color: string): [number, number, number] {
    try {
      if (context) context.fillStyle = color
      return parseColor(context ? String(context.fillStyle) : color)
    } catch {
      return [255, 255, 255]
    }
  }

  function paint(ctx: CanvasRenderingContext2D, current: CloudScene, time: number): void {
    const { texture, shadow } = current
    ctx.clearRect(0, 0, current.view.width, current.view.height)
    if (!texture) return
    writeTexture(current, texture, shadow, flowPhases(time))
    ctx.imageSmoothingEnabled = true
    const { width, height } = current.view
    if (shadow) {
      shadow.context.putImageData(shadow.image, 0, 0)
      ctx.drawImage(shadow.canvas, SHADOW_OFFSET[0], SHADOW_OFFSET[1], width, height)
    }
    texture.context.putImageData(texture.image, 0, 0)
    ctx.drawImage(texture.canvas, 0, 0, width, height)
  }

  /** Escribe la opacidad del velo (y de su sombra) en cada celda. */
  function writeTexture(
    current: CloudScene,
    texture: Texture,
    shadow: Texture | null,
    phases: FlowPhases,
  ): void {
    const clouds = options.clouds()
    const data = texture.image.data
    const shadowData = shadow?.image.data
    const [red, green, blue] = current.rgb
    for (let index = 0; index < current.density.length; index++) {
      const alpha = alphaAt(current, clouds, index, phases) * clouds.opacity
      const offset = index * 4
      data[offset] = red
      data[offset + 1] = green
      data[offset + 2] = blue
      data[offset + 3] = Math.round(alpha * 255)
      if (!shadowData) continue
      shadowData[offset] = SHADOW_RGB[0]
      shadowData[offset + 1] = SHADOW_RGB[1]
      shadowData[offset + 2] = SHADOW_RGB[2]
      shadowData[offset + 3] = Math.round(alpha * SHADOW_OPACITY * 255)
    }
  }

  /** La mezcla de las dos capas de la textura, cada una movida con el viento de la celda. */
  function alphaAt(
    current: CloudScene,
    clouds: ResolvedClouds,
    index: number,
    phases: FlowPhases,
  ): number {
    const density = current.density[index] ?? 0
    if (density < MIN_DENSITY) return 0
    const column = index % current.columns
    const row = (index - column) / current.columns
    const x = current.origin[0] + (column + 0.5) * CLOUD_CELL
    const y = current.origin[1] + (row + 0.5) * CLOUD_CELL
    const drift: [number, number] = [current.driftX[index] ?? 0, current.driftY[index] ?? 0]
    const noise = blendedNoise(clouds.look, [x, y], drift, phases, clouds.scale, current.direction)
    return cloudAlpha(clouds.look, density, noise)
  }

  /** Vuelve a leer la densidad y el avance de cada celda; la textura sigue por donde iba. */
  function fieldChanged(): void {
    scene = view ? buildScene(view, options.clouds()) : null
    isStillDrawn = false
  }

  return { setView, frame, restyle, fieldChanged }
}
