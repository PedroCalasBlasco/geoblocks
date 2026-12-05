import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import { ICONS } from '@/core/icons/icons'
import GBMapLocateButton from './GBMapLocateButton.vue'
import { fakeGeocoder, withPointer } from './pointPopup.fixtures'
import type { MapAdapter, MapGraphic } from '@/map/types/map'
import type { LocateButtonProps, LocatedPosition } from '@/map/types/LocateButtonProps'

const MADRID: LocatedPosition = { coordinates: { lat: 40.4168, lng: -3.7038 }, accuracy: 12 }
const TOLEDO: LocatedPosition = { coordinates: { lat: 39.8628, lng: -4.0273 }, accuracy: 8 }

/** Adaptador mínimo que registra los vuelos y los gráficos, y deja terminar un vuelo. */
function fakeAdapter() {
  const zoomEnd = new Set<() => void>()
  const adapter = {
    getZoom: () => 6,
    setZoom: vi.fn(),
    getCenter: () => ({ lat: 0, lng: 0 }),
    on: vi.fn((event: string, handler: () => void) => {
      if (event === 'zoomend') zoomEnd.add(handler)
    }),
    off: vi.fn((event: string, handler: () => void) => {
      if (event === 'zoomend') zoomEnd.delete(handler)
    }),
    flyTo: vi.fn(),
    setGraphics: vi.fn<(ownerId: string, graphics: MapGraphic[]) => void>(),
  } satisfies MapAdapter
  return Object.assign(adapter, {
    finishFlight: () => zoomEnd.forEach((handler) => handler()),
  })
}

function mountButton(props: Partial<LocateButtonProps> = {}) {
  const adapter = fakeAdapter()
  const locate = vi.fn(async () => MADRID)
  const wrapper = mount(GBMapLocateButton, {
    props: {
      mapAdapter: adapter,
      locate,
      'onUpdate:following': (following: boolean) => wrapper.setProps({ following }),
      ...props,
    },
  })
  return { wrapper, adapter, locate, button: () => wrapper.get('button') }
}

function status(wrapper: ReturnType<typeof mountButton>['wrapper']): string {
  return wrapper.get('[role="status"]').text()
}

function lastGraphics(adapter: ReturnType<typeof fakeAdapter>) {
  return adapter.setGraphics.mock.calls.at(-1)?.[1] ?? []
}

/** Geolocation API simulada: guarda los callbacks de `watchPosition` para emitir posiciones. */
function stubBrowser(quick: LocatedPosition) {
  const watchers: PositionCallback[] = []
  const geolocation = {
    getCurrentPosition: vi.fn((ok: PositionCallback) => ok(toBrowser(quick))),
    watchPosition: vi.fn((ok: PositionCallback) => watchers.push(ok)),
    clearWatch: vi.fn(),
  }
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('navigator', { geolocation })
  return {
    geolocation,
    emit: (position: LocatedPosition) =>
      watchers.forEach((watcher) => watcher(toBrowser(position))),
  }
}

function toBrowser({ coordinates, accuracy }: LocatedPosition) {
  return {
    coords: { latitude: coordinates.lat, longitude: coordinates.lng, accuracy },
  } as GeolocationPosition
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('GBMapLocateButton', () => {
  describe('icon color', () => {
    it('paints the toggle icon with iconColor', () => {
      const { wrapper } = mountButton({ iconColor: 'var(--brand)' })
      expect(wrapper.get('.gb-locate').attributes('style')).toContain(
        '--gb-locate-icon: var(--brand)',
      )
    })

    it('keeps the overlay text colour without iconColor', () => {
      const { wrapper } = mountButton()
      expect(wrapper.get('.gb-locate').attributes('style')).not.toContain('--gb-locate-icon')
    })
  })

  describe('render', () => {
    it('renders an enabled, unpressed toggle with an empty live region', () => {
      const { wrapper, button } = mountButton()
      expect(button().attributes('aria-label')).toBe('Mi ubicación')
      expect(button().attributes('aria-pressed')).toBe('false')
      expect(button().attributes('disabled')).toBeUndefined()
      expect(wrapper.get('[role="status"]').attributes('aria-live')).toBe('polite')
      expect(status(wrapper)).toBe('')
      expect(wrapper.find('path').attributes('d')).toBe(ICONS.crosshairs)
    })

    it('is anchored to bottom-right with a 20px offset by default', () => {
      const { wrapper } = mountButton()
      expect(wrapper.classes()).toContain('gb-locate--bottom-right')
      expect(wrapper.attributes('style')).toContain('bottom: 20px')
      expect(wrapper.attributes('style')).toContain('right: 20px')
    })
  })

  describe('activating', () => {
    it('shows a spinner, is pressed and announces the search while waiting', async () => {
      const { wrapper, button } = mountButton({ locate: () => new Promise(() => {}) })
      await button().trigger('click')
      expect(button().attributes('aria-pressed')).toBe('true')
      expect(button().attributes('aria-busy')).toBe('true')
      expect(wrapper.find('.gb-locate__spinner').exists()).toBe(true)
      expect(status(wrapper)).toBe('Buscando tu ubicación…')
    })

    it('flies in 1.5 s to fit the accuracy circle at most at zoom, and emits located', async () => {
      const { wrapper, adapter, button } = mountButton({ zoom: 15, follow: false })
      await button().trigger('click')
      await flushPromises()
      expect(wrapper.emitted('located')).toEqual([[MADRID]])
      expect(adapter.flyTo).toHaveBeenCalledWith(
        expect.objectContaining({ bounds: expect.any(Object), maxZoom: 15 }),
        { duration: 1500 },
      )
    })

    it('uses flyDuration for the flight', async () => {
      const { adapter, button } = mountButton({ flyDuration: 800 })
      await button().trigger('click')
      await flushPromises()
      expect(adapter.flyTo).toHaveBeenCalledWith(expect.any(Object), { duration: 800 })
    })

    it('jumps without animation with navigation goTo', async () => {
      const { adapter, button } = mountButton({ navigation: 'goTo' })
      await button().trigger('click')
      await flushPromises()
      expect(adapter.flyTo).toHaveBeenCalledWith(expect.any(Object), { animate: false })
    })

    it('draws the point and accuracy circle, and shows the radius', async () => {
      const { wrapper, adapter, button } = mountButton({ accentColor: '#ff0000', follow: false })
      await button().trigger('click')
      await flushPromises()
      const graphics = lastGraphics(adapter)
      expect(graphics.map((graphic) => graphic.id)).toEqual(['accuracy', 'position'])
      expect(graphics[1]?.style?.fillColor).toBe('#ff0000')
      expect(wrapper.get('.gb-locate__accuracy').text()).toBe('± 12 m')
      expect(status(wrapper)).toBe('Ubicación encontrada, con una precisión de ± 12 m')
      expect(wrapper.find('path').attributes('d')).toBe(ICONS.crosshairsGps)
    })

    it('draws only the point and hides the radius without showAccuracy', async () => {
      const { wrapper, adapter, button } = mountButton({ showAccuracy: false })
      await button().trigger('click')
      await flushPromises()
      expect(lastGraphics(adapter)).toHaveLength(1)
      expect(wrapper.find('.gb-locate__accuracy').exists()).toBe(false)
    })
  })

  describe('deactivating', () => {
    it('turns off on the next click and removes the point and circle', async () => {
      const { wrapper, adapter, button } = mountButton({ follow: false })
      await button().trigger('click')
      await flushPromises()
      await button().trigger('click')
      expect(lastGraphics(adapter)).toEqual([])
      expect(button().attributes('aria-pressed')).toBe('false')
      expect(wrapper.find('.gb-locate__accuracy').exists()).toBe(false)
      expect(status(wrapper)).toBe('')
      expect(wrapper.find('path').attributes('d')).toBe(ICONS.crosshairs)
    })

    it('cancels the search when clicked while locating', async () => {
      let resolve: (position: LocatedPosition) => void = () => {}
      const locate = vi.fn(() => new Promise<LocatedPosition>((done) => (resolve = done)))
      const { wrapper, adapter, button } = mountButton({ locate })
      await button().trigger('click')
      await button().trigger('click')
      resolve(MADRID)
      await flushPromises()
      expect(wrapper.emitted('located')).toBeUndefined()
      expect(adapter.flyTo).not.toHaveBeenCalled()
      expect(button().attributes('aria-pressed')).toBe('false')
    })

    it('activates again after being turned off', async () => {
      const { wrapper, locate, button } = mountButton({ follow: false })
      for (let click = 0; click < 3; click++) {
        await button().trigger('click')
        await flushPromises()
      }
      expect(locate).toHaveBeenCalledTimes(2)
      expect(wrapper.emitted('located')).toHaveLength(2)
    })
  })

  describe('following', () => {
    it('follows while active, recentring on each position, until turned off', async () => {
      vi.useFakeTimers()
      const locate = vi.fn().mockResolvedValueOnce(MADRID).mockResolvedValue(TOLEDO)
      const { wrapper, adapter, button } = mountButton({ locate, followInterval: 1000 })
      await button().trigger('click')
      await flushPromises()
      adapter.finishFlight()
      expect(wrapper.emitted('update:following')).toEqual([[true]])
      expect(button().classes()).toContain('gb-locate__button--following')
      expect(status(wrapper)).toBe('Siguiendo tu ubicación')

      await vi.advanceTimersByTimeAsync(1000)
      // Al seguir, solo recentra: conserva el zoom que haya puesto el usuario.
      expect(adapter.flyTo).toHaveBeenLastCalledWith(
        { center: TOLEDO.coordinates },
        { duration: 1500 },
      )
      expect(wrapper.emitted('located')).toEqual([[MADRID], [TOLEDO]])

      await button().trigger('click')
      expect(wrapper.emitted('update:following')).toEqual([[true], [false]])
      expect(lastGraphics(adapter)).toEqual([])
      await vi.advanceTimersByTimeAsync(5000)
      expect(locate).toHaveBeenCalledTimes(2)
    })

    it('moves the point but does not cut the first flight short', async () => {
      vi.useFakeTimers()
      const locate = vi.fn().mockResolvedValueOnce(MADRID).mockResolvedValue(TOLEDO)
      const { adapter, button } = mountButton({ locate, followInterval: 1000 })
      await button().trigger('click')
      await flushPromises()
      await vi.advanceTimersByTimeAsync(1000)
      // El primer vuelo sigue en marcha: el punto ya está en Toledo, pero no se recentra.
      expect(adapter.flyTo).toHaveBeenCalledTimes(1)
      expect(lastGraphics(adapter).at(-1)?.geometry.coordinates).toEqual([-4.0273, 39.8628])
      adapter.finishFlight()
      await vi.advanceTimersByTimeAsync(1000)
      expect(adapter.flyTo).toHaveBeenLastCalledWith(
        { center: TOLEDO.coordinates },
        { duration: 1500 },
      )
    })

    it('stops waiting for the flight shortly after flyDuration without zoomend', async () => {
      vi.useFakeTimers()
      const locate = vi.fn().mockResolvedValueOnce(MADRID).mockResolvedValue(TOLEDO)
      const { adapter, button } = mountButton({ locate, followInterval: 1000 })
      await button().trigger('click')
      await flushPromises()
      await vi.advanceTimersByTimeAsync(2000)
      // Las posiciones del segundo 1 y 2 llegan en pleno vuelo; a los 2,5 s se da por terminado.
      expect(adapter.flyTo).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(1000)
      expect(adapter.flyTo).toHaveBeenLastCalledWith(
        { center: TOLEDO.coordinates },
        { duration: 1500 },
      )
    })

    it('keeps the point still without follow', async () => {
      vi.useFakeTimers()
      const { wrapper, locate, button } = mountButton({ follow: false, followInterval: 1000 })
      await button().trigger('click')
      await flushPromises()
      await vi.advanceTimersByTimeAsync(5000)
      expect(locate).toHaveBeenCalledTimes(1)
      expect(wrapper.emitted('update:following')).toBeUndefined()
      expect(button().classes()).toContain('gb-locate__button--located')
    })

    it('activates and turns off from v-model:following', async () => {
      const { wrapper, adapter, button } = mountButton()
      await wrapper.setProps({ following: true })
      await flushPromises()
      expect(button().classes()).toContain('gb-locate__button--following')
      expect(wrapper.emitted('located')).toEqual([[MADRID]])
      await wrapper.setProps({ following: false })
      expect(button().attributes('aria-pressed')).toBe('false')
      expect(lastGraphics(adapter)).toEqual([])
    })
  })

  describe('quick position, then refined', () => {
    it('flies with the quick position and refines the point without flying again', async () => {
      const browser = stubBrowser({ ...MADRID, accuracy: 800 })
      const { wrapper, adapter, button } = mountButton({ locate: undefined, follow: false })
      await button().trigger('click')
      await flushPromises()
      expect(browser.geolocation.getCurrentPosition).toHaveBeenCalledWith(
        expect.any(Function),
        expect.any(Function),
        expect.objectContaining({ enableHighAccuracy: false }),
      )
      expect(wrapper.get('.gb-locate__accuracy').text()).toBe('± 800 m')

      browser.emit({ ...MADRID, accuracy: 300 })
      browser.emit({ ...MADRID, accuracy: 500 })
      await flushPromises()
      expect(wrapper.get('.gb-locate__accuracy').text()).toBe('± 300 m')
      expect(wrapper.emitted('located')).toHaveLength(2)

      browser.emit({ ...MADRID, accuracy: 15 })
      expect(browser.geolocation.clearWatch).toHaveBeenCalled()
      expect(adapter.flyTo).toHaveBeenCalledTimes(1)
    })

    it('stops refining after timeout', async () => {
      vi.useFakeTimers()
      const browser = stubBrowser({ ...MADRID, accuracy: 800 })
      const { button } = mountButton({ locate: undefined, follow: false, timeout: 3000 })
      await button().trigger('click')
      await flushPromises()
      expect(browser.geolocation.clearWatch).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(3000)
      expect(browser.geolocation.clearWatch).toHaveBeenCalled()
    })

    it('does not refine without highAccuracy', async () => {
      const browser = stubBrowser(MADRID)
      const { button } = mountButton({ locate: undefined, follow: false, highAccuracy: false })
      await button().trigger('click')
      await flushPromises()
      expect(browser.geolocation.watchPosition).not.toHaveBeenCalled()
    })
  })

  describe('errors', () => {
    it('emits locate-error, announces it and retries on the next click', async () => {
      const locate = vi.fn().mockRejectedValueOnce({ code: 'denied' }).mockResolvedValue(MADRID)
      const { wrapper, adapter, button } = mountButton({ locate })
      await button().trigger('click')
      await flushPromises()
      expect(wrapper.emitted('locate-error')).toEqual([[{ code: 'denied' }]])
      expect(wrapper.emitted('update:following')).toEqual([[true], [false]])
      expect(status(wrapper)).toBe('No hay permiso para acceder a tu ubicación')
      expect(button().attributes('aria-pressed')).toBe('false')
      expect(wrapper.find('path').attributes('d')).toBe(ICONS.crosshairsOff)
      expect(adapter.flyTo).not.toHaveBeenCalled()

      await button().trigger('click')
      await flushPromises()
      expect(wrapper.emitted('located')).toEqual([[MADRID]])
    })

    it('maps browser timeouts from the Geolocation API', async () => {
      vi.stubGlobal('isSecureContext', true)
      vi.stubGlobal('navigator', {
        geolocation: {
          getCurrentPosition: (_ok: PositionCallback, fail: PositionErrorCallback) =>
            fail({ code: 3 } as GeolocationPositionError),
        },
      })
      const { wrapper, button } = mountButton({ locate: undefined })
      await button().trigger('click')
      await flushPromises()
      expect(wrapper.emitted('locate-error')).toEqual([[{ code: 'timeout' }]])
      expect(status(wrapper)).toBe('Se ha agotado el tiempo para obtener tu ubicación')
    })
  })

  describe('availability', () => {
    it('is disabled with its reason outside a secure context', () => {
      vi.stubGlobal('isSecureContext', false)
      const { wrapper, button } = mountButton({ locate: undefined })
      expect(button().attributes('disabled')).toBeDefined()
      expect(status(wrapper)).toBe('La ubicación solo está disponible en páginas seguras (HTTPS)')
      expect(button().attributes('aria-describedby')).toBe(
        wrapper.get('[role="status"]').attributes('id'),
      )
    })

    it('works outside a secure context with its own locate function', () => {
      vi.stubGlobal('isSecureContext', false)
      const { button } = mountButton()
      expect(button().attributes('disabled')).toBeUndefined()
    })
  })

  it('removes its graphics on unmount', async () => {
    const { wrapper, adapter, button } = mountButton()
    await button().trigger('click')
    await flushPromises()
    wrapper.unmount()
    expect(adapter.setGraphics).toHaveBeenLastCalledWith(expect.any(String), [])
  })

  it('clear() turns it off and removes the point', async () => {
    const { wrapper, adapter, button } = mountButton()
    await button().trigger('click')
    await flushPromises()
    ;(wrapper.vm as unknown as { clear: () => void }).clear()
    await flushPromises()
    expect(lastGraphics(adapter)).toEqual([])
    expect(button().attributes('aria-pressed')).toBe('false')
  })

  describe('popup', () => {
    async function locateWithPopup(props: Partial<LocateButtonProps>) {
      const adapter = withPointer(fakeAdapter())
      const geocoder = fakeGeocoder()
      const mounted = mountButton({ mapAdapter: adapter, geocoder, ...props })
      await mounted.button().trigger('click')
      await flushPromises()
      return { ...mounted, adapter, geocoder }
    }

    it('shows the coordinates and the accuracy while hovering the position', async () => {
      const { wrapper, adapter, geocoder } = await locateWithPopup({ popup: 'coordinates' })
      adapter.hover(MADRID.coordinates)
      await flushPromises()
      const text = wrapper
        .get('[role="tooltip"]')
        .text()
        .replace(/\u00a0/g, ' ')
      expect(text).toContain('40° 25′ 0,5″ N, 3° 42′ 13,7″ O')
      expect(text).toContain('± 12 m')
      expect(geocoder.reverse).not.toHaveBeenCalled()
    })

    it('shows no popup by default', async () => {
      const { wrapper, adapter } = await locateWithPopup({})
      adapter.hover(MADRID.coordinates)
      await flushPromises()
      expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    })

    it('announces the address of the first position and drops it when switched off', async () => {
      const { wrapper, button } = await locateWithPopup({ popup: 'address', follow: false })
      await flushPromises()
      expect(status(wrapper)).toContain('Dirección: Puerta del Sol, Madrid')
      await button().trigger('click')
      expect(status(wrapper)).not.toContain('Dirección')
      expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    })
  })

  describe('theme', () => {
    it('uses the dark theme without prop or provideTheme', () => {
      expect(mountButton().wrapper.classes()).toContain('gb-locate--dark')
    })

    it('inherits provideTheme and the theme prop wins', () => {
      const withTheme = (props: Partial<LocateButtonProps>) =>
        mount(
          defineComponent({
            setup() {
              provideTheme('light')
              return () =>
                h(GBMapLocateButton, { mapAdapter: fakeAdapter(), locate: vi.fn(), ...props })
            },
          }),
        )
      expect(withTheme({}).get('.gb-locate').classes()).toContain('gb-locate--light')
      expect(withTheme({ theme: 'dark' }).get('.gb-locate').classes()).toContain('gb-locate--dark')
    })
  })
})
