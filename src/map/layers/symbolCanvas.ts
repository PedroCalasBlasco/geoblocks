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
import { traceStreamlines, type StreamlinePoint } from '@/map/utils/streamlines'
import {
  fromMercator,
  sampleFieldBand,
  sampleVectorField,
  type VectorField,
} from '@/map/utils/vectorField'
import { SPEED_BAND } from '@/map/utils/vectorFieldBands'
import { devicePixelRatio, type FieldPainter } from './fieldPainter'
import type {
  FieldSymbols,
  ResolvedArrows,
  ResolvedBarbs,
  ResolvedStreamlines,
} from './style/fieldSymbols'
import { symbolColorOf } from './style/fieldSymbols'
import { particleColorScale, type ParticleColorScale } from './style/particles'

/**
 * Pinta los símbolos quietos de una capa `'vectorfield'` (flechas, barbas o
 * líneas de corriente) en su canvas, igual en los dos motores (el mismo
 * canvas que las partículas). Se pintan una vez al cambiar la vista o el
 * estilo, y no gastan nada en los demás fotogramas: sirven igual quietos, al
 * exportar y con movimiento reducido.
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

/** Opciones de {@link createSymbolCanvas}. */
export interface SymbolCanvasOptions {
  /** El canvas donde se pinta. */
  canvas: HTMLCanvasElement
  /** El campo, con su máscara. */
  field: VectorField
  /** El símbolo resuelto de ahora (cambia con el tema y el estilo). */
  symbols: () => FieldSymbols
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

  function frame(_frame: AnimationFrame): boolean {
    if (!context || !view || !isDirty) return false
    isDirty = false
    context.clearRect(0, 0, view.width, view.height)
    const symbols = options.symbols()
    const { color, colorBy } = symbolColorOf(symbols)
    const scale = particleColorScale({ color, colorBy }, field.ranges[colorBy] ?? [0, 0])
    const painter = { context, view, scale, colorBy }
    if (symbols.kind === 'arrows') paintArrows(painter, symbols.arrows)
    else if (symbols.kind === 'barbs') paintBarbs(painter, symbols.barbs)
    else paintStreamlines(painter, symbols.streamlines)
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

  function paintStreamlines(painter: SymbolPainter, streamlines: ResolvedStreamlines): void {
    const current = painter.view
    const lines = traceStreamlines(
      (x, y) => {
        const sample = sampleAt(current, x, y)
        const speed = sample ? Math.hypot(sample.u, sample.v) : 0
        // Sin velocidad no hay dirección: la línea se para ahí.
        if (!sample || !(speed > field.maxSpeed * 1e-3)) return null
        return [sample.u / speed, -sample.v / speed, speed]
      },
      { width: current.width, height: current.height, spacing: streamlines.spacing },
    )
    strokeStreamlines(painter, lines, streamlines)
    if (streamlines.arrows) paintStreamlineHeads(painter, lines, streamlines)
  }

  /** Un trazo por color y tramo de grosor: el color y el grosor cambian a lo largo de la línea. */
  function strokeStreamlines(
    painter: SymbolPainter,
    lines: StreamlinePoint[][],
    streamlines: ResolvedStreamlines,
  ): void {
    const groups = new Map<string, [StreamlinePoint, StreamlinePoint][]>()
    for (const line of lines) {
      for (let index = 1; index < line.length; index++) {
        const from = line[index - 1]
        const to = line[index]
        const color = to ? streamlineColor(painter, to) : null
        if (!from || !to || !color) continue
        const key = `${color}|${widthBucket(to.value)}`
        const group = groups.get(key)
        if (group) group.push([from, to])
        else groups.set(key, [[from, to]])
      }
    }
    const { context: ctx } = painter
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const [key, segments] of groups) {
      const [color = '', bucket = '0'] = key.split('|')
      ctx.strokeStyle = color
      ctx.lineWidth = streamlines.width * widthFactor((Number(bucket) + 0.5) / WIDTH_BUCKETS)
      ctx.beginPath()
      for (const [from, to] of segments) {
        ctx.moveTo(from.x, from.y)
        ctx.lineTo(to.x, to.y)
      }
      ctx.stroke()
    }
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

  return { setView, frame, restyle }
}

/** Lo que necesita cada forma de pintar: el contexto, la vista y la escala de colores. */
interface SymbolPainter {
  context: CanvasRenderingContext2D
  view: ParticleView
  scale: ParticleColorScale
  colorBy: string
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
