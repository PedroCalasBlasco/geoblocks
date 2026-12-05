import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import { ICONS } from '@/core/icons/icons'
import GBMapGoToCoordinates from './GBMapGoToCoordinates.vue'
import { fakeGeocoder, withPointer } from './pointPopup.fixtures'
import type { GoToCoordinatesProps } from '@/map/types/GoToCoordinatesProps'
import type { MapAdapter, MapGraphic } from '@/map/types/map'

/** Adaptador mínimo que registra los vuelos y los gráficos. */
function fakeAdapter() {
  return {
    getZoom: () => 6,
    setZoom: vi.fn(),
    getCenter: () => ({ lat: 0, lng: 0 }),
    on: vi.fn(),
    off: vi.fn(),
    flyTo: vi.fn(),
    setGraphics: vi.fn<(ownerId: string, graphics: MapGraphic[]) => void>(),
  } satisfies MapAdapter
}

const mounted: VueWrapper[] = []

function mountGoTo(props: Partial<GoToCoordinatesProps> = {}) {
  const adapter = fakeAdapter()
  const wrapper = mount(GBMapGoToCoordinates, {
    attachTo: document.body,
    props: {
      mapAdapter: adapter,
      'onUpdate:open': (open: boolean) => wrapper.setProps({ open }),
      ...props,
    },
  })
  mounted.push(wrapper)
  return { wrapper, adapter, toggle: () => wrapper.get('.gb-goto__button') }
}

/** El campo de un eje, por su etiqueta (como lo encuentra quien usa un lector de pantalla). */
function field(wrapper: VueWrapper, label: 'Latitud' | 'Longitud' | 'Latitude' | 'Longitude') {
  const tag = wrapper.findAll('label').find((candidate) => candidate.text() === label)
  return wrapper.get(`input[id="${tag?.attributes('for')}"]`)
}

/** Abre el panel y escribe la latitud y la longitud (en español). */
async function type(wrapper: VueWrapper, latitude: string, longitude = '') {
  if (!wrapper.find('[role="dialog"]').exists()) {
    await wrapper.get('.gb-goto__button').trigger('click')
    await flushPromises()
  }
  await field(wrapper, 'Latitud').setValue(latitude)
  await field(wrapper, 'Longitud').setValue(longitude)
}

async function submit(wrapper: VueWrapper) {
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

/** Texto visible con los espacios duros (los de los números y unidades) como espacios normales. */
function plain(text: string): string {
  return text.replace(/\u00a0/g, ' ')
}

function lastGraphics(adapter: ReturnType<typeof fakeAdapter>) {
  return adapter.setGraphics.mock.calls.at(-1)?.[1] ?? []
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('GBMapGoToCoordinates', () => {
  describe('icon color', () => {
    it('paints the toggle icon with iconColor', () => {
      const { wrapper } = mountGoTo({ iconColor: 'var(--brand)' })
      expect(wrapper.get('.gb-goto').attributes('style')).toContain('--gb-goto-icon: var(--brand)')
    })

    it('keeps the overlay text colour without iconColor', () => {
      const { wrapper } = mountGoTo()
      expect(wrapper.get('.gb-goto').attributes('style')).not.toContain('--gb-goto-icon')
    })
  })

  describe('render', () => {
    it('renders a closed toggle anchored top-right by default', () => {
      const { wrapper, toggle } = mountGoTo()
      expect(toggle().attributes('aria-label')).toBe('Ir a unas coordenadas')
      expect(toggle().attributes('aria-expanded')).toBe('false')
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
      expect(wrapper.classes()).toContain('gb-goto--top-right')
      expect(wrapper.attributes('style')).toContain('top: 20px')
      expect(wrapper.find('path').attributes('d')).toBe(ICONS.mapMarkerRadiusOutline)
    })
  })

  describe('panel', () => {
    it('opens on click, emits update:open and focuses the first field', async () => {
      const { wrapper, toggle } = mountGoTo()
      await toggle().trigger('click')
      await flushPromises()
      const dialog = wrapper.get('[role="dialog"]')
      expect(toggle().attributes('aria-expanded')).toBe('true')
      expect(toggle().attributes('aria-controls')).toBe(dialog.attributes('id'))
      expect(wrapper.emitted('update:open')).toEqual([[true]])
      expect(document.activeElement).toBe(field(wrapper, 'Latitud').element)
    })

    it('closes with Escape and returns focus to the toggle', async () => {
      const { wrapper, toggle } = mountGoTo()
      await type(wrapper, '40')
      await wrapper.get('input').trigger('keydown', { key: 'Escape' })
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
      expect(wrapper.emitted('update:open')).toEqual([[true], [false]])
      expect(document.activeElement).toBe(toggle().element)
    })

    it('closes on a click outside', async () => {
      const { wrapper } = mountGoTo()
      await type(wrapper, '40')
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await flushPromises()
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    })

    it('opens and closes from v-model:open without echoing it back', async () => {
      const { wrapper } = mountGoTo()
      await wrapper.setProps({ open: true })
      await flushPromises()
      expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
      expect(document.activeElement).toBe(field(wrapper, 'Latitud').element)
      await wrapper.setProps({ open: false })
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
      expect(wrapper.emitted('update:open')).toBeUndefined()
    })

    it('shows a latitude and a longitude field with their hints and examples', async () => {
      const { wrapper } = mountGoTo()
      await type(wrapper, '')
      expect(field(wrapper, 'Latitud').attributes('placeholder')).toBe('40,4168')
      expect(field(wrapper, 'Longitud').attributes('placeholder')).toBe('-3,7038')
      expect(wrapper.text()).toContain('Decimal o grados, con signo o con N/S')
      expect(wrapper.text()).toContain('Decimal o grados, con signo o con E/O')
      expect(wrapper.findAll('input')[0]?.element).toBe(field(wrapper, 'Latitud').element)
    })

    it('puts the longitude first with order lng-lat, and focuses it', async () => {
      const { wrapper } = mountGoTo({ order: 'lng-lat' })
      await type(wrapper, '')
      expect(wrapper.findAll('input')[0]?.element).toBe(field(wrapper, 'Longitud').element)
      await wrapper.setProps({ open: false })
      await wrapper.setProps({ open: true })
      await flushPromises()
      expect(document.activeElement).toBe(field(wrapper, 'Longitud').element)
    })
  })

  describe('going to coordinates', () => {
    it.each([
      ['40.4168', '-3.7038'],
      ['40,4168 N', '3,7038 O'],
      [`40°25'0.5"`, `-3°42'13.7"`],
      [`40º25'0.5"N`, `3º42'13.7"W`],
    ])('accepts %s and %s, previews them and goes there', async (latitude, longitude) => {
      const { wrapper, adapter } = mountGoTo()
      await type(wrapper, latitude, longitude)
      expect(plain(wrapper.text())).toContain('Irás a 40° 25′ 0,5″ N, 3° 42′ 13,7″ O')
      await submit(wrapper)
      const coordinates = wrapper.emitted('go-to')?.[0]?.[0] as { coordinates: { lat: number } }
      expect(coordinates.coordinates.lat).toBeCloseTo(40.4168, 3)
      expect(adapter.flyTo).toHaveBeenCalledWith(
        { center: expect.objectContaining({ lat: expect.closeTo(40.4168, 3) }), zoom: 15 },
        { duration: 1500 },
      )
    })

    it('reads the south and west hemispheres as negative', async () => {
      const { wrapper } = mountGoTo()
      await type(wrapper, '40.4S', "30°20'W")
      await submit(wrapper)
      const event = wrapper.emitted('go-to')?.[0]?.[0] as {
        coordinates: { lat: number; lng: number }
      }
      expect(event.coordinates.lat).toBeCloseTo(-40.4, 9)
      expect(event.coordinates.lng).toBeCloseTo(-(30 + 20 / 60), 9)
    })

    it('does not preview until both fields are valid', async () => {
      const { wrapper } = mountGoTo()
      await type(wrapper, '40.4168')
      expect(wrapper.text()).not.toContain('Irás a')
    })

    it('jumps without animation with navigation goTo, at the given zoom', async () => {
      const { wrapper, adapter } = mountGoTo({ navigation: 'goTo', zoom: 12 })
      await type(wrapper, '40.4168', '-3.7038')
      await submit(wrapper)
      expect(adapter.flyTo).toHaveBeenCalledWith(expect.objectContaining({ zoom: 12 }), {
        animate: false,
      })
    })

    it('uses flyDuration for the flight', async () => {
      const { wrapper, adapter } = mountGoTo({ flyDuration: 700 })
      await type(wrapper, '40.4168', '-3.7038')
      await submit(wrapper)
      expect(adapter.flyTo).toHaveBeenCalledWith(expect.any(Object), { duration: 700 })
    })

    it('closes the panel, focuses the toggle and announces where it went', async () => {
      const { wrapper, toggle } = mountGoTo()
      await type(wrapper, '40.4168', '-3.7038')
      await submit(wrapper)
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
      expect(document.activeElement).toBe(toggle().element)
      expect(plain(wrapper.get('[role="status"]').text())).toBe(
        'Mapa centrado en 40° 25′ 0,5″ N, 3° 42′ 13,7″ O',
      )
    })
  })

  describe('validation', () => {
    it('does not show an error while typing the first time, only after leaving the field', async () => {
      const { wrapper } = mountGoTo()
      await type(wrapper, 'abc')
      const latitude = field(wrapper, 'Latitud')
      expect(latitude.attributes('aria-invalid')).toBeUndefined()
      await latitude.trigger('blur')
      expect(latitude.attributes('aria-invalid')).toBe('true')
      const describedBy = latitude.attributes('aria-describedby') ?? ''
      const message = describedBy.split(' ').map((id) => document.getElementById(id)?.textContent)
      expect(message.join(' ')).toContain('No es una latitud')
      // El otro campo, que no se ha tocado, no enseña error.
      expect(field(wrapper, 'Longitud').attributes('aria-invalid')).toBeUndefined()
    })

    it('emits invalid with the errors of each field, keeps the panel open and does not move the map', async () => {
      const { wrapper, adapter } = mountGoTo()
      await type(wrapper, '95', '3.7')
      await submit(wrapper)
      expect(wrapper.emitted('invalid')).toEqual([
        [{ latitude: '95', longitude: '3.7', errors: { latitude: 'range' } }],
      ])
      expect(wrapper.text()).toContain('La latitud tiene que estar entre -90 y 90')
      expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
      expect(adapter.flyTo).not.toHaveBeenCalled()
    })

    it('asks for both values when submitted empty and focuses the first field', async () => {
      const { wrapper } = mountGoTo()
      await type(wrapper, '')
      await submit(wrapper)
      expect(wrapper.emitted('invalid')).toEqual([
        [{ latitude: '', longitude: '', errors: { latitude: 'empty', longitude: 'empty' } }],
      ])
      expect(wrapper.text()).toContain('Escribe la latitud')
      expect(wrapper.text()).toContain('Escribe la longitud')
      expect(document.activeElement).toBe(field(wrapper, 'Latitud').element)
    })

    it('focuses the field that fails', async () => {
      const { wrapper } = mountGoTo()
      await type(wrapper, '40.4', '200')
      await submit(wrapper)
      expect(wrapper.text()).toContain('La longitud tiene que estar entre -180 y 180')
      expect(document.activeElement).toBe(field(wrapper, 'Longitud').element)
    })

    it('rejects the hemisphere of the other axis', async () => {
      const { wrapper } = mountGoTo()
      await type(wrapper, '40.4E', '3.7N')
      await submit(wrapper)
      expect(wrapper.text()).toContain('La latitud va con N o S')
      expect(wrapper.text()).toContain('La longitud va con E u O')
    })

    it('updates the error on every key once shown', async () => {
      const { wrapper } = mountGoTo()
      await type(wrapper, '40', '200')
      await submit(wrapper)
      await field(wrapper, 'Longitud').setValue('20')
      expect(field(wrapper, 'Longitud').attributes('aria-invalid')).toBeUndefined()
    })
  })

  describe('marker', () => {
    it('leaves a marker in the accent color and marks the toggle', async () => {
      const { wrapper, adapter, toggle } = mountGoTo({ accentColor: '#ff0000' })
      await type(wrapper, '40.4168', '-3.7038')
      await submit(wrapper)
      const [point] = lastGraphics(adapter)
      expect(point?.geometry).toEqual({ type: 'Point', coordinates: [-3.7038, 40.4168] })
      expect(point?.style?.fillColor).toBe('#ff0000')
      expect(toggle().classes()).toContain('gb-goto__button--marked')
      expect(wrapper.find('path').attributes('d')).toBe(ICONS.mapMarkerRadius)
    })

    it('does not draw a marker without showMarker', async () => {
      const { wrapper, adapter } = mountGoTo({ showMarker: false })
      await type(wrapper, '40.4168', '-3.7038')
      await submit(wrapper)
      expect(lastGraphics(adapter)).toEqual([])
    })

    it('removes the marker from the panel', async () => {
      const { wrapper, adapter } = mountGoTo()
      await type(wrapper, '40.4168', '-3.7038')
      expect(wrapper.text()).not.toContain('Quitar marcador')
      await submit(wrapper)
      await wrapper.get('.gb-goto__button').trigger('click')
      await flushPromises()
      const clear = wrapper.findAll('button').find((button) => button.text() === 'Quitar marcador')
      await clear?.trigger('click')
      expect(lastGraphics(adapter)).toEqual([])
    })

    it('removes the marker with clear() and on unmount', async () => {
      const { wrapper, adapter } = mountGoTo()
      await type(wrapper, '40.4168', '-3.7038')
      await submit(wrapper)
      ;(wrapper.vm as unknown as { clear: () => void }).clear()
      await flushPromises()
      expect(lastGraphics(adapter)).toEqual([])
      await type(wrapper, '40.4168', '-3.7038')
      await submit(wrapper)
      wrapper.unmount()
      mounted.splice(mounted.indexOf(wrapper), 1)
      expect(adapter.setGraphics).toHaveBeenLastCalledWith(expect.any(String), [])
    })
  })

  describe('popup', () => {
    const MADRID = { lat: 40.4168, lng: -3.7038 }

    async function goWithPopup(props: Partial<GoToCoordinatesProps>) {
      const adapter = withPointer(fakeAdapter())
      const geocoder = fakeGeocoder()
      const { wrapper } = mountGoTo({ mapAdapter: adapter, geocoder, ...props })
      await type(wrapper, '40.4168', '-3.7038')
      await submit(wrapper)
      return { wrapper, adapter, geocoder }
    }

    it('shows no popup by default', async () => {
      const { wrapper, adapter } = await goWithPopup({})
      adapter.hover(MADRID)
      await flushPromises()
      expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    })

    it('shows the address and the coordinates while hovering the marker', async () => {
      const { wrapper, adapter } = await goWithPopup({ popup: 'both' })
      adapter.hover(MADRID)
      await flushPromises()
      const popup = wrapper.get('[role="tooltip"]')
      expect(popup.text()).toContain('Puerta del Sol, Madrid')
      expect(plain(popup.text())).toContain('40° 25′ 0,5″ N, 3° 42′ 13,7″ O')
      adapter.hover({ lat: 41, lng: 2 })
      await flushPromises()
      expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    })

    it('shows only the coordinates without asking the geocoder', async () => {
      const { wrapper, adapter, geocoder } = await goWithPopup({ popup: 'coordinates' })
      adapter.hover(MADRID)
      await flushPromises()
      expect(plain(wrapper.get('[role="tooltip"]').text())).toBe('40° 25′ 0,5″ N, 3° 42′ 13,7″ O')
      expect(geocoder.reverse).not.toHaveBeenCalled()
    })

    it('announces the address on arrival and reuses it in the popup', async () => {
      const { wrapper, adapter, geocoder } = await goWithPopup({ popup: 'address' })
      await flushPromises()
      expect(wrapper.get('[role="status"]').text()).toContain('Dirección: Puerta del Sol, Madrid')
      adapter.hover(MADRID)
      await flushPromises()
      expect(wrapper.get('[role="tooltip"]').text()).toBe('Puerta del Sol, Madrid')
      expect(geocoder.reverse).toHaveBeenCalledTimes(1)
    })

    it('has no popup once the marker is removed', async () => {
      const { wrapper, adapter } = await goWithPopup({ popup: 'both' })
      ;(wrapper.vm as unknown as { clear: () => void }).clear()
      adapter.hover(MADRID)
      await flushPromises()
      expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    })
  })

  describe('locale and theme', () => {
    function mountWith(setup: () => void, props: Partial<GoToCoordinatesProps> = {}) {
      const wrapper = mount(
        defineComponent({
          setup() {
            setup()
            return () => h(GBMapGoToCoordinates, { mapAdapter: fakeAdapter(), ...props })
          },
        }),
        { attachTo: document.body },
      )
      mounted.push(wrapper)
      return wrapper
    }

    it('writes the preview in the active language, with W for west in English', async () => {
      const wrapper = mountWith(() => provideLocale('en'))
      await wrapper.get('.gb-goto__button').trigger('click')
      await flushPromises()
      await field(wrapper, 'Latitude').setValue('40.4168')
      await field(wrapper, 'Longitude').setValue('3.7038 W')
      expect(plain(wrapper.text())).toContain('You will go to 40° 25′ 0.5″ N, 3° 42′ 13.7″ W')
    })

    it('uses the dark theme without prop or provideTheme', () => {
      expect(mountGoTo().wrapper.classes()).toContain('gb-goto--dark')
    })

    it('inherits provideTheme and the theme prop wins', () => {
      expect(
        mountWith(() => provideTheme('light'))
          .get('.gb-goto')
          .classes(),
      ).toContain('gb-goto--light')
      expect(
        mountWith(() => provideTheme('light'), { theme: 'dark' })
          .get('.gb-goto')
          .classes(),
      ).toContain('gb-goto--dark')
    })
  })
})
