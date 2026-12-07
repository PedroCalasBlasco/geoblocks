import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import { provideMapAdapter } from '@/map/composables/useMapAdapter'
import type { FeatureSelectedEvent, LayerConfig } from '@/map/types/layers'
import type { MapAdapter, MapHoverHandler, MapPointerHandler } from '@/map/types/map'
import GBMapFeatureTooltip from './GBMapFeatureTooltip.vue'

const LAYERS: LayerConfig[] = [
  {
    id: 'rios',
    name: 'Ríos',
    type: 'geojson',
    visible: true,
    options: { data: { type: 'FeatureCollection', features: [] } },
    style: { tooltip: '{nombre} · {caudal} m³/s' },
  },
  {
    id: 'embalses',
    name: 'Embalses',
    type: 'geojson',
    visible: true,
    options: { data: { type: 'FeatureCollection', features: [] } },
  },
]

function hovered(layerId: string, properties: Record<string, unknown>): FeatureSelectedEvent {
  return {
    layerId,
    feature: { type: 'Feature', geometry: null, properties },
    properties,
    coordinates: [0, 0],
  }
}

/** Adaptador simulado: guarda los handlers y proyecta cada coordenada a sí misma en píxeles. */
function fakeAdapter() {
  const hoverHandlers = new Set<MapHoverHandler>()
  const pointerHandlers = new Map<string, MapPointerHandler>()
  let isCapturing = false
  const adapter: MapAdapter = {
    getZoom: () => 6,
    setZoom: () => {},
    getCenter: () => ({ lat: 0, lng: 0 }),
    setCenter: () => {},
    getBounds: () => ({ north: 1, south: 0, east: 1, west: 0 }),
    on: () => {},
    off: () => {},
    onFeatureHovered: (handler) => {
      hoverHandlers.add(handler)
      return () => hoverHandlers.delete(handler)
    },
    onPointer: (type, handler) => {
      pointerHandlers.set(type, handler)
      return () => pointerHandlers.delete(type)
    },
    project: ({ lat, lng }) => ({ x: lng, y: lat }),
    isCapturingClicks: () => isCapturing,
  }
  return {
    adapter,
    hover: (event: FeatureSelectedEvent | null) =>
      hoverHandlers.forEach((handler) => handler(event)),
    moveTo: (x: number, y: number) =>
      pointerHandlers.get('pointermove')?.({ type: 'pointermove', latlng: { lat: y, lng: x } }),
    leave: () =>
      pointerHandlers.get('pointerleave')?.({ type: 'pointerleave', latlng: { lat: 0, lng: 0 } }),
    capture: (next: boolean) => (isCapturing = next),
    handlerCount: () => hoverHandlers.size + pointerHandlers.size,
  }
}

function mountTooltip(
  options: { theme?: 'dark' | 'light'; locale?: 'es' | 'en'; globalTheme?: 'light' | 'dark' } = {},
) {
  const fake = fakeAdapter()
  const Parent = defineComponent({
    setup() {
      provideMapAdapter(fake.adapter)
      provideLocale(options.locale ?? 'es')
      if (options.globalTheme) provideTheme(options.globalTheme)
      return () => h(GBMapFeatureTooltip, { layers: LAYERS, theme: options.theme })
    },
  })
  const wrapper = mount(Parent, { attachTo: document.body })
  const tooltip = () => wrapper.find('[role="tooltip"]')
  return { wrapper, tooltip, ...fake }
}

describe('GBMapFeatureTooltip', () => {
  beforeEach(() => {
    // jsdom no mide: el mapa mide 800 × 600.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
  })
  afterEach(() => vi.restoreAllMocks())

  describe('text', () => {
    it('writes the template of the layer with the properties of the hovered feature', async () => {
      const { tooltip, hover, moveTo } = mountTooltip()
      hover(hovered('rios', { nombre: 'Tajo', caudal: 1500.5 }))
      moveTo(100, 50)
      await Promise.resolve()
      expect(tooltip().text()).toBe('Tajo · 1500,5 m³/s')
    })

    it('writes the numbers in the active locale', async () => {
      const { tooltip, hover, moveTo } = mountTooltip({ locale: 'en' })
      hover(hovered('rios', { nombre: 'Tajo', caudal: 1500.5 }))
      moveTo(100, 50)
      await Promise.resolve()
      expect(tooltip().text()).toBe('Tajo · 1,500.5 m³/s')
    })

    it('shows nothing for a layer without tooltip', async () => {
      const { tooltip, hover, moveTo } = mountTooltip()
      moveTo(100, 50)
      hover(hovered('embalses', { nombre: 'Entrepeñas' }))
      await Promise.resolve()
      expect(tooltip().exists()).toBe(false)
    })

    it('hides when the pointer leaves the feature or the map', async () => {
      const { tooltip, hover, moveTo, leave } = mountTooltip()
      hover(hovered('rios', { nombre: 'Tajo' }))
      moveTo(100, 50)
      await Promise.resolve()
      expect(tooltip().exists()).toBe(true)
      leave()
      await Promise.resolve()
      expect(tooltip().exists()).toBe(false)
      moveTo(100, 50)
      hover(null)
      await Promise.resolve()
      expect(tooltip().exists()).toBe(false)
    })

    it('hides while a widget captures the clicks', async () => {
      const { tooltip, hover, moveTo, capture } = mountTooltip()
      hover(hovered('rios', { nombre: 'Tajo' }))
      capture(true)
      moveTo(100, 50)
      await Promise.resolve()
      expect(tooltip().exists()).toBe(false)
    })
  })

  describe('position', () => {
    it('follows the pointer', async () => {
      const { tooltip, hover, moveTo } = mountTooltip()
      hover(hovered('rios', { nombre: 'Tajo' }))
      moveTo(100, 50)
      await Promise.resolve()
      expect(tooltip().attributes('style')).toContain('left: 100px')
      expect(tooltip().attributes('style')).toContain('top: 50px')
    })

    it.each([
      [100, 50, false, false],
      [700, 50, true, false],
      [100, 550, false, true],
      [700, 550, true, true],
    ])('keeps away from the edges at (%i, %i)', async (x, y, isStart, isAbove) => {
      const { tooltip, hover, moveTo } = mountTooltip()
      hover(hovered('rios', { nombre: 'Tajo' }))
      moveTo(x, y)
      await Promise.resolve()
      expect(tooltip().classes('gb-map-tooltip--start')).toBe(isStart)
      expect(tooltip().classes('gb-map-tooltip--above')).toBe(isAbove)
    })
  })

  describe('theme', () => {
    it('takes the theme prop over the global one', async () => {
      const { tooltip, hover, moveTo } = mountTooltip({ theme: 'light', globalTheme: 'dark' })
      hover(hovered('rios', { nombre: 'Tajo' }))
      moveTo(100, 50)
      await Promise.resolve()
      expect(tooltip().classes()).toContain('gb-map-tooltip--light')
    })

    it('inherits the theme of provideTheme', async () => {
      const { tooltip, hover, moveTo } = mountTooltip({ globalTheme: 'light' })
      hover(hovered('rios', { nombre: 'Tajo' }))
      moveTo(100, 50)
      await Promise.resolve()
      expect(tooltip().classes()).toContain('gb-map-tooltip--light')
    })
  })

  it('stops listening to the adapter when unmounted', () => {
    const { wrapper, handlerCount } = mountTooltip()
    expect(handlerCount()).toBe(3)
    wrapper.unmount()
    expect(handlerCount()).toBe(0)
  })
})
