import { createNominatimGeocoder } from '@/map/geocoding/nominatim'
import type { Geocoder, GeocodeResult } from '@/map/types/geocoding'
import type { LatLng } from '@/map/types/map'
import { normalizeText } from '@/forms/utils/field'
import { distance } from '@/map/utils/geodesy'

/**
 * Geocodificadores del playground: uno simulado (sin red, para que la demo
 * funcione sola) y el de Nominatim de verdad, para probarlo.
 */

/** De dónde sacan la dirección las demos. */
export type DemoGeocoderSource = 'simulado' | 'nominatim'

export const DEMO_GEOCODER_SOURCES: DemoGeocoderSource[] = ['simulado', 'nominatim']

/** Lo que tarda en responder el simulado: lo bastante para ver «Buscando dirección…». */
const SIMULATED_DELAY_MS = 700
/** Más lejos de cualquier lugar conocido, no hay dirección (para ver ese caso). */
const MAX_DISTANCE_M = 30_000

interface KnownPlace {
  label: string
  coordinates: LatLng
}

/** Lugar que encuentra la búsqueda simulada (con categoría, tipo y, si es extenso, extensión). */
type SearchablePlace = Omit<GeocodeResult, 'id'>

/** Direcciones de ejemplo cerca de las posiciones de las demos. */
const KNOWN_PLACES: KnownPlace[] = [
  { label: 'Puerta del Sol, Madrid', coordinates: { lat: 40.4168, lng: -3.7038 } },
  { label: 'Calle de Alcalá, Madrid', coordinates: { lat: 40.4193, lng: -3.6932 } },
  { label: 'Plaza de Zocodover, Toledo', coordinates: { lat: 39.8586, lng: -4.0228 } },
  { label: 'Plaça de Catalunya, Barcelona', coordinates: { lat: 41.3874, lng: 2.1686 } },
  { label: 'Plaza del Pilar, Zaragoza', coordinates: { lat: 41.6563, lng: -0.8786 } },
  { label: 'Plaza de España, Sevilla', coordinates: { lat: 37.3772, lng: -5.9869 } },
]

/** Lo que encuentra la búsqueda: las direcciones de arriba y unos municipios con su extensión. */
const SEARCHABLE_PLACES: SearchablePlace[] = [
  ...KNOWN_PLACES.map((place) => ({ ...place, category: 'highway', type: 'pedestrian' })),
  {
    label: 'Madrid, Comunidad de Madrid, España',
    coordinates: { lat: 40.4167, lng: -3.7033 },
    bounds: { north: 40.64, south: 40.31, east: -3.52, west: -3.89 },
    category: 'boundary',
    type: 'administrative',
  },
  {
    label: 'Toledo, Castilla-La Mancha, España',
    coordinates: { lat: 39.8568, lng: -4.0245 },
    bounds: { north: 39.92, south: 39.82, east: -3.92, west: -4.13 },
    category: 'place',
    type: 'city',
  },
  {
    label: 'Aranjuez, Comunidad de Madrid, España',
    coordinates: { lat: 40.0326, lng: -3.6038 },
    bounds: { north: 40.09, south: 39.88, east: -3.4, west: -3.72 },
    category: 'place',
    type: 'town',
  },
  {
    label: 'Museo del Prado, Paseo del Prado, Madrid',
    coordinates: { lat: 40.4138, lng: -3.6921 },
    category: 'tourism',
    type: 'museum',
  },
  {
    label: 'Río Tajo, España',
    coordinates: { lat: 39.86, lng: -4.03 },
    bounds: { north: 40.85, south: 38.68, east: -1.69, west: -9.48 },
    category: 'waterway',
    type: 'river',
  },
]

/** Geocodificador simulado: busca en los lugares de ejemplo y, al revés, da el más cercano. */
export const simulatedGeocoder: Geocoder = {
  allowsAutocomplete: true,
  search: async (query, options) => {
    await wait(SIMULATED_DELAY_MS, options?.signal)
    return searchPlaces(query, options?.limit)
  },
  reverse: async (point, options) => {
    await wait(SIMULATED_DELAY_MS, options?.signal)
    return nearestPlace(point)
  },
}

let nominatim: Geocoder | undefined

/** El geocodificador de cada opción de la demo. */
export function demoGeocoder(source: DemoGeocoderSource): Geocoder {
  if (source === 'simulado') return simulatedGeocoder
  nominatim ??= createNominatimGeocoder()
  return nominatim
}

function searchPlaces(query: string, limit = 5): GeocodeResult[] {
  const needle = normalizeText(query)
  return SEARCHABLE_PLACES.filter((place) => normalizeText(place.label).includes(needle))
    .slice(0, limit)
    .map((place) => ({ id: place.label, ...place }))
}

function nearestPlace(point: LatLng): GeocodeResult | null {
  const ranked = KNOWN_PLACES.map((place) => ({
    place,
    meters: distance(point, place.coordinates),
  })).sort((a, b) => a.meters - b.meters)
  const nearest = ranked[0]
  if (!nearest || nearest.meters > MAX_DISTANCE_M) return null
  return { id: nearest.place.label, ...nearest.place }
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })
}
