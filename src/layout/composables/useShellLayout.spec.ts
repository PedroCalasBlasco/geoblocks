import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useShellLayout, type ShellLayout, type ShellPanelsState } from './useShellLayout'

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

const CLOSED_PANELS: ShellPanelsState = {
  detailOpen: false,
  detailWidth: undefined,
  bottomOpen: false,
  bottomCollapsed: false,
  bottomHeight: undefined,
  bottomMaxHeight: '70%',
  bottomSpan: 'main',
}

/** Monta un componente con el composable sobre una raíz real y devuelve su resultado. */
function mountLayout(initialPanels: Partial<ShellPanelsState> = {}) {
  const isDrawerOpen = ref(false)
  const panels = ref<ShellPanelsState>({ ...CLOSED_PANELS, ...initialPanels })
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
          panels: () => panels.value,
        })
        return () => h('div', { ref: root })
      },
    }),
  )
  return { wrapper, isDrawerOpen, panels, layout: layout! }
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
  describe('bottomRight', () => {
    it('leaves room for a detail with a fixed width', () => {
      stubResizeObserver(1200)
      const { layout } = mountLayout({ detailOpen: true, detailWidth: 480 })
      expect(layout.bottomRight.value).toBe('480px')
    })

    it.each<[string, Partial<ShellPanelsState>]>([
      ['the detail is closed', { detailWidth: 480 }],
      ['the detail has no width', { detailOpen: true }],
      [
        'the panel spans the full width',
        { detailOpen: true, detailWidth: 480, bottomSpan: 'full' },
      ],
    ])('leaves no room when %s', (_case, panels) => {
      stubResizeObserver(1200)
      expect(mountLayout(panels).layout.bottomRight.value).toBe('0px')
    })
  })

  describe('detailBottom', () => {
    it.each<[string, Partial<ShellPanelsState>, string]>([
      ['the default height', {}, 'min(40%, 70%)'],
      ['a height in px', { bottomHeight: 300 }, 'min(300px, 70%)'],
      ['a maximum in px', { bottomMaxHeight: 500 }, 'min(40%, 500px)'],
      [
        'only the header when collapsed',
        { bottomCollapsed: true },
        'var(--gb-app-bottom-header-height, 48px)',
      ],
    ])('with a full-width open panel, is %s', (_case, panels, expected) => {
      stubResizeObserver(1200)
      const { layout } = mountLayout({ bottomOpen: true, bottomSpan: 'full', ...panels })
      expect(layout.detailBottom.value).toBe(expected)
    })

    it('is 0 with the panel closed or within the main content', async () => {
      stubResizeObserver(1200)
      const { layout, panels } = mountLayout({ bottomSpan: 'full' })
      expect(layout.detailBottom.value).toBe('0px')
      panels.value = { ...panels.value, bottomOpen: true, bottomSpan: 'main' }
      await nextTick()
      expect(layout.detailBottom.value).toBe('0px')
    })

    it('is 0 on mobile', () => {
      stubResizeObserver(BREAKPOINT - 1)
      const { layout } = mountLayout({ bottomOpen: true, bottomSpan: 'full' })
      expect(layout.detailBottom.value).toBe('0px')
    })
  })
})
