import type { MapAdapter, MapBounds, MapNavigation } from './map'
import type { MapButtonSize } from './mapButton'
import type { TimeControlsTheme } from './TimelineProps'
import type { Geocoder, GeocodeResult } from './geocoding'
import type { PointPopupContent } from './pointPopup'

/** Esquina del mapa donde se ancla el botón (el panel se abre hacia dentro del mapa). */
export type AddressSearchPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/** Datos del evento `geocode-error`. */
export interface AddressSearchErrorEvent {
  /** El texto buscado. */
  query: string
  /** `'not-found'` si no hubo resultados; `'failed'` si la búsqueda falló. */
  reason: 'not-found' | 'failed'
  /** El error de la búsqueda, con `reason: 'failed'`. */
  error?: unknown
}

/**
 * Props de `GBMapAddressSearch`.
 *
 * Buscador de direcciones flotante: lista los resultados del geocodificador
 * (nombre y tipo) y, al elegir uno, vuela a su extensión o a su punto, deja
 * un marcador y enseña sus coordenadas con botones para copiarlas y volver.
 * Habla con el mapa a través del `MapAdapter` que provee `GBMap` (o el de la
 * prop `mapAdapter`), así que funciona igual con Leaflet y con MapLibre.
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapAddressSearch
 *     :country-codes="['es']"
 *     popup="address"
 *     @result-selected="({ result }) => save(result)"
 *   />
 * </GBMap>
 * ```
 */
export interface AddressSearchProps {
  /**
   * Geocodificador que busca las direcciones. Sin él, el de
   * `provideGeocoder` o, si no hay, Nominatim. Si trae `attribution`, el
   * panel la enseña (Nominatim pide citar a OpenStreetMap).
   */
  geocoder?: Geocoder
  /**
   * Buscar mientras se escribe. Por defecto solo se busca al pulsar Intro o
   * «Buscar», y nunca se autocompleta con un geocodificador que lo prohíbe
   * (`allowsAutocomplete: false`, como el Nominatim público).
   * @default false
   */
  autocomplete?: boolean
  /** Número máximo de resultados. @default 5 */
  maxResults?: number
  /** Zona preferida: sus resultados salen antes (sesgo, no filtro). */
  viewbox?: MapBounds
  /** Países donde buscar (ISO 3166-1 alfa-2, p. ej. `['es', 'pt']`). */
  countryCodes?: string[]
  /**
   * Si el panel está abierto. Úsalo con `v-model:open`; sin `v-model`, el
   * botón lleva su propio estado.
   * @default false
   */
  open?: boolean
  /** Dejar un marcador en el lugar elegido. @default true */
  showMarker?: boolean
  /**
   * Popup al pasar el ratón por encima del marcador o al tocarlo:
   * `'coordinates'` (en grados), `'address'`, `'both'` o `'none'`. La
   * dirección es la del resultado: no se pide otra vez.
   * @default 'none'
   */
  popup?: PointPopupContent
  /**
   * Zoom al ir a un lugar sin extensión, y zoom máximo al encuadrar uno que
   * la tiene (para que un portal no quede a zoom 22).
   * @default 17
   */
  zoom?: number
  /** Ir al lugar volando (`'flyTo'`) o saltando sin animación (`'goTo'`). @default 'flyTo' */
  navigation?: MapNavigation
  /** Duración del vuelo con `navigation: 'flyTo'`, en ms. @default 1500 */
  flyDuration?: number
  /**
   * `MapAdapter` del mapa. Solo hace falta si el buscador está fuera de
   * `GBMap`; dentro, lo toma del mapa.
   */
  mapAdapter?: MapAdapter
  /**
   * Color del marcador y del botón. Tiene que ser un color concreto (no
   * `var()`), porque el marcador lo pinta el motor de mapas.
   * @default El color primario del tema (`--gb-color-primary`)
   */
  accentColor?: string
  /**
   * Color del icono del botón: cualquier color CSS, también `var()`. Con marcador, toma `accentColor`,
   * para que se vea el estado.
   * @default El color del texto del overlay (`--gb-overlay-text`)
   */
  iconColor?: string
  /** Tamaño del botón: 32, 40 o 48 px de lado. @default 'md' */
  size?: MapButtonSize
  /** Esquina donde se ancla. @default 'top-left' */
  position?: AddressSearchPosition
  /**
   * Distancia entre el botón y los bordes del mapa. Un `number` son píxeles;
   * un `string` se usa tal cual. @default 20
   */
  offset?: string | number
  /**
   * Tema visual. Si se omite, hereda el de `provideTheme` y, si no hay
   * ninguno, `'dark'`.
   */
  theme?: TimeControlsTheme
}

/** Eventos de `GBMapAddressSearch`. */
export interface AddressSearchEmits {
  /** Se lanzó una búsqueda (con Intro, «Buscar» o, con `autocomplete`, al escribir). */
  search: [event: { query: string }]
  /** Se eligió un resultado: el mapa va hacia él. */
  'result-selected': [event: { result: GeocodeResult }]
  /** La búsqueda no dio resultados o falló. */
  'geocode-error': [event: AddressSearchErrorEvent]
  /** Se vació el buscador (botón de borrar o Esc): se quitan el marcador y el resultado. */
  cleared: []
  /** El panel se abrió o se cerró. Úsalo con `v-model:open`. */
  'update:open': [value: boolean]
}
