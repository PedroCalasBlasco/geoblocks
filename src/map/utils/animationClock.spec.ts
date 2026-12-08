import { describe, expect, it, vi } from 'vitest'
import { createAnimationClock, type AnimationFrame, type FrameScheduler } from './animationClock'

/** Planificador falso: los fotogramas se disparan a mano con `advance`. */
function fakeScheduler() {
  let next = 1
  const pending = new Map<number, (timestamp: number) => void>()
  let now = 0
  const scheduler: FrameScheduler = {
    request: vi.fn((callback) => {
      const handle = next++
      pending.set(handle, callback)
      return handle
    }),
    cancel: vi.fn((handle) => {
      pending.delete(handle)
    }),
  }
  /** Avanza el reloj del navegador `ms` milisegundos en fotogramas de `step` ms. */
  function advance(ms: number, step = 1000 / 60) {
    const end = now + ms
    while (now + step <= end + 1e-9) {
      now += step
      const callbacks = [...pending.values()]
      pending.clear()
      callbacks.forEach((callback) => callback(now))
    }
  }
  return { scheduler, advance, isWaiting: () => pending.size > 0 }
}

function recorder() {
  const frames: AnimationFrame[] = []
  return { frames, frame: (frame: AnimationFrame) => frames.push(frame) }
}

describe('createAnimationClock', () => {
  describe('running', () => {
    it('does not ask for frames until something subscribes', () => {
      const { scheduler, isWaiting } = fakeScheduler()
      createAnimationClock(scheduler)
      expect(isWaiting()).toBe(false)
    })

    it('paints a new subscriber at once, then on every frame', () => {
      const { scheduler, advance } = fakeScheduler()
      const clock = createAnimationClock(scheduler)
      const effect = recorder()
      clock.subscribe({ frame: effect.frame, fps: 60 })
      expect(effect.frames).toEqual([{ time: 0, isStill: false }])
      advance(1000)
      expect(effect.frames.length).toBeGreaterThan(55)
      expect(effect.frames.at(-1)?.time).toBeCloseTo(1, 1)
    })

    it('limits each subscriber to its frames per second', () => {
      const { scheduler, advance } = fakeScheduler()
      const clock = createAnimationClock(scheduler)
      const slow = recorder()
      const fast = recorder()
      clock.subscribe({ frame: slow.frame, fps: 10 })
      clock.subscribe({ frame: fast.frame, fps: 60 })
      advance(2000)
      expect(slow.frames.length).toBeGreaterThanOrEqual(19)
      expect(slow.frames.length).toBeLessThanOrEqual(22)
      expect(fast.frames.length).toBeGreaterThan(100)
    })

    it('runs at 30 fps by default, also on a 60 Hz screen', () => {
      const { scheduler, advance } = fakeScheduler()
      const clock = createAnimationClock(scheduler)
      const effect = recorder()
      clock.subscribe({ frame: effect.frame })
      advance(1000)
      expect(effect.frames.length).toBeGreaterThanOrEqual(29)
      expect(effect.frames.length).toBeLessThanOrEqual(32)
    })

    it('stops asking for frames when the last subscriber leaves', () => {
      const { scheduler, advance, isWaiting } = fakeScheduler()
      const clock = createAnimationClock(scheduler)
      const unsubscribe = clock.subscribe({ frame: () => undefined })
      advance(100)
      unsubscribe()
      expect(isWaiting()).toBe(false)
    })
  })

  describe('pause', () => {
    it('stops painting and does not count the paused time', () => {
      const { scheduler, advance, isWaiting } = fakeScheduler()
      const clock = createAnimationClock(scheduler)
      const effect = recorder()
      clock.subscribe({ frame: effect.frame, fps: 60 })
      advance(500)
      clock.pause('hidden', true)
      expect(isWaiting()).toBe(false)
      const count = effect.frames.length
      advance(5000)
      expect(effect.frames).toHaveLength(count)
      clock.pause('hidden', false)
      advance(500)
      expect(effect.frames.at(-1)?.time).toBeCloseTo(1, 1)
    })

    it('stays paused while any reason remains', () => {
      const { scheduler, isWaiting } = fakeScheduler()
      const clock = createAnimationClock(scheduler)
      clock.subscribe({ frame: () => undefined })
      clock.pause('hidden', true)
      clock.pause('offscreen', true)
      clock.pause('hidden', false)
      expect(isWaiting()).toBe(false)
      clock.pause('offscreen', false)
      expect(isWaiting()).toBe(true)
    })

    it('does not paint the still version: nobody is looking', () => {
      const { scheduler } = fakeScheduler()
      const clock = createAnimationClock(scheduler)
      const effect = recorder()
      clock.subscribe({ frame: effect.frame })
      clock.pause('hidden', true)
      expect(effect.frames.every((frame) => !frame.isStill)).toBe(true)
    })
  })

  describe('hold', () => {
    it('paints every effect once in its still version and stops', () => {
      const { scheduler, advance, isWaiting } = fakeScheduler()
      const clock = createAnimationClock(scheduler)
      const effect = recorder()
      clock.subscribe({ frame: effect.frame })
      advance(300)
      clock.hold('reduced-motion', true)
      expect(effect.frames.at(-1)?.isStill).toBe(true)
      expect(clock.isStill()).toBe(true)
      expect(isWaiting()).toBe(false)
      const count = effect.frames.length
      advance(1000)
      expect(effect.frames).toHaveLength(count)
    })

    it('paints a new subscriber still while held', () => {
      const { scheduler } = fakeScheduler()
      const clock = createAnimationClock(scheduler)
      clock.hold('off', true)
      const effect = recorder()
      clock.subscribe({ frame: effect.frame })
      expect(effect.frames).toEqual([{ time: 0, isStill: true }])
    })

    it('moves again when the last reason is released, from where it was', () => {
      const { scheduler, advance } = fakeScheduler()
      const clock = createAnimationClock(scheduler)
      const effect = recorder()
      clock.subscribe({ frame: effect.frame, fps: 60 })
      advance(400)
      clock.hold('capture', true)
      clock.hold('off', true)
      clock.hold('capture', false)
      expect(clock.isStill()).toBe(true)
      clock.hold('off', false)
      expect(effect.frames.at(-1)?.isStill).toBe(false)
      advance(100)
      expect(effect.frames.at(-1)?.time).toBeCloseTo(0.5, 1)
    })

    it('ignores repeated calls with the same reason', () => {
      const { scheduler } = fakeScheduler()
      const clock = createAnimationClock(scheduler)
      const effect = recorder()
      clock.subscribe({ frame: effect.frame })
      clock.hold('off', true)
      clock.hold('off', true)
      expect(effect.frames.filter((frame) => frame.isStill)).toHaveLength(1)
    })
  })

  it('lets go of everything when destroyed', () => {
    const { scheduler, advance, isWaiting } = fakeScheduler()
    const clock = createAnimationClock(scheduler)
    const effect = recorder()
    clock.subscribe({ frame: effect.frame })
    clock.destroy()
    expect(isWaiting()).toBe(false)
    advance(500)
    expect(effect.frames).toHaveLength(1)
  })
})
