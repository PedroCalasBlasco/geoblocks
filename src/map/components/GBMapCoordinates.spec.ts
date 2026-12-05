import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import GBMapCoordinates from './GBMapCoordinates.vue'
import { withPointer } from './pointPopup.fixtures'
import type { CoordinatesProps } from '@/map/types/CoordinatesProps'
import type { LatLng, MapAdapter, MapAdapterEvent, MapAdapterEventHandler } from '@/map/types/map'

const CENTER: LatLng = { lat: 40.5, lng: -3.25 }
const SOL: LatLng = { lat: 40.4168, lng: -3.7038 }

/** Adaptador con vista, eventos que se pueden lanzar, puntero y gráficos. */
function fakeAdapter({ capturing = false } = {}) {
  const handlers = new Map<MapAdapterEvent, Set<MapAdapterEventHandler>>()
  const view = { zoom: 6, center: CENTER }
  const adapter = withPointer({
    getZoom: () => view.zoom,
    setZoom: vi.fn(),
    getCenter: () => view.center,
    on: vi.fn((event: MapAdapterEvent, handler: MapAdapterEventHandler) => {
      handlers.set(event, (handlers.get(event) ?? new Set()).add(handler))
    }),
    off: vi.fn((event: MapAdapterEvent, handler: MapAdapterEventHandler) => {
      handlers.get(event)?.delete(handler)
    }),
    setGraphics: vi.fn(),
    isCapturingClicks: () => capturing,
  } satisfies MapAdapter)
  function fire(event: MapAdapterEvent, change: Partial<typeof view> = {}) {
    Object.assign(view, change)
    handlers.get(event)?.forEach((handler) => handler({ center: view.center, zoom: view.zoom }))
  }
  const listeners = () => [...handlers.values()].reduce((count, set) => count + set.size, 0)
  return Object.assign(adapter, { fire, listeners })
}

type FakeAdapter = ReturnType<typeof fakeAdapter>

const mounted: VueWrapper[] = []

function mountCoords(props: Partial<CoordinatesProps> = {}, adapter = fakeAdapter()) {
  const wrapper = mount(GBMapCoordinates, {
    props: { mapAdapter: adapter, format: 'signed', ...props },
  })
  mounted.push(wrapper)
  return { wrapper, adapter }
}

/** Lo que se lee de cada valor: su nombre accesible y el texto visible (sin los fantasmas). */
const values = (wrapper: VueWrapper) =>
  wrapper
    .findAll('.gb-coords__value')
    .map((value) => `${value.get('.gb-coords__sr').text()} ${value.get('.gb-coords__text').text()}`)
const button = (wrapper: VueWrapper, label: string) => wrapper.get(`button[aria-label="${label}"]`)
const lastGraphics = (adapter: FakeAdapter) => adapter.setGraphics.mock.lastCall?.[1]

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.unstubAllGlobals()
})

describe('GBMapCoordinates', () => {
  describe('render', () => {
    it('shows the map centre and the zoom in a labelled group, bottom-left', () => {
      const { wrapper } = mountCoords()
      const group = wrapper.get('[role="group"]')
      expect(group.attributes('aria-label')).toBe('Coordenadas')
      expect(group.classes()).toContain('gb-coords--bottom-left')
      expect(values(wrapper)).toEqual(['Latitud 40,50000', 'Longitud -3,25000'])
      expect(wrapper.get('.gb-coords__zoom').text()).toContain('Zoom 6')
      expect(wrapper.text()).toContain('Coordenadas del centro del mapa')
    })

    it('writes degrees, minutes and seconds by default and follows the format prop', async () => {
      const { wrapper } = mountCoords({ format: undefined })
      expect(values(wrapper)[0]).toMatch(/40°\s30′\s0,0″\sN/)
      await wrapper.setProps({ format: 'decimal' })
      expect(values(wrapper)[1]).toMatch(/3,25000°\sO/)
    })

    it('reserves the width of the longest value with hidden ghosts', async () => {
      const { wrapper } = mountCoords()
      const ghosts = () => wrapper.findAll('.gb-coords__ghost').map((ghost) => ghost.text())
      expect(ghosts()).toEqual(['88,98888', '-88,98888', '178,98888', '-178,98888', 'Z 18,8'])
      expect(
        wrapper
          .findAll('.gb-coords__ghost')
          .every(
            (g) =>
              g.attributes('aria-hidden') === 'true' || g.element.closest('[aria-hidden="true"]'),
          ),
      ).toBe(true)
      await wrapper.setProps({ format: 'decimal' })
      expect(ghosts()[3]).toMatch(/178,98888°\sO/)
    })

    it('hides the zoom with showZoom false', () => {
      const { wrapper } = mountCoords({ showZoom: false })
      expect(wrapper.find('.gb-coords__zoom').exists()).toBe(false)
    })

    it('applies iconColor, position and offset', () => {
      const { wrapper } = mountCoords({ iconColor: '#16a34a', position: 'top-right', offset: 8 })
      const style = wrapper.get('.gb-coords').attributes('style')
      expect(style).toContain('--gb-coords-icon: #16a34a')
      expect(style).toContain('top: 8px')
      expect(style).toContain('right: 8px')
    })
  })

  describe('live coordinates', () => {
    it('follows the cursor and goes back to the centre when it leaves the map', async () => {
      const { wrapper, adapter } = mountCoords()
      adapter.hover(SOL)
      await nextTick()
      expect(values(wrapper)).toEqual(['Latitud 40,41680', 'Longitud -3,70380'])
      expect(wrapper.text()).toContain('Coordenadas del cursor')
      adapter.leave()
      await nextTick()
      expect(values(wrapper)[0]).toBe('Latitud 40,50000')
    })

    it('updates the centre and the zoom when the map moves', async () => {
      const { wrapper, adapter } = mountCoords()
      adapter.fire('move', { center: { lat: 41, lng: 2 }, zoom: 9.25 })
      await nextTick()
      expect(values(wrapper)).toEqual(['Latitud 41,00000', 'Longitud 2,00000'])
      expect(wrapper.get('.gb-coords__zoom').text()).toContain('Zoom 9,3')
    })
  })

  describe('pinning', () => {
    it('pins the clicked point, draws a marker and announces it', async () => {
      const { wrapper, adapter } = mountCoords({ accentColor: '#ff0000' })
      adapter.click(SOL)
      await nextTick()
      adapter.hover(CENTER)
      await nextTick()
      expect(wrapper.emitted('update:pinned')).toEqual([[SOL]])
      expect(values(wrapper)[0]).toBe('Latitud 40,41680')
      expect(wrapper.text()).toContain('Coordenadas fijadas')
      expect(wrapper.get('[role="status"]').text()).toBe('Coordenadas fijadas: 40,41680, -3,70380')
      expect(lastGraphics(adapter)).toEqual([
        expect.objectContaining({
          geometry: { type: 'Point', coordinates: [SOL.lng, SOL.lat] },
          style: expect.objectContaining({ fillColor: '#ff0000' }),
        }),
      ])
    })

    it('does not pin with pinOnClick false or while another widget captures clicks', async () => {
      const first = mountCoords({ pinOnClick: false })
      first.adapter.click(SOL)
      const second = mountCoords({}, fakeAdapter({ capturing: true }))
      second.adapter.click(SOL)
      await nextTick()
      expect(first.wrapper.emitted('update:pinned')).toBeUndefined()
      expect(second.wrapper.emitted('update:pinned')).toBeUndefined()
    })

    it('pins the shown point and unpins with the pin button', async () => {
      const { wrapper, adapter } = mountCoords()
      const pin = button(wrapper, 'Fijar coordenadas')
      expect(pin.attributes('aria-pressed')).toBe('false')
      await pin.trigger('click')
      expect(wrapper.emitted('update:pinned')?.[0]).toEqual([CENTER])
      const unpin = button(wrapper, 'Soltar coordenadas')
      expect(unpin.attributes('aria-pressed')).toBe('true')
      await unpin.trigger('click')
      expect(wrapper.emitted('update:pinned')?.[1]).toEqual([null])
      expect(wrapper.get('[role="status"]').text()).toBe('Coordenadas sueltas: siguen al cursor')
      expect(lastGraphics(adapter)).toEqual([])
    })

    it('does not draw a marker with showMarker false', async () => {
      const { adapter } = mountCoords({ showMarker: false })
      adapter.click(SOL)
      await nextTick()
      expect(lastGraphics(adapter)).toEqual([])
    })

    it('works with v-model:pinned', async () => {
      const adapter = fakeAdapter()
      const pinned = ref<LatLng | null>(SOL)
      const wrapper = mount(
        defineComponent({
          setup: () => () =>
            h(GBMapCoordinates, {
              mapAdapter: adapter,
              format: 'signed',
              pinned: pinned.value,
              'onUpdate:pinned': (value: LatLng | null) => (pinned.value = value),
            }),
        }),
      )
      mounted.push(wrapper)
      expect(values(wrapper)[0]).toBe('Latitud 40,41680')
      adapter.click(CENTER)
      await nextTick()
      expect(pinned.value).toEqual(CENTER)
      pinned.value = null
      await nextTick()
      expect(wrapper.find('button[aria-label="Fijar coordenadas"]').exists()).toBe(true)
    })
  })

  describe('copy', () => {
    it('copies the pinned point as plain signed decimals and announces it', async () => {
      const writeText = vi.fn(async () => {})
      vi.stubGlobal('navigator', { clipboard: { writeText } })
      const { wrapper } = mountCoords({ pinned: SOL })
      await button(wrapper, 'Copiar coordenadas').trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenCalledWith('40.416800, -3.703800')
      expect(wrapper.get('[role="status"]').text()).toBe('Coordenadas copiadas')
      expect(wrapper.find('button[aria-label="Coordenadas copiadas"]').exists()).toBe(true)
    })

    it('only offers copying while pinned', () => {
      const { wrapper } = mountCoords()
      expect(wrapper.find('button[aria-label="Copiar coordenadas"]').exists()).toBe(false)
    })
  })

  it('stops listening and removes its marker when unmounted', () => {
    const { wrapper, adapter } = mountCoords({ pinned: SOL })
    wrapper.unmount()
    mounted.splice(mounted.indexOf(wrapper), 1)
    expect(adapter.listeners()).toBe(0)
    expect(adapter.pointerListeners()).toBe(0)
    expect(lastGraphics(adapter)).toEqual([])
  })

  describe('theme', () => {
    it('inherits provideTheme and lets the theme prop win', () => {
      const adapter = fakeAdapter()
      const wrapper = mount(
        defineComponent({
          setup() {
            provideTheme('light')
            return () => h(GBMapCoordinates, { mapAdapter: adapter })
          },
        }),
      )
      mounted.push(wrapper)
      expect(wrapper.get('.gb-coords').classes()).toContain('gb-coords--light')
      const own = mountCoords({ theme: 'light' })
      expect(own.wrapper.get('.gb-coords').classes()).toContain('gb-coords--light')
      const fallback = mountCoords()
      expect(fallback.wrapper.get('.gb-coords').classes()).toContain('gb-coords--dark')
    })
  })
})
