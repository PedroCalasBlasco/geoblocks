import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import { ICONS } from '@/core/icons/icons'
import GBMapReverseGeocode from './GBMapReverseGeocode.vue'
import { withPointer } from './pointPopup.fixtures'
import type { Geocoder } from '@/map/types/geocoding'
import type { MapAdapter, MapGraphic } from '@/map/types/map'
import type { ReverseGeocodeProps } from '@/map/types/ReverseGeocodeProps'

const SOL = { lat: 40.4168, lng: -3.7038 }
const SOL_TEXT = '40° 25′ 0,5″ N, 3° 42′ 13,7″ O'

/** Adaptador que registra vuelos, gráficos y modos, con clics y proyección simulados. */
function fakeAdapter(zoom = 6) {
  return withPointer({
    getZoom: () => zoom,
    setZoom: vi.fn(),
    getCenter: () => SOL,
    on: vi.fn(),
    off: vi.fn(),
    flyTo: vi.fn(),
    setGraphics: vi.fn<(ownerId: string, graphics: MapGraphic[]) => void>(),
    setInteraction: vi.fn(),
  } satisfies MapAdapter)
}

function fakeGeocoder(reverse?: Geocoder['reverse'], attribution?: string): Geocoder {
  return {
    search: vi.fn(async () => []),
    reverse: vi.fn(
      reverse ??
        (async (point) => ({ id: 'sol', label: 'Puerta del Sol, Madrid', coordinates: point })),
    ),
    attribution,
  }
}

const mounted: VueWrapper[] = []

function mountReverse(props: Partial<ReverseGeocodeProps> = {}, adapter = fakeAdapter()) {
  const geocoder = props.geocoder ?? fakeGeocoder()
  const wrapper = mount(GBMapReverseGeocode, {
    attachTo: document.body,
    props: {
      mapAdapter: adapter,
      geocoder,
      'onUpdate:active': (active: boolean) => wrapper.setProps({ active }),
      ...props,
    },
  })
  mounted.push(wrapper)
  return { wrapper, adapter, geocoder, toggle: () => wrapper.get('.gb-reverse__button') }
}

/** Activa el modo y hace clic en un punto del mapa. */
async function pick(mountedReverse: ReturnType<typeof mountReverse>, point = SOL) {
  await mountedReverse.toggle().trigger('click')
  mountedReverse.adapter.click(point)
  await flushPromises()
}

function plain(text: string): string {
  return text.replace(/\u00a0/g, ' ')
}

function card(wrapper: VueWrapper) {
  return wrapper.find('.gb-reverse-card')
}

function button(wrapper: VueWrapper, label: string) {
  const found = wrapper.findAll('button').find((candidate) => candidate.text() === label)
  if (!found) throw new Error(`No hay botón «${label}»`)
  return found
}

function lastGraphics(adapter: ReturnType<typeof fakeAdapter>) {
  return adapter.setGraphics.mock.calls.at(-1)?.[1] ?? []
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('GBMapReverseGeocode', () => {
  describe('icon color', () => {
    it('paints the toggle icon with iconColor', () => {
      const { wrapper } = mountReverse({ iconColor: 'var(--brand)' })
      expect(wrapper.get('.gb-reverse').attributes('style')).toContain(
        '--gb-reverse-icon: var(--brand)',
      )
    })

    it('keeps the overlay text colour without iconColor', () => {
      const { wrapper } = mountReverse()
      expect(wrapper.get('.gb-reverse').attributes('style')).not.toContain('--gb-reverse-icon')
    })
  })

  describe('render', () => {
    it('renders an unpressed toggle anchored top-right, without card', () => {
      const { wrapper, toggle } = mountReverse()
      expect(toggle().attributes('aria-label')).toBe('¿Qué hay aquí?')
      expect(toggle().attributes('aria-pressed')).toBe('false')
      expect(card(wrapper).exists()).toBe(false)
      expect(wrapper.classes()).toContain('gb-reverse--top-right')
      expect(wrapper.find('path').attributes('d')).toBe(ICONS.mapMarkerQuestionOutline)
    })
  })

  describe('mode', () => {
    it('activates with the toggle: crosshair, captured clicks and the waiting card', async () => {
      const { wrapper, adapter, toggle } = mountReverse()
      await toggle().trigger('click')
      expect(toggle().attributes('aria-pressed')).toBe('true')
      expect(wrapper.emitted('update:active')).toEqual([[true]])
      expect(adapter.setInteraction).toHaveBeenLastCalledWith(expect.any(String), {
        cursor: 'crosshair',
        captureClicks: true,
      })
      expect(card(wrapper).text()).toContain('Haz clic en el mapa para ver qué hay en ese punto.')
      expect(wrapper.find('path').attributes('d')).toBe(ICONS.mapMarkerQuestion)
    })

    it('switches off with the toggle, releasing the map and removing the marker', async () => {
      const mountedReverse = mountReverse()
      await pick(mountedReverse)
      await mountedReverse.toggle().trigger('click')
      expect(mountedReverse.wrapper.emitted('update:active')).toEqual([[true], [false]])
      expect(mountedReverse.adapter.setInteraction).toHaveBeenLastCalledWith(
        expect.any(String),
        null,
      )
      expect(lastGraphics(mountedReverse.adapter)).toEqual([])
      expect(card(mountedReverse.wrapper).exists()).toBe(false)
    })

    it('switches off with Escape and returns the focus to the toggle', async () => {
      const { wrapper, toggle } = mountReverse()
      await toggle().trigger('click')
      button(wrapper, 'Consultar el centro del mapa').element.focus()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await flushPromises()
      expect(toggle().attributes('aria-pressed')).toBe('false')
      expect(wrapper.emitted('update:active')).toEqual([[true], [false]])
      expect(document.activeElement).toBe(toggle().element)
    })

    it('follows v-model:active without echoing it back', async () => {
      const { wrapper, adapter } = mountReverse()
      await wrapper.setProps({ active: true })
      expect(card(wrapper).exists()).toBe(true)
      expect(adapter.setInteraction).toHaveBeenLastCalledWith(expect.any(String), {
        cursor: 'crosshair',
        captureClicks: true,
      })
      await wrapper.setProps({ active: false })
      expect(card(wrapper).exists()).toBe(false)
      expect(wrapper.emitted('update:active')).toBeUndefined()
    })

    it('ignores map clicks while switched off', async () => {
      const { adapter, geocoder } = mountReverse()
      adapter.click(SOL)
      await flushPromises()
      expect(geocoder.reverse).not.toHaveBeenCalled()
    })
  })

  describe('lookup', () => {
    it('shows the address and coordinates of the clicked point and emits address-found', async () => {
      const mountedReverse = mountReverse()
      await pick(mountedReverse)
      const { wrapper, adapter } = mountedReverse
      expect(card(wrapper).find('.gb-reverse-card__address').text()).toBe('Puerta del Sol, Madrid')
      expect(plain(card(wrapper).text())).toContain(SOL_TEXT)
      expect(wrapper.emitted('address-found')).toEqual([
        [
          {
            coordinates: SOL,
            result: expect.objectContaining({ label: 'Puerta del Sol, Madrid' }),
          },
        ],
      ])
      expect(wrapper.get('[role="status"]').text()).toBe('Puerta del Sol, Madrid')
      expect(lastGraphics(adapter)[0]?.geometry).toEqual({
        type: 'Point',
        coordinates: [SOL.lng, SOL.lat],
      })
    })

    it('says it is searching while the address is on its way', async () => {
      const mountedReverse = mountReverse({ geocoder: fakeGeocoder(() => new Promise(() => {})) })
      await pick(mountedReverse)
      expect(card(mountedReverse.wrapper).text()).toContain('Buscando la dirección…')
      expect(plain(card(mountedReverse.wrapper).text())).toContain(SOL_TEXT)
    })

    it('reports a point without address', async () => {
      const mountedReverse = mountReverse({ geocoder: fakeGeocoder(async () => null) })
      await pick(mountedReverse)
      expect(card(mountedReverse.wrapper).text()).toContain(
        'No hay ninguna dirección en este punto.',
      )
      expect(mountedReverse.wrapper.emitted('geocode-error')).toEqual([
        [{ coordinates: SOL, reason: 'not-found' }],
      ])
    })

    it('reports a failed lookup', async () => {
      const error = new Error('offline')
      const mountedReverse = mountReverse({
        geocoder: fakeGeocoder(async () => Promise.reject(error)),
      })
      await pick(mountedReverse)
      expect(card(mountedReverse.wrapper).text()).toContain('No se pudo consultar la dirección.')
      expect(mountedReverse.wrapper.emitted('geocode-error')).toEqual([
        [{ coordinates: SOL, reason: 'failed', error }],
      ])
    })

    it('looks up the map centre from the card, for keyboard users', async () => {
      const { wrapper, geocoder, toggle } = mountReverse()
      await toggle().trigger('click')
      await button(wrapper, 'Consultar el centro del mapa').trigger('click')
      await flushPromises()
      expect(geocoder.reverse).toHaveBeenCalledWith(SOL, expect.any(Object))
    })

    it('shows the geocoder attribution next to an address', async () => {
      const mountedReverse = mountReverse({
        geocoder: fakeGeocoder(undefined, '© OpenStreetMap contributors'),
      })
      await pick(mountedReverse)
      expect(card(mountedReverse.wrapper).text()).toContain('© OpenStreetMap contributors')
    })
  })

  describe('actions', () => {
    it('copies the coordinates as plain signed decimals', async () => {
      const writeText = vi.fn(async () => {})
      vi.stubGlobal('navigator', { clipboard: { writeText } })
      const mountedReverse = mountReverse()
      await pick(mountedReverse)
      await button(mountedReverse.wrapper, 'Copiar coordenadas').trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenCalledWith('40.416800, -3.703800')
      expect(mountedReverse.wrapper.get('[role="status"]').text()).toBe('Coordenadas copiadas')
      expect(button(mountedReverse.wrapper, 'Coordenadas copiadas').exists()).toBe(true)
    })

    it('says so when the coordinates cannot be copied', async () => {
      vi.stubGlobal('navigator', {
        clipboard: { writeText: vi.fn(async () => Promise.reject(new Error('denied'))) },
      })
      const mountedReverse = mountReverse()
      await pick(mountedReverse)
      await button(mountedReverse.wrapper, 'Copiar coordenadas').trigger('click')
      await flushPromises()
      expect(mountedReverse.wrapper.get('[role="status"]').text()).toBe(
        'No se pudieron copiar las coordenadas',
      )
    })

    it('flies to the point at the minimum zoom', async () => {
      const mountedReverse = mountReverse()
      await pick(mountedReverse)
      await button(mountedReverse.wrapper, 'Ir al punto').trigger('click')
      expect(mountedReverse.adapter.flyTo).toHaveBeenCalledWith(
        { center: SOL, zoom: 17 },
        { duration: 1500 },
      )
    })

    it('jumps with goTo and keeps a closer zoom', async () => {
      const mountedReverse = mountReverse({ navigation: 'goTo' }, fakeAdapter(19))
      await pick(mountedReverse)
      await button(mountedReverse.wrapper, 'Ir al punto').trigger('click')
      expect(mountedReverse.adapter.flyTo).toHaveBeenCalledWith(
        { center: SOL, zoom: 19 },
        { animate: false },
      )
    })
  })

  describe('marker and popup', () => {
    it('does not draw a marker without showMarker', async () => {
      const mountedReverse = mountReverse({ showMarker: false })
      await pick(mountedReverse)
      expect(lastGraphics(mountedReverse.adapter)).toEqual([])
    })

    it('reuses the found address in the popup instead of asking again', async () => {
      const mountedReverse = mountReverse({ popup: 'both' })
      await pick(mountedReverse)
      mountedReverse.adapter.hover(SOL)
      await flushPromises()
      const popup = mountedReverse.wrapper.get('[role="tooltip"]')
      expect(popup.text()).toContain('Puerta del Sol, Madrid')
      expect(plain(popup.text())).toContain(SOL_TEXT)
      expect(mountedReverse.geocoder.reverse).toHaveBeenCalledTimes(1)
    })

    it('does not pin the popup open on the point just clicked', async () => {
      const mountedReverse = mountReverse({ popup: 'coordinates' })
      await pick(mountedReverse)
      mountedReverse.adapter.hover({ lat: 41, lng: 2 })
      await flushPromises()
      expect(mountedReverse.wrapper.find('[role="tooltip"]').exists()).toBe(false)
    })

    it('frees the map when unmounted', async () => {
      const mountedReverse = mountReverse()
      await pick(mountedReverse)
      mountedReverse.wrapper.unmount()
      mounted.splice(0)
      expect(mountedReverse.adapter.setInteraction).toHaveBeenLastCalledWith(
        expect.any(String),
        null,
      )
      expect(lastGraphics(mountedReverse.adapter)).toEqual([])
      expect(mountedReverse.adapter.pointerListeners()).toBe(0)
    })
  })

  describe('theme', () => {
    function mountWith(setup: () => void, props: Partial<ReverseGeocodeProps> = {}) {
      const wrapper = mount(
        defineComponent({
          setup() {
            setup()
            return () =>
              h(GBMapReverseGeocode, {
                mapAdapter: fakeAdapter(),
                geocoder: fakeGeocoder(),
                ...props,
              })
          },
        }),
      )
      mounted.push(wrapper)
      return wrapper.get('.gb-reverse')
    }

    it('uses the dark theme without prop or provideTheme', () => {
      expect(mountWith(() => {}).classes()).toContain('gb-reverse--dark')
    })

    it('inherits provideTheme and the theme prop wins', () => {
      expect(mountWith(() => provideTheme('light')).classes()).toContain('gb-reverse--light')
      expect(mountWith(() => provideTheme('light'), { theme: 'dark' }).classes()).toContain(
        'gb-reverse--dark',
      )
    })
  })
})
