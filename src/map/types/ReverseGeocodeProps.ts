import type { LatLng, MapAdapter, MapNavigation } from './map'
import type { MapButtonSize } from './mapButton'
import type { TimeControlsTheme } from './TimelineProps'
import type { Geocoder, GeocodeResult } from './geocoding'
import type { PointPopupContent } from './pointPopup'

/** Esquina del mapa donde se ancla el botón (la tarjeta se abre hacia dentro del mapa). */
export type ReverseGeocodePosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/**
 * En qué punto está la consulta:
 * - `'idle'`: el modo está apagado;
 * - `'waiting'`: esperando un clic en el mapa;
 * - `'searching'`: pidiendo la dirección;
 * - `'found'`: hay dirección;
 * - `'not-found'`: el geocodificador no tiene nada en ese punto (en mitad del mar...);
 * - `'error'`: la consulta falló (sin red, servidor caído...).
 */
export type ReverseGeocodeStatus =
  'idle' | 'waiting' | 'searching' | 'found' | 'not-found' | 'error'

/** Datos del evento `geocode-error`. */
export interface ReverseGeocodeErrorEvent {
  /** El punto consultado (EPSG:4326). */
  coordinates: LatLng
  /** `'not-found'` si no hay dirección en ese punto; `'failed'` si la consulta falló. */
  reason: 'not-found' | 'failed'
  /** El error de la consulta, con `reason: 'failed'`. */
  error?: unknown
}

/**
 * Props de `GBMapReverseGeocode`.
 *
 * Botón «¿qué hay aquí?»: activa un modo en el que un clic en el mapa pide
 * la dirección de ese punto y la enseña en una tarjeta, con sus coordenadas,
 * un botón para copiarlas y otro para ir al punto. Habla con el mapa a
 * través del `MapAdapter` que provee `GBMap` (o el de la prop `mapAdapter`),
 * así que funciona igual con Leaflet y con MapLibre.
 */
export interface ReverseGeocodeProps {
  /**
   * Geocodificador que traduce el punto a una dirección. Sin él, el de
   * `provideGeocoder` o, si no hay, Nominatim. Si trae `attribution`, la
   * tarjeta la enseña (Nominatim pide citar a OpenStreetMap).
   */
  geocoder?: Geocoder
  /**
   * Si el modo está activo. Úsalo con `v-model:active`; sin `v-model`, el
   * botón lleva su propio estado.
   * @default false
   */
  active?: boolean
  /** Dejar un marcador en el punto consultado. @default true */
  showMarker?: boolean
  /**
   * Popup al pasar el ratón por encima del marcador o al tocarlo:
   * `'coordinates'` (en grados), `'address'`, `'both'` o `'none'`. La
   * dirección es la misma de la tarjeta: no se pide otra vez.
   * @default 'none'
   */
  popup?: PointPopupContent
  /** Zoom mínimo al ir al punto (si ya se está más cerca, se conserva). @default 17 */
  zoom?: number
  /** Ir al punto volando (`'flyTo'`) o saltando sin animación (`'goTo'`). @default 'flyTo' */
  navigation?: MapNavigation
  /** Duración del vuelo con `navigation: 'flyTo'`, en ms. @default 1500 */
  flyDuration?: number
  /**
   * `MapAdapter` del mapa. Solo hace falta si el botón está fuera de
   * `GBMap`; dentro, lo toma del mapa.
   */
  mapAdapter?: MapAdapter
  /**
   * Color del marcador y del botón activo. Tiene que ser un color concreto
   * (no `var()`), porque el marcador lo pinta el motor de mapas.
   * @default El color primario del tema (`--gb-color-primary`)
   */
  accentColor?: string
  /**
   * Color del icono del botón: cualquier color CSS, también `var()`. Activo, toma `accentColor`,
   * para que se vea el estado.
   * @default El color del texto del overlay (`--gb-overlay-text`)
   */
  iconColor?: string
  /** Tamaño del botón: 32, 40 o 48 px de lado. @default 'md' */
  size?: MapButtonSize
  /** Esquina donde se ancla. @default 'top-right' */
  position?: ReverseGeocodePosition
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

/** Eventos de `GBMapReverseGeocode`. */
export interface ReverseGeocodeEmits {
  /** Se encontró la dirección de un punto. */
  'address-found': [event: { coordinates: LatLng; result: GeocodeResult }]
  /** No hay dirección en el punto o la consulta falló. */
  'geocode-error': [event: ReverseGeocodeErrorEvent]
  /** El modo se activó o se apagó (con el botón o con Esc). Úsalo con `v-model:active`. */
  'update:active': [value: boolean]
}
