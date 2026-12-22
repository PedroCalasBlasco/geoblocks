import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useShellLayout, type ShellLayout } from './useShellLayout'

const BREAKPOINT = 960
const RAIL_WIDTH = 56
const DRAWER_WIDTH = 320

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

/** Monta un componente con el composable sobre una raíz real y devuelve su resultado. */
function mountLayout() {
  const isDrawerOpen = ref(false)
  let layout: ShellLayout | undefined
  const wrapper = mount(
    defineComponent({
      setup() {
        const root = ref<HTMLElement | null>(null)
        layout = useShellLayout({
          root,
          breakpoint: () => BREAKPOINT,
          railWidth: () => RAIL_WIDTH,
          drawerWidth: () => DRAWER_WIDTH,
          isDrawerOpen: () => isDrawerOpen.value,
        })
        return () => h('div', { ref: root })
      },
    }),
  )
  return { wrapper, isDrawerOpen, layout: layout! }
}

afterEach(() => vi.unstubAllGlobals())

describe('useShellLayout', () => {
  describe('mobile', () => {
    it('is mobile below the breakpoint and desktop from it', async () => {
      const observer = stubResizeObserver(BREAKPOINT - 1)
      const { layout } = mountLayout()
      expect(layout.mobile.value).toBe(true)
      observer.resize(BREAKPOINT)
      await nextTick()
      expect(layout.mobile.value).toBe(false)
    })

    it('stays on desktop without ResizeObserver', () => {
      vi.stubGlobal('ResizeObserver', undefined)
      expect(mountLayout().layout.mobile.value).toBe(false)
    })

    it('stops observing on unmount', () => {
      const observer = stubResizeObserver(1200)
      mountLayout().wrapper.unmount()
      expect(observer.disconnect).toHaveBeenCalledOnce()
    })
  })

  describe('detailLeft', () => {
    it('starts after the rail, and after the drawer too when it is open', async () => {
      stubResizeObserver(1200)
      const { layout, isDrawerOpen } = mountLayout()
      expect(layout.detailLeft.value).toBe(RAIL_WIDTH)
      isDrawerOpen.value = true
      await nextTick()
      expect(layout.detailLeft.value).toBe(RAIL_WIDTH + DRAWER_WIDTH)
    })

    it('is 0 on mobile, where the detail covers the whole screen', () => {
      stubResizeObserver(BREAKPOINT - 1)
      const { layout, isDrawerOpen } = mountLayout()
      isDrawerOpen.value = true
      expect(layout.detailLeft.value).toBe(0)
    })
  })
})
