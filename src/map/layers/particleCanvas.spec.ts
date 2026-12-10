import { describe, expect, it } from 'vitest'
import type { ColorValue } from '@/map/types/style'
import { prepareFieldMask } from '@/map/utils/fieldMask'
import { parseVectorField, toMercator, type VectorField } from '@/map/utils/vectorField'
import type { ParticleView } from '@/map/utils/particles'
import { createParticleCanvas, MAX_PARTICLES } from './particleCanvas'
import { fakeContext } from './particleCanvas.fixtures'
import { PARTICLES_DEFAULTS, type ResolvedParticles } from './style/particles'
import type { ResolvedLayerAnimation } from './style/resolve'

function fakeCanvas(context: ReturnType<typeof fakeContext> | null) {
  return { width: 0, height: 0, getContext: () => context } as unknown as HTMLCanvasElement
}

/** Viento hacia el este que crece de 0 (oeste) a 8 (este). */
const FIELD = parseVectorField({
  bbox: [-10, 36, 0, 44],
  width: 2,
  height: 2,
  u: [0, 8, 0, 8],
  v: [0, 0, 0, 0],
})

function viewOf(width: number, height: number): ParticleView {
  const northWest = toMercator(-9, 43)
  const southEast = toMercator(-1, 37)
  return { x0: northWest.x, y0: northWest.y, x1: southEast.x, y1: southEast.y, width, height }
}

function setup(
  particles: Partial<ResolvedParticles> = {},
  animation: Partial<ResolvedLayerAnimation> = {},
  field: VectorField = FIELD,
) {
  const context = fakeContext()
  const canvas = fakeCanvas(context)
  let current: ResolvedParticles = {
    ...PARTICLES_DEFAULTS,
    color: '#123456',
    colorBy: 'speed',
    ...particles,
  }
  let random = 0.37
  const painter = createParticleCanvas({
    canvas,
    field,
    particles: () => current,
    animation: () => ({ speed: 1, isPaused: false, ...animation }),
    pixelRatio: 2,
    random: () => (random = (random * 9301 + 0.4927) % 1),
  })
  return {
    context,
    canvas,
    painter,
    setParticles: (next: Partial<ResolvedParticles>) => (current = { ...current, ...next }),
  }
}

describe('createParticleCanvas', () => {
  it('sizes the canvas to the view and the pixel ratio', () => {
    const { canvas, context, painter } = setup()
    painter.setView(viewOf(400, 300))
    expect([canvas.width, canvas.height]).toEqual([800, 600])
    expect(context.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0)
    expect(context.clearRect).toHaveBeenCalledWith(0, 0, 400, 300)
  })

  it('paints nothing before it knows the view', () => {
    const { painter, context } = setup()
    expect(painter.frame({ time: 0, isStill: false })).toBe(false)
    expect(context.stroke).not.toHaveBeenCalled()
  })

  it('fades what was painted by the trail and paints the new segments', () => {
    const { painter, context } = setup({ trail: 0.8, width: 2 })
    painter.setView(viewOf(400, 300))
    painter.frame({ time: 0, isStill: false })
    expect(painter.frame({ time: 0.05, isStill: false })).toBe(true)
    expect(context.fillStyle).toBe('rgba(0, 0, 0, 0.8)')
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 400, 300)
    expect(context.globalCompositeOperation).toBe('source-over')
    expect(context.lineWidth).toBe(2)
    expect(context.strokes).toContain('#123456')
    expect(context.lineTo).toHaveBeenCalled()
  })

  it('strokes one path per speed bucket', () => {
    const ramp: ColorValue = {
      property: 'speed',
      interpolate: [
        [0, '#000000'],
        [8, '#ffffff'],
      ],
    }
    const { painter, context } = setup({ color: ramp })
    painter.setView(viewOf(400, 300))
    painter.frame({ time: 0, isStill: false })
    expect(context.strokes).toEqual([])
    painter.frame({ time: 0.05, isStill: false })
    expect(new Set(context.strokes).size).toBe(context.strokes.length)
    expect(context.strokes.length).toBeGreaterThan(1)
  })

  it('paints the still version once while it stays still', () => {
    const { painter, context } = setup()
    painter.setView(viewOf(400, 300))
    expect(painter.frame({ time: 1, isStill: true })).toBe(true)
    const strokes = context.stroke.mock.calls.length
    expect(strokes).toBeGreaterThan(0)
    expect(context.fillRect).not.toHaveBeenCalled()
    expect(painter.frame({ time: 1, isStill: true })).toBe(false)
    expect(context.stroke.mock.calls.length).toBe(strokes)
  })

  it('paints the still version when the layer is paused', () => {
    const { painter, context } = setup({}, { isPaused: true })
    painter.setView(viewOf(400, 300))
    painter.frame({ time: 0, isStill: false })
    expect(painter.frame({ time: 0.05, isStill: false })).toBe(false)
    expect(context.fillRect).not.toHaveBeenCalled()
  })

  it('paints the still version again after a new view or a restyle', () => {
    const { painter, setParticles, context } = setup()
    painter.setView(viewOf(400, 300))
    painter.frame({ time: 0, isStill: true })
    painter.setView(viewOf(200, 100))
    expect(painter.frame({ time: 0, isStill: true })).toBe(true)
    setParticles({ color: '#abcdef' })
    painter.restyle()
    expect(painter.frame({ time: 0, isStill: true })).toBe(true)
    expect(context.strokes.at(-1)).toBe('#abcdef')
  })

  it('clears the still version when it moves again', () => {
    const { painter, context } = setup()
    painter.setView(viewOf(400, 300))
    painter.frame({ time: 0, isStill: true })
    context.clearRect.mockClear()
    painter.frame({ time: 0, isStill: false })
    expect(context.clearRect).toHaveBeenCalled()
  })

  it('caps the particles of a huge view', () => {
    const { painter, context } = setup({ density: 1000 })
    painter.setView(viewOf(4000, 3000))
    painter.frame({ time: 0, isStill: false })
    painter.frame({ time: 0.05, isStill: false })
    expect(context.moveTo.mock.calls.length).toBeLessThanOrEqual(MAX_PARTICLES)
  })

  it('paints no particle where the mask of the field leaves nothing in view', () => {
    const farAway = {
      type: 'Polygon',
      coordinates: [
        [
          [20, 0],
          [21, 0],
          [21, 1],
          [20, 0],
        ],
      ],
    }
    const masked = { ...FIELD, mask: prepareFieldMask({ inside: farAway }) }
    const { painter, context } = setup({}, {}, masked)
    painter.setView(viewOf(400, 300))
    painter.frame({ time: 0, isStill: false })
    painter.frame({ time: 0.05, isStill: false })
    expect(context.moveTo).not.toHaveBeenCalled()
  })

  it('spreads the colors over the range of the band the color depends on', () => {
    const field = parseVectorField({
      bbox: [-10, 36, 0, 44],
      width: 2,
      height: 2,
      u: [4, 4, 4, 4],
      v: [0, 0, 0, 0],
      values: { hs: [1, 5, 1, 5] },
    })
    const ramp: ColorValue = {
      property: 'hs',
      interpolate: [
        [1, '#000000'],
        [5, '#ffffff'],
      ],
    }
    const { painter, context } = setup({ color: ramp, colorBy: 'hs' }, {}, field)
    painter.setView(viewOf(400, 300))
    painter.frame({ time: 0, isStill: false })
    painter.frame({ time: 0.05, isStill: false })
    // Con u constante, un color por velocidad sería uno solo: varios colores salen de la banda.
    expect(context.strokes.length).toBeGreaterThan(1)
  })

  it('does nothing without a 2D context', () => {
    const painter = createParticleCanvas({
      canvas: fakeCanvas(null),
      field: FIELD,
      particles: () => ({ ...PARTICLES_DEFAULTS, colorBy: 'speed' }),
      animation: () => ({ speed: 1, isPaused: false }),
    })
    painter.setView(viewOf(10, 10))
    expect(painter.frame({ time: 0, isStill: false })).toBe(false)
  })
})
