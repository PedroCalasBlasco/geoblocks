import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import GBMapZoomControls from './GBMapZoomControls.vue'
import type { MapAdapter, MapAdapterEvent, MapAdapterEventHandler } from '@/map/types/map'
import type { ZoomControlsProps } from '@/map/types/ZoomControlsProps'

const MADRID = { lat: 40.4, lng: -3.7 }

/** Adaptador con zoom, rumbo y eventos de vista que se pueden lanzar. */
function fakeAdapter({ zoom = 6, bearing = 0, canRotate = false } = {}) {
  const handlers = new Map<MapAdapterEvent, Set<MapAdapterEventHandler>>()
  const view = { zoom, bearing, center: MADRID }
  const adapter = {
    getZoom: () => view.zoom,
    setZoom: vi.fn(),
    getCenter: () => view.center,
    getMinZoom: () => 2,
    getMaxZoom: () => 18,
    getBearing: () => view.bearing,
    canRotate: () => canRotate,
    setBearing: vi.fn(),
    flyTo: vi.fn(),
    on: vi.fn((event: MapAdapterEvent, handler: MapAdapterEventHandler) => {
      handlers.set(event, (handlers.get(event) ?? new Set()).add(handler))
    }),
    off: vi.fn((event: MapAdapterEvent, handler: MapAdapterEventHandler) => {
      handlers.get(event)?.delete(handler)
    }),
  } satisfies MapAdapter
  function fire(event: MapAdapterEvent, change: Partial<typeof view> = {}) {
    Object.assign(view, change)
    handlers.get(event)?.forEach((handler) => handler({ center: view.center, zoom: view.zoom }))
  }
  const listeners = () => [...handlers.values()].reduce((count, set) => count + set.size, 0)
  return Object.assign(adapter, { fire, listeners })
}

const mounted: VueWrapper[] = []

function mountZoom(props: Partial<ZoomControlsProps> = {}, adapter = fakeAdapter()) {
  const wrapper = mount(GBMapZoomControls, { props: { mapAdapter: adapter, ...props } })
  mounted.push(wrapper)
  return { wrapper, adapter }
}

const button = (wrapper: VueWrapper, label: string) => wrapper.get(`button[aria-label^="${label}"]`)

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.unstubAllGlobals()
})

describe('GBMapZoomControls', () => {
  describe('render', () => {
    it('renders zoom in, zoom out and home in a labelled group, top-left and vertical', () => {
      const { wrapper } = mountZoom()
      const group = wrapper.get('[role="group"]')
      expect(group.attributes('aria-label')).toBe('Zoom y vista')
      expect(group.findAll('button').map((b) => b.attributes('aria-label'))).toEqual([
        'Acercar',
        'Alejar',
        'Vista inicial',
      ])
      expect(group.classes()).toEqual(
        expect.arrayContaining(['gb-zoom--top-left', 'gb-zoom--vertical']),
      )
    })

    it('hides the zoom or home buttons on demand and lays them in a row', () => {
      const { wrapper } = mountZoom({ showZoom: false, orientation: 'horizontal' })
      expect(wrapper.findAll('button').map((b) => b.attributes('aria-label'))).toEqual([
        'Vista inicial',
      ])
      expect(wrapper.get('.gb-zoom').classes()).toContain('gb-zoom--horizontal')
      expect(mountZoom({ showHome: false }).wrapper.findAll('button')).toHaveLength(2)
    })

    it('paints the icons with iconColor', () => {
      const { wrapper } = mountZoom({ iconColor: 'var(--brand)' })
      expect(wrapper.get('.gb-zoom').attributes('style')).toContain('--gb-zoom-icon: var(--brand)')
    })
  })

  describe('zoom', () => {
    it('zooms in and out one level around the centre, briefly animated', async () => {
      const { wrapper, adapter } = mountZoom()
      await button(wrapper, 'Acercar').trigger('click')
      expect(adapter.flyTo).toHaveBeenLastCalledWith({ center: MADRID, zoom: 7 }, { duration: 250 })
      await button(wrapper, 'Alejar').trigger('click')
      expect(adapter.flyTo).toHaveBeenLastCalledWith({ center: MADRID, zoom: 5 }, { duration: 250 })
      expect(wrapper.emitted('zoom-in')).toEqual([[{ zoom: 7 }]])
      expect(wrapper.emitted('zoom-out')).toEqual([[{ zoom: 5 }]])
    })

    it('jumps with goTo and uses zoomStep, without passing the limits', async () => {
      const { wrapper, adapter } = mountZoom(
        { navigation: 'goTo', zoomStep: 2 },
        fakeAdapter({ zoom: 17 }),
      )
      await button(wrapper, 'Acercar').trigger('click')
      expect(adapter.flyTo).toHaveBeenLastCalledWith(
        { center: MADRID, zoom: 18 },
        { animate: false },
      )
    })

    it('disables zoom in at the maximum and zoom out at the minimum', async () => {
      const { wrapper, adapter } = mountZoom()
      adapter.fire('zoomend', { zoom: 18 })
      await nextTick()
      expect(button(wrapper, 'Acercar').attributes('disabled')).toBeDefined()
      expect(button(wrapper, 'Alejar').attributes('disabled')).toBeUndefined()
      adapter.fire('zoomend', { zoom: 2 })
      await nextTick()
      expect(button(wrapper, 'Alejar').attributes('disabled')).toBeDefined()
    })
  })

  describe('home', () => {
    it('goes back to the view the map had when mounted', async () => {
      const { wrapper, adapter } = mountZoom()
      adapter.fire('move', { zoom: 12, center: { lat: 41, lng: 2 } })
      await button(wrapper, 'Vista inicial').trigger('click')
      expect(adapter.flyTo).toHaveBeenLastCalledWith(
        { center: MADRID, zoom: 6 },
        { duration: 1000 },
      )
      expect(wrapper.emitted('home')).toEqual([[{ target: { center: MADRID, zoom: 6 } }]])
    })

    it('goes to homeView when given, also as bounds', async () => {
      const homeView = { bounds: { north: 44, south: 36, east: 4, west: -10 }, padding: 20 }
      const { wrapper, adapter } = mountZoom({ homeView, flyDuration: 500 })
      await button(wrapper, 'Vista inicial').trigger('click')
      expect(adapter.flyTo).toHaveBeenLastCalledWith(homeView, { duration: 500 })
    })
  })

  describe('compass', () => {
    it('is hidden on a map that cannot rotate, unless always', () => {
      expect(mountZoom().wrapper.find('button[aria-label^="Orientar"]').exists()).toBe(false)
      expect(
        mountZoom({ compass: 'always' }).wrapper.find('button[aria-label^="Orientar"]').exists(),
      ).toBe(true)
    })

    it('shows on a rotating map, turns its needle and says the bearing', async () => {
      const { wrapper, adapter } = mountZoom({}, fakeAdapter({ canRotate: true }))
      expect(button(wrapper, 'Orientar al norte').attributes('aria-label')).toBe(
        'Orientar al norte',
      )
      adapter.fire('rotate', { bearing: -30 })
      await nextTick()
      expect(button(wrapper, 'Orientar').attributes('aria-label')).toBe(
        'Orientar al norte (rumbo actual: 330°)',
      )
      expect(wrapper.get('.gb-zoom__needle').attributes('style')).toContain('rotate(30deg)')
    })

    it('turns the map back to north', async () => {
      const { wrapper, adapter } = mountZoom({}, fakeAdapter({ canRotate: true, bearing: 45 }))
      await button(wrapper, 'Orientar').trigger('click')
      expect(adapter.setBearing).toHaveBeenCalledWith(0, { duration: 250 })
      expect(wrapper.emitted('north-reset')).toHaveLength(1)
    })

    it('never shows with compass never', () => {
      const { wrapper } = mountZoom({ compass: 'never' }, fakeAdapter({ canRotate: true }))
      expect(wrapper.find('button[aria-label^="Orientar"]').exists()).toBe(false)
    })
  })

  it('stops listening to the map when unmounted', () => {
    const { wrapper, adapter } = mountZoom()
    expect(adapter.listeners()).toBeGreaterThan(0)
    wrapper.unmount()
    mounted.splice(0)
    expect(adapter.listeners()).toBe(0)
  })

  describe('theme', () => {
    function mountWith(setup: () => void, props: Partial<ZoomControlsProps> = {}) {
      const wrapper = mount(
        defineComponent({
          setup() {
            setup()
            return () => h(GBMapZoomControls, { mapAdapter: fakeAdapter(), ...props })
          },
        }),
      )
      mounted.push(wrapper)
      return wrapper.get('.gb-zoom')
    }

    it('uses the dark theme without prop or provideTheme', () => {
      expect(mountWith(() => {}).classes()).toContain('gb-zoom--dark')
    })

    it('inherits provideTheme and the theme prop wins', () => {
      expect(mountWith(() => provideTheme('light')).classes()).toContain('gb-zoom--light')
      expect(mountWith(() => provideTheme('light'), { theme: 'dark' }).classes()).toContain(
        'gb-zoom--dark',
      )
    })
  })
})
