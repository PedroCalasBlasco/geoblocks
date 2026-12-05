import { createNominatimGeocoder } from '@/map/geocoding/nominatim'
import type { Geocoder, GeocodeResult } from '@/map/types/geocoding'
import type { LatLng } from '@/map/types/map'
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

/** Direcciones de ejemplo cerca de las posiciones de las demos. */
const KNOWN_PLACES: KnownPlace[] = [
  { label: 'Puerta del Sol, Madrid', coordinates: { lat: 40.4168, lng: -3.7038 } },
  { label: 'Calle de Alcalá, Madrid', coordinates: { lat: 40.4193, lng: -3.6932 } },
  { label: 'Plaza de Zocodover, Toledo', coordinates: { lat: 39.8586, lng: -4.0228 } },
  { label: 'Plaça de Catalunya, Barcelona', coordinates: { lat: 41.3874, lng: 2.1686 } },
  { label: 'Plaza del Pilar, Zaragoza', coordinates: { lat: 41.6563, lng: -0.8786 } },
  { label: 'Plaza de España, Sevilla', coordinates: { lat: 37.3772, lng: -5.9869 } },
]

/** Geocodificador simulado: el lugar conocido más cercano, tras una pequeña espera. */
export const simulatedGeocoder: Geocoder = {
  search: async () => [],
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
