import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import GBMapMinimap from './GBMapMinimap.vue'
import type { MapAdapter, MinimapOptions } from '@/map/types/map'
import type { MinimapProps } from '@/map/types/MinimapProps'

function fakeAdapter() {
  const handles: { resize: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> }[] = []
  const adapter = {
    getZoom: () => 10,
    setZoom: vi.fn(),
    getCenter: () => ({ lat: 40, lng: -3 }),
    setCenter: vi.fn(),
    getBounds: () => ({ north: 41, south: 39, east: -1, west: -5 }),
    on: vi.fn(),
    off: vi.fn(),
    createMinimap: vi.fn((_container: HTMLElement, _options: MinimapOptions) => {
      const handle = { resize: vi.fn(), destroy: vi.fn() }
      handles.push(handle)
      return handle
    }),
  } satisfies MapAdapter
  return { adapter, handles }
}

const mounted: VueWrapper[] = []

/** Monta el minimapa y espera a que pida el suyo al mapa (al aparecer su contenedor). */
async function mountMinimap(props: Partial<MinimapProps> = {}) {
  const fake = fakeAdapter()
  const wrapper = mount(GBMapMinimap, { props: { mapAdapter: fake.adapter, ...props } })
  mounted.push(wrapper)
  await nextTick()
  return { wrapper, ...fake }
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('GBMapMinimap', () => {
  describe('render and ARIA', () => {
    it('is a labelled map area with instructions, of the size asked', async () => {
      const { wrapper } = await mountMinimap({ width: 240, height: 160 })
      const map = wrapper.get('[role="application"]')
      expect(map.attributes()).toMatchObject({ 'aria-label': 'Mapa de situación', tabindex: '0' })
      const hint = wrapper.get(`#${map.attributes('aria-describedby')}`)
      expect(hint.text()).toContain('arrastra el recuadro')
      expect(map.attributes('style')).toContain('width: 240px')
      expect(map.attributes('style')).toContain('height: 160px')
    })

    it('anchors to the bottom right corner by default', async () => {
      const { wrapper } = await mountMinimap()
      expect(wrapper.classes()).toContain('gb-map-minimap--bottom-right')
      expect(wrapper.attributes('style')).toContain('bottom: 20px')
      expect(wrapper.attributes('style')).toContain('right: 20px')
    })

    it('takes another corner and icon color', async () => {
      const { wrapper } = await mountMinimap({
        position: 'top-left',
        offset: '1rem',
        iconColor: 'red',
      })
      expect(wrapper.attributes('style')).toContain('top: 1rem')
      expect(wrapper.attributes('style')).toContain('--gb-map-minimap-icon: red')
    })
  })

  describe('minimap', () => {
    it('asks the map for a minimap in its area', async () => {
      const { wrapper, adapter } = await mountMinimap()
      expect(adapter.createMinimap).toHaveBeenCalledWith(
        wrapper.get('[role="application"]').element,
        { zoomOffset: 5, minZoom: 0, maxZoom: 18, baseLayer: undefined, footprint: undefined },
      )
    })

    it('passes its zoom, base layer and footprint color', async () => {
      const basemap = { tileLayer: 'https://tiles.example.com/{z}/{x}/{y}.png' }
      const { adapter } = await mountMinimap({
        zoomOffset: 3,
        maxZoom: 12,
        basemap,
        accentColor: '#16a34a',
      })
      expect(adapter.createMinimap.mock.calls[0]?.[1]).toMatchObject({
        zoomOffset: 3,
        maxZoom: 12,
        baseLayer: basemap,
        footprint: { color: '#16a34a' },
      })
    })

    it('creates it again when its options change', async () => {
      const { wrapper, adapter, handles } = await mountMinimap()
      await wrapper.setProps({ zoomOffset: 2 })
      expect(handles[0]?.destroy).toHaveBeenCalled()
      expect(adapter.createMinimap).toHaveBeenCalledTimes(2)
    })

    it('fits the minimap to a new size', async () => {
      const { wrapper, handles } = await mountMinimap()
      await wrapper.setProps({ width: 300 })
      await nextTick()
      expect(handles[0]?.resize).toHaveBeenCalled()
    })

    it('removes the minimap when unmounted', async () => {
      const { wrapper, handles } = await mountMinimap()
      wrapper.unmount()
      mounted.splice(mounted.indexOf(wrapper), 1)
      expect(handles[0]?.destroy).toHaveBeenCalled()
    })
  })

  describe('collapse', () => {
    it('collapses with its button and tells it with update:collapsed', async () => {
      const { wrapper, handles } = await mountMinimap()
      const button = wrapper.get('button')
      expect(button.attributes()).toMatchObject({
        'aria-label': 'Ocultar el mapa de situación',
        'aria-expanded': 'true',
      })
      await button.trigger('click')
      expect(wrapper.emitted('update:collapsed')).toEqual([[true]])
      expect(wrapper.find('[role="application"]').exists()).toBe(false)
      expect(handles[0]?.destroy).toHaveBeenCalled()
      expect(button.attributes('aria-label')).toBe('Mostrar el mapa de situación')
    })

    it('follows v-model:collapsed', async () => {
      const { wrapper, adapter } = await mountMinimap({ collapsed: true })
      expect(wrapper.classes()).toContain('gb-map-minimap--collapsed')
      expect(adapter.createMinimap).not.toHaveBeenCalled()
      await wrapper.setProps({ collapsed: false })
      await nextTick()
      expect(adapter.createMinimap).toHaveBeenCalledTimes(1)
    })

    it('has no button when it is not collapsible', async () => {
      expect((await mountMinimap({ collapsible: false })).wrapper.find('button').exists()).toBe(
        false,
      )
    })
  })

  describe('keyboard', () => {
    it('moves the map half a view with the arrows', async () => {
      const { wrapper, adapter } = await mountMinimap()
      await wrapper.get('[role="application"]').trigger('keydown', { key: 'ArrowRight' })
      expect(adapter.setCenter).toHaveBeenCalledWith({ lat: 40, lng: -1 })
    })

    it('zooms the map with + and −', async () => {
      const { wrapper, adapter } = await mountMinimap()
      const map = wrapper.get('[role="application"]')
      await map.trigger('keydown', { key: '+' })
      await map.trigger('keydown', { key: '-' })
      expect(adapter.setZoom.mock.calls).toEqual([[11], [9]])
    })

    it('ignores other keys', async () => {
      const { wrapper, adapter } = await mountMinimap()
      await wrapper.get('[role="application"]').trigger('keydown', { key: 'Enter' })
      expect(adapter.setCenter).not.toHaveBeenCalled()
      expect(adapter.setZoom).not.toHaveBeenCalled()
    })
  })

  describe('theme', () => {
    it('applies the theme prop', async () => {
      expect((await mountMinimap({ theme: 'light' })).wrapper.classes()).toContain(
        'gb-map-minimap--light',
      )
    })

    it('inherits the theme of provideTheme', async () => {
      const Host = defineComponent({
        setup() {
          provideTheme('light')
          return () => h(GBMapMinimap, { mapAdapter: fakeAdapter().adapter })
        },
      })
      const wrapper = mount(Host)
      mounted.push(wrapper)
      expect(wrapper.get('.gb-map-minimap').classes()).toContain('gb-map-minimap--light')
    })

    it('is dark without a theme', async () => {
      expect((await mountMinimap()).wrapper.classes()).toContain('gb-map-minimap--dark')
    })
  })
})
