import type {
  GeocodeResult,
  GeocodeSearchOptions,
  Geocoder,
  ReverseGeocodeOptions,
} from '@/map/types/geocoding'
import type { LatLng, MapBounds } from '@/map/types/map'

/**
 * Geocodificador para Nominatim, el servicio de OpenStreetMap. Sirve para el
 * servidor público y para cualquier instancia propia o servicio compatible
 * (LocationIQ, por ejemplo), cambiando `baseUrl` y, si hace falta, `params`.
 *
 * Condiciones del servidor público
 * (https://operations.osmfoundation.org/policies/nominatim/): como mucho una
 * petición por segundo, identificar la aplicación (en el navegador ya va el
 * Referer; `email` lo refuerza), no buscar mientras se escribe y mostrar la
 * atribución de OpenStreetMap. Este geocodificador espacia las peticiones,
 * guarda en caché las respuestas y declara `allowsAutocomplete: false`.
 */

/** Servidor público de Nominatim. */
export const NOMINATIM_PUBLIC_URL = 'https://nominatim.openstreetmap.org'

/** Atribución obligatoria de los datos de OpenStreetMap. */
export const OSM_ATTRIBUTION_TEXT = '© OpenStreetMap contributors'

/** Intervalo mínimo entre peticiones que exige el servidor público. */
const PUBLIC_MIN_INTERVAL_MS = 1000
/** Respuestas que se guardan en caché (las más recientes). */
const CACHE_SIZE = 100
/** Nivel de detalle por defecto de `reverse`: un edificio. */
const DEFAULT_REVERSE_ZOOM = 18

/** Opciones de {@link createNominatimGeocoder}. */
export interface NominatimGeocoderOptions {
  /** URL del servidor, sin barra final. @default 'https://nominatim.openstreetmap.org' */
  baseUrl?: string
  /** Correo de contacto, que el servidor público pide a las aplicaciones con mucho uso. */
  email?: string
  /** Parámetros extra en cada petición (p. ej. `{ key: '...' }` en LocationIQ). */
  params?: Record<string, string>
  /**
   * Milisegundos mínimos entre dos peticiones.
   * @default 1000 con el servidor público, 0 con otro
   */
  minInterval?: number
  /**
   * Si el servidor admite buscar mientras se escribe.
   * @default false con el servidor público, true con otro
   */
  allowsAutocomplete?: boolean
  /** Atribución a mostrar. @default '© OpenStreetMap contributors' */
  attribution?: string
  /** `fetch` a usar (para tests o para añadir cabeceras). @default globalThis.fetch */
  fetch?: typeof fetch
}

/** Un lugar tal como lo devuelve Nominatim en `format=jsonv2`. */
interface NominatimPlace {
  place_id?: number
  osm_type?: string
  osm_id?: number
  lat: string
  lon: string
  display_name: string
  category?: string
  type?: string
  /** `[sur, norte, oeste, este]`, como textos. */
  boundingbox?: [string, string, string, string]
  address?: Record<string, string>
}

/** Lo que necesita cada petición: el servidor y los parámetros comunes. */
interface NominatimConfig {
  baseUrl: string
  commonParams: Record<string, string | undefined>
}

/**
 * Crea un geocodificador para Nominatim. Es el que usan por defecto los
 * widgets de búsqueda de direcciones y de «¿qué hay aquí?». Comparte el
 * espaciado entre peticiones y la caché entre todos los widgets que lo usen.
 *
 * @param options - Servidor, contacto, parámetros extra y límites.
 * @returns Un {@link Geocoder}.
 *
 * @example
 * ```ts
 * // Nominatim propio, sin límite de peticiones y con autocompletado:
 * provideGeocoder(createNominatimGeocoder({ baseUrl: 'https://nominatim.mi-dominio.es' }))
 * ```
 */
export function createNominatimGeocoder(options: NominatimGeocoderOptions = {}): Geocoder {
  const baseUrl = (options.baseUrl ?? NOMINATIM_PUBLIC_URL).replace(/\/+$/, '')
  const isPublic = baseUrl === NOMINATIM_PUBLIC_URL
  const minInterval = options.minInterval ?? (isPublic ? PUBLIC_MIN_INTERVAL_MS : 0)
  // Se resuelve en cada llamada: el `fetch` global puede no existir aún al crear el geocodificador.
  const fetchFn: typeof fetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init))
  const request = createRequester(fetchFn, minInterval)
  const config: NominatimConfig = {
    baseUrl,
    commonParams: {
      format: 'jsonv2',
      addressdetails: '1',
      email: options.email,
      ...options.params,
    },
  }

  async function search(
    query: string,
    searchOptions: GeocodeSearchOptions = {},
  ): Promise<GeocodeResult[]> {
    const trimmed = query.trim()
    if (!trimmed) return []
    const { limit, language, viewbox, bounded, countryCodes, signal } = searchOptions
    const url = buildUrl(config, 'search', {
      q: trimmed,
      limit: limit === undefined ? undefined : String(limit),
      'accept-language': language,
      viewbox: viewbox && [viewbox.west, viewbox.north, viewbox.east, viewbox.south].join(','),
      bounded: viewbox && bounded ? '1' : undefined,
      countrycodes: countryCodes?.length ? countryCodes.join(',') : undefined,
    })
    const places = await request(url, signal)
    return Array.isArray(places) ? places.map((place) => toResult(place as NominatimPlace)) : []
  }

  async function reverse(
    point: LatLng,
    reverseOptions: ReverseGeocodeOptions = {},
  ): Promise<GeocodeResult | null> {
    const { language, zoom = DEFAULT_REVERSE_ZOOM, signal } = reverseOptions
    const url = buildUrl(config, 'reverse', {
      lat: String(point.lat),
      lon: String(point.lng),
      zoom: String(zoom),
      'accept-language': language,
    })
    const place = await request(url, signal)
    // Sin lugar cerca (en el mar, p. ej.), Nominatim responde `{ error: 'Unable to geocode' }`.
    if (!place || typeof place !== 'object' || 'error' in place) return null
    return toResult(place as NominatimPlace)
  }

  return {
    search,
    reverse,
    attribution: options.attribution ?? OSM_ATTRIBUTION_TEXT,
    allowsAutocomplete: options.allowsAutocomplete ?? !isPublic,
  }
}

/** URL de una petición: los parámetros comunes más los suyos, sin los que no tienen valor. */
function buildUrl(
  config: NominatimConfig,
  path: string,
  params: Record<string, string | undefined>,
): string {
  const url = new URL(`${config.baseUrl}/${path}`)
  for (const [key, value] of Object.entries({ ...config.commonParams, ...params })) {
    if (value !== undefined) url.searchParams.set(key, value)
  }
  return url.toString()
}

/** Extensión de un lugar a partir de su `boundingbox` (`[sur, norte, oeste, este]`, como textos). */
function parseBounds(box: NominatimPlace['boundingbox']): MapBounds | undefined {
  if (!box) return undefined
  const [south, north, west, east] = [
    Number(box[0]),
    Number(box[1]),
    Number(box[2]),
    Number(box[3]),
  ]
  const isValid = [south, north, west, east].every(Number.isFinite)
  return isValid ? { south, north, west, east } : undefined
}

/** Traduce un lugar de Nominatim al formato común. */
function toResult(place: NominatimPlace): GeocodeResult {
  const id =
    place.osm_type && place.osm_id !== undefined
      ? `${place.osm_type}/${place.osm_id}`
      : String(place.place_id ?? place.display_name)
  return {
    id,
    label: place.display_name,
    coordinates: { lat: Number(place.lat), lng: Number(place.lon) },
    bounds: parseBounds(place.boundingbox),
    category: place.category,
    type: place.type,
    address: place.address,
  }
}

/**
 * Hace las peticiones de una en una, con al menos `minInterval` ms entre el
 * inicio de dos seguidas, y guarda en caché las respuestas correctas.
 */
function createRequester(
  fetchFn: typeof fetch,
  minInterval: number,
): (url: string, signal?: AbortSignal) => Promise<unknown> {
  const cache = new Map<string, unknown>()
  let queue: Promise<unknown> = Promise.resolve()
  let lastStart = Number.NEGATIVE_INFINITY

  async function run(url: string, signal?: AbortSignal): Promise<unknown> {
    await wait(lastStart + minInterval - Date.now(), signal)
    lastStart = Date.now()
    const response = await fetchFn(url, { signal, headers: { Accept: 'application/json' } })
    if (!response.ok) throw new Error(`Nominatim respondió ${response.status}`)
    const data: unknown = await response.json()
    remember(cache, url, data)
    return data
  }

  return async function request(url: string, signal?: AbortSignal): Promise<unknown> {
    if (cache.has(url)) return cache.get(url)
    const previous = queue
    const turn = (async (): Promise<unknown> => {
      await previous
      return run(url, signal)
    })()
    // La cola sigue aunque una petición falle o se cancele.
    queue = turn.catch(() => undefined)
    return turn
  }
}

/** Guarda una respuesta y descarta la más antigua si la caché está llena. */
function remember(cache: Map<string, unknown>, url: string, data: unknown): void {
  cache.set(url, data)
  if (cache.size <= CACHE_SIZE) return
  const oldest = cache.keys().next().value
  if (oldest !== undefined) cache.delete(oldest)
}

/** Espera `ms` milisegundos (nada si es ≤ 0); se interrumpe si se cancela `signal`. */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted()
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', handleAbort)
      resolve()
    }, ms)
    function handleAbort(): void {
      clearTimeout(timer)
      reject(signal?.reason)
    }
    signal?.addEventListener('abort', handleAbort, { once: true })
  })
}
