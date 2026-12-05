import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOMINATIM_PUBLIC_URL, OSM_ATTRIBUTION_TEXT, createNominatimGeocoder } from './nominatim'

const MADRID_PLACE = {
  place_id: 1,
  osm_type: 'relation',
  osm_id: 5326784,
  lat: '40.4167047',
  lon: '-3.7035825',
  display_name: 'Madrid, Comunidad de Madrid, España',
  category: 'boundary',
  type: 'administrative',
  boundingbox: ['40.3119774', '40.6437293', '-3.8889539', '-3.5179163'],
  address: { city: 'Madrid', country: 'España', country_code: 'es' },
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

/** `fetch` simulado que responde siempre lo mismo y guarda las URLs pedidas. */
function fakeFetch(body: unknown = [MADRID_PLACE], status = 200) {
  return vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => jsonResponse(body, status))
}

function requestedUrl(fetchFn: ReturnType<typeof fakeFetch>, call = 0): URL {
  return new URL(String(fetchFn.mock.calls[call]?.[0]))
}

describe('createNominatimGeocoder', () => {
  describe('search', () => {
    it('queries the public server with jsonv2 and address details', async () => {
      const fetchFn = fakeFetch()
      await createNominatimGeocoder({ fetch: fetchFn }).search('Madrid')
      const url = requestedUrl(fetchFn)
      expect(url.origin + url.pathname).toBe(`${NOMINATIM_PUBLIC_URL}/search`)
      expect(url.searchParams.get('q')).toBe('Madrid')
      expect(url.searchParams.get('format')).toBe('jsonv2')
      expect(url.searchParams.get('addressdetails')).toBe('1')
    })

    it('translates every option into Nominatim parameters', async () => {
      const fetchFn = fakeFetch()
      await createNominatimGeocoder({ fetch: fetchFn, email: 'a@b.es' }).search('Toledo', {
        limit: 5,
        language: 'es',
        viewbox: { north: 41, south: 39, east: -3, west: -5 },
        bounded: true,
        countryCodes: ['es', 'pt'],
      })
      const params = requestedUrl(fetchFn).searchParams
      expect(params.get('limit')).toBe('5')
      expect(params.get('accept-language')).toBe('es')
      expect(params.get('viewbox')).toBe('-5,41,-3,39')
      expect(params.get('bounded')).toBe('1')
      expect(params.get('countrycodes')).toBe('es,pt')
      expect(params.get('email')).toBe('a@b.es')
    })

    it('maps a place to the common result format', async () => {
      const [result] = await createNominatimGeocoder({ fetch: fakeFetch() }).search('Madrid')
      expect(result).toEqual({
        id: 'relation/5326784',
        label: 'Madrid, Comunidad de Madrid, España',
        coordinates: { lat: 40.4167047, lng: -3.7035825 },
        bounds: { south: 40.3119774, north: 40.6437293, west: -3.8889539, east: -3.5179163 },
        category: 'boundary',
        type: 'administrative',
        address: { city: 'Madrid', country: 'España', country_code: 'es' },
      })
    })

    it('leaves the bounds out when the place has none', async () => {
      const { boundingbox: _omitted, ...place } = MADRID_PLACE
      const [result] = await createNominatimGeocoder({ fetch: fakeFetch([place]) }).search('x')
      expect(result?.bounds).toBeUndefined()
    })

    it('does not query an empty text', async () => {
      const fetchFn = fakeFetch()
      expect(await createNominatimGeocoder({ fetch: fetchFn }).search('   ')).toEqual([])
      expect(fetchFn).not.toHaveBeenCalled()
    })

    it('throws when the server answers with an error status', async () => {
      const geocoder = createNominatimGeocoder({ fetch: fakeFetch({}, 429) })
      await expect(geocoder.search('Madrid')).rejects.toThrow('429')
    })
  })

  describe('reverse', () => {
    it('queries the reverse endpoint at building level by default', async () => {
      const fetchFn = fakeFetch(MADRID_PLACE)
      const result = await createNominatimGeocoder({ fetch: fetchFn }).reverse(
        { lat: 40.4168, lng: -3.7038 },
        { language: 'en' },
      )
      const url = requestedUrl(fetchFn)
      expect(url.pathname).toBe('/reverse')
      expect(url.searchParams.get('lat')).toBe('40.4168')
      expect(url.searchParams.get('lon')).toBe('-3.7038')
      expect(url.searchParams.get('zoom')).toBe('18')
      expect(url.searchParams.get('accept-language')).toBe('en')
      expect(result?.label).toBe(MADRID_PLACE.display_name)
    })

    it('returns null when there is no place near the point', async () => {
      const geocoder = createNominatimGeocoder({ fetch: fakeFetch({ error: 'Unable to geocode' }) })
      expect(await geocoder.reverse({ lat: 0, lng: -30 })).toBeNull()
    })
  })

  describe('server', () => {
    it('uses a custom server and its extra parameters', async () => {
      const fetchFn = fakeFetch()
      await createNominatimGeocoder({
        fetch: fetchFn,
        baseUrl: 'https://geo.example.com/nominatim/',
        params: { key: 'secret' },
      }).search('Madrid')
      const url = requestedUrl(fetchFn)
      expect(url.origin + url.pathname).toBe('https://geo.example.com/nominatim/search')
      expect(url.searchParams.get('key')).toBe('secret')
    })

    it('forbids autocomplete on the public server and allows it on others', () => {
      expect(createNominatimGeocoder().allowsAutocomplete).toBe(false)
      expect(
        createNominatimGeocoder({ baseUrl: 'https://geo.example.com' }).allowsAutocomplete,
      ).toBe(true)
      expect(createNominatimGeocoder({ allowsAutocomplete: true }).allowsAutocomplete).toBe(true)
    })

    it('carries the OpenStreetMap attribution', () => {
      expect(createNominatimGeocoder().attribution).toBe(OSM_ATTRIBUTION_TEXT)
    })
  })

  describe('rate limit and cache', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('waits one second between requests to the public server', async () => {
      const fetchFn = fakeFetch()
      const geocoder = createNominatimGeocoder({ fetch: fetchFn })
      const first = geocoder.search('Madrid')
      const second = geocoder.search('Toledo')
      await vi.advanceTimersByTimeAsync(0)
      expect(fetchFn).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(999)
      expect(fetchFn).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(1)
      expect(fetchFn).toHaveBeenCalledTimes(2)
      await Promise.all([first, second])
    })

    it('does not wait between requests to a custom server', async () => {
      const fetchFn = fakeFetch()
      const geocoder = createNominatimGeocoder({
        fetch: fetchFn,
        baseUrl: 'https://geo.example.com',
      })
      await Promise.all([geocoder.search('Madrid'), geocoder.search('Toledo')])
      expect(fetchFn).toHaveBeenCalledTimes(2)
    })

    it('answers a repeated query from the cache', async () => {
      const fetchFn = fakeFetch()
      const geocoder = createNominatimGeocoder({ fetch: fetchFn })
      await geocoder.search('Madrid')
      const again = await geocoder.search('Madrid')
      expect(fetchFn).toHaveBeenCalledTimes(1)
      expect(again[0]?.id).toBe('relation/5326784')
    })

    it('rejects a queued request that is cancelled and keeps serving the next ones', async () => {
      const fetchFn = fakeFetch()
      const geocoder = createNominatimGeocoder({ fetch: fetchFn })
      const controller = new AbortController()
      await geocoder.search('Madrid')
      const cancelled = geocoder.search('Toledo', { signal: controller.signal })
      const assertion = expect(cancelled).rejects.toBeDefined()
      controller.abort()
      await assertion
      const next = geocoder.search('Sevilla')
      await vi.advanceTimersByTimeAsync(1000)
      await next
      expect(fetchFn).toHaveBeenCalledTimes(2)
      expect(requestedUrl(fetchFn, 1).searchParams.get('q')).toBe('Sevilla')
    })
  })
})
