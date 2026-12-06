import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, nextTick, ref } from 'vue'
import type { ElevationProvider } from '@/map/types/ElevationProfileProps'
import { useElevationProfile, type ElevationProfileState } from './useElevationProfile'

const LINE: [number, number][] = [
  [-4, 40],
  [-3.9, 40],
]
const OTHER: [number, number][] = [
  [-4, 41],
  [-3.9, 41],
]

/** Una función de alturas cuyas respuestas se resuelven a mano, en el orden que se quiera. */
function controllable() {
  const calls: {
    points: [number, number][]
    signal: AbortSignal
    resolve: (v: (number | null)[]) => void
    reject: (e: unknown) => void
  }[] = []
  const provider: ElevationProvider = (points, signal) =>
    new Promise((resolve, reject) => calls.push({ points, signal, resolve, reject }))
  return { provider, calls }
}

const mounted: VueWrapper[] = []

function setup(
  provider: ElevationProvider,
  initial: [number, number][] | null = LINE,
  samples = 3,
) {
  const line = ref(initial)
  const onChange = vi.fn()
  const onError = vi.fn()
  let state: ElevationProfileState | undefined
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useElevationProfile({
          line: () => line.value,
          elevation: () => provider,
          samples: () => samples,
          onChange,
          onError,
        })
        return () => null
      },
    }),
  )
  mounted.push(wrapper)
  return { line, onChange, onError, state: state!, wrapper }
}

const flush = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('useElevationProfile', () => {
  it('asks for the heights of the sampled points and builds the profile', async () => {
    const { provider, calls } = controllable()
    const { state, onChange } = setup(provider)
    expect(state.isLoading.value).toBe(true)
    expect(calls[0]?.points).toHaveLength(3)
    expect(calls[0]?.points[0]).toEqual([-4, 40])
    calls[0]?.resolve([700, 750, 720])
    await flush()
    expect(state.isLoading.value).toBe(false)
    expect(state.profile.value?.stats).toMatchObject({ min: 700, max: 750, gain: 50, loss: 30 })
    expect(onChange).toHaveBeenCalledWith(state.profile.value)
  })

  it('aborts the previous request when the line changes and ignores its answer', async () => {
    const { provider, calls } = controllable()
    const { state, line } = setup(provider)
    line.value = OTHER
    await nextTick()
    expect(calls[0]?.signal.aborted).toBe(true)
    calls[0]?.resolve([1, 1, 1])
    calls[1]?.resolve([2000, 2100, 2050])
    await flush()
    expect(state.profile.value?.stats.max).toBe(2100)
  })

  it('reports a failure and keeps no profile', async () => {
    const { provider, calls } = controllable()
    const { state, onError } = setup(provider)
    const error = new Error('caído')
    calls[0]?.reject(error)
    await flush()
    expect(onError).toHaveBeenCalledWith(error)
    expect(state.hasError.value).toBe(true)
    expect(state.profile.value).toBeNull()
  })

  it('fails when the number of heights does not match the points', async () => {
    const { provider, calls } = controllable()
    const { onError } = setup(provider)
    calls[0]?.resolve([1, 2])
    await flush()
    expect(onError.mock.calls[0]?.[0]).toBeInstanceOf(Error)
  })

  it('drops the profile when the line goes away, and tells it once', async () => {
    const { provider, calls } = controllable()
    const { state, line, onChange } = setup(provider)
    calls[0]?.resolve([1, 2, 3])
    await flush()
    line.value = null
    await nextTick()
    expect(state.profile.value).toBeNull()
    expect(onChange.mock.lastCall).toEqual([null])
    const count = onChange.mock.calls.length
    line.value = [[-4, 40]]
    await nextTick()
    expect(onChange).toHaveBeenCalledTimes(count)
  })

  it('asks for nothing without a line, and aborts when unmounted', async () => {
    const { provider, calls } = controllable()
    setup(provider, null)
    expect(calls).toHaveLength(0)
    const { wrapper } = setup(provider)
    wrapper.unmount()
    expect(calls[0]?.signal.aborted).toBe(true)
  })
})
