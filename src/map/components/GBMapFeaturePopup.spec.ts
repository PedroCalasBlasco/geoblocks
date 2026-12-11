import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, type PropType } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import { provideMapAdapter } from '@/map/composables/useMapAdapter'
import GBMapFeaturePopup from './GBMapFeaturePopup.vue'
import type { MapPopupSlotProps, MapPopupTrigger } from '@/map/types/GBMapFeaturePopupProps'
import type { FeatureSelectedEvent, LayerConfig } from '@/map/types/layers'
import type {
  MapAdapter,
  MapAdapterEventHandler,
  MapHoverHandler,
  MapSelectionHandler,
} from '@/map/types/map'

const STATION: FeatureSelectedEvent = {
  layerId: 'stations',
  feature: {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [-0.88, 41.65] },
    properties: { name: 'Zaragoza' },
  },
  properties: { name: 'Zaragoza' },
  coordinates: [-0.8801, 41.6502],
}

const RIVER: FeatureSelectedEvent = {
  layerId: 'rivers',
  feature: {
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates: [
        [-1, 41],
        [-0.5, 41.5],
      ],
    },
    properties: { name: 'Ebro' },
  },
  properties: { name: 'Ebro' },
  coordinates: [-0.7, 41.3],
}

function layer(id: string, name: string, visible = true): LayerConfig {
  return {
    id,
    name,
    type: 'geojson',
    visible,
    options: { data: { type: 'FeatureCollection', features: [] } },
  }
}

const LAYERS = [layer('stations', 'Estaciones'), layer('rivers', 'Ríos')]

/** Adaptador con selección y hover que se pueden lanzar, y la vista en un punto fijo. */
function fakeAdapter() {
  const selection = new Set<MapSelectionHandler>()
  const hover = new Set<MapHoverHandler>()
  const view = new Map<string, MapAdapterEventHandler>()
  let screen = { x: 400, y: 300 }
  const adapter = {
    getZoom: () => 8,
    setZoom: vi.fn(),
    getCenter: () => ({ lat: 41.65, lng: -0.88 }),
    on: vi.fn((event: string, handler: MapAdapterEventHandler) => view.set(event, handler)),
    off: vi.fn((event: string) => view.delete(event)),
    project: vi.fn(() => screen),
    setSelectedFeature: vi.fn(),
    onFeatureSelected: (handler: MapSelectionHandler) => {
      selection.add(handler)
      return () => selection.delete(handler)
    },
    onFeatureHovered: (handler: MapHoverHandler) => {
      hover.add(handler)
      return () => hover.delete(handler)
    },
  } satisfies MapAdapter
  return Object.assign(adapter, {
    select: (event: FeatureSelectedEvent | null) => selection.forEach((handler) => handler(event)),
    hover: (event: FeatureSelectedEvent | null) => hover.forEach((handler) => handler(event)),
    listeners: () => ({ selection: selection.size, hover: hover.size, view: view.size }),
    /** Mueve el mapa: el punto cae en otro sitio de la pantalla. */
    moveTo(next: { x: number; y: number }) {
      screen = next
      view.get('move')?.({ center: { lat: 0, lng: 0 }, zoom: 8 })
    },
  })
}

/** Pinta el slot como lo haría un proyecto: solo para las estaciones. */
function stationCard(scope: MapPopupSlotProps) {
  if (scope.layer.id !== 'stations') return null
  return h('div', { class: 'card' }, [
    h('strong', String(scope.properties.name)),
    h('span', { class: 'coords' }, scope.coordinates.join(',')),
    h('button', { class: 'done', onClick: scope.close }, 'Hecho'),
  ])
}

const Host = defineComponent({
  props: {
    adapter: { type: Object as PropType<MapAdapter>, required: true },
    layers: { type: Array as PropType<LayerConfig[]>, default: () => LAYERS },
    trigger: { type: String as PropType<MapPopupTrigger>, default: 'click' },
    theme: { type: String as PropType<'light' | 'dark'>, default: undefined },
    globalTheme: { type: String as PropType<'light' | 'dark'>, default: undefined },
  },
  setup(props) {
    provideMapAdapter(props.adapter)
    if (props.globalTheme) provideTheme(props.globalTheme)
    return () =>
      h('div', { class: 'gb-map-container', tabindex: -1 }, [
        h(
          GBMapFeaturePopup,
          { layers: props.layers, trigger: props.trigger, theme: props.theme },
          { default: stationCard },
        ),
      ])
  },
})

const mounted: VueWrapper[] = []

function mountPopup(props: Record<string, unknown> = {}, adapter = fakeAdapter()) {
  const wrapper = mount(Host, { props: { adapter, ...props }, attachTo: document.body })
  mounted.push(wrapper)
  return { wrapper, adapter }
}

async function act(run: () => void) {
  run()
  await nextTick()
  await nextTick()
}

const popup = (wrapper: VueWrapper) => wrapper.find('.gb-map-popup')

beforeEach(() => {
  // jsdom no maqueta: el mapa mide 800 × 600 y el popup, 200 × 100.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
  // El contenido no desborda: su alto total es el que se ve.
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(600)
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100)
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.restoreAllMocks()
})

describe('GBMapFeaturePopup', () => {
  describe('opening on click', () => {
    it('renders nothing until a feature is clicked', () => {
      const { wrapper } = mountPopup()
      expect(popup(wrapper).exists()).toBe(false)
    })

    it('opens with the slot content, the layer and the point coordinates', async () => {
      const { wrapper, adapter } = mountPopup()
      await act(() => adapter.select(STATION))
      expect(wrapper.find('.card strong').text()).toBe('Zaragoza')
      // El propio punto, no el sitio del clic.
      expect(wrapper.find('.coords').text()).toBe('-0.88,41.65')
      expect(popup(wrapper).classes()).not.toContain('gb-map-popup--hidden')
    })

    it('is a dialog named after the layer, with a close button', async () => {
      const { wrapper, adapter } = mountPopup()
      await act(() => adapter.select(STATION))
      expect(popup(wrapper).attributes()).toMatchObject({
        role: 'dialog',
        'aria-label': 'Estaciones',
      })
      expect(wrapper.find('.gb-map-popup__close').attributes('aria-label')).toBe('Cerrar popup')
    })

    it('marks the clicked feature as selected', async () => {
      const { adapter } = mountPopup()
      await act(() => adapter.select(STATION))
      expect(adapter.setSelectedFeature).toHaveBeenLastCalledWith(STATION)
    })

    it('replaces the content when another feature is clicked', async () => {
      const { wrapper, adapter } = mountPopup()
      await act(() => adapter.select(STATION))
      const other = { ...STATION, properties: { name: 'Tudela' } }
      await act(() => adapter.select(other))
      expect(wrapper.find('.card strong').text()).toBe('Tudela')
    })
  })

  describe('placement', () => {
    it('sits above the point with the arrow pointing at it', async () => {
      const { wrapper, adapter } = mountPopup()
      await act(() => adapter.select(STATION))
      expect(adapter.project).toHaveBeenCalledWith({ lat: 41.65, lng: -0.88 })
      const style = popup(wrapper).attributes('style')
      expect(style).toContain('left: 300px')
      expect(style).toContain('top: 188px')
      expect(style).toContain('--gb-map-popup-arrow-x: 100px')
      expect(popup(wrapper).classes()).toContain('gb-map-popup--above')
    })

    it('follows the point when the map moves, flipping below near the top', async () => {
      const { wrapper, adapter } = mountPopup()
      await act(() => adapter.select(STATION))
      await act(() => adapter.moveTo({ x: 400, y: 50 }))
      expect(popup(wrapper).classes()).toContain('gb-map-popup--below')
      expect(popup(wrapper).attributes('style')).toContain('top: 62px')
    })

    it('hides while the point is outside the map', async () => {
      const { wrapper, adapter } = mountPopup()
      await act(() => adapter.select(STATION))
      await act(() => adapter.moveTo({ x: -20, y: 300 }))
      expect(popup(wrapper).classes()).toContain('gb-map-popup--hidden')
    })
  })

  describe('empty slot', () => {
    it('shows no frame when the slot renders nothing for that layer', async () => {
      const { wrapper, adapter } = mountPopup()
      await act(() => adapter.select(RIVER))
      expect(popup(wrapper).classes()).toContain('gb-map-popup--hidden')
    })
  })

  describe('closing', () => {
    it.each([
      [
        'its button',
        (wrapper: VueWrapper) => wrapper.find('.gb-map-popup__close').trigger('click'),
      ],
      ['close() from the slot', (wrapper: VueWrapper) => wrapper.find('.done').trigger('click')],
      [
        'Escape inside the popup',
        (wrapper: VueWrapper) => popup(wrapper).trigger('keydown', { key: 'Escape' }),
      ],
      ['Escape on the map', (wrapper: VueWrapper) => wrapper.trigger('keydown', { key: 'Escape' })],
    ])('closes with %s and unmarks the feature', async (_label, run) => {
      const { wrapper, adapter } = mountPopup()
      await act(() => adapter.select(STATION))
      await run(wrapper)
      await nextTick()
      expect(popup(wrapper).exists()).toBe(false)
      expect(adapter.setSelectedFeature).toHaveBeenLastCalledWith(null)
    })

    it('closes when the click falls outside every feature', async () => {
      const { wrapper, adapter } = mountPopup()
      await act(() => adapter.select(STATION))
      await act(() => adapter.select(null))
      expect(popup(wrapper).exists()).toBe(false)
    })

    it('does not unmark a selection it never made', async () => {
      const { wrapper, adapter } = mountPopup()
      await wrapper.trigger('keydown', { key: 'Escape' })
      wrapper.unmount()
      mounted.splice(0)
      expect(adapter.setSelectedFeature).not.toHaveBeenCalled()
    })
  })

  describe('layer visibility', () => {
    it('does not open on a hidden layer', async () => {
      const { wrapper, adapter } = mountPopup({
        layers: [layer('stations', 'Estaciones', false)],
      })
      await act(() => adapter.select(STATION))
      expect(popup(wrapper).exists()).toBe(false)
    })

    it('closes when its layer is hidden or removed', async () => {
      const { wrapper, adapter } = mountPopup()
      await act(() => adapter.select(STATION))
      await wrapper.setProps({ layers: [layer('rivers', 'Ríos')] })
      await nextTick()
      expect(popup(wrapper).exists()).toBe(false)
      expect(adapter.setSelectedFeature).toHaveBeenLastCalledWith(null)
    })
  })

  describe('hover trigger', () => {
    it('opens on hover and closes when the pointer leaves', async () => {
      const { wrapper, adapter } = mountPopup({ trigger: 'hover' })
      await act(() => adapter.hover(STATION))
      expect(wrapper.find('.card').exists()).toBe(true)
      await act(() => adapter.hover(null))
      expect(popup(wrapper).exists()).toBe(false)
    })

    it('is passive: no close button, no pointer and no selection mark', async () => {
      const { wrapper, adapter } = mountPopup({ trigger: 'hover' })
      await act(() => adapter.hover(STATION))
      expect(popup(wrapper).classes()).toContain('gb-map-popup--passive')
      expect(wrapper.find('.gb-map-popup__close').exists()).toBe(false)
      expect(adapter.setSelectedFeature).not.toHaveBeenCalled()
    })

    it('ignores clicks while on hover, and listens again to clicks when switched back', async () => {
      const { wrapper, adapter } = mountPopup({ trigger: 'hover' })
      expect(adapter.listeners()).toMatchObject({ selection: 0, hover: 1 })
      await act(() => adapter.select(STATION))
      expect(popup(wrapper).exists()).toBe(false)
      await wrapper.setProps({ trigger: 'click' })
      expect(adapter.listeners()).toMatchObject({ selection: 1, hover: 0 })
    })
  })

  describe('theme', () => {
    it('defaults to dark', async () => {
      const { wrapper, adapter } = mountPopup()
      await act(() => adapter.select(STATION))
      expect(popup(wrapper).classes()).toContain('gb-map-popup--dark')
    })

    it('inherits provideTheme and lets the prop win', async () => {
      const inherited = mountPopup({ globalTheme: 'light' })
      await act(() => inherited.adapter.select(STATION))
      expect(popup(inherited.wrapper).classes()).toContain('gb-map-popup--light')

      const forced = mountPopup({ globalTheme: 'light', theme: 'dark' })
      await act(() => forced.adapter.select(STATION))
      expect(popup(forced.wrapper).classes()).toContain('gb-map-popup--dark')
    })
  })

  describe('cleanup', () => {
    it('stops listening and unmarks the feature on unmount', async () => {
      const { wrapper, adapter } = mountPopup()
      await act(() => adapter.select(STATION))
      wrapper.unmount()
      mounted.splice(0)
      expect(adapter.listeners()).toEqual({ selection: 0, hover: 0, view: 0 })
      expect(adapter.setSelectedFeature).toHaveBeenLastCalledWith(null)
    })
  })
})
