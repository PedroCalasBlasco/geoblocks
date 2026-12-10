import type { PrecipitationLook } from '@/map/types/style'
import type { AnimationFrame } from '@/map/utils/animationClock'
import { isMaskAllowed, rasterizeFieldMask } from '@/map/utils/fieldMask'
import type { ParticleView } from '@/map/utils/particles'
import {
  PRECIPITATION_CELL,
  dropAlpha,
  dropCount,
  dropLife,
  dropVelocity,
  flakeRadius,
  rainStreak,
  spawnWeight,
  strengthOf,
  windDrift,
} from '@/map/utils/precipitation'
import {
  fromMercator,
  sampleFieldBand,
  sampleVectorField,
  type VectorField,
} from '@/map/utils/vectorField'
import { devicePixelRatio, type FieldPainter } from './fieldPainter'
import type { ResolvedPrecipitation } from './style/precipitation'
import type { ResolvedLayerAnimation } from './style/resolve'

/**
 * Pinta la lluvia o la nieve de una capa `'vectorfield'` en su canvas, igual
 * en los dos motores (el mismo canvas que las partículas).
 *
 * Al cambiar la vista o el estilo se lee, en celdas de 8 px, la intensidad,
 * la fase (lluvia o nieve) y el arrastre del viento, y se reparten las gotas
 * al azar según la intensidad, con edades al azar para que no nazcan a la
 * vez. En cada fotograma avanzan, las que acaban su vida vuelven a nacer y se
 * pintan agrupadas por aspecto y opacidad (unos pocos trazos). Quieto, se
 * pinta una vez el reparto tal cual.
 */

/** Paso más largo que se avanza de una vez, en segundos (tras una pausa o una pestaña oculta). */
const MAX_STEP = 0.1
/** Grosor de los trazos de lluvia y del borde de los copos (px). */
const RAIN_WIDTH = 1.1
const FLAKE_BORDER = 0.7
/** Borde de los copos: oscuro y translúcido, para que el blanco se vea sobre un mapa claro. */
const FLAKE_BORDER_COLOR = 'rgba(15, 23, 42, 0.45)'
/** Margen fuera de la vista a partir del que una gota vuelve a nacer (px). */
const OUTSIDE = 20

/** Opciones de {@link createPrecipitationCanvas}. */
export interface PrecipitationCanvasOptions {
  /** El canvas donde se pinta. */
  canvas: HTMLCanvasElement
  /** El campo, con su máscara. */
  field: VectorField
  /** La precipitación resuelta de ahora (cambia con el tema y el estilo). */
  precipitation: () => ResolvedPrecipitation
  /** El control de animación de la capa. */
  animation: () => ResolvedLayerAnimation
  /** Píxeles del dispositivo por píxel CSS. @default window.devicePixelRatio */
  pixelRatio?: number
  /** Número al azar de 0 a 1 (fijo en los tests). @default Math.random */
  random?: () => number
}

/** Lo que se lee del campo para una vista y un estilo, por celdas. */
interface PrecipitationScene {
  view: ParticleView
  columns: number
  /** Intensidad de 0 a 1 de cada celda. */
  strength: Float32Array
  /** 1 si en la celda cae nieve. */
  isSnow: Uint8Array
  driftX: Float32Array
  driftY: Float32Array
  /** Suma acumulada de lo que pesa cada celda para nacer: se elige una por búsqueda binaria. */
  cumulative: Float64Array
}

/** Una gota o un copo. */
interface Drop {
  x: number
  y: number
  age: number
  life: number
  look: PrecipitationLook
  strength: number
  drift: [number, number]
  /** Fase del balanceo (copos) y radio (copos). */
  seed: number
  radius: number
}

/**
 * Crea el pintor de la precipitación de un campo en un canvas.
 *
 * @param options - El canvas, el campo, el estilo y el control de animación.
 * @returns Cómo cambiar la vista, pintar fotogramas y repintar con otro estilo.
 */
export function createPrecipitationCanvas(options: PrecipitationCanvasOptions): FieldPainter {
  const { canvas, field } = options
  const context = canvas.getContext('2d')
  const random = options.random ?? Math.random
  let view: ParticleView | null = null
  let scene: PrecipitationScene | null = null
  let drops: Drop[] = []
  let time = 0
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
    scene = view ? buildScene(view, options.precipitation()) : null
    drops = scene ? spawnAll(scene) : []
    if (context && view) context.clearRect(0, 0, view.width, view.height)
  }

  function frame({ time: now, isStill }: AnimationFrame): boolean {
    if (!context || !view) return false
    if (isStill || options.animation().isPaused) return drawStill(context, view)
    isStillDrawn = false
    const elapsed = lastTime === null ? 0 : Math.min(MAX_STEP, Math.max(0, now - lastTime))
    lastTime = now
    const step = elapsed * options.precipitation().speed * options.animation().speed
    time += step
    if (scene) advance(scene, step)
    paint(context, view)
    return true
  }

  function drawStill(ctx: CanvasRenderingContext2D, current: ParticleView): boolean {
    lastTime = null
    if (isStillDrawn) return false
    isStillDrawn = true
    paint(ctx, current)
    return true
  }

  function buildScene(current: ParticleView, style: ResolvedPrecipitation): PrecipitationScene {
    const columns = Math.max(1, Math.ceil(current.width / PRECIPITATION_CELL))
    const rows = Math.max(1, Math.ceil(current.height / PRECIPITATION_CELL))
    const size = columns * rows
    const scene: PrecipitationScene = {
      view: current,
      columns,
      strength: new Float32Array(size),
      isSnow: new Uint8Array(size),
      driftX: new Float32Array(size),
      driftY: new Float32Array(size),
      cumulative: new Float64Array(size),
    }
    const mask = rasterizeFieldMask(field.mask, current)
    const range = rangeOf(style)
    let total = 0
    for (let index = 0; index < size; index++) {
      total += readCell(scene, style, range, index, mask)
      scene.cumulative[index] = total
    }
    return scene
  }

  /** Lee una celda y devuelve lo que pesa para nacer (0 fuera de la máscara o sin dato). */
  function readCell(
    scene: PrecipitationScene,
    style: ResolvedPrecipitation,
    range: [number, number],
    index: number,
    mask: ReturnType<typeof rasterizeFieldMask>,
  ): number {
    const { view: current, columns } = scene
    const x = ((index % columns) + 0.5) * PRECIPITATION_CELL
    const y = (Math.floor(index / columns) + 0.5) * PRECIPITATION_CELL
    if (!isMaskAllowed(mask, x, y)) return 0
    const [lng, lat] = fromMercator({
      x: current.x0 + (x / current.width) * (current.x1 - current.x0),
      y: current.y0 + (y / current.height) * (current.y1 - current.y0),
    })
    const velocity = sampleVectorField(field, lng, lat)
    if (!velocity) return 0
    const value = style.band === null ? 1 : bandAt(style.band, lng, lat)
    const strength = style.band === null ? 1 : strengthOf(value, range)
    const isSnow = style.snow
      ? bandAt(style.snow.band, lng, lat) < style.snow.below
      : style.look === 'snow'
    const [driftX, driftY] = windDrift(velocity[0], velocity[1], field.maxSpeed)
    scene.strength[index] = strength
    scene.isSnow[index] = isSnow ? 1 : 0
    scene.driftX[index] = driftX
    scene.driftY[index] = driftY
    return spawnWeight(strength, isSnow ? 'snow' : 'rain')
  }

  function bandAt(band: string, lng: number, lat: number): number {
    return sampleFieldBand(field, band, lng, lat) ?? Number.NaN
  }

  function rangeOf(style: ResolvedPrecipitation): [number, number] {
    if (style.range) return style.range
    const max = style.band === null ? 1 : (field.ranges[style.band]?.[1] ?? 1)
    return [0, max]
  }

  /** Reparte todas las gotas con edades al azar, para que no nazcan ni se apaguen a la vez. */
  function spawnAll(current: PrecipitationScene): Drop[] {
    return spawnMany(current, countOf(current))
  }

  /** Cuántas gotas pide la escena: según lo que llueve en total y la densidad. */
  function countOf(current: PrecipitationScene): number {
    const total = current.cumulative[current.cumulative.length - 1] ?? 0
    return dropCount(total, options.precipitation().density)
  }

  /** `count` gotas nuevas, cada una ya a media vida para que no nazcan todas a la vez. */
  function spawnMany(current: PrecipitationScene, count: number): Drop[] {
    const list: Drop[] = []
    for (let index = 0; index < count; index++) {
      const drop = spawn(current)
      if (!drop) break
      drop.age = random() * drop.life
      list.push(drop)
    }
    return list
  }

  /** Una gota nueva en una celda elegida según lo que pesa cada una, o `null` si no llueve. */
  function spawn(current: PrecipitationScene): Drop | null {
    const total = current.cumulative[current.cumulative.length - 1] ?? 0
    if (!(total > 0)) return null
    const index = cellAt(current.cumulative, random() * total)
    const look: PrecipitationLook = current.isSnow[index] === 1 ? 'snow' : 'rain'
    const strength = current.strength[index] ?? 0
    return {
      x: ((index % current.columns) + random()) * PRECIPITATION_CELL,
      y: (Math.floor(index / current.columns) + random()) * PRECIPITATION_CELL,
      age: 0,
      life: dropLife(look, random()),
      look,
      strength,
      drift: [current.driftX[index] ?? 0, current.driftY[index] ?? 0],
      seed: random() * Math.PI * 2,
      radius: flakeRadius(strength, random()),
    }
  }

  function advance(current: PrecipitationScene, step: number): void {
    const { width, height } = current.view
    for (let index = 0; index < drops.length; index++) {
      const drop = drops[index]
      if (!drop) continue
      const [vx, vy] = dropVelocity(drop.look, drop.drift, time, drop.seed)
      drop.x += vx * step
      drop.y += vy * step
      drop.age += step
      const isOutside =
        drop.x < -OUTSIDE ||
        drop.y < -OUTSIDE ||
        drop.x > width + OUTSIDE ||
        drop.y > height + OUTSIDE
      if (drop.age < drop.life && !isOutside) continue
      const next = spawn(current)
      if (next) drops[index] = next
    }
  }

  function paint(ctx: CanvasRenderingContext2D, current: ParticleView): void {
    ctx.clearRect(0, 0, current.width, current.height)
    const style = options.precipitation()
    const groups = groupByAlpha()
    paintRain(ctx, groups.rain, style.colors.rain)
    paintSnow(ctx, groups.snow, style.colors.snow)
    ctx.globalAlpha = 1
  }

  /** Las gotas y los copos agrupados por su opacidad, sin los invisibles. */
  function groupByAlpha(): Record<PrecipitationLook, Map<number, Drop[]>> {
    const groups: Record<PrecipitationLook, Map<number, Drop[]>> = {
      rain: new Map(),
      snow: new Map(),
    }
    for (const drop of drops) {
      const alpha = dropAlpha(drop.look, drop.age, drop.life, drop.strength)
      if (!(alpha > 0)) continue
      const group = groups[drop.look].get(alpha)
      if (group) group.push(drop)
      else groups[drop.look].set(alpha, [drop])
    }
    return groups
  }

  function paintRain(
    ctx: CanvasRenderingContext2D,
    groups: Map<number, Drop[]>,
    color: string,
  ): void {
    ctx.strokeStyle = color
    ctx.lineWidth = RAIN_WIDTH
    ctx.lineCap = 'round'
    for (const [alpha, group] of groups) {
      ctx.globalAlpha = alpha
      ctx.beginPath()
      for (const drop of group) {
        const velocity = dropVelocity('rain', drop.drift, time, drop.seed)
        const [dx, dy] = rainStreak(velocity, drop.strength)
        ctx.moveTo(drop.x - dx, drop.y - dy)
        ctx.lineTo(drop.x, drop.y)
      }
      ctx.stroke()
    }
  }

  function paintSnow(
    ctx: CanvasRenderingContext2D,
    groups: Map<number, Drop[]>,
    color: string,
  ): void {
    ctx.fillStyle = color
    ctx.strokeStyle = FLAKE_BORDER_COLOR
    ctx.lineWidth = FLAKE_BORDER
    for (const [alpha, group] of groups) {
      ctx.globalAlpha = alpha
      ctx.beginPath()
      for (const drop of group) {
        ctx.moveTo(drop.x + drop.radius, drop.y)
        ctx.arc(drop.x, drop.y, drop.radius, 0, Math.PI * 2)
      }
      ctx.fill()
      ctx.stroke()
    }
  }

  /**
   * Vuelve a leer la intensidad, la cota y el viento de cada celda. Siguen las
   * gotas que caen donde aún precipita; las demás se van (quieto no
   * renacerían nunca), y el número se ajusta a lo que llueve ahora: sobran
   * las de más y las que faltan nacen donde precipita.
   */
  function fieldChanged(): void {
    scene = view ? buildScene(view, options.precipitation()) : null
    drops = scene ? resized(scene) : []
    isStillDrawn = false
  }

  function resized(current: PrecipitationScene): Drop[] {
    const kept = drops.filter((drop) => isRaining(current, drop))
    const count = countOf(current)
    if (kept.length >= count) return kept.slice(0, count)
    return [...kept, ...spawnMany(current, count - kept.length)]
  }

  /** Si en la celda de la gota se puede nacer (precipita) con el campo de ahora. */
  function isRaining(current: PrecipitationScene, drop: Drop): boolean {
    const column = Math.floor(drop.x / PRECIPITATION_CELL)
    const row = Math.floor(drop.y / PRECIPITATION_CELL)
    if (column < 0 || column >= current.columns || row < 0) return false
    const index = row * current.columns + column
    if (index >= current.cumulative.length) return false
    const before = index === 0 ? 0 : (current.cumulative[index - 1] ?? 0)
    return (current.cumulative[index] ?? 0) > before
  }

  return { setView, frame, restyle, fieldChanged }
}

/** La primera celda cuya suma acumulada pasa de `target`. */
function cellAt(cumulative: Float64Array, target: number): number {
  let low = 0
  let high = cumulative.length - 1
  while (low < high) {
    const middle = (low + high) >> 1
    if ((cumulative[middle] ?? 0) > target) high = middle
    else low = middle + 1
  }
  return low
}
