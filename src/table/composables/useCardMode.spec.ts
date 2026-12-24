import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref, type ComputedRef } from 'vue'
import { useCardMode } from './useCardMode'

const BELOW = 480

/** ResizeObserver de prueba: informa del ancho al observar y guarda el callback para cambiarlo. */
function stubResizeObserver(width: number) {
  const observer = { resize: (_width: number) => {}, disconnect: vi.fn() }
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private callback: ResizeObserverCallback) {
        observer.resize = (next) =>
          this.callback([{ contentRect: { width: next } } as ResizeObserverEntry], this as never)
      }
      observe() {
        observer.resize(width)
      }
      disconnect() {
        observer.disconnect()
      }
    },
  )
  return observer
}

function mountCardMode(below: () => number | undefined = () => BELOW) {
  const state: { isCards?: ComputedRef<boolean> } = {}
  const wrapper = mount(
    defineComponent({
      setup() {
        const container = ref<HTMLElement | null>(null)
        state.isCards = useCardMode({ container, below })
        return () => h('div', { ref: container })
      },
    }),
  )
  return { wrapper, isCards: state.isCards! }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useCardMode', () => {
  it('switches to cards below the width and back from it', async () => {
    const observer = stubResizeObserver(BELOW - 1)
    const { isCards } = mountCardMode()
    expect(isCards.value).toBe(true)
    observer.resize(BELOW)
    await nextTick()
    expect(isCards.value).toBe(false)
  })

  it('never switches without a width', () => {
    stubResizeObserver(100)
    expect(mountCardMode(() => undefined).isCards.value).toBe(false)
  })

  it('stays a table without ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    expect(mountCardMode().isCards.value).toBe(false)
  })

  it('stops observing on unmount', () => {
    const observer = stubResizeObserver(BELOW)
    mountCardMode().wrapper.unmount()
    expect(observer.disconnect).toHaveBeenCalled()
  })
})
