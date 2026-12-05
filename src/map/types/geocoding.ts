import type { LatLng, MapBounds } from './map'

/**
 * Un lugar devuelto por un geocodificador: una dirección, un municipio, un
 * punto de interés...
 */
export interface GeocodeResult {
  /** Identificador estable del lugar en su servidor (p. ej. `'way/123'`). */
  id: string
  /** Nombre completo para mostrar (p. ej. «Calle Mayor, 1, Madrid, España»). */
  label: string
  /** Punto representativo del lugar. */
  coordinates: LatLng
  /** Extensión del lugar, si el servidor la da (para encuadrar una ciudad entera). */
  bounds?: MapBounds
  /** Categoría del lugar según el servidor (p. ej. `'highway'`, `'place'`). */
  category?: string
  /** Tipo dentro de la categoría (p. ej. `'residential'`, `'city'`). */
  type?: string
  /** Partes de la dirección (calle, número, municipio...), con las claves del servidor. */
  address?: Record<string, string>
}

/** Opciones de {@link Geocoder.search}. */
export interface GeocodeSearchOptions {
  /** Número máximo de resultados. */
  limit?: number
  /** Idioma de los resultados (BCP 47, p. ej. `'es'`). */
  language?: string
  /** Zona preferida: los resultados de dentro salen antes. */
  viewbox?: MapBounds
  /** Con `viewbox`, devuelve solo los resultados de dentro. */
  bounded?: boolean
  /** Restringe a estos países (códigos ISO 3166-1 alfa-2, p. ej. `['es', 'pt']`). */
  countryCodes?: string[]
  /** Cancela la petición (p. ej. si el usuario lanza otra búsqueda antes de que termine). */
  signal?: AbortSignal
}

/** Opciones de {@link Geocoder.reverse}. */
export interface ReverseGeocodeOptions {
  /** Idioma del resultado (BCP 47, p. ej. `'es'`). */
  language?: string
  /**
   * Nivel de detalle, con la escala de zoom de Nominatim: 18 es un edificio,
   * 10 un municipio, 3 un país. Otros servidores pueden ignorarlo.
   */
  zoom?: number
  /** Cancela la petición. */
  signal?: AbortSignal
}

/**
 * Servicio que traduce direcciones a coordenadas (`search`) y coordenadas a
 * direcciones (`reverse`). Los widgets de búsqueda y de «¿qué hay aquí?»
 * usan Nominatim por defecto ({@link createNominatimGeocoder}); el proyecto
 * puede elegir otro servidor con `provideGeocoder` o con la prop `geocoder`,
 * o implementar esta interfaz para cualquier otro servicio.
 *
 * @example
 * ```ts
 * const geocoder: Geocoder = {
 *   attribution: '© Mi servicio',
 *   allowsAutocomplete: true,
 *   search: async (query, { signal }) => toResults(await myApi.search(query, { signal })),
 *   reverse: async (point, { signal }) => toResult(await myApi.reverse(point, { signal })),
 * }
 * ```
 */
export interface Geocoder {
  /** Busca lugares que coincidan con el texto, del más al menos relevante. */
  search(query: string, options?: GeocodeSearchOptions): Promise<GeocodeResult[]>
  /** El lugar más cercano a un punto, o `null` si no hay ninguno (en mitad del mar...). */
  reverse(point: LatLng, options?: ReverseGeocodeOptions): Promise<GeocodeResult | null>
  /** Atribución que hay que mostrar junto a los resultados (texto plano). */
  attribution?: string
  /**
   * Si el servidor admite buscar mientras se escribe. El Nominatim público lo
   * prohíbe en sus condiciones de uso.
   */
  allowsAutocomplete?: boolean
}
