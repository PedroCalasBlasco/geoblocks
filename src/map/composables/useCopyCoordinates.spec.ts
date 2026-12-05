import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { useCopyCoordinates, type CoordinatesCopier } from './useCopyCoordinates'

const SOL = { lat: 40.4168, lng: -3.7038 }
const mounted: VueWrapper[] = []

function setup(writeText = vi.fn(async () => undefined)) {
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  let copier: CoordinatesCopier | undefined
  const wrapper = mount(
    defineComponent({
      setup() {
        copier = useCopyCoordinates()
        return () => h('div')
      },
    }),
  )
  mounted.push(wrapper)
  if (!copier) throw new Error('useCopyCoordinates no se ejecutó')
  return { copier, writeText, wrapper }
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('useCopyCoordinates', () => {
  it('copies plain signed decimals, whatever the language', async () => {
    const { copier, writeText } = setup()
    await copier.copy(SOL)
    expect(writeText).toHaveBeenCalledWith('40.416800, -3.703800')
    expect(copier.state.value).toBe('copied')
  })

  it('reports a failed copy', async () => {
    const { copier } = setup(vi.fn(async () => Promise.reject(new Error('denied'))))
    await copier.copy(SOL)
    expect(copier.state.value).toBe('failed')
  })

  it('goes back to idle after a while or on reset', async () => {
    vi.useFakeTimers()
    const { copier } = setup()
    await copier.copy(SOL)
    await flushPromises()
    vi.advanceTimersByTime(1999)
    expect(copier.state.value).toBe('copied')
    vi.advanceTimersByTime(1)
    expect(copier.state.value).toBe('idle')
    await copier.copy(SOL)
    copier.reset()
    expect(copier.state.value).toBe('idle')
  })
})
