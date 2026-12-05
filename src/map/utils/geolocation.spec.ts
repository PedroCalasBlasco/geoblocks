import { afterEach, describe, expect, it, vi } from 'vitest'
import type { LocatedPosition } from '@/map/types/LocateButtonProps'
import {
  buildLocationGraphics,
  createBrowserSource,
  createPollingSource,
  geolocationAvailability,
  locationTarget,
  toLocateErrorCode,
} from './geolocation'

const MADRID: LocatedPosition = { coordinates: { lat: 40.4168, lng: -3.7038 }, accuracy: 12 }

/** Una `GeolocationPosition` mínima, como la que entrega el navegador. */
function browserPosition(lat: number, lng: number, accuracy: number) {
  return { coords: { latitude: lat, longitude: lng, accuracy } } as GeolocationPosition
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('toLocateErrorCode', () => {
  it.each([
    [{ code: 1 }, 'denied'],
    [{ code: 2 }, 'unavailable'],
    [{ code: 3 }, 'timeout'],
    [{ code: 99 }, 'unavailable'],
    [{ code: 'denied' }, 'denied'],
    [{ code: 'timeout' }, 'timeout'],
    [{ code: 'other' }, 'unavailable'],
    [new Error('boom'), 'unavailable'],
    ['text', 'unavailable'],
    [null, 'unavailable'],
  ])('maps %o to %s', (error, expected) => {
    expect(toLocateErrorCode(error)).toBe(expected)
  })
})

describe('geolocationAvailability', () => {
  it('is insecure outside a secure context', () => {
    vi.stubGlobal('isSecureContext', false)
    expect(geolocationAvailability()).toBe('insecure')
  })

  it('is unsupported without the Geolocation API', () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('navigator', {})
    expect(geolocationAvailability()).toBe('unsupported')
  })

  it('is available in a secure context with the API', () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('navigator', { geolocation: {} })
    expect(geolocationAvailability()).toBe('available')
  })
})

describe('createBrowserSource', () => {
  function stubGeolocation() {
    const geolocation = {
      getCurrentPosition: vi.fn(),
      watchPosition: vi.fn((_success: PositionCallback, _failure?: PositionErrorCallback) => 7),
      clearWatch: vi.fn(),
    }
    vi.stubGlobal('navigator', { geolocation })
    return geolocation
  }

  it('resolves a quick current position: no high accuracy, recent positions allowed', async () => {
    const geolocation = stubGeolocation()
    geolocation.getCurrentPosition.mockImplementation((success: PositionCallback) =>
      success(browserPosition(40.4, -3.7, 15)),
    )
    const source = createBrowserSource({ timeout: 5000, highAccuracy: true })
    await expect(source.current()).resolves.toEqual({
      coordinates: { lat: 40.4, lng: -3.7 },
      accuracy: 15,
    })
    expect(geolocation.getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 30000 },
    )
  })

  it('rejects with the browser error', async () => {
    const geolocation = stubGeolocation()
    geolocation.getCurrentPosition.mockImplementation(
      (_success: PositionCallback, failure: PositionErrorCallback) =>
        failure({ code: 1 } as GeolocationPositionError),
    )
    const source = createBrowserSource({ timeout: 5000, highAccuracy: false })
    await expect(source.current()).rejects.toEqual({ code: 1 })
  })

  it('watches the position and clears the watch when stopped', () => {
    const geolocation = stubGeolocation()
    const onPosition = vi.fn()
    const stop = createBrowserSource({ timeout: 5000, highAccuracy: true }).watch(
      onPosition,
      vi.fn(),
    )
    const success = geolocation.watchPosition.mock.calls[0]?.[0]
    success?.(browserPosition(1, 2, 3))
    expect(onPosition).toHaveBeenCalledWith({ coordinates: { lat: 1, lng: 2 }, accuracy: 3 })
    expect(geolocation.watchPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 },
    )
    stop()
    expect(geolocation.clearWatch).toHaveBeenCalledWith(7)
  })

  it('refines only with high accuracy', () => {
    expect(createBrowserSource({ timeout: 1, highAccuracy: true }).refines).toBe(true)
    expect(createBrowserSource({ timeout: 1, highAccuracy: false }).refines).toBe(false)
    expect(createPollingSource(async () => MADRID, 1).refines).toBe(false)
  })
})

describe('createPollingSource', () => {
  it('uses the function for the current position', async () => {
    const locate = vi.fn(async () => MADRID)
    await expect(createPollingSource(locate, 1000).current()).resolves.toBe(MADRID)
  })

  it('polls every interval after the previous call ends, until stopped', async () => {
    vi.useFakeTimers()
    const locate = vi.fn(async () => MADRID)
    const onPosition = vi.fn()
    const stop = createPollingSource(locate, 1000).watch(onPosition, vi.fn())
    await vi.advanceTimersByTimeAsync(999)
    expect(locate).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(onPosition).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1000)
    expect(onPosition).toHaveBeenCalledTimes(2)
    stop()
    await vi.advanceTimersByTimeAsync(5000)
    expect(locate).toHaveBeenCalledTimes(2)
  })

  it('reports errors and keeps polling', async () => {
    vi.useFakeTimers()
    const locate = vi.fn().mockRejectedValueOnce({ code: 'timeout' }).mockResolvedValue(MADRID)
    const onPosition = vi.fn()
    const onError = vi.fn()
    const stop = createPollingSource(locate, 1000).watch(onPosition, onError)
    await vi.advanceTimersByTimeAsync(1000)
    expect(onError).toHaveBeenCalledWith({ code: 'timeout' })
    await vi.advanceTimersByTimeAsync(1000)
    expect(onPosition).toHaveBeenCalledWith(MADRID)
    stop()
  })
})

describe('buildLocationGraphics', () => {
  it('draws the accuracy circle under the point, both in the given color', () => {
    const [accuracy, point] = buildLocationGraphics(MADRID, {
      color: '#ff0000',
      showAccuracy: true,
    })
    expect(accuracy?.geometry.type).toBe('Polygon')
    expect(accuracy?.style).toMatchObject({ color: '#ff0000', fillColor: '#ff0000' })
    expect(point?.geometry).toEqual({ type: 'Point', coordinates: [-3.7038, 40.4168] })
    expect(point?.style).toMatchObject({ color: '#ffffff', fillColor: '#ff0000' })
  })

  it('draws only the point without showAccuracy or without a radius', () => {
    const options = { color: '#ff0000', showAccuracy: true }
    expect(buildLocationGraphics(MADRID, { ...options, showAccuracy: false })).toHaveLength(1)
    expect(buildLocationGraphics({ ...MADRID, accuracy: 0 }, options)).toHaveLength(1)
  })

  it('closes the accuracy ring around the position with lng/lat order', () => {
    const [accuracy] = buildLocationGraphics(MADRID, { color: '#000', showAccuracy: true })
    const ring = accuracy?.geometry.type === 'Polygon' ? accuracy.geometry.coordinates[0] : []
    expect(ring?.[0]).toEqual(ring?.at(-1))
    for (const [lng, lat] of ring ?? []) {
      expect(Math.abs(lng - MADRID.coordinates.lng)).toBeLessThan(0.001)
      expect(Math.abs(lat - MADRID.coordinates.lat)).toBeLessThan(0.001)
    }
  })
})

describe('locationTarget', () => {
  it('fits the accuracy circle without going past the zoom', () => {
    const target = locationTarget(MADRID, 16)
    expect(target).toMatchObject({ maxZoom: 16, padding: 40 })
    if (!('bounds' in target)) throw new Error('expected bounds')
    expect(target.bounds.north).toBeGreaterThan(MADRID.coordinates.lat)
    expect(target.bounds.south).toBeLessThan(MADRID.coordinates.lat)
  })

  it('goes to the point at the zoom when there is no radius', () => {
    expect(locationTarget({ ...MADRID, accuracy: 0 }, 15)).toEqual({
      center: MADRID.coordinates,
      zoom: 15,
    })
  })
})
