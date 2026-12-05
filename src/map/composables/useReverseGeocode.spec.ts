import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { useReverseGeocode, type ReverseGeocodeController } from './useReverseGeocode'
import type { Geocoder, GeocodeResult } from '@/map/types/geocoding'
import type { LatLng } from '@/map/types/map'

const SOL: LatLng = { lat: 40.4168, lng: -3.7038 }
const SEA: LatLng = { lat: 39, lng: 1 }

function place(label: string, coordinates = SOL): GeocodeResult {
  return { id: label, label, coordinates }
}

const mounted: VueWrapper[] = []

function setup(reverse: Geocoder['reverse'] = async () => place('Puerta del Sol')) {
  const geocoder: Geocoder = { search: vi.fn(async () => []), reverse: vi.fn(reverse) }
  const onFound = vi.fn()
  const onError = vi.fn()
  let controller: ReverseGeocodeController | undefined
  mounted.push(
    mount(
      defineComponent({
        setup() {
          controller = useReverseGeocode(() => geocoder, { onFound, onError })
          return () => h('div')
        },
      }),
    ),
  )
  if (!controller) throw new Error('useReverseGeocode no se ejecutó')
  return { controller, geocoder, onFound, onError }
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('useReverseGeocode', () => {
  it('starts idle and waits for a point once activated', () => {
    const { controller } = setup()
    expect(controller.status.value).toBe('idle')
    controller.activate()
    expect(controller.status.value).toBe('waiting')
  })

  it('ignores queries while idle', async () => {
    const { controller, geocoder } = setup()
    await controller.query(SOL)
    expect(geocoder.reverse).not.toHaveBeenCalled()
    expect(controller.point.value).toBeNull()
  })

  it('searches the point in the active language and reports the address', async () => {
    const { controller, geocoder, onFound } = setup()
    controller.activate()
    const pending = controller.query(SOL)
    expect(controller.status.value).toBe('searching')
    expect(controller.point.value).toEqual(SOL)
    await pending
    expect(controller.status.value).toBe('found')
    expect(controller.result.value?.label).toBe('Puerta del Sol')
    expect(onFound).toHaveBeenCalledWith(SOL, place('Puerta del Sol'))
    expect(geocoder.reverse).toHaveBeenCalledWith(SOL, {
      language: 'es-ES',
      signal: expect.any(AbortSignal),
    })
  })

  it('reports a point without address', async () => {
    const { controller, onError } = setup(async () => null)
    controller.activate()
    await controller.query(SEA)
    expect(controller.status.value).toBe('not-found')
    expect(onError).toHaveBeenCalledWith({ coordinates: SEA, reason: 'not-found' })
  })

  it('reports a failed lookup with its error', async () => {
    const error = new Error('offline')
    const { controller, onError } = setup(async () => Promise.reject(error))
    controller.activate()
    await controller.query(SOL)
    expect(controller.status.value).toBe('error')
    expect(onError).toHaveBeenCalledWith({ coordinates: SOL, reason: 'failed', error })
  })

  it('cancels the previous lookup when a new point comes in', async () => {
    const resolvers: ((result: GeocodeResult | null) => void)[] = []
    const signals: AbortSignal[] = []
    const { controller, onFound, onError } = setup(
      (_point, options) =>
        new Promise((resolve) => {
          resolvers.push(resolve)
          if (options?.signal) signals.push(options.signal)
        }),
    )
    controller.activate()
    void controller.query(SOL)
    void controller.query(SEA)
    expect(signals[0]?.aborted).toBe(true)
    resolvers[0]?.(place('Vieja'))
    resolvers[1]?.(place('Nueva', SEA))
    await flushPromises()
    expect(controller.result.value?.label).toBe('Nueva')
    expect(onFound).toHaveBeenCalledTimes(1)
    expect(onError).not.toHaveBeenCalled()
  })

  it('forgets everything and cancels the lookup when deactivated', async () => {
    let signal: AbortSignal | undefined
    const { controller, onFound } = setup(
      (_point, options) =>
        new Promise((resolve) => {
          signal = options?.signal
          setTimeout(() => resolve(place('Tarde')), 0)
        }),
    )
    controller.activate()
    void controller.query(SOL)
    controller.deactivate()
    expect(signal?.aborted).toBe(true)
    expect(controller.status.value).toBe('idle')
    expect(controller.point.value).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(onFound).not.toHaveBeenCalled()
  })
})
