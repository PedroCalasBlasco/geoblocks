import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { provideLocale } from '@/core/composables/useLocale'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import type { LayerConfig } from '@/map/types/layers'
import type { MapAdapter } from '@/map/types/map'
import type { MapPopupSlotProps } from '@/map/types/GBMapFeaturePopupProps'

/**
 * Leaflet simulado: guarda los handlers y deja mover el mapa "como el
 * usuario" (`userMove`) o desde las props (`setView`). Como el Leaflet real,
 * `setView` ajusta el centro a la rejilla de píxeles (aquí, un desfase fijo)
 * y dispara zoomend y moveend.
 */
interface FakeLeaflet {
  center: [number, number]
  zoom: number
  handlers: Record<string, (event?: unknown) => void>
  setView: ReturnType<typeof vi.fn>
  flyTo: ReturnType<typeof vi.fn>
  userMove: (center: [number, number], zoom?: number) => void
}

const fake = vi.hoisted(() => {
  const state: FakeLeaflet = {
    center: [0, 0] as [number, number],
    zoom: 0,
    handlers: {} as Record<string, (event?: unknown) => void>,
    setView: undefined as unknown as ReturnType<typeof vi.fn>,
    flyTo: undefined as unknown as ReturnType<typeof vi.fn>,
    userMove(center: [number, number], zoom = state.zoom) {
      state.center = center
      state.zoom = zoom
      state.handlers.zoomend?.()
      state.handlers.moveend?.()
    },
  }
  return state
})

/** Lo que GBMap comprobó del CSS del motor (`engineCss` se prueba aparte). */
const engineCssChecks = vi.hoisted(() => vi.fn())
vi.mock('@/map/utils/engineCss', () => ({ warnIfEngineCssMissing: engineCssChecks }))

vi.mock('leaflet', () => {
  fake.setView = vi.fn((center: [number, number], zoom: number) => {
    fake.center = [center[0] + 0.003, center[1] + 0.01]
    fake.zoom = zoom
    fake.handlers.zoomend?.()
    fake.handlers.moveend?.()
  })
  fake.flyTo = vi.fn()
  const map = (_el: HTMLElement, options: { center: [number, number]; zoom: number }) => {
    fake.center = options.center
    fake.zoom = options.zoom
    fake.handlers = {}
    return {
      // Como el Leaflet real, admite varios handlers por evento (GBMap y su adaptador).
      on: (event: string, handler: (event?: unknown) => void) => {
        const previous = fake.handlers[event]
        fake.handlers[event] = (payload?: unknown) => {
          previous?.(payload)
          handler(payload)
        }
      },
      off: () => {},
      getContainer: () => document.createElement('div'),
      doubleClickZoom: { enable: () => {}, disable: () => {} },
      getCenter: () => ({ lat: fake.center[0], lng: fake.center[1] }),
      getZoom: () => fake.zoom,
      latLngToContainerPoint: () => ({ x: 100, y: 200 }),
      setView: fake.setView,
      flyTo: fake.flyTo,
      invalidateSize: () => {},
      remove: () => {},
    }
  }
  const tileLayer = () => ({ addTo: () => {} })
  return { default: { map, tileLayer }, map, tileLayer }
})

/**
 * Los gestores de capas que crea GBMap, con `restyleLayers` espiado, las
 * opciones recibidas y sus listeners (para simular lo que avisan las capas).
 */
const managers = vi.hoisted(
  () =>
    [] as {
      options: { locale?: () => string } | undefined
      restyleLayers: () => void
      listeners: Map<string, (payload: unknown) => void>
    }[],
)
vi.mock('@/map/composables/useLayerManager', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/map/composables/useLayerManager')>()
  return {
    ...actual,
    useLayerManager: (...args: Parameters<typeof actual.useLayerManager>) => {
      const manager = actual.useLayerManager(...args)
      const restyleLayers = vi.fn(manager.restyleLayers)
      const listeners = new Map<string, (payload: unknown) => void>()
      const on: typeof manager.on = (event, callback) => {
        listeners.set(event, callback as (payload: unknown) => void)
        return manager.on(event, callback)
      }
      managers.push({ options: args[2], restyleLayers, listeners })
      return { ...manager, restyleLayers, on }
    },
  }
})

const { default: GBMap } = await import('./GBMap.vue')

async function mountMap(slots: Record<string, (scope: never) => unknown> = {}) {
  const wrapper = mount(GBMap, {
    slots,
    props: {
      center: [40.4168, -3.7038] as [number, number],
      zoom: 6,
      'onUpdate:center': (center: [number, number]) => wrapper.setProps({ center }),
      'onUpdate:zoom': (zoom: number) => wrapper.setProps({ zoom }),
    },
  })
  await flushPromises()
  return wrapper
}

/** El adaptador expuesto por el GBMap montado. */
function exposedAdapter(wrapper: Awaited<ReturnType<typeof mountMap>>): Required<MapAdapter> {
  return (wrapper.vm as unknown as { adapter: Required<MapAdapter> }).adapter
}

describe('GBMap · engine CSS', () => {
  it('checks that the project loaded the Leaflet CSS, on the map container', async () => {
    engineCssChecks.mockClear()
    const wrapper = await mountMap()
    const surface = wrapper.find('.gb-map-container__surface').element
    expect(engineCssChecks).toHaveBeenCalledWith(surface, 'leaflet')
  })
})

describe('GBMap · v-model:center and v-model:zoom', () => {
  it('emits the center and zoom when the user moves the map', async () => {
    const wrapper = await mountMap()
    expect(wrapper.emitted('map-ready')).toHaveLength(1)
    fake.userMove([39.86, -4.03], 8)
    expect(wrapper.emitted('update:center')).toEqual([[[39.86, -4.03]]])
    expect(wrapper.emitted('update:zoom')).toEqual([[8]])
  })

  it('moves the map without animation on a new center prop and does not emit it back', async () => {
    const wrapper = await mountMap()
    await wrapper.setProps({ center: [39.8628, -4.0273] })
    expect(fake.setView).toHaveBeenLastCalledWith([39.8628, -4.0273], 6, { animate: false })
    // Leaflet lo ajustó a otro centro, pero no pisa el valor que puso el proyecto.
    expect(wrapper.emitted('update:center')).toBeUndefined()
    expect(wrapper.props('center')).toEqual([39.8628, -4.0273])
    // El siguiente movimiento del usuario se sigue emitiendo.
    fake.userMove([39.5, -4.2])
    expect(wrapper.emitted('update:center')).toEqual([[[39.5, -4.2]]])
  })

  it('does not emit back a zoom changed by props either', async () => {
    const wrapper = await mountMap()
    await wrapper.setProps({ zoom: 10 })
    expect(fake.setView).toHaveBeenLastCalledWith([40.4168, -3.7038], 10, { animate: false })
    expect(wrapper.emitted('update:zoom')).toBeUndefined()
  })
})

describe('GBMap · map adapter', () => {
  it('provides its adapter to the widgets in its slot', async () => {
    let injected: MapAdapter | undefined
    const Widget = defineComponent({
      setup() {
        injected = useMapAdapter()
        return () => null
      },
    })
    const wrapper = await mountMap({ default: () => h(Widget) })
    expect(injected).toBeDefined()
    expect(injected).toBe(exposedAdapter(wrapper))
  })

  it('reads the view of the real map through the adapter', async () => {
    const wrapper = await mountMap()
    fake.userMove([39.86, -4.03], 8)
    expect(exposedAdapter(wrapper).getCenter()).toEqual({ lat: 39.86, lng: -4.03 })
    expect(exposedAdapter(wrapper).getZoom()).toBe(8)
  })

  it('flies to a target with the exposed flyTo', async () => {
    const wrapper = await mountMap()
    const { flyTo } = wrapper.vm as unknown as Required<MapAdapter>
    flyTo({ center: { lat: 41.39, lng: 2.17 }, zoom: 12 })
    expect(fake.flyTo).toHaveBeenCalledWith([41.39, 2.17], 12, { duration: undefined })
  })

  it('stops emitting map-click while a widget captures the clicks', async () => {
    const wrapper = await mountMap()
    const adapter = exposedAdapter(wrapper)
    const click = { latlng: { lat: 40, lng: -3 } }

    adapter.setInteraction('measure', { captureClicks: true })
    fake.handlers.click?.(click)
    expect(wrapper.emitted('map-click')).toBeUndefined()

    adapter.setInteraction('measure', null)
    fake.handlers.click?.(click)
    expect(wrapper.emitted('map-click')).toEqual([[{ coordinates: [-3, 40] }]])
  })
})

describe('GBMap · engine switch', () => {
  it('does not call the new engine API on the old map when mapLibrary and center change together', async () => {
    const wrapper = await mountMap()
    const errors: unknown[] = []
    wrapper.vm.$.appContext.config.errorHandler = (error) => errors.push(error)
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    await wrapper.setProps({ mapLibrary: 'maplibre', center: [41.39, 2.17] })
    await flushPromises()

    expect(errors).toEqual([])
    consoleError.mockRestore()
  })
})

describe('GBMap · locale of the labels', () => {
  it('hands the active locale to its layers and repaints them when it changes', async () => {
    let setLocale: (code: 'es' | 'en') => void = () => {}
    const Parent = defineComponent({
      setup() {
        setLocale = provideLocale('es').setLocale
        return () => h(GBMap, { center: [40.4168, -3.7038], zoom: 6 })
      },
    })
    managers.length = 0
    mount(Parent)
    await flushPromises()
    const [manager] = managers
    expect(manager?.options?.locale?.()).toBe('es-ES')
    setLocale('en')
    await flushPromises()
    expect(manager?.options?.locale?.()).toBe('en-GB')
    expect(manager?.restyleLayers).toHaveBeenCalledTimes(1)
  })
})

describe('GBMap · hovered feature', () => {
  const HOVERED = {
    layerId: 'rios',
    feature: { type: 'Feature' as const, geometry: null, properties: { nombre: 'Tajo' } },
    properties: { nombre: 'Tajo' },
    coordinates: [-3.7, 40.4] as [number, number],
  }

  it('emits feature-hovered and tells the widgets through the adapter', async () => {
    managers.length = 0
    const wrapper = await mountMap()
    const handler = vi.fn()
    exposedAdapter(wrapper).onFeatureHovered(handler)
    const report = managers[0]?.listeners.get('feature-hovered')
    report?.(HOVERED)
    report?.(null)
    expect(wrapper.emitted('feature-hovered')).toEqual([[HOVERED], [null]])
    expect(handler.mock.calls).toEqual([[HOVERED], [null]])
  })
})

describe('GBMap · tooltip', () => {
  const layer = (style: LayerConfig['style']): LayerConfig => ({
    id: 'rios',
    name: 'Ríos',
    type: 'geojson',
    visible: true,
    options: { data: { type: 'FeatureCollection', features: [] } },
    style,
  })

  it('mounts the tooltip only when a layer has one', async () => {
    const wrapper = await mountMap()
    expect(wrapper.find('.gb-map-tooltip-layer').exists()).toBe(false)
    await wrapper.setProps({ layers: [layer({ color: 'red' })] })
    expect(wrapper.find('.gb-map-tooltip-layer').exists()).toBe(false)
    await wrapper.setProps({ layers: [layer({ tooltip: '{nombre}' })] })
    expect(wrapper.find('.gb-map-tooltip-layer').exists()).toBe(true)
  })
})

describe('GBMap · popup', () => {
  const RIVERS: LayerConfig = {
    id: 'rios',
    name: 'Ríos',
    type: 'geojson',
    visible: true,
    options: { data: { type: 'FeatureCollection', features: [] } },
  }
  const TAJO = {
    layerId: 'rios',
    feature: { type: 'Feature' as const, geometry: null, properties: { nombre: 'Tajo' } },
    properties: { nombre: 'Tajo' },
    coordinates: [-3.7, 40.4] as [number, number],
  }
  const popupSlot = (scope: MapPopupSlotProps) =>
    h('p', { class: 'mine' }, `${scope.layer.name}: ${String(scope.properties.nombre)}`)

  it('has no popup without the #popup slot', async () => {
    const wrapper = await mountMap()
    expect(wrapper.find('.gb-map-popup-layer').exists()).toBe(false)
  })

  it('opens the #popup slot on the clicked feature, with its layer', async () => {
    managers.length = 0
    const wrapper = await mountMap({ popup: popupSlot })
    await wrapper.setProps({ layers: [RIVERS] })
    managers[0]?.listeners.get('feature-selected')?.(TAJO)
    await flushPromises()
    expect(wrapper.find('.mine').text()).toBe('Ríos: Tajo')
  })

  it('opens on hover with popup-trigger="hover"', async () => {
    managers.length = 0
    const wrapper = await mountMap({ popup: popupSlot })
    await wrapper.setProps({ layers: [RIVERS], popupTrigger: 'hover' })
    managers[0]?.listeners.get('feature-selected')?.(TAJO)
    await flushPromises()
    expect(wrapper.find('.mine').exists()).toBe(false)
    managers[0]?.listeners.get('feature-hovered')?.(TAJO)
    await flushPromises()
    expect(wrapper.find('.mine').text()).toBe('Ríos: Tajo')
  })
})
