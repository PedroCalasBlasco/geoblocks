import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { usePointPopup, type PointPopup } from './usePointPopup'
import type { Geocoder, GeocodeResult } from '@/map/types/geocoding'
import type {
  LatLng,
  MapAdapter,
  MapAdapterEvent,
  MapPointerEventType,
  MapPointerHandler,
} from '@/map/types/map'
import type { PointPopupContent } from '@/map/types/pointPopup'

const POINT: LatLng = { lat: 40, lng: -3 }
/** A 5 px del punto con la proyección simulada (1000 px por grado). */
const NEAR: LatLng = { lat: 40.005, lng: -3 }
/** A 50 px: fuera. */
const FAR: LatLng = { lat: 40.05, lng: -3 }

/** Adaptador con eventos de puntero y una proyección lineal: 1000 px por grado. */
function fakeAdapter() {
  const pointer = new Map<MapPointerEventType, Set<MapPointerHandler>>()
  const view = new Map<MapAdapterEvent, Set<() => void>>()
  const offset = { x: 0, y: 0 }
  const adapter = {
    getZoom: () => 10,
    setZoom: vi.fn(),
    getCenter: () => POINT,
    on: vi.fn((event: MapAdapterEvent, handler: () => void) => {
      view.set(event, (view.get(event) ?? new Set()).add(handler))
    }),
    off: vi.fn((event: MapAdapterEvent, handler: () => void) => view.get(event)?.delete(handler)),
    onPointer: vi.fn((type: MapPointerEventType, handler: MapPointerHandler) => {
      pointer.set(type, (pointer.get(type) ?? new Set()).add(handler))
      return () => pointer.get(type)?.delete(handler)
    }),
    project: (latlng: LatLng) => ({
      x: (latlng.lng + 10) * 1000 + offset.x,
      y: (50 - latlng.lat) * 1000 + offset.y,
    }),
  } satisfies MapAdapter
  return {
    adapter,
    fire: (type: MapPointerEventType, latlng: LatLng) =>
      pointer.get(type)?.forEach((handler) => handler({ type, latlng })),
    move: (dx: number, dy: number) => {
      offset.x += dx
      offset.y += dy
      view.get('move')?.forEach((handler) => handler())
    },
    listenerCount: () => [...pointer.values(), ...view.values()].reduce((n, s) => n + s.size, 0),
  }
}

function fakeGeocoder(reverse: Geocoder['reverse']): Geocoder {
  return { search: vi.fn(async () => []), reverse: vi.fn(reverse) }
}

function place(label: string): GeocodeResult {
  return { id: label, label, coordinates: POINT }
}

const mounted: VueWrapper[] = []

function setup(
  options: {
    content?: PointPopupContent
    point?: LatLng | null
    geocoder?: Geocoder
    adapter?: MapAdapter
    lookupAddress?: boolean
  } = {},
) {
  const fake = fakeAdapter()
  const point: Ref<LatLng | null> = ref(options.point === undefined ? POINT : options.point)
  const content = ref<PointPopupContent>(options.content ?? 'coordinates')
  const geocoder = options.geocoder ?? fakeGeocoder(async () => place('Calle Mayor, 1'))
  let popup: PointPopup | undefined
  const wrapper = mount(
    defineComponent({
      setup() {
        popup = usePointPopup({
          adapter: options.adapter ?? fake.adapter,
          point: () => point.value,
          content: () => content.value,
          geocoder: () => geocoder,
          root: ref(null),
          lookupAddress: options.lookupAddress,
        })
        return () => h('div')
      },
    }),
  )
  mounted.push(wrapper)
  if (!popup) throw new Error('usePointPopup no se ejecutó')
  return { ...fake, popup, point, content, geocoder, wrapper }
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('usePointPopup', () => {
  describe('opening', () => {
    it('opens while the cursor is over the point and closes when it leaves', async () => {
      const { popup, fire } = setup()
      fire('pointermove', NEAR)
      await flushPromises()
      expect(popup.isOpen.value).toBe(true)
      expect(popup.placement.value).toEqual({ x: 7000, y: 10000, side: 'above' })
      fire('pointermove', FAR)
      expect(popup.isOpen.value).toBe(false)
    })

    it('closes when the cursor leaves the map', () => {
      const { popup, fire } = setup()
      fire('pointermove', NEAR)
      fire('pointerleave', NEAR)
      expect(popup.isOpen.value).toBe(false)
    })

    it('stays open after a tap on the point until a tap elsewhere', () => {
      const { popup, fire } = setup()
      fire('click', NEAR)
      fire('pointermove', FAR)
      expect(popup.isOpen.value).toBe(true)
      fire('click', FAR)
      expect(popup.isOpen.value).toBe(false)
    })

    it('closes with a second tap on the point', () => {
      const { popup, fire } = setup()
      fire('click', NEAR)
      fire('click', NEAR)
      expect(popup.isOpen.value).toBe(false)
    })

    it('never opens with content none or without a point', () => {
      const none = setup({ content: 'none' })
      none.fire('pointermove', NEAR)
      none.fire('click', NEAR)
      expect(none.popup.isOpen.value).toBe(false)
      const empty = setup({ point: null })
      empty.fire('pointermove', NEAR)
      expect(empty.popup.isOpen.value).toBe(false)
    })

    it('closes when the point goes away', async () => {
      const { popup, fire, point } = setup()
      fire('click', NEAR)
      point.value = null
      await flushPromises()
      point.value = POINT
      await flushPromises()
      expect(popup.isOpen.value).toBe(false)
    })

    it('does nothing with an adapter that cannot project', () => {
      const { adapter, fire } = fakeAdapter()
      const { popup } = setup({ adapter: { ...adapter, project: undefined } })
      fire('pointermove', NEAR)
      expect(popup.isOpen.value).toBe(false)
    })
  })

  describe('placement', () => {
    it('follows the point when the map moves', async () => {
      const { popup, fire, move } = setup()
      fire('click', NEAR)
      await flushPromises()
      move(25, -40)
      expect(popup.placement.value).toEqual({ x: 7025, y: 9960, side: 'above' })
    })

    it('goes below the point near the top of the map', async () => {
      const { popup, fire, move } = setup()
      move(0, -9900)
      fire('click', NEAR)
      await flushPromises()
      expect(popup.placement.value?.side).toBe('below')
    })
  })

  describe('address', () => {
    it('looks it up when the popup opens, in the active language', async () => {
      const { popup, fire, geocoder } = setup({ content: 'both' })
      fire('pointermove', NEAR)
      await flushPromises()
      expect(popup.address.value).toEqual({ status: 'ready', label: 'Calle Mayor, 1' })
      expect(geocoder.reverse).toHaveBeenCalledWith(POINT, {
        language: 'es-ES',
        signal: expect.any(AbortSignal),
      })
    })

    it('does not look it up with content coordinates', async () => {
      const { fire, geocoder } = setup({ content: 'coordinates' })
      fire('pointermove', NEAR)
      await flushPromises()
      expect(geocoder.reverse).not.toHaveBeenCalled()
    })

    it('keeps it for nearby positions instead of asking again', async () => {
      const { popup, fire, point, geocoder } = setup({ content: 'address' })
      fire('click', NEAR)
      await flushPromises()
      point.value = { lat: 40.00001, lng: -3.00001 }
      await popup.loadAddress()
      expect(geocoder.reverse).toHaveBeenCalledTimes(1)
      expect(popup.address.value.status).toBe('ready')
    })

    it.each([
      ['has no address', async () => null],
      ['fails', async () => Promise.reject(new Error('offline'))],
    ])('reports it missing when the geocoder %s', async (_case, reverse) => {
      const { popup } = setup({ content: 'address', geocoder: fakeGeocoder(reverse) })
      await popup.loadAddress()
      expect(popup.address.value).toEqual({ status: 'missing' })
    })

    it('uses an address the widget already has instead of asking for it', async () => {
      const { popup, fire, geocoder } = setup({ content: 'address' })
      popup.rememberAddress(POINT, 'Calle Mayor, 1')
      fire('pointermove', NEAR)
      await flushPromises()
      expect(popup.address.value).toEqual({ status: 'ready', label: 'Calle Mayor, 1' })
      popup.rememberAddress(POINT, null)
      expect(popup.address.value).toEqual({ status: 'missing' })
      expect(geocoder.reverse).not.toHaveBeenCalled()
    })

    it('only shows the address the widget gives with lookupAddress false', async () => {
      const { popup, fire, geocoder } = setup({ content: 'address', lookupAddress: false })
      fire('pointermove', NEAR)
      await flushPromises()
      expect(popup.address.value.status).toBe('idle')
      popup.rememberAddress(POINT, 'Calle Mayor, 1')
      expect(popup.address.value).toEqual({ status: 'ready', label: 'Calle Mayor, 1' })
      expect(geocoder.reverse).not.toHaveBeenCalled()
    })

    it('cancels the lookup of a point that moved, without caching it as missing', async () => {
      const signals: AbortSignal[] = []
      const geocoder = fakeGeocoder(
        (_point, options) =>
          new Promise((resolve) => {
            if (options?.signal) signals.push(options.signal)
            options?.signal?.addEventListener('abort', () => resolve(null))
          }),
      )
      const { popup, point } = setup({ content: 'address', geocoder })
      const first = popup.loadAddress()
      expect(popup.address.value.status).toBe('loading')
      point.value = { lat: 41, lng: 2 }
      void popup.loadAddress()
      await first
      expect(signals[0]?.aborted).toBe(true)
      point.value = POINT
      expect(popup.address.value.status).toBe('idle')
    })
  })

  it('stops listening to the map when unmounted', () => {
    const { wrapper, listenerCount } = setup()
    expect(listenerCount()).toBeGreaterThan(0)
    wrapper.unmount()
    mounted.splice(0)
    expect(listenerCount()).toBe(0)
  })
})
