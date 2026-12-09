import type { AnimationFrame } from '@/map/utils/animationClock'
import { isMaskAllowed, rasterizeFieldMask, type ViewMask } from '@/map/utils/fieldMask'
import {
  anchoredGrid,
  arrowLength,
  barbParts,
  toKnots,
  type BarbParts,
} from '@/map/utils/fieldSymbols'
import type { ParticleView } from '@/map/utils/particles'
import {
  FLOW_PIXELS_PER_SECOND,
  gustAlpha,
  lineOffset,
  travelTimes,
} from '@/map/utils/streamlineFlow'
import { traceStreamlines, type StreamlinePoint } from '@/map/utils/streamlines'
import {
  fromMercator,
  sampleFieldBand,
  sampleVectorField,
  type VectorField,
} from '@/map/utils/vectorField'
import { SPEED_BAND } from '@/map/utils/vectorFieldBands'
import { devicePixelRatio, type FieldPainter } from './fieldPainter'
import type { ResolvedLayerAnimation } from './style/resolve'
import type {
  FieldSymbols,
  ResolvedArrows,
  ResolvedBarbs,
  ResolvedStreamlines,
} from './style/fieldSymbols'
import { symbolColorOf } from './style/fieldSymbols'
import { particleColorScale, type ParticleColorScale } from './style/particles'

/**
 * Pinta los símbolos de una capa `'vectorfield'` (flechas, barbas o líneas
 * de corriente) en su canvas, igual en los dos motores (el mismo canvas que
 * las partículas). Se pintan una vez al cambiar la vista o el estilo, y no
 * gastan nada en los demás fotogramas: sirven igual quietos, al exportar y
 * con movimiento reducido. Solo las líneas con `flow` se repintan en cada
 * fotograma, sobre las líneas ya trazadas para la vista.
 */

/** Ángulo de las alas de la punta de una flecha, a cada lado del trazo (radianes). */
const HEAD_ANGLE = 0.45
/** Largo de la punta de una flecha: fijo más una parte del largo de la flecha. */
const HEAD_BASE = 5
const HEAD_RATIO = 0.18
/** Largo del asta de una barba: una parte de la separación, con un tope. */
const BARB_STAFF_RATIO = 0.72
const BARB_STAFF_MAX = 30
/** Radio del círculo de calma de una barba. */
const CALM_RADIUS = 3
/** Píxeles entre dos puntas de flecha de una línea de corriente, y dónde va la primera. */
const STREAMLINE_HEAD_EVERY = 90
const STREAMLINE_HEAD_FIRST = 45
/** Grosor de una línea de corriente: de 0,75 a 1,5 veces `width` según la velocidad. */
const STREAMLINE_WIDTH_MIN = 0.75
const STREAMLINE_WIDTH_RANGE = 0.75
/** Tramos de grosor en que se agrupan los trozos de las líneas de corriente (un trazo por tramo). */
const WIDTH_BUCKETS = 4
/** Opacidad de las líneas en movimiento, debajo de las ráfagas. */
const FLOW_BASE_ALPHA = 0.25
/** Grosor de una ráfaga, en múltiplos del de su línea. */
const FLOW_GUST_WIDTH = 1.6
/** Segundos como mucho entre dos fotogramas: tras una pausa larga, las ráfagas no saltan. */
const FLOW_MAX_STEP = 0.1
/** El control de animación cuando no se pasa ninguno. */
const RUNNING: ResolvedLayerAnimation = { speed: 1, isPaused: false }

/** Opciones de {@link createSymbolCanvas}. */
export interface SymbolCanvasOptions {
  /** El canvas donde se pinta. */
  canvas: HTMLCanvasElement
  /** El campo, con su máscara. */
  field: VectorField
  /** El símbolo resuelto de ahora (cambia con el tema y el estilo). */
  symbols: () => FieldSymbols
  /** El control de animación de la capa (para `streamlines.flow`). @default En marcha, a velocidad 1 */
  animation?: () => ResolvedLayerAnimation
  /** Píxeles del dispositivo por píxel CSS. @default window.devicePixelRatio */
  pixelRatio?: number
}

/** El campo en un píxel de la vista. */
interface FieldSample {
  /** Hacia el este y hacia el norte, en las unidades de los datos. */
  u: number
  v: number
  lng: number
  lat: number
}

/** Un trozo de una línea de corriente, con lo que hace falta para pintarlo en cada fotograma. */
interface StreamlineSegment {
  from: StreamlinePoint
  to: StreamlinePoint
  color: string
  /** Tramo de grosor, de 0 a `WIDTH_BUCKETS - 1`. */
  bucket: number
  /** Tiempo de viaje en `to`, ya con el desfase de su línea. */
  travel: number
}

/** Las líneas de corriente trazadas para una vista y un estilo. */
interface StreamlineScene {
  lines: StreamlinePoint[][]
  segments: StreamlineSegment[]
}

/** Color, grosor y opacidad de un grupo de trozos que se pintan con un solo trazo. */
interface StrokeGroup {
  color: string
  width: number
  alpha: number
  segments: StreamlineSegment[]
}

/**
 * Crea el pintor de los símbolos quietos de un campo en un canvas.
 *
 * @param options - El canvas, el campo y el símbolo.
 * @returns Cómo cambiar la vista, pintar (solo si hace falta) y repintar con otro estilo.
 */
export function createSymbolCanvas(options: SymbolCanvasOptions): FieldPainter {
  const { canvas, field } = options
  const context = canvas.getContext('2d')
  let view: ParticleView | null = null
  let mask: ViewMask | null = null
  let isDirty = false
  /** Lo pintado ahora: quieto (no hace falta repintar) o en movimiento. */
  let drawn: 'still' | 'moving' | null = null
  let painter: SymbolPainter | null = null
  let scene: StreamlineScene | null = null
  let flowTime = 0
  let lastTime: number | null = null

  function setView(next: ParticleView): void {
    view = next
    const ratio = devicePixelRatio(options.pixelRatio)
    canvas.width = Math.max(1, Math.round(next.width * ratio))
    canvas.height = Math.max(1, Math.round(next.height * ratio))
    context?.setTransform(ratio, 0, 0, ratio, 0, 0)
    mask = rasterizeFieldMask(field.mask, next)
    isDirty = true
  }

  function restyle(): void {
    isDirty = true
  }

  function frame({ time, isStill }: AnimationFrame): boolean {
    if (!context || !view) return false
    const symbols = options.symbols()
    if (isDirty) prepare(context, view, symbols)
    const animation = options.animation?.() ?? RUNNING
    const flow = symbols.kind === 'streamlines' ? symbols.streamlines.flow : null
    if (!flow || isStill || animation.isPaused) return paintStill(symbols)
    const elapsed = lastTime === null ? 0 : Math.min(FLOW_MAX_STEP, Math.max(0, time - lastTime))
    lastTime = time
    flowTime += elapsed * flow.speed * animation.speed
    if (!painter || !scene || symbols.kind !== 'streamlines') return false
    drawn = 'moving'
    painter.context.clearRect(0, 0, painter.view.width, painter.view.height)
    paintFlow(painter, scene, symbols.streamlines)
    return true
  }

  /** Vuelve a preparar la escala de colores y, si son líneas, a trazarlas para la vista. */
  function prepare(
    ctx: CanvasRenderingContext2D,
    current: ParticleView,
    symbols: FieldSymbols,
  ): void {
    isDirty = false
    drawn = null
    const { color, colorBy } = symbolColorOf(symbols)
    const scale = particleColorScale({ color, colorBy }, field.ranges[colorBy] ?? [0, 0])
    painter = { context: ctx, view: current, scale, colorBy }
    scene =
      symbols.kind === 'streamlines' ? buildStreamlineScene(painter, symbols.streamlines) : null
  }

  function paintStill(symbols: FieldSymbols): boolean {
    lastTime = null
    if (!painter || drawn === 'still') return false
    drawn = 'still'
    painter.context.clearRect(0, 0, painter.view.width, painter.view.height)
    if (symbols.kind === 'arrows') paintArrows(painter, symbols.arrows)
    else if (symbols.kind === 'barbs') paintBarbs(painter, symbols.barbs)
    else if (scene) paintStreamlines(painter, scene, symbols.streamlines)
    return true
  }

  /** El campo en un píxel, o `null` sin dato o fuera de la máscara. */
  function sampleAt(current: ParticleView, x: number, y: number): FieldSample | null {
    if (!isMaskAllowed(mask, x, y)) return null
    const [lng, lat] = fromMercator({
      x: current.x0 + (x / current.width) * (current.x1 - current.x0),
      y: current.y0 + (y / current.height) * (current.y1 - current.y0),
    })
    const velocity = sampleVectorField(field, lng, lat)
    return velocity ? { u: velocity[0], v: velocity[1], lng, lat } : null
  }

  function colorAt(painter: SymbolPainter, sample: FieldSample): string | null {
    const value =
      painter.colorBy === SPEED_BAND
        ? Math.hypot(sample.u, sample.v)
        : (sampleFieldBand(field, painter.colorBy, sample.lng, sample.lat) ?? Number.NaN)
    const bucket = painter.scale.bucketOf(value)
    return bucket < 0 ? null : (painter.scale.colors[bucket] ?? null)
  }

  function paintArrows(painter: SymbolPainter, arrows: ResolvedArrows): void {
    const { context: ctx } = painter
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = arrows.width
    for (const [x, y] of anchoredGrid(painter.view, arrows.spacing)) {
      const sample = sampleAt(painter.view, x, y)
      const color = sample ? colorAt(painter, sample) : null
      if (!sample || !color) continue
      const speed = Math.hypot(sample.u, sample.v)
      const length = arrowLength(speed, field.maxSpeed, arrows.spacing, arrows.length)
      if (length === null) continue
      ctx.strokeStyle = color
      ctx.fillStyle = color
      drawArrow(ctx, x, y, Math.atan2(-sample.v, sample.u), length, arrows.width)
    }
  }

  function paintBarbs(painter: SymbolPainter, barbs: ResolvedBarbs): void {
    const { context: ctx } = painter
    const staff = Math.min(BARB_STAFF_MAX, barbs.spacing * BARB_STAFF_RATIO)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = barbs.width
    for (const [x, y] of anchoredGrid(painter.view, barbs.spacing)) {
      const sample = sampleAt(painter.view, x, y)
      const color = sample ? colorAt(painter, sample) : null
      if (!sample || !color) continue
      ctx.strokeStyle = color
      ctx.fillStyle = color
      const parts = barbParts(toKnots(Math.hypot(sample.u, sample.v), barbs.units))
      // El asta apunta hacia de dónde viene: al revés que (u, v), con y de pantalla hacia abajo.
      const angle = Math.atan2(sample.v, -sample.u)
      drawBarb(ctx, { x, y, angle, staff, isSouthern: sample.lat < 0 }, parts)
    }
  }

  function buildStreamlineScene(
    current: SymbolPainter,
    streamlines: ResolvedStreamlines,
  ): StreamlineScene {
    const { view: area } = current
    const lines = traceStreamlines(
      (x, y) => {
        const sample = sampleAt(area, x, y)
        const speed = sample ? Math.hypot(sample.u, sample.v) : 0
        // Sin velocidad no hay dirección: la línea se para ahí.
        if (!sample || !(speed > field.maxSpeed * 1e-3)) return null
        return [sample.u / speed, -sample.v / speed, speed]
      },
      { width: area.width, height: area.height, spacing: streamlines.spacing },
    )
    const segments: StreamlineSegment[] = []
    lines.forEach((line, lineIndex) => {
      const travel = travelTimes(line, field.maxSpeed)
      const offset = lineOffset(lineIndex)
      for (let index = 1; index < line.length; index++) {
        const from = line[index - 1]
        const to = line[index]
        const color = to ? streamlineColor(current, to) : null
        if (!from || !to || !color) continue
        const bucket = widthBucket(to.value)
        segments.push({ from, to, color, bucket, travel: (travel[index] ?? 0) - offset })
      }
    })
    return { lines, segments }
  }

  function paintStreamlines(
    current: SymbolPainter,
    lines: StreamlineScene,
    streamlines: ResolvedStreamlines,
  ): void {
    strokeGroups(
      current.context,
      groupSegments(lines.segments, streamlines, () => 1),
    )
    if (streamlines.arrows) paintStreamlineHeads(current, lines.lines, streamlines)
  }

  /** Las líneas tenues y, encima, las ráfagas: más gruesas y con la estela en escalones de opacidad. */
  function paintFlow(
    current: SymbolPainter,
    lines: StreamlineScene,
    streamlines: ResolvedStreamlines,
  ): void {
    strokeGroups(
      current.context,
      groupSegments(lines.segments, streamlines, () => FLOW_BASE_ALPHA),
    )
    const head = flowTime * FLOW_PIXELS_PER_SECOND
    const gusts = groupSegments(lines.segments, streamlines, (segment) =>
      gustAlpha(segment.travel, head),
    )
    for (const group of gusts) group.width *= FLOW_GUST_WIDTH
    strokeGroups(current.context, gusts)
  }

  /** Agrupa los trozos por color, grosor y opacidad (sin los de opacidad 0). */
  function groupSegments(
    segments: readonly StreamlineSegment[],
    streamlines: ResolvedStreamlines,
    alphaOf: (segment: StreamlineSegment) => number,
  ): StrokeGroup[] {
    const groups = new Map<string, StrokeGroup>()
    for (const segment of segments) {
      const alpha = alphaOf(segment)
      if (!(alpha > 0)) continue
      const key = `${segment.color}|${segment.bucket}|${alpha}`
      const group = groups.get(key)
      if (group) {
        group.segments.push(segment)
        continue
      }
      const width = streamlines.width * widthFactor((segment.bucket + 0.5) / WIDTH_BUCKETS)
      groups.set(key, { color: segment.color, width, alpha, segments: [segment] })
    }
    return [...groups.values()]
  }

  function paintStreamlineHeads(
    painter: SymbolPainter,
    lines: StreamlinePoint[][],
    streamlines: ResolvedStreamlines,
  ): void {
    for (const line of lines) {
      let travelled = STREAMLINE_HEAD_EVERY - STREAMLINE_HEAD_FIRST
      for (let index = 1; index < line.length - 1; index++) {
        const previous = line[index - 1]
        const point = line[index]
        const next = line[index + 1]
        if (!previous || !point || !next) continue
        travelled += Math.hypot(point.x - previous.x, point.y - previous.y)
        if (travelled < STREAMLINE_HEAD_EVERY) continue
        travelled = 0
        const color = streamlineColor(painter, point)
        if (!color) continue
        painter.context.fillStyle = color
        const angle = Math.atan2(next.y - previous.y, next.x - previous.x)
        const size = HEAD_BASE + streamlines.width * widthFactor(ratioOf(point.value))
        drawHead(painter.context, point.x, point.y, angle, size)
      }
    }
  }

  function streamlineColor(painter: SymbolPainter, point: StreamlinePoint): string | null {
    const sample = sampleAt(painter.view, point.x, point.y)
    return sample ? colorAt(painter, sample) : null
  }

  function ratioOf(speed: number): number {
    return field.maxSpeed > 0 ? Math.min(1, speed / field.maxSpeed) : 1
  }

  function widthBucket(speed: number): number {
    return Math.min(WIDTH_BUCKETS - 1, Math.floor(ratioOf(speed) * WIDTH_BUCKETS))
  }

  return { setView, frame, restyle, fieldChanged: restyle }
}

/** Lo que necesita cada forma de pintar: el contexto, la vista y la escala de colores. */
interface SymbolPainter {
  context: CanvasRenderingContext2D
  view: ParticleView
  scale: ParticleColorScale
  colorBy: string
}

/** Un trazo por grupo: cada grupo lleva su color, su grosor y su opacidad. */
function strokeGroups(ctx: CanvasRenderingContext2D, groups: readonly StrokeGroup[]): void {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const group of groups) {
    ctx.globalAlpha = group.alpha
    ctx.strokeStyle = group.color
    ctx.lineWidth = group.width
    ctx.beginPath()
    for (const { from, to } of group.segments) {
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

function widthFactor(ratio: number): number {
  return STREAMLINE_WIDTH_MIN + STREAMLINE_WIDTH_RANGE * ratio
}

/** Una flecha centrada en (x, y): el trazo y una punta rellena. */
function drawArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
): void {
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  const headX = x + (dx * length) / 2
  const headY = y + (dy * length) / 2
  const head = HEAD_BASE + length * HEAD_RATIO + width
  ctx.beginPath()
  ctx.moveTo(x - (dx * length) / 2, y - (dy * length) / 2)
  // El trazo acaba antes de la punta para que no asome por ella.
  ctx.lineTo(headX - dx * head * 0.6, headY - dy * head * 0.6)
  ctx.stroke()
  drawHead(ctx, headX, headY, angle, head)
}

/** Una punta de flecha rellena con el vértice en (x, y). */
function drawHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
): void {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x - Math.cos(angle - HEAD_ANGLE) * size, y - Math.sin(angle - HEAD_ANGLE) * size)
  ctx.lineTo(x - Math.cos(angle + HEAD_ANGLE) * size, y - Math.sin(angle + HEAD_ANGLE) * size)
  ctx.closePath()
  ctx.fill()
}

/** Dónde va una barba: su estación, hacia dónde apunta el asta y su largo. */
interface BarbPlacement {
  x: number
  y: number
  /** Ángulo de pantalla del asta, hacia de dónde viene el viento. */
  angle: number
  staff: number
  /** En el hemisferio sur las barbas van al otro lado del asta. */
  isSouthern: boolean
}

/** Una barba: el asta y, desde su punta, los banderines, las barbas y la media barba. */
function drawBarb(ctx: CanvasRenderingContext2D, place: BarbPlacement, parts: BarbParts): void {
  const { x, y, staff } = place
  if (parts.isCalm) {
    ctx.beginPath()
    ctx.arc(x, y, CALM_RADIUS, 0, Math.PI * 2)
    ctx.stroke()
    return
  }
  const ux = Math.cos(place.angle)
  const uy = Math.sin(place.angle)
  // A la derecha del asta mirando hacia su punta (del lado de las bajas en el hemisferio norte).
  const side = place.isSouthern ? -1 : 1
  const px = -uy * side
  const py = ux * side
  const tipX = x + ux * staff
  const tipY = y + uy * staff
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(tipX, tipY)
  ctx.stroke()
  const gap = staff * 0.13
  const barb = staff * 0.42
  const flag = staff * 0.16
  let along = 0
  for (let index = 0; index < parts.pennants; index++) {
    const bx = tipX - ux * along
    const by = tipY - uy * along
    ctx.beginPath()
    ctx.moveTo(bx, by)
    ctx.lineTo(bx + px * barb - ux * flag * 0.5, by + py * barb - uy * flag * 0.5)
    ctx.lineTo(bx - ux * flag, by - uy * flag)
    ctx.closePath()
    ctx.fill()
    along += flag + gap * 0.4
  }
  ctx.beginPath()
  for (let index = 0; index < parts.barbs; index++) {
    addFeather(ctx, tipX - ux * along, tipY - uy * along, [ux, uy, px, py], barb)
    along += gap
  }
  // La media barba sola no va en la punta, para no confundirla con una entera.
  if (parts.hasHalf) {
    if (along === 0) along = gap
    addFeather(ctx, tipX - ux * along, tipY - uy * along, [ux, uy, px, py], barb / 2)
  }
  ctx.stroke()
}

/** Una barba (una línea inclinada hacia la punta del asta) en el trazado actual. */
function addFeather(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  [ux, uy, px, py]: [number, number, number, number],
  length: number,
): void {
  ctx.moveTo(x, y)
  ctx.lineTo(x + px * length + ux * length * 0.35, y + py * length + uy * length * 0.35)
}
