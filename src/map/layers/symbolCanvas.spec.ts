import { describe, expect, it } from 'vitest'
import { prepareFieldMask } from '@/map/utils/fieldMask'
import type { ParticleView } from '@/map/utils/particles'
import { parseVectorField, toMercator, type VectorField } from '@/map/utils/vectorField'
import { fakeContext } from './particleCanvas.fixtures'
import {
  resolveArrows,
  resolveBarbs,
  resolveStreamlines,
  type FieldSymbols,
} from './style/fieldSymbols'
import type { ResolvedLayerAnimation } from './style/resolve'
import { createSymbolCanvas } from './symbolCanvas'

function identity(color: string): string {
  return color
}

function fakeCanvas(context: ReturnType<typeof fakeContext> | null) {
  return { width: 0, height: 0, getContext: () => context } as unknown as HTMLCanvasElement
}

/** Calma en la mitad oeste y viento hacia el este que crece hasta 20 m/s en la mitad este. */
const FIELD = parseVectorField({
  bbox: [-10, -10, 10, 10],
  width: 3,
  height: 2,
  u: [0, 0, 20, 0, 0, 20],
  v: [0, 0, 0, 0, 0, 0],
})

function viewOf(west: number, north: number, east: number, south: number): ParticleView {
  const northWest = toMercator(west, north)
  const southEast = toMercator(east, south)
  return {
    x0: northWest.x,
    y0: northWest.y,
    x1: southEast.x,
    y1: southEast.y,
    width: 200,
    height: 200,
  }
}
const VIEW = viewOf(-8, 8, 8, -8)

function setup(
  first: FieldSymbols,
  field: VectorField = FIELD,
  animation?: () => ResolvedLayerAnimation,
) {
  const context = fakeContext()
  let symbols = first
  const painter = createSymbolCanvas({
    canvas: fakeCanvas(context),
    field,
    symbols: () => symbols,
    animation,
    pixelRatio: 1,
  })
  return { context, painter, setSymbols: (next: FieldSymbols) => (symbols = next) }
}

const ARROWS: FieldSymbols = { kind: 'arrows', arrows: resolveArrows({ spacing: 40 }, identity) }
const BARBS: FieldSymbols = { kind: 'barbs', barbs: resolveBarbs({ spacing: 40 }, identity) }
const STREAMLINES: FieldSymbols = {
  kind: 'streamlines',
  streamlines: resolveStreamlines({ spacing: 25 }, identity),
}
const STILL = { time: 0, isStill: false }

describe('createSymbolCanvas', () => {
  it('paints nothing before it has a view or without a context', () => {
    const { painter } = setup(ARROWS)
    expect(painter.frame(STILL)).toBe(false)
    const blind = createSymbolCanvas({
      canvas: fakeCanvas(null),
      field: FIELD,
      symbols: () => ARROWS,
    })
    blind.setView(VIEW)
    expect(blind.frame(STILL)).toBe(false)
  })

  it('paints once per view and style, not on every frame', () => {
    const { painter, context } = setup(ARROWS)
    painter.setView(VIEW)
    expect(painter.frame(STILL)).toBe(true)
    expect(painter.frame({ time: 1, isStill: false })).toBe(false)
    expect(painter.frame({ time: 2, isStill: true })).toBe(false)
    painter.restyle()
    expect(painter.frame(STILL)).toBe(true)
    painter.setView(VIEW)
    expect(painter.frame(STILL)).toBe(true)
    expect(context.clearRect).toHaveBeenCalledTimes(3)
  })

  it('draws an arrow head at the grid points with enough speed', () => {
    const { painter, context } = setup(ARROWS)
    painter.setView(VIEW)
    painter.frame(STILL)
    // 5 × 5 centros; en la mitad oeste no hay viento y no se pintan.
    expect(context.fill.mock.calls.length).toBeGreaterThan(10)
    expect(context.fill.mock.calls.length).toBeLessThan(25)
  })

  it('points the arrows the way the field goes', () => {
    const { painter, context } = setup(ARROWS)
    painter.setView(VIEW)
    painter.frame(STILL)
    // El trazo de cada flecha va de oeste a este: acaba más a la derecha de donde empieza.
    const starts = context.moveTo.mock.calls
    const ends = context.lineTo.mock.calls
    expect((ends[0]?.[0] ?? 0) > (starts[0]?.[0] ?? 0)).toBe(true)
  })

  it('leaves out what the mask hides', () => {
    const square = (w: number, s: number, e: number, n: number) => ({
      type: 'Polygon',
      coordinates: [
        [
          [w, s],
          [e, s],
          [e, n],
          [w, n],
          [w, s],
        ],
      ],
    })
    const masked = { ...FIELD, mask: prepareFieldMask({ inside: square(20, 20, 30, 30) }) }
    const { painter, context } = setup(ARROWS, masked)
    painter.setView(VIEW)
    painter.frame(STILL)
    expect(context.fill).not.toHaveBeenCalled()
  })

  it('draws barbs with pennants for the strong wind and calm circles where there is none', () => {
    const { painter, context } = setup(BARBS)
    painter.setView(VIEW)
    painter.frame(STILL)
    // Al este hay más de 30 kt (barbas), y en la columna del oeste, calma.
    expect(context.arc).toHaveBeenCalled()
    expect(context.stroke.mock.calls.length).toBeGreaterThan(10)
  })

  it('puts the barbs on the other side of the staff in the southern hemisphere', () => {
    const southern = viewOf(2, -2, 8, -8)
    const northern = viewOf(2, 8, 8, 2)
    function firstFeather(view: ParticleView): number {
      const { painter, context } = setup(BARBS)
      painter.setView(view)
      painter.frame(STILL)
      // El asta va hacia el oeste (de dónde viene); la primera barba se aparta de ella en y.
      const staffEnd = context.lineTo.mock.calls[0] ?? [0, 0]
      const feather = context.lineTo.mock.calls[1] ?? [0, 0]
      return Math.sign((feather[1] ?? 0) - (staffEnd[1] ?? 0))
    }
    expect(firstFeather(southern)).toBe(-firstFeather(northern))
  })

  it('draws streamlines with arrow heads, and without them when asked', () => {
    const withHeads = setup(STREAMLINES)
    withHeads.painter.setView(VIEW)
    withHeads.painter.frame(STILL)
    expect(withHeads.context.stroke).toHaveBeenCalled()
    expect(withHeads.context.fill).toHaveBeenCalled()
    const plain = setup({
      kind: 'streamlines',
      streamlines: resolveStreamlines({ spacing: 25, arrows: false }, identity),
    })
    plain.painter.setView(VIEW)
    plain.painter.frame(STILL)
    expect(plain.context.stroke).toHaveBeenCalled()
    expect(plain.context.fill).not.toHaveBeenCalled()
  })

  it('colors by speed with a ramp', () => {
    const color = {
      property: 'speed',
      steps: [[10, '#ff0000']] as [number, string][],
      default: '#0000ff',
    }
    const { painter, context } = setup({
      kind: 'streamlines',
      streamlines: resolveStreamlines({ spacing: 25, color }, identity),
    })
    painter.setView(VIEW)
    painter.frame(STILL)
    expect(new Set(context.strokes)).toEqual(new Set(['#0000ff', '#ff0000']))
  })

  it('takes the new symbol after a restyle', () => {
    const { painter, context, setSymbols } = setup(ARROWS)
    painter.setView(VIEW)
    painter.frame(STILL)
    context.arc.mockClear()
    setSymbols(BARBS)
    painter.restyle()
    painter.frame(STILL)
    expect(context.arc).toHaveBeenCalled()
  })
})

/** Viento hacia el este en toda la vista, más fuerte al este: líneas largas y rectas. */
const BREEZE = parseVectorField({
  bbox: [-10, -10, 10, 10],
  width: 2,
  height: 2,
  u: [5, 20, 5, 20],
  v: [0, 0, 0, 0],
})

function flowing(speed = 1): FieldSymbols {
  return {
    kind: 'streamlines',
    streamlines: resolveStreamlines({ spacing: 25, flow: { speed } }, identity),
  }
}

/** Lo que pinta un fotograma: la opacidad y los trozos de cada trazo. */
function record(context: ReturnType<typeof fakeContext>, paint: () => void): string {
  context.strokeAlphas.length = 0
  context.moveTo.mockClear()
  const counts: number[] = []
  let before = 0
  context.stroke.mockImplementation(() => {
    context.strokeAlphas.push(context.globalAlpha)
    counts.push(context.moveTo.mock.calls.length - before)
    before = context.moveTo.mock.calls.length
  })
  paint()
  return JSON.stringify(context.strokeAlphas.map((alpha, index) => [alpha, counts[index]]))
}

describe('createSymbolCanvas · streamlines flow', () => {
  it('repaints every frame: faint lines and gusts over them, without arrow heads', () => {
    const { painter, context } = setup(flowing(), BREEZE)
    painter.setView(VIEW)
    expect(painter.frame({ time: 0, isStill: false })).toBe(true)
    expect(painter.frame({ time: 0.05, isStill: false })).toBe(true)
    expect(context.strokeAlphas).toContain(0.25)
    expect(context.strokeAlphas.some((alpha) => alpha > 0.25 && alpha <= 1)).toBe(true)
    expect(context.fill).not.toHaveBeenCalled()
    expect(context.globalAlpha).toBe(1)
  })

  it('moves the gusts as the clock runs', () => {
    const { painter, context } = setup(flowing(), BREEZE)
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: false })
    const first = record(context, () => painter.frame({ time: 0.1, isStill: false }))
    const second = record(context, () => painter.frame({ time: 0.2, isStill: false }))
    expect(second).not.toBe(first)
  })

  it('multiplies its own speed by the speed of the layer animation', () => {
    function frames(speed: number, layerSpeed: number): string {
      const { painter, context } = setup(flowing(speed), BREEZE, () => ({
        speed: layerSpeed,
        isPaused: false,
      }))
      painter.setView(VIEW)
      painter.frame({ time: 0, isStill: false })
      return record(context, () => painter.frame({ time: 0.1, isStill: false }))
    }
    expect(frames(2, 1)).toBe(frames(1, 2))
    expect(frames(1, 1)).not.toBe(frames(2, 1))
  })

  it.each([
    ['still', { time: 0, isStill: true }, false],
    ['paused', { time: 0, isStill: false }, true],
  ])('paints the still lines once, with arrow heads, when %s', (_case, at, isPaused) => {
    const { painter, context } = setup(flowing(), BREEZE, () => ({ speed: 1, isPaused }))
    painter.setView(VIEW)
    expect(painter.frame(at)).toBe(true)
    expect(context.fill).toHaveBeenCalled()
    expect(new Set(context.strokeAlphas)).toEqual(new Set([1]))
    expect(painter.frame({ ...at, time: 1 })).toBe(false)
  })

  it('goes back to moving after being still', () => {
    let isPaused = true
    const { painter } = setup(flowing(), BREEZE, () => ({ speed: 1, isPaused }))
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: false })
    isPaused = false
    expect(painter.frame({ time: 0.1, isStill: false })).toBe(true)
    expect(painter.frame({ time: 0.2, isStill: false })).toBe(true)
  })
})
