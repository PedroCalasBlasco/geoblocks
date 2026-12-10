import { describe, expect, it } from 'vitest'
import type { PrecipitationStyle } from '@/map/types/style'
import { prepareFieldMask } from '@/map/utils/fieldMask'
import type { ParticleView } from '@/map/utils/particles'
import { parseVectorField, toMercator, type VectorField } from '@/map/utils/vectorField'
import { fakeContext } from './particleCanvas.fixtures'
import { createPrecipitationCanvas } from './precipitationCanvas'
import { resolvePrecipitation, type ResolvedPrecipitation } from './style/precipitation'
import type { ResolvedLayerAnimation } from './style/resolve'

function fakeCanvas(context: ReturnType<typeof fakeContext> | null) {
  return { width: 0, height: 0, getContext: () => context } as unknown as HTMLCanvasElement
}

/**
 * Viento hacia el este. Llueve solo en la mitad este (30 mm/h) y hace frío
 * en la fila norte (−3 °C) y calor en la sur (8 °C).
 */
const FIELD = parseVectorField({
  bbox: [-2, -1, 2, 1],
  width: 4,
  height: 2,
  u: [10, 10, 10, 10, 10, 10, 10, 10],
  v: [0, 0, 0, 0, 0, 0, 0, 0],
  values: { rate: [0, 0, 30, 30, 0, 0, 30, 30], t2m: [-3, -3, -3, -3, 8, 8, 8, 8] },
})

/** Dentro de los centros de las celdas de los bordes (±1,5°, ±0,5°): fuera no hay dato. */
const VIEW: ParticleView = (() => {
  const northWest = toMercator(-1.4, 0.45)
  const southEast = toMercator(1.4, -0.45)
  return {
    x0: northWest.x,
    y0: northWest.y,
    x1: southEast.x,
    y1: southEast.y,
    width: 280,
    height: 90,
  }
})()

function setup(
  style: PrecipitationStyle = { band: 'rate' },
  animation: Partial<ResolvedLayerAnimation> = {},
  field: VectorField = FIELD,
) {
  const context = fakeContext()
  let current: ResolvedPrecipitation = resolvePrecipitation(style, (color) => color)
  let seed = 0.37
  const painter = createPrecipitationCanvas({
    canvas: fakeCanvas(context),
    field,
    precipitation: () => current,
    animation: () => ({ speed: 1, isPaused: false, ...animation }),
    pixelRatio: 1,
    random: () => (seed = (seed * 9301 + 0.4927) % 1),
  })
  return {
    context,
    painter,
    setStyle: (next: PrecipitationStyle) =>
      (current = resolvePrecipitation(next, (color) => color)),
  }
}

/** Los extremos de los trazos de lluvia (dónde está cada gota). */
function dropEnds(context: ReturnType<typeof fakeContext>): [number, number][] {
  return context.lineTo.mock.calls.map(([x, y]) => [x as number, y as number])
}

/** Los centros de los copos. */
function flakeCenters(context: ReturnType<typeof fakeContext>): [number, number][] {
  return context.arc.mock.calls.map(([x, y]) => [x as number, y as number])
}

describe('createPrecipitationCanvas', () => {
  it('paints nothing before it has a view or without a context', () => {
    const { painter } = setup()
    expect(painter.frame({ time: 0, isStill: false })).toBe(false)
    const blind = createPrecipitationCanvas({
      canvas: fakeCanvas(null),
      field: FIELD,
      precipitation: () => resolvePrecipitation({}, (color) => color),
      animation: () => ({ speed: 1, isPaused: false }),
    })
    blind.setView(VIEW)
    expect(blind.frame({ time: 0, isStill: false })).toBe(false)
  })

  it('makes it rain only where the band has precipitation, with streaks of its colour', () => {
    const { painter, context } = setup({ band: 'rate', color: '#123456' })
    painter.setView(VIEW)
    expect(painter.frame({ time: 0, isStill: true })).toBe(true)
    const ends = dropEnds(context)
    expect(ends.length).toBeGreaterThan(20)
    // Las columnas del campo van de borde a borde (longitudes −2, −0,67, 0,67 y 2): la
    // intensidad deja de ser 0 en la longitud −0,67, en x = 73.
    expect(ends.every(([x]) => x > 70)).toBe(true)
    expect(ends.some(([x]) => x > 200)).toBe(true)
    expect(context.strokes).toContain('#123456')
    expect(context.arc).not.toHaveBeenCalled()
    expect(context.globalAlpha).toBe(1)
  })

  it('rains everywhere without a band', () => {
    const { painter, context } = setup({})
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: true })
    expect(dropEnds(context).some(([x]) => x < 60)).toBe(true)
  })

  it('keeps the drops where they are when the field changes in place', () => {
    const { painter, context } = setup({ band: 'rate' })
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: true })
    const before = dropEnds(context)
    context.lineTo.mockClear()
    painter.fieldChanged()
    expect(painter.frame({ time: 0, isStill: true })).toBe(true)
    expect(dropEnds(context)).toEqual(before)
  })

  it('starts raining when the field changes in place where it did not rain', () => {
    const dry = parseVectorField({
      bbox: [-2, -1, 2, 1],
      width: 4,
      height: 2,
      u: [10, 10, 10, 10, 10, 10, 10, 10],
      v: [0, 0, 0, 0, 0, 0, 0, 0],
      values: { rate: [0, 0, 0, 0, 0, 0, 0, 0] },
    })
    const { painter, context } = setup({ band: 'rate', range: [0, 30] }, {}, dry)
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: true })
    expect(dropEnds(context)).toHaveLength(0)
    dry.bands.rate?.fill(30)
    painter.fieldChanged()
    painter.frame({ time: 0, isStill: true })
    expect(dropEnds(context).length).toBeGreaterThan(20)
    // Y deja de llover cuando vuelve a no haber nada.
    context.lineTo.mockClear()
    dry.bands.rate?.fill(0)
    painter.fieldChanged()
    painter.frame({ time: 0, isStill: true })
    expect(dropEnds(context)).toHaveLength(0)
  })

  it('moves the drops to where it rains now when the rain moves in place', () => {
    const moving = parseVectorField({
      bbox: [-2, -1, 2, 1],
      width: 4,
      height: 2,
      u: [10, 10, 10, 10, 10, 10, 10, 10],
      v: [0, 0, 0, 0, 0, 0, 0, 0],
      values: { rate: [0, 0, 30, 30, 0, 0, 30, 30] },
    })
    const { painter, context } = setup({ band: 'rate', range: [0, 30] }, {}, moving)
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: true })
    expect(dropEnds(context).every(([x]) => x > 70)).toBe(true)
    // Ahora llueve en la mitad oeste: quieto, ninguna gota se queda en la este.
    moving.bands.rate?.set([30, 30, 0, 0, 30, 30, 0, 0])
    painter.fieldChanged()
    context.lineTo.mockClear()
    painter.frame({ time: 0, isStill: true })
    const ends = dropEnds(context)
    expect(ends.length).toBeGreaterThan(20)
    expect(ends.every(([x]) => x < 215)).toBe(true)
  })

  it('draws snow as white flakes with a dark border', () => {
    const { painter, context } = setup({ look: 'snow', band: 'rate' })
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: true })
    expect(context.arc.mock.calls.length).toBeGreaterThan(10)
    expect(context.fill).toHaveBeenCalled()
    expect(context.fillStyle).toBe('#ffffff')
    expect(context.lineTo).not.toHaveBeenCalled()
  })

  it('makes snow where the snow line band is below the value, and rain elsewhere', () => {
    const { painter, context } = setup({ band: 'rate', snow: { band: 't2m', below: 1 } })
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: true })
    const flakes = flakeCenters(context)
    const drops = dropEnds(context)
    expect(flakes.length).toBeGreaterThan(5)
    expect(drops.length).toBeGreaterThan(5)
    // Las filas del campo están en las latitudes 1 (−3 °C) y −1 (8 °C): la temperatura cruza
    // 1 °C en la latitud 0,27, en y = 18. Nieve por encima y lluvia por debajo, con el margen
    // de una celda de 8 px.
    expect(flakes.every(([, y]) => y < 24)).toBe(true)
    expect(drops.every(([, y]) => y > 12)).toBe(true)
    expect(drops.some(([, y]) => y > 60)).toBe(true)
  })

  it('puts more drops with more density', () => {
    const light = setup({ band: 'rate' })
    light.painter.setView(VIEW)
    light.painter.frame({ time: 0, isStill: true })
    const heavy = setup({ band: 'rate', density: 2 })
    heavy.painter.setView(VIEW)
    heavy.painter.frame({ time: 0, isStill: true })
    const ratio = dropEnds(heavy.context).length / dropEnds(light.context).length
    expect(ratio).toBeGreaterThan(1.6)
    expect(ratio).toBeLessThan(2.4)
  })

  it('moves the drops as the clock runs, and keeps them with speed 0', () => {
    const moving = setup({ look: 'snow', band: 'rate' })
    moving.painter.setView(VIEW)
    moving.painter.frame({ time: 0, isStill: false })
    const before = flakeCenters(moving.context)
    moving.context.arc.mockClear()
    moving.painter.frame({ time: 0.05, isStill: false })
    expect(flakeCenters(moving.context)).not.toEqual(before)

    const quiet = setup({ look: 'snow', band: 'rate', speed: 0 })
    quiet.painter.setView(VIEW)
    quiet.painter.frame({ time: 0, isStill: false })
    const first = flakeCenters(quiet.context)
    quiet.context.arc.mockClear()
    quiet.painter.frame({ time: 0.05, isStill: false })
    expect(flakeCenters(quiet.context)).toEqual(first)
  })

  it('carries the drops downwind and down the screen', () => {
    const { painter, context } = setup({ band: 'rate', density: 0.2 })
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: false })
    const before = dropEnds(context)
    context.lineTo.mockClear()
    painter.frame({ time: 0.02, isStill: false })
    const after = dropEnds(context)
    // Las que no han vuelto a nacer se han movido hacia el este y hacia abajo.
    const moved = after.filter(([x, y], index) => {
      const [x0 = 0, y0 = 0] = before[index] ?? []
      return Math.hypot(x - x0, y - y0) < 10
    })
    expect(moved.length).toBeGreaterThan(0)
    for (const [index, [x, y]] of after.entries()) {
      const [x0 = 0, y0 = 0] = before[index] ?? []
      if (Math.hypot(x - x0, y - y0) >= 10) continue
      expect(x).toBeGreaterThan(x0)
      expect(y).toBeGreaterThan(y0)
    }
  })

  it.each([
    ['still', { time: 0, isStill: true }, false],
    ['paused', { time: 0, isStill: false }, true],
  ])('paints once when %s', (_case, at, isPaused) => {
    const { painter } = setup({ band: 'rate' }, { isPaused })
    painter.setView(VIEW)
    expect(painter.frame(at)).toBe(true)
    expect(painter.frame({ ...at, time: 1 })).toBe(false)
  })

  it('leaves out what the mask hides', () => {
    const masked: VectorField = {
      ...FIELD,
      mask: prepareFieldMask({
        outside: {
          type: 'Polygon',
          coordinates: [
            [
              [0.7, -2],
              [3, -2],
              [3, 2],
              [0.7, 2],
              [0.7, -2],
            ],
          ],
        },
      }),
    }
    const { painter, context } = setup({ look: 'snow', band: 'rate' }, {}, masked)
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: true })
    const flakes = flakeCenters(context)
    expect(flakes.length).toBeGreaterThan(0)
    // La longitud 0,7 cae en x = 210.
    expect(flakes.every(([x]) => x < 212)).toBe(true)
  })

  it('takes the new style after a restyle', () => {
    const { painter, context, setStyle } = setup({ band: 'rate' })
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: true })
    setStyle({ look: 'snow', band: 'rate' })
    painter.restyle()
    context.arc.mockClear()
    painter.frame({ time: 0, isStill: true })
    expect(context.arc).toHaveBeenCalled()
  })
})
