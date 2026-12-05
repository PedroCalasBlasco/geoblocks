import type { MessageKey } from '@/core/i18n/messages'
import type { GeocodeResult } from '@/map/types/geocoding'
import type { MapTarget } from '@/map/types/map'

/** Margen alrededor de la extensión de un resultado, en px: que no quede pegado al borde. */
export const RESULT_PADDING_PX = 40

/** Clase de lugar que se enseña junto al nombre de un resultado. */
export type PlaceKind =
  | 'city'
  | 'town'
  | 'village'
  | 'district'
  | 'region'
  | 'street'
  | 'building'
  | 'poi'
  | 'water'
  | 'transport'
  | 'nature'
  | 'place'

/** Tipos (`type`) de Nominatim/OSM que se reconocen directamente. */
const KIND_BY_TYPE: Record<string, PlaceKind> = {
  city: 'city',
  town: 'town',
  village: 'village',
  hamlet: 'village',
  suburb: 'district',
  neighbourhood: 'district',
  quarter: 'district',
  borough: 'district',
  administrative: 'region',
  state: 'region',
  province: 'region',
  county: 'region',
  country: 'region',
  house: 'building',
  building: 'building',
  river: 'water',
  stream: 'water',
  lake: 'water',
  reservoir: 'water',
  water: 'water',
}

/** Si el tipo no dice nada, la categoría (`category`, la clave de OSM). */
const KIND_BY_CATEGORY: Record<string, PlaceKind> = {
  highway: 'street',
  building: 'building',
  amenity: 'poi',
  shop: 'poi',
  tourism: 'poi',
  leisure: 'poi',
  historic: 'poi',
  office: 'poi',
  waterway: 'water',
  railway: 'transport',
  aeroway: 'transport',
  public_transport: 'transport',
  natural: 'nature',
  landuse: 'nature',
  boundary: 'region',
  place: 'place',
}

/**
 * Clase de un resultado (municipio, calle, edificio...), deducida de su
 * `type` y su `category`. OSM tiene cientos de tipos: se agrupan en unas
 * pocas clases que se pueden traducir, y lo que no se reconoce es «lugar».
 *
 * @param result - Resultado del geocodificador.
 * @returns La clase del lugar.
 */
export function placeKind(result: Pick<GeocodeResult, 'type' | 'category'>): PlaceKind {
  return (
    (result.type && KIND_BY_TYPE[result.type]) ||
    (result.category && KIND_BY_CATEGORY[result.category]) ||
    'place'
  )
}

/** Clave de texto de cada clase de lugar. */
export function placeKindKey(kind: PlaceKind): MessageKey {
  return `addressSearch.kind.${kind}`
}

/**
 * Divide el nombre completo de un resultado en el nombre corto (hasta la
 * primera coma) y el resto, para enseñar «Puerta del Sol» en grande y
 * «Sol, Centro, Madrid» debajo.
 *
 * @param label - Nombre completo (p. ej. «Puerta del Sol, Sol, Madrid, España»).
 * @returns El nombre corto y el resto (vacío si no hay coma).
 */
export function splitPlaceLabel(label: string): { name: string; detail: string } {
  const at = label.indexOf(',')
  if (at < 0) return { name: label.trim(), detail: '' }
  return { name: label.slice(0, at).trim(), detail: label.slice(at + 1).trim() }
}

/**
 * Adónde llevar el mapa para un resultado: a encuadrar su extensión si la
 * tiene (una ciudad entera), sin pasar de `zoom`; si no, a su punto a ese zoom.
 *
 * @param result - Resultado elegido.
 * @param zoom - Zoom del punto y máximo al encuadrar.
 * @returns El destino para `MapAdapter.flyTo`.
 */
export function resultTarget(result: GeocodeResult, zoom: number): MapTarget {
  if (!result.bounds) return { center: result.coordinates, zoom }
  return { bounds: result.bounds, padding: RESULT_PADDING_PX, maxZoom: zoom }
}
