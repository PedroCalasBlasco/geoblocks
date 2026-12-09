import { describe, expect, it, vi } from 'vitest'
import type { LayerConfig, VectorFieldGrid } from '@/map/types/layers'
import { createFieldTimeline } from '@/map/utils/fieldTimeline'
import { parseVectorField, sampleVectorField } from '@/map/utils/vectorField'
import type { FieldPainter } from './fieldPainter'
import {
  FIELD_REFRESH_SECONDS,
  canUpdateFieldInPlace,
  createTimedPainter,
  createVectorFieldUpdate,
} from './vectorFieldTime'

function grid(u: number): VectorFieldGrid {
  return { bbox: [0, 0, 2, 2], width: 2, height: 2, u: [u, u, u, u], v: [0, 0, 0, 0] }
}

function fakePainter() {
  return {
    setView: vi.fn(),
    frame: vi.fn(() => true),
    restyle: vi.fn(),
    fieldChanged: vi.fn(),
  } satisfies FieldPainter
}

function setup(transition = 1000, isPaused = false) {
  const timeline = createFieldTimeline([parseVectorField(grid(2)), parseVectorField(grid(10))], 0)
  const inner = fakePainter()
  const timed = createTimedPainter({
    painter: inner,
    timeline,
    transition: () => transition,
    animation: () => ({ speed: 1, isPaused }),
  })
  const wind = () => sampleVectorField(timeline.field, 1, 1)?.[0]
  return { timeline, inner, timed, wind }
}

describe('createTimedPainter', () => {
  it('moves the field towards the new instant with the clock', () => {
    const { timed, inner, wind } = setup(1000)
    timed.setCurrent(1, true)
    expect(wind()).toBe(2)
    timed.painter.frame({ time: 10, isStill: false })
    timed.painter.frame({ time: 10.5, isStill: false })
    expect(wind()).toBeCloseTo(6)
    timed.painter.frame({ time: 11, isStill: false })
    expect(wind()).toBe(10)
    expect(inner.frame).toHaveBeenCalledTimes(3)
  })

  it('tells the painter that the field changed, at most every refresh interval', () => {
    const { timed, inner } = setup(1000)
    timed.setCurrent(1, true)
    timed.painter.frame({ time: 0, isStill: false })
    expect(inner.fieldChanged).toHaveBeenCalledTimes(1)
    timed.painter.frame({ time: FIELD_REFRESH_SECONDS / 2, isStill: false })
    expect(inner.fieldChanged).toHaveBeenCalledTimes(1)
    timed.painter.frame({ time: FIELD_REFRESH_SECONDS * 1.5, isStill: false })
    expect(inner.fieldChanged).toHaveBeenCalledTimes(2)
    // Al acabar, siempre: el último valor no se queda sin pintar.
    timed.painter.frame({ time: 1.02, isStill: false })
    timed.painter.frame({ time: 1.03, isStill: false })
    expect(inner.fieldChanged).toHaveBeenCalledTimes(3)
  })

  it('does not tell the painter anything when the field does not change', () => {
    const { timed, inner } = setup()
    timed.painter.frame({ time: 0, isStill: false })
    expect(inner.fieldChanged).not.toHaveBeenCalled()
  })

  it('finishes the transition at once when the frame is still', () => {
    const { timed, inner, wind } = setup()
    timed.setCurrent(1, true)
    timed.painter.frame({ time: 0, isStill: true })
    expect(wind()).toBe(10)
    expect(inner.fieldChanged).toHaveBeenCalledTimes(1)
  })

  it('finishes the transition at once when the layer is paused', () => {
    const { timed, wind } = setup(1000, true)
    timed.setCurrent(1, true)
    timed.painter.frame({ time: 0, isStill: false })
    expect(wind()).toBe(10)
  })

  it('jumps and tells the painter without a clock, or with no transition', () => {
    const still = setup(1000)
    still.timed.setCurrent(1, false)
    expect(still.wind()).toBe(10)
    expect(still.inner.fieldChanged).toHaveBeenCalledTimes(1)
    const instant = setup(0)
    instant.timed.setCurrent(1, true)
    expect(instant.wind()).toBe(10)
    expect(instant.inner.fieldChanged).toHaveBeenCalledTimes(1)
  })

  it('passes the view and the style through', () => {
    const { timed, inner } = setup()
    timed.painter.restyle()
    timed.painter.setView({ x0: 0, y0: 0, x1: 1, y1: 1, width: 10, height: 10 })
    expect(inner.restyle).toHaveBeenCalled()
    expect(inner.setView).toHaveBeenCalled()
  })
})

const TIMES = [
  { time: '2026-12-10T00:00Z', data: grid(2) },
  { time: '2026-12-10T03:00Z', data: grid(10) },
]

function layer(overrides: Partial<LayerConfig> = {}, options: object = {}): LayerConfig {
  return {
    id: 'viento',
    name: 'Viento',
    type: 'vectorfield',
    visible: true,
    options: { times: TIMES, current: 0, ...options },
    ...overrides,
  } as LayerConfig
}

describe('canUpdateFieldInPlace', () => {
  it('allows a change of instant, opacity or visibility', () => {
    expect(canUpdateFieldInPlace(layer(), layer({}, { current: 1 }))).toBe(true)
    expect(canUpdateFieldInPlace(layer(), layer({ opacity: 0.5, visible: false }))).toBe(true)
  })

  it('compares the instants one by one, by identity', () => {
    expect(canUpdateFieldInPlace(layer(), layer({}, { times: [...TIMES] }))).toBe(true)
    const copy = TIMES.map((instant) => ({ ...instant, data: { ...instant.data } }))
    expect(canUpdateFieldInPlace(layer(), layer({}, { times: copy }))).toBe(false)
    expect(canUpdateFieldInPlace(layer(), layer({}, { times: TIMES.slice(1) }))).toBe(false)
  })

  it('reloads with any other change', () => {
    expect(canUpdateFieldInPlace(layer(), layer({ style: { time: { transition: 0 } } }))).toBe(
      false,
    )
    expect(canUpdateFieldInPlace(layer(), layer({}, { attribution: 'Modelo' }))).toBe(false)
    const still = layer({}, { times: undefined, data: grid(2) })
    expect(canUpdateFieldInPlace(still, layer({}, { times: undefined, data: grid(2) }))).toBe(false)
  })
})

describe('createVectorFieldUpdate', () => {
  function target(isStill = false) {
    return {
      setOpacity: vi.fn(),
      setCurrent: vi.fn(),
      isStill: () => isStill,
      refresh: vi.fn(),
    }
  }

  it('changes the instant with a transition and repaints', () => {
    const engine = target()
    const update = createVectorFieldUpdate(layer(), engine)
    expect(update(layer({ opacity: 0.4 }, { current: 1 }))).toBe(true)
    expect(engine.setCurrent).toHaveBeenCalledWith(1, true)
    expect(engine.setOpacity).toHaveBeenCalledWith(0.4)
    expect(engine.refresh).toHaveBeenCalled()
  })

  it('jumps when the animations are still', () => {
    const engine = target(true)
    createVectorFieldUpdate(layer(), engine)(layer({}, { current: 1 }))
    expect(engine.setCurrent).toHaveBeenCalledWith(1, false)
  })

  it('compares with the last configuration it applied', () => {
    const engine = target()
    const update = createVectorFieldUpdate(layer(), engine)
    update(layer({}, { current: 1 }))
    expect(update(layer({}, { current: 0 }))).toBe(true)
    expect(engine.setCurrent).toHaveBeenLastCalledWith(0, true)
  })

  it.each([2, -1, 0.5])('reloads with a current of %s, so the load reports it', (current) => {
    const engine = target()
    expect(createVectorFieldUpdate(layer(), engine)(layer({}, { current }))).toBe(false)
    expect(engine.setCurrent).not.toHaveBeenCalled()
  })

  it('reloads when the data change', () => {
    const engine = target()
    const update = createVectorFieldUpdate(layer(), engine)
    expect(update(layer({}, { times: TIMES.slice(0, 1) }))).toBe(false)
  })
})
