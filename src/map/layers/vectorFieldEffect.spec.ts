import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ParticleView } from '@/map/utils/particles'
import { parseVectorField, toMercator } from '@/map/utils/vectorField'
import { fakeContext, stubCanvasContext } from './particleCanvas.fixtures'
import {
  assertEffectBands,
  createEffectPainter,
  resolveVectorFieldEffect,
  type VectorFieldEffect,
} from './vectorFieldEffect'

function identity(color: string): string {
  return color
}

const FIELD = parseVectorField({
  bbox: [-1, -1, 1, 1],
  width: 2,
  height: 2,
  u: [1, 1, 1, 1],
  v: [0, 0, 0, 0],
  values: { hs: [2, 2, 2, 2] },
})

const VIEW: ParticleView = (() => {
  const northWest = toMercator(-1, 1)
  const southEast = toMercator(1, -1)
  return {
    x0: northWest.x,
    y0: northWest.y,
    x1: southEast.x,
    y1: southEast.y,
    width: 60,
    height: 60,
  }
})()

afterEach(() => {
  vi.restoreAllMocks()
})

describe('resolveVectorFieldEffect', () => {
  it('paints particles by default', () => {
    expect(resolveVectorFieldEffect(undefined, identity).kind).toBe('particles')
    expect(resolveVectorFieldEffect({ particles: { density: 10 } }, identity)).toMatchObject({
      kind: 'particles',
      particles: { density: 10 },
    })
  })

  it('paints crests when the style has them', () => {
    expect(resolveVectorFieldEffect({ crests: { mode: 'lines' } }, identity)).toMatchObject({
      kind: 'crests',
      crests: { mode: 'lines' },
    })
  })

  it.each([
    ['arrows', { arrows: { spacing: 20 } }],
    ['barbs', { barbs: { units: 'kt' } }],
    ['streamlines', { streamlines: { arrows: false } }],
  ] as const)('paints %s when the style has them', (kind, style) => {
    expect(resolveVectorFieldEffect(style, identity).kind).toBe(kind)
  })

  it('names every effect the style brings when it has more than one', () => {
    expect(() => resolveVectorFieldEffect({ arrows: {}, streamlines: {} }, identity)).toThrow(
      'arrows, streamlines',
    )
  })

  it('paints a veil when the style has clouds', () => {
    expect(resolveVectorFieldEffect({ clouds: { look: 'haze' } }, identity)).toMatchObject({
      kind: 'clouds',
      clouds: { look: 'haze', band: null },
    })
  })

  it('refuses clouds together with another effect', () => {
    expect(() => resolveVectorFieldEffect({ clouds: {}, particles: {} }, identity)).toThrow(
      'particles, clouds',
    )
  })

  it('checks the band of the clouds', () => {
    const clouds = resolveVectorFieldEffect({ clouds: { band: 'cover' } }, identity)
    expect(() => assertEffectBands(clouds, FIELD)).toThrow("'cover'")
    const fine = resolveVectorFieldEffect({ clouds: { band: 'hs' } }, identity)
    expect(() => assertEffectBands(fine, FIELD)).not.toThrow()
  })

  it('paints rain or snow when the style has precipitation', () => {
    expect(
      resolveVectorFieldEffect({ precipitation: { look: 'snow', band: 'hs' } }, identity),
    ).toMatchObject({ kind: 'precipitation', precipitation: { look: 'snow', band: 'hs' } })
  })

  it('refuses precipitation together with another effect', () => {
    expect(() => resolveVectorFieldEffect({ precipitation: {}, clouds: {} }, identity)).toThrow(
      'clouds, precipitation',
    )
  })

  it('checks the intensity and snow line bands of the precipitation', () => {
    const rain = resolveVectorFieldEffect({ precipitation: { band: 'rate' } }, identity)
    expect(() => assertEffectBands(rain, FIELD)).toThrow("'rate'")
    const snowLine = { band: 'hs', snow: { band: 't2m', below: 1 } }
    const snow = resolveVectorFieldEffect({ precipitation: snowLine }, identity)
    expect(() => assertEffectBands(snow, FIELD)).toThrow("'t2m'")
    const fine = resolveVectorFieldEffect({ precipitation: { band: 'hs' } }, identity)
    expect(() => assertEffectBands(fine, FIELD)).not.toThrow()
  })

  it('refuses particles and crests in the same layer, suggesting two layers', () => {
    expect(() => resolveVectorFieldEffect({ crests: {}, particles: {} }, identity)).toThrow(
      'usa dos capas',
    )
  })
})

describe('assertEffectBands', () => {
  it('checks the bands of the crests', () => {
    const crests = resolveVectorFieldEffect({ crests: { height: 'swh' } }, identity)
    expect(() => assertEffectBands(crests, FIELD)).toThrow("'swh'")
    const fine = resolveVectorFieldEffect({ crests: { height: 'hs' } }, identity)
    expect(() => assertEffectBands(fine, FIELD)).not.toThrow()
  })

  it('checks the band of the color of a static symbol', () => {
    const color = { property: 'tp', steps: [[1, '#000']] as [number, string][], default: '#fff' }
    const barbs = resolveVectorFieldEffect({ barbs: { color } }, identity)
    expect(() => assertEffectBands(barbs, FIELD)).toThrow("'tp'")
  })

  it('checks the band of the particle color', () => {
    const color = { property: 'tp', steps: [[1, '#000']] as [number, string][], default: '#fff' }
    const particles = resolveVectorFieldEffect({ particles: { color } }, identity)
    expect(() => assertEffectBands(particles, FIELD)).toThrow("'tp'")
  })
})

describe('createEffectPainter', () => {
  function setup(first: VectorFieldEffect) {
    stubCanvasContext()
    const context = fakeContext()
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => context,
    } as unknown as HTMLCanvasElement
    let effect = first
    const painter = createEffectPainter({
      canvas,
      field: FIELD,
      effect: () => effect,
      animation: () => ({ speed: 1, isPaused: false }),
    })
    return { context, painter, setEffect: (next: VectorFieldEffect) => (effect = next) }
  }

  const PARTICLES = resolveVectorFieldEffect({ particles: { density: 20 } }, identity)
  const CRESTS = resolveVectorFieldEffect({ crests: { height: 'hs' } }, identity)

  it('paints particles with the particle painter', () => {
    const { painter, context } = setup(PARTICLES)
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: false })
    painter.frame({ time: 0.1, isStill: false })
    expect(context.stroke).toHaveBeenCalled()
    expect(context.drawImage).not.toHaveBeenCalled()
  })

  it('switches to the crest painter on restyle, in the same view', () => {
    const { painter, context, setEffect } = setup(PARTICLES)
    painter.setView(VIEW)
    setEffect(CRESTS)
    painter.restyle()
    painter.frame({ time: 0, isStill: true })
    expect(context.drawImage).toHaveBeenCalledTimes(1)
  })

  it('switches back to particles', () => {
    const { painter, context, setEffect } = setup(CRESTS)
    painter.setView(VIEW)
    setEffect(PARTICLES)
    painter.restyle()
    context.drawImage.mockClear()
    painter.frame({ time: 0, isStill: false })
    painter.frame({ time: 0.1, isStill: false })
    expect(context.drawImage).not.toHaveBeenCalled()
    expect(context.stroke).toHaveBeenCalled()
  })

  it('switches to a static symbol, painted once', () => {
    const { painter, context, setEffect } = setup(PARTICLES)
    painter.setView(VIEW)
    setEffect(resolveVectorFieldEffect({ barbs: { spacing: 20 } }, identity))
    painter.restyle()
    context.stroke.mockClear()
    expect(painter.frame({ time: 0, isStill: false })).toBe(true)
    expect(context.stroke).toHaveBeenCalled()
    expect(painter.frame({ time: 0.1, isStill: false })).toBe(false)
  })

  it('switches to the cloud painter, which paints on every frame', () => {
    const { painter, context, setEffect } = setup(PARTICLES)
    painter.setView(VIEW)
    setEffect(resolveVectorFieldEffect({ clouds: { look: 'haze' } }, identity))
    painter.restyle()
    expect(painter.frame({ time: 0, isStill: false })).toBe(true)
    expect(painter.frame({ time: 0.1, isStill: false })).toBe(true)
    expect(context.drawImage).toHaveBeenCalledTimes(2)
  })

  it('switches to the precipitation painter, which strokes rain on every frame', () => {
    const { painter, context, setEffect } = setup(CRESTS)
    painter.setView(VIEW)
    setEffect(resolveVectorFieldEffect({ precipitation: {} }, identity))
    painter.restyle()
    expect(painter.frame({ time: 0, isStill: false })).toBe(true)
    expect(painter.frame({ time: 0.1, isStill: false })).toBe(true)
    expect(context.stroke).toHaveBeenCalled()
    expect(context.drawImage).not.toHaveBeenCalled()
  })

  it.each([
    ['particles', { particles: { density: 20 } }],
    ['crests', { crests: { height: 'hs' } }],
    ['clouds', { clouds: {} }],
    ['precipitation', { precipitation: {} }],
    ['arrows', { arrows: { spacing: 20 } }],
  ])('repaints the still %s after the field changes', (_kind, style) => {
    const { painter } = setup(resolveVectorFieldEffect(style, identity))
    painter.setView(VIEW)
    expect(painter.frame({ time: 0, isStill: true })).toBe(true)
    expect(painter.frame({ time: 0, isStill: true })).toBe(false)
    painter.fieldChanged()
    expect(painter.frame({ time: 0, isStill: true })).toBe(true)
  })

  it('keeps the painter when the kind does not change', () => {
    const { painter, context, setEffect } = setup(CRESTS)
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: true })
    setEffect(resolveVectorFieldEffect({ crests: { height: 'hs', color: '#000' } }, identity))
    painter.restyle()
    expect(painter.frame({ time: 0, isStill: true })).toBe(true)
    expect(context.drawImage).toHaveBeenCalledTimes(2)
  })
})
