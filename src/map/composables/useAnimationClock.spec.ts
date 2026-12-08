import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import type { MapAnimations } from '@/map/types/map'
import type { AnimationClock, AnimationFrame, FrameScheduler } from '@/map/utils/animationClock'
import { useAnimationClock } from './useAnimationClock'

/** Planificador que nunca dispara: aquí solo importa si el reloj pide fotogramas. */
function idleScheduler() {
  const pending = new Set<number>()
  let next = 1
  const scheduler: FrameScheduler = {
    request: () => {
      pending.add(next)
      return next++
    },
    cancel: (handle) => {
      pending.delete(handle)
    },
  }
  return { scheduler, isRunning: () => pending.size > 0 }
}

/** `matchMedia` falso con el movimiento reducido controlable. */
function fakeReducedMotion(initial: boolean) {
  const listeners = new Set<() => void>()
  const media = {
    matches: initial,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }
  vi.stubGlobal('matchMedia', () => media)
  return {
    set(value: boolean) {
      media.matches = value
      listeners.forEach((listener) => listener())
    },
    listeners,
  }
}

/** `IntersectionObserver` falso: `report` dice si el mapa se ve. */
function fakeIntersectionObserver() {
  let callback: ((entries: { isIntersecting: boolean }[]) => void) | null = null
  const disconnect = vi.fn()
  class FakeObserver {
    constructor(cb: typeof callback) {
      callback = cb
    }
    observe() {}
    disconnect = disconnect
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver)
  return {
    report: (isIntersecting: boolean) => callback?.([{ isIntersecting }]),
    disconnect,
  }
}

function mountClock(mode = ref<MapAnimations>('auto')) {
  const { scheduler, isRunning } = idleScheduler()
  let clock: AnimationClock | undefined
  const wrapper = mount(
    defineComponent({
      setup() {
        const container = ref<HTMLElement | null>(null)
        clock = useAnimationClock(container, () => mode.value, scheduler)
        return () => h('div', { ref: container })
      },
    }),
  )
  const frames: AnimationFrame[] = []
  clock!.subscribe({ frame: (frame) => frames.push(frame) })
  return { wrapper, clock: clock!, isRunning, frames, mode }
}

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('useAnimationClock', () => {
  let reducedMotion: ReturnType<typeof fakeReducedMotion>
  let observer: ReturnType<typeof fakeIntersectionObserver>

  beforeEach(() => {
    reducedMotion = fakeReducedMotion(false)
    observer = fakeIntersectionObserver()
    setVisibility('visible')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('runs while the map is visible and animations are on', () => {
    expect(mountClock().isRunning()).toBe(true)
  })

  it('pauses while the page is hidden, without the still version', () => {
    const { isRunning, frames } = mountClock()
    setVisibility('hidden')
    expect(isRunning()).toBe(false)
    expect(frames.some((frame) => frame.isStill)).toBe(false)
    setVisibility('visible')
    expect(isRunning()).toBe(true)
  })

  it('pauses while the map is off screen', () => {
    const { isRunning } = mountClock()
    observer.report(false)
    expect(isRunning()).toBe(false)
    observer.report(true)
    expect(isRunning()).toBe(true)
  })

  it('holds the effects still with prefers-reduced-motion', () => {
    const { clock, isRunning, frames } = mountClock()
    reducedMotion.set(true)
    expect(clock.isStill()).toBe(true)
    expect(isRunning()).toBe(false)
    expect(frames.at(-1)?.isStill).toBe(true)
    reducedMotion.set(false)
    expect(clock.isStill()).toBe(false)
  })

  it('starts still when the system already asks for reduced motion', () => {
    reducedMotion = fakeReducedMotion(true)
    expect(mountClock().clock.isStill()).toBe(true)
  })

  it("holds the effects still with animations 'off', and moves them back with 'auto'", async () => {
    const mode = ref<MapAnimations>('off')
    const { clock } = mountClock(mode)
    expect(clock.isStill()).toBe(true)
    mode.value = 'auto'
    await nextTick()
    expect(clock.isStill()).toBe(false)
  })

  it('stops and lets go of the page when unmounted', () => {
    const { wrapper, isRunning } = mountClock()
    wrapper.unmount()
    expect(isRunning()).toBe(false)
    expect(observer.disconnect).toHaveBeenCalled()
    expect(reducedMotion.listeners.size).toBe(0)
  })
})
