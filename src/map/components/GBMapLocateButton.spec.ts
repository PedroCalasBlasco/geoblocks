import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import { ICONS } from '@/core/icons/icons'
import GBMapLocateButton from './GBMapLocateButton.vue'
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

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('GBMapLocateButton', () => {
  describe('render', () => {
    it('renders an enabled button named after its action, with an empty live region', () => {
      const { wrapper, button } = mountButton()
      expect(button().attributes('aria-label')).toBe('Ir a mi ubicación')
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

  describe('locating', () => {
    it('shows a spinner and announces the search while waiting', async () => {
      const { wrapper, button } = mountButton({ locate: () => new Promise(() => {}) })
      await button().trigger('click')
      expect(button().attributes('aria-busy')).toBe('true')
      expect(wrapper.find('.gb-locate__spinner').exists()).toBe(true)
      expect(status(wrapper)).toBe('Buscando tu ubicación…')
    })

    it('flies to fit the accuracy circle at most at zoom, and emits located', async () => {
      const { wrapper, adapter, button } = mountButton({ zoom: 15 })
      await button().trigger('click')
      await flushPromises()
      expect(wrapper.emitted('located')).toEqual([[MADRID]])
      expect(adapter.flyTo).toHaveBeenCalledWith(
        expect.objectContaining({ bounds: expect.any(Object), maxZoom: 15 }),
        { animate: undefined },
      )
    })

    it('jumps without animation with navigation goTo', async () => {
      const { adapter, button } = mountButton({ navigation: 'goTo' })
      await button().trigger('click')
      await flushPromises()
      expect(adapter.flyTo).toHaveBeenCalledWith(expect.any(Object), { animate: false })
    })

    it('draws the point and accuracy circle, and shows the radius', async () => {
      const { wrapper, adapter, button } = mountButton({ accentColor: '#ff0000' })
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

    it('ignores clicks while locating', async () => {
      const locate = vi.fn(() => new Promise<LocatedPosition>(() => {}))
      const { button } = mountButton({ locate })
      await button().trigger('click')
      await button().trigger('click')
      expect(locate).toHaveBeenCalledTimes(1)
    })
  })

  describe('following', () => {
    it('follows on the second click and stops on the third', async () => {
      vi.useFakeTimers()
      const locate = vi.fn().mockResolvedValueOnce(MADRID).mockResolvedValue(TOLEDO)
      const { wrapper, adapter, button } = mountButton({ locate, followInterval: 1000 })
      await button().trigger('click')
      await flushPromises()
      adapter.finishFlight()
      expect(button().attributes('aria-label')).toBe('Seguir mi ubicación')

      await button().trigger('click')
      await vi.advanceTimersByTimeAsync(0)
      expect(wrapper.emitted('update:following')).toEqual([[true]])
      expect(button().attributes('aria-label')).toBe('Dejar de seguir mi ubicación')
      expect(button().classes()).toContain('gb-locate__button--following')
      expect(status(wrapper)).toBe('Siguiendo tu ubicación')
      // Al seguir, solo recentra: conserva el zoom que haya puesto el usuario.
      expect(adapter.flyTo).toHaveBeenLastCalledWith(
        { center: TOLEDO.coordinates },
        {
          animate: undefined,
        },
      )
      expect(wrapper.emitted('located')).toEqual([[MADRID], [TOLEDO]])

      await button().trigger('click')
      expect(wrapper.emitted('update:following')).toEqual([[true], [false]])
      expect(button().classes()).toContain('gb-locate__button--located')
      await vi.advanceTimersByTimeAsync(5000)
      expect(locate).toHaveBeenCalledTimes(2)
    })

    it('moves the point but does not cut the first flight short while following', async () => {
      vi.useFakeTimers()
      const locate = vi.fn().mockResolvedValueOnce(MADRID).mockResolvedValue(TOLEDO)
      const { adapter, button } = mountButton({ locate, followInterval: 1000 })
      await button().trigger('click')
      await flushPromises()
      await button().trigger('click')
      await vi.advanceTimersByTimeAsync(0)
      // El primer vuelo sigue en marcha: el punto ya está en Toledo, pero no se recentra.
      expect(adapter.flyTo).toHaveBeenCalledTimes(1)
      expect(lastGraphics(adapter).at(-1)?.geometry.coordinates).toEqual([-4.0273, 39.8628])
      adapter.finishFlight()
      await vi.advanceTimersByTimeAsync(1000)
      expect(adapter.flyTo).toHaveBeenLastCalledWith(
        { center: TOLEDO.coordinates },
        { animate: undefined },
      )
    })

    it('stops waiting for the flight after a while without zoomend', async () => {
      vi.useFakeTimers()
      const locate = vi.fn().mockResolvedValueOnce(MADRID).mockResolvedValue(TOLEDO)
      const { adapter, button } = mountButton({ locate, followInterval: 1000 })
      await button().trigger('click')
      await flushPromises()
      await button().trigger('click')
      await vi.advanceTimersByTimeAsync(5000)
      expect(adapter.flyTo).toHaveBeenLastCalledWith(
        { center: TOLEDO.coordinates },
        { animate: undefined },
      )
    })

    it('relocates on every click when follow is off', async () => {
      const { wrapper, locate, button } = mountButton({ follow: false })
      await button().trigger('click')
      await flushPromises()
      expect(button().attributes('aria-label')).toBe('Ir a mi ubicación')
      await button().trigger('click')
      await flushPromises()
      expect(locate).toHaveBeenCalledTimes(2)
      expect(wrapper.emitted('update:following')).toBeUndefined()
    })

    it('starts and stops following from v-model:following', async () => {
      const { wrapper, button } = mountButton()
      await wrapper.setProps({ following: true })
      await flushPromises()
      expect(button().classes()).toContain('gb-locate__button--following')
      expect(wrapper.emitted('located')).toEqual([[MADRID]])
      await wrapper.setProps({ following: false })
      expect(button().classes()).toContain('gb-locate__button--located')
    })
  })

  describe('errors', () => {
    it('emits locate-error, announces it and retries on the next click', async () => {
      const locate = vi.fn().mockRejectedValueOnce({ code: 'denied' }).mockResolvedValue(MADRID)
      const { wrapper, adapter, button } = mountButton({ locate })
      await button().trigger('click')
      await flushPromises()
      expect(wrapper.emitted('locate-error')).toEqual([[{ code: 'denied' }]])
      expect(status(wrapper)).toBe('No hay permiso para acceder a tu ubicación')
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

    it('uses the browser position in a secure context', async () => {
      vi.stubGlobal('isSecureContext', true)
      vi.stubGlobal('navigator', {
        geolocation: {
          getCurrentPosition: (ok: PositionCallback) =>
            ok({ coords: { latitude: 1, longitude: 2, accuracy: 30 } } as GeolocationPosition),
        },
      })
      const { wrapper, button } = mountButton({ locate: undefined })
      await button().trigger('click')
      await flushPromises()
      expect(wrapper.emitted('located')).toEqual([
        [{ coordinates: { lat: 1, lng: 2 }, accuracy: 30 }],
      ])
    })
  })

  it('removes its graphics on unmount', async () => {
    const { wrapper, adapter, button } = mountButton()
    await button().trigger('click')
    await flushPromises()
    wrapper.unmount()
    expect(adapter.setGraphics).toHaveBeenLastCalledWith(expect.any(String), [])
  })

  it('clear() stops and removes the point', async () => {
    const { wrapper, adapter, button } = mountButton()
    await button().trigger('click')
    await flushPromises()
    ;(wrapper.vm as unknown as { clear: () => void }).clear()
    await flushPromises()
    expect(lastGraphics(adapter)).toEqual([])
    expect(button().attributes('aria-label')).toBe('Ir a mi ubicación')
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
