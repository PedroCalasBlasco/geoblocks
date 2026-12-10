import { describe, expect, it, vi } from 'vitest'
import { manualClock } from '@/map/utils/animationClock.fixtures'
import type { FramesOptions, LayerConfig } from '@/map/types/layers'
import {
  canUpdateFramesInPlace,
  checkCurrentFrame,
  createFrameController,
  createFramesUpdate,
  parseFrames,
  type ResolvedFrame,
} from './frames'

const TIMES = Array.from(
  { length: 12 },
  (_, index) => `2026-12-08T${String(index).padStart(2, '0')}:00Z`,
)

function tiles(count = 12): ResolvedFrame[] {
  return parseFrames({
    frames: TIMES.slice(0, count).map((time) => ({
      time,
      url: `https://r.example.com/${time}/{z}/{x}/{y}.png`,
    })),
    current: 0,
  })
}

describe('parseFrames', () => {
  it('reads tile, image and WMS frames', () => {
    expect(tiles(1)).toEqual([
      { kind: 'tiles', time: TIMES[0], url: `https://r.example.com/${TIMES[0]}/{z}/{x}/{y}.png` },
    ])
    expect(
      parseFrames({
        frames: [{ time: 't', image: 'sat.png', bbox: [-10, 35, 5, 44] }],
        current: 0,
      }),
    ).toEqual([{ kind: 'image', time: 't', url: 'sat.png', bbox: [-10, 35, 5, 44] }])
    const wms = { url: 'https://wms.example.com', layers: 'radar' }
    expect(parseFrames({ frames: [{ time: 't' }], current: 0, wms })).toEqual([
      { kind: 'wms', time: 't', wms },
    ])
  })

  it.each([
    [{ frames: [], current: 0 }, 'ningún fotograma'],
    [{ frames: [{ time: 't' }], current: 0 }, 'no tiene `wms`'],
    [{ frames: [{ time: 't', image: 'a.png', bbox: [5, 35, -10, 44] }], current: 0 }, 'extensión'],
    [
      {
        frames: [
          { time: 'a', url: 'x/{z}/{x}/{y}' },
          { time: 'b', image: 'b.png', bbox: [0, 0, 1, 1] },
        ],
        current: 0,
      },
      'mismo tipo',
    ],
  ] as [FramesOptions, string][])('rejects %o', (options, message) => {
    expect(() => parseFrames(options)).toThrow(message)
  })
})

describe('checkCurrentFrame', () => {
  it.each([
    [0, 12, true],
    [11, 12, true],
    [12, 12, false],
    [-1, 12, false],
    [1.5, 12, false],
  ])('current %d of %d frames is valid: %s', (current, count, isValid) => {
    if (isValid) expect(checkCurrentFrame(current, count)).toBe(current)
    else expect(() => checkCurrentFrame(current, count)).toThrow('current')
  })
})

describe('createFrameController', () => {
  function setup(count = 12, preload = 1) {
    const renderer = { load: vi.fn(), setOpacity: vi.fn() }
    const frames = tiles(count)
    const controller = createFrameController(frames, preload, renderer)
    const loaded = () =>
      renderer.load.mock.calls.map(([slot, frame]) => [slot, frames.indexOf(frame)])
    return { renderer, controller, loaded }
  }

  it('loads the window into the slots and shows the current frame at once', () => {
    const { renderer, controller, loaded } = setup()
    controller.show(5, 300)
    expect(controller.slotCount).toBe(3)
    expect(loaded()).toEqual([
      [0, 5],
      [1, 6],
      [2, 4],
    ])
    expect(renderer.setOpacity.mock.calls).toEqual([[0, 1, 0]])
    expect(controller.visibleSlot()).toBe(0)
  })

  it('fades to the next frame, already loaded, and loads the one coming in', () => {
    const { renderer, controller, loaded } = setup()
    controller.show(5, 300)
    renderer.load.mockClear()
    renderer.setOpacity.mockClear()
    controller.show(6, 300)
    expect(loaded()).toEqual([[2, 7]])
    expect(renderer.setOpacity.mock.calls).toEqual([
      [1, 1, 300],
      [0, 0, 300],
    ])
  })

  it('does nothing when the frame does not change', () => {
    const { renderer, controller } = setup()
    controller.show(5, 300)
    renderer.load.mockClear()
    renderer.setOpacity.mockClear()
    controller.show(5, 300)
    expect(renderer.load).not.toHaveBeenCalled()
    expect(renderer.setOpacity).not.toHaveBeenCalled()
  })

  it('switches off a visible slot before loading another frame in it after a jump', () => {
    const { renderer, controller } = setup()
    controller.show(5, 300)
    renderer.setOpacity.mockClear()
    controller.show(9, 300)
    // El hueco 0 enseñaba el 5 y pasa a cargar otro fotograma: se apaga sin fundido.
    expect(renderer.setOpacity.mock.calls[0]).toEqual([0, 0, 0])
    expect(renderer.setOpacity).toHaveBeenCalledWith(controller.visibleSlot(), 1, 300)
    expect(renderer.setOpacity).toHaveBeenCalledTimes(2)
  })

  it('keeps every frame loaded when they all fit', () => {
    const { renderer, controller } = setup(3, 2)
    controller.show(0, 0)
    controller.show(1, 0)
    controller.show(2, 0)
    controller.show(0, 0)
    expect(renderer.load).toHaveBeenCalledTimes(3)
  })
})

describe('canUpdateFramesInPlace', () => {
  const layer: LayerConfig = {
    id: 'radar',
    name: 'Radar',
    type: 'frames',
    visible: true,
    opacity: 0.8,
    options: {
      frames: [
        { time: 'a', url: 'a/{z}/{x}/{y}' },
        { time: 'b', url: 'b/{z}/{x}/{y}' },
      ],
      current: 0,
    },
  }

  it('applies the frame, the opacity and the visibility in place', () => {
    expect(
      canUpdateFramesInPlace(layer, {
        ...layer,
        visible: false,
        opacity: 0.5,
        options: { ...(layer.options as FramesOptions), current: 1 },
      }),
    ).toBe(true)
  })

  it('reloads for other frames or another style', () => {
    const options = layer.options as FramesOptions
    expect(canUpdateFramesInPlace(layer, { ...layer, options: { ...options, frames: [] } })).toBe(
      false,
    )
    expect(canUpdateFramesInPlace(layer, { ...layer, style: { frames: { fade: 0 } } })).toBe(false)
  })
})

describe('createFramesUpdate', () => {
  const layer: LayerConfig = {
    id: 'radar',
    name: 'Radar',
    type: 'frames',
    visible: true,
    options: {
      frames: [
        { time: 'a', url: 'a/{z}/{x}/{y}' },
        { time: 'b', url: 'b/{z}/{x}/{y}' },
      ],
      current: 0,
    },
  }
  const at = (current: number, extra: Partial<LayerConfig> = {}): LayerConfig => ({
    ...layer,
    ...extra,
    options: { ...(layer.options as FramesOptions), current },
  })

  it('shows the new frame with the fade and the new opacity', () => {
    const target = { setOpacity: vi.fn(), show: vi.fn() }
    const update = createFramesUpdate(layer, 2, 300, manualClock().clock, target)
    expect(update(at(1, { opacity: 0.5 }))).toBe(true)
    expect(target.setOpacity).toHaveBeenCalledWith(0.5)
    expect(target.show).toHaveBeenCalledWith(1, 300)
  })

  it('changes at once when the animations are still or there is no clock', () => {
    const target = { setOpacity: vi.fn(), show: vi.fn() }
    const still = { ...manualClock().clock, isStill: () => true }
    createFramesUpdate(layer, 2, 300, still, target)(at(1))
    createFramesUpdate(layer, 2, 300, undefined, target)(at(1))
    expect(target.show.mock.calls).toEqual([
      [1, 0],
      [1, 0],
    ])
  })

  it('compares with the last config it applied', () => {
    const target = { setOpacity: vi.fn(), show: vi.fn() }
    const update = createFramesUpdate(layer, 2, 300, undefined, target)
    update(at(1))
    expect(update(at(0, { name: 'Otro' }))).toBe(false)
    expect(update(at(0))).toBe(true)
  })

  it('asks for a reload for an index out of range', () => {
    const target = { setOpacity: vi.fn(), show: vi.fn() }
    expect(createFramesUpdate(layer, 2, 300, undefined, target)(at(2))).toBe(false)
    expect(target.show).not.toHaveBeenCalled()
  })
})
