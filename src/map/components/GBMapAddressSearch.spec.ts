import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import { ICONS } from '@/core/icons/icons'
import GBMapAddressSearch from './GBMapAddressSearch.vue'
import { withPointer } from './pointPopup.fixtures'
import type { AddressSearchProps } from '@/map/types/AddressSearchProps'
import type { Geocoder, GeocodeResult } from '@/map/types/geocoding'
import type { MapAdapter, MapGraphic } from '@/map/types/map'

const SOL: GeocodeResult = {
  id: 'node/1',
  label: 'Puerta del Sol, Sol, Centro, Madrid',
  coordinates: { lat: 40.4168, lng: -3.7038 },
  category: 'highway',
  type: 'pedestrian',
}
const MADRID: GeocodeResult = {
  id: 'relation/2',
  label: 'Madrid, Comunidad de Madrid, España',
  coordinates: { lat: 40.4167, lng: -3.7033 },
  bounds: { north: 40.64, south: 40.31, east: -3.52, west: -3.89 },
  category: 'boundary',
  type: 'administrative',
}
const SOL_TEXT = '40° 25′ 0,5″ N, 3° 42′ 13,7″ O'

function fakeAdapter() {
  return withPointer({
    getZoom: () => 6,
    setZoom: vi.fn(),
    getCenter: () => SOL.coordinates,
    on: vi.fn(),
    off: vi.fn(),
    flyTo: vi.fn(),
    setGraphics: vi.fn<(ownerId: string, graphics: MapGraphic[]) => void>(),
    setInteraction: vi.fn(),
  } satisfies MapAdapter)
}

function fakeGeocoder(
  search: Geocoder['search'] = async () => [SOL, MADRID],
  extra: Partial<Omit<Geocoder, 'search' | 'reverse'>> = {},
) {
  return {
    search: vi.fn(search),
    reverse: vi.fn<Geocoder['reverse']>(async () => null),
    ...extra,
  } satisfies Geocoder
}

const mounted: VueWrapper[] = []

function mountSearch(props: Partial<AddressSearchProps> = {}, geocoder = fakeGeocoder()) {
  const adapter = fakeAdapter()
  const wrapper = mount(GBMapAddressSearch, {
    attachTo: document.body,
    props: {
      mapAdapter: adapter,
      geocoder,
      'onUpdate:open': (open: boolean) => wrapper.setProps({ open }),
      ...props,
    },
  })
  mounted.push(wrapper)
  return { wrapper, adapter, geocoder }
}

type Mounted = ReturnType<typeof mountSearch>

const toggle = (wrapper: VueWrapper) => wrapper.get('.gb-address__button')
const input = (wrapper: VueWrapper) => wrapper.get('input[role="combobox"]')
const options = (wrapper: VueWrapper) => wrapper.findAll('[role="option"]')
const status = (wrapper: VueWrapper) => wrapper.get('.gb-address__status').text()

function plain(text: string): string {
  return text.replace(/\u00a0/g, ' ')
}

function button(wrapper: VueWrapper, label: string) {
  const found = wrapper
    .findAll('button')
    .find((candidate) => candidate.text() === label || candidate.attributes('aria-label') === label)
  if (!found) throw new Error(`No hay botón «${label}»`)
  return found
}

function lastGraphics(adapter: ReturnType<typeof fakeAdapter>) {
  return adapter.setGraphics.mock.calls.at(-1)?.[1] ?? []
}

/** Abre el panel, escribe y pulsa Intro. */
async function searchFor({ wrapper }: Mounted, text = 'sol') {
  await toggle(wrapper).trigger('click')
  await input(wrapper).setValue(text)
  await input(wrapper).trigger('keydown', { key: 'Enter' })
  await flushPromises()
}

/** Busca y elige el resultado `index` con el teclado. */
async function choose(search: Mounted, index = 0) {
  await searchFor(search)
  for (let i = 0; i <= index; i++) {
    await input(search.wrapper).trigger('keydown', { key: 'ArrowDown' })
  }
  await input(search.wrapper).trigger('keydown', { key: 'Enter' })
  await flushPromises()
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('GBMapAddressSearch', () => {
  describe('icon color', () => {
    it('paints the toggle icon with iconColor', () => {
      const { wrapper } = mountSearch({ iconColor: 'var(--brand)' })
      expect(wrapper.get('.gb-address').attributes('style')).toContain(
        '--gb-address-icon: var(--brand)',
      )
    })

    it('keeps the overlay text colour without iconColor', () => {
      const { wrapper } = mountSearch()
      expect(wrapper.get('.gb-address').attributes('style')).not.toContain('--gb-address-icon')
    })
  })

  describe('panel', () => {
    it('renders a closed toggle anchored top-left', () => {
      const { wrapper } = mountSearch()
      const root = wrapper.get('.gb-address')
      expect(root.classes()).toContain('gb-address--top-left')
      expect(root.attributes('style')).toContain('top: 20px')
      expect(toggle(wrapper).attributes()).toMatchObject({
        'aria-label': 'Buscar una dirección',
        'aria-expanded': 'false',
        'aria-haspopup': 'dialog',
      })
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    })

    it('opens with the toggle, focuses the search box and emits update:open', async () => {
      const { wrapper } = mountSearch()
      await toggle(wrapper).trigger('click')
      await flushPromises()
      expect(wrapper.emitted('update:open')).toEqual([[true]])
      expect(wrapper.get('[role="dialog"]').attributes('aria-label')).toBe('Buscar una dirección')
      expect(document.activeElement).toBe(input(wrapper).element)
    })

    it('follows v-model:open without echoing it back', async () => {
      const { wrapper } = mountSearch()
      await wrapper.setProps({ open: true })
      expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
      expect(wrapper.emitted('update:open')).toBeUndefined()
    })

    it('Escape on an empty box closes the panel and returns the focus to the toggle', async () => {
      const { wrapper } = mountSearch()
      await toggle(wrapper).trigger('click')
      await input(wrapper).trigger('keydown', { key: 'Escape' })
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
      expect(document.activeElement).toBe(toggle(wrapper).element)
    })
  })

  describe('search', () => {
    it('searches only on submit by default, with the bias options', async () => {
      const viewbox = { north: 41, south: 40, east: -3, west: -4 }
      const search = mountSearch({ maxResults: 3, viewbox, countryCodes: ['es'] })
      await toggle(search.wrapper).trigger('click')
      await input(search.wrapper).setValue('sol')
      await new Promise((resolve) => setTimeout(resolve, 350))
      expect(search.geocoder.search).not.toHaveBeenCalled()
      await input(search.wrapper).trigger('keydown', { key: 'Enter' })
      await flushPromises()
      expect(search.wrapper.emitted('search')).toEqual([[{ query: 'sol' }]])
      expect(search.geocoder.search).toHaveBeenCalledWith('sol', {
        limit: 3,
        language: 'es-ES',
        viewbox,
        countryCodes: ['es'],
        signal: expect.any(AbortSignal),
      })
    })

    it('searches with the Buscar button too', async () => {
      const search = mountSearch()
      await toggle(search.wrapper).trigger('click')
      await input(search.wrapper).setValue('sol')
      await button(search.wrapper, 'Buscar').trigger('click')
      await flushPromises()
      expect(search.geocoder.search).toHaveBeenCalledTimes(1)
    })

    it('lists each result with its short name, kind and the rest of the address', async () => {
      const search = mountSearch()
      await searchFor(search)
      expect(options(search.wrapper).map((option) => option.text())).toEqual([
        'Puerta del SolCalle · Sol, Centro, Madrid',
        'MadridZona administrativa · Comunidad de Madrid, España',
      ])
    })

    it('autocompletes while typing when asked and allowed', async () => {
      vi.useFakeTimers()
      const geocoder = fakeGeocoder(undefined, { allowsAutocomplete: true })
      const search = mountSearch({ autocomplete: true }, geocoder)
      await toggle(search.wrapper).trigger('click')
      await input(search.wrapper).setValue('sol')
      vi.advanceTimersByTime(300)
      await flushPromises()
      expect(geocoder.search).toHaveBeenCalledTimes(1)
      expect(search.wrapper.find('button[aria-label="Buscar"]').exists()).toBe(false)
    })

    it('never autocompletes with a geocoder that forbids it, and warns once', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const geocoder = fakeGeocoder(undefined, { allowsAutocomplete: false })
      const search = mountSearch({ autocomplete: true }, geocoder)
      await toggle(search.wrapper).trigger('click')
      await input(search.wrapper).setValue('sol')
      await new Promise((resolve) => setTimeout(resolve, 350))
      expect(geocoder.search).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledTimes(1)
    })

    it('reports a search without results', async () => {
      const search = mountSearch(
        {},
        fakeGeocoder(async () => []),
      )
      await searchFor(search, 'xyz')
      expect(search.wrapper.emitted('geocode-error')).toEqual([
        [{ query: 'xyz', reason: 'not-found' }],
      ])
    })

    it('reports a failed search with its error', async () => {
      const error = new Error('offline')
      const search = mountSearch(
        {},
        fakeGeocoder(async () => Promise.reject(error)),
      )
      await searchFor(search)
      expect(search.wrapper.emitted('geocode-error')).toEqual([
        [{ query: 'sol', reason: 'failed', error }],
      ])
    })
  })

  describe('chosen result', () => {
    it('flies to the point, leaves a marker and emits result-selected', async () => {
      const search = mountSearch()
      await choose(search)
      expect(search.adapter.flyTo).toHaveBeenCalledWith(
        { center: SOL.coordinates, zoom: 17 },
        { duration: 1500 },
      )
      expect(search.wrapper.emitted('result-selected')).toEqual([[{ result: SOL }]])
      expect(lastGraphics(search.adapter).length).toBeGreaterThan(0)
      expect(status(search.wrapper)).toBe('Mapa en Puerta del Sol, Sol, Centro, Madrid')
      expect(toggle(search.wrapper).find('path').attributes('d')).toBe(ICONS.mapSearch)
    })

    it('frames a result with bounds, jumping with goTo', async () => {
      const search = mountSearch({ navigation: 'goTo', zoom: 15 })
      await choose(search, 1)
      expect(search.adapter.flyTo).toHaveBeenCalledWith(
        { bounds: MADRID.bounds, padding: 40, maxZoom: 15 },
        { animate: false },
      )
    })

    it('shows the place card with its coordinates and the attribution', async () => {
      const geocoder = fakeGeocoder(undefined, { attribution: '© OpenStreetMap contributors' })
      const search = mountSearch({}, geocoder)
      await choose(search)
      const card = search.wrapper.get('.gb-address-card')
      expect(card.attributes('aria-label')).toBe('Lugar elegido')
      expect(card.text()).toContain('Puerta del Sol')
      expect(card.text()).toContain('Calle · Sol, Centro, Madrid')
      expect(plain(card.text())).toContain(SOL_TEXT)
      expect(card.text()).toContain('© OpenStreetMap contributors')
    })

    it('copies the coordinates as plain signed decimals', async () => {
      const writeText = vi.fn(async () => undefined)
      vi.stubGlobal('navigator', { clipboard: { writeText } })
      const search = mountSearch()
      await choose(search)
      await button(search.wrapper, 'Copiar coordenadas').trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenCalledWith('40.416800, -3.703800')
      expect(button(search.wrapper, 'Coordenadas copiadas').exists()).toBe(true)
    })

    it('flies back to the place from the card', async () => {
      const search = mountSearch()
      await choose(search)
      search.adapter.flyTo.mockClear()
      await button(search.wrapper, 'Ir al punto').trigger('click')
      expect(search.adapter.flyTo).toHaveBeenCalledWith(
        { center: SOL.coordinates, zoom: 17 },
        { duration: 1500 },
      )
    })

    it('does not draw a marker without showMarker', async () => {
      const search = mountSearch({ showMarker: false })
      await choose(search)
      expect(lastGraphics(search.adapter)).toEqual([])
    })

    it('shows the result address in the popup without asking the geocoder again', async () => {
      const search = mountSearch({ popup: 'both' })
      await choose(search)
      search.adapter.hover(SOL.coordinates)
      await flushPromises()
      const popup = search.wrapper.get('[role="tooltip"]')
      expect(popup.text()).toContain(SOL.label)
      expect(plain(popup.text())).toContain(SOL_TEXT)
      expect(search.geocoder.reverse).not.toHaveBeenCalled()
    })
  })

  describe('clearing', () => {
    it('the clear button forgets the result, removes the marker and emits cleared', async () => {
      const search = mountSearch()
      await choose(search)
      await button(search.wrapper, 'Borrar').trigger('click')
      expect(search.wrapper.emitted('cleared')).toHaveLength(1)
      expect(search.wrapper.find('.gb-address-card').exists()).toBe(false)
      expect(lastGraphics(search.adapter)).toEqual([])
      expect(status(search.wrapper)).toBe('')
    })

    it('Escape empties the box first and keeps the panel open', async () => {
      const search = mountSearch()
      await choose(search)
      await input(search.wrapper).trigger('keydown', { key: 'Escape' })
      expect(search.wrapper.emitted('cleared')).toHaveLength(1)
      expect(search.wrapper.find('[role="dialog"]').exists()).toBe(true)
    })

    it('keeps the marker when the panel closes', async () => {
      const search = mountSearch()
      await choose(search)
      await toggle(search.wrapper).trigger('click')
      expect(search.wrapper.find('[role="dialog"]').exists()).toBe(false)
      expect(lastGraphics(search.adapter).length).toBeGreaterThan(0)
      expect(search.wrapper.emitted('cleared')).toBeUndefined()
    })

    it('frees the map when unmounted', async () => {
      const search = mountSearch()
      await choose(search)
      search.wrapper.unmount()
      mounted.splice(0)
      expect(lastGraphics(search.adapter)).toEqual([])
      expect(search.adapter.pointerListeners()).toBe(0)
    })
  })

  describe('theme', () => {
    function mountWith(setup: () => void, props: Partial<AddressSearchProps> = {}) {
      const wrapper = mount(
        defineComponent({
          setup() {
            setup()
            return () =>
              h(GBMapAddressSearch, {
                mapAdapter: fakeAdapter(),
                geocoder: fakeGeocoder(),
                ...props,
              })
          },
        }),
      )
      mounted.push(wrapper)
      return wrapper.get('.gb-address')
    }

    it('uses the dark theme without prop or provideTheme', () => {
      expect(mountWith(() => {}).classes()).toContain('gb-address--dark')
    })

    it('inherits provideTheme and the theme prop wins', () => {
      expect(mountWith(() => provideTheme('light')).classes()).toContain('gb-address--light')
      expect(mountWith(() => provideTheme('light'), { theme: 'dark' }).classes()).toContain(
        'gb-address--dark',
      )
    })
  })
})
