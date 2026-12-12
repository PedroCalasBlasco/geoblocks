import type { LatLng, MapAdapter, MapNavigation } from './map'
import type { MapButtonSize } from './mapButton'
import type { TimeControlsTheme } from './TimelineProps'
import type { Geocoder } from './geocoding'
import type { PointPopupContent } from './pointPopup'

/** Esquina del mapa donde se ancla el botón. */
export type LocateButtonPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/** Cómo llevar el mapa a la ubicación (ver {@link MapNavigation}). */
export type LocateNavigation = MapNavigation

/**
 * En qué punto está el botón:
 * - `idle`: sin ubicación;
 * - `locating`: esperando al navegador (o a la función `locate`);
 * - `located`: ubicación encontrada y pintada (activo, sin seguir);
 * - `following`: siguiendo la posición mientras se mueve (activo, con `follow`);
 * - `error`: no se pudo obtener (ver {@link LocateErrorCode}).
 */
export type LocateStatus = 'idle' | 'locating' | 'located' | 'following' | 'error'

/**
 * Por qué no se pudo obtener la ubicación:
 * - `denied`: el usuario o el navegador no dan permiso;
 * - `unavailable`: no hay señal o el dispositivo no sabe dónde está;
 * - `timeout`: se agotó el tiempo de espera (`timeout`);
 * - `insecure`: la página no es un contexto seguro (HTTPS o localhost);
 * - `unsupported`: el navegador no tiene Geolocation API.
 */
export type LocateErrorCode = 'denied' | 'unavailable' | 'timeout' | 'insecure' | 'unsupported'

/** Una posición: dónde está el usuario y con qué precisión. */
export interface LocatedPosition {
  /** Coordenadas en EPSG:4326. */
  coordinates: LatLng
  /** Radio de incertidumbre, en metros. */
  accuracy: number
}

/**
 * Función que obtiene la posición en vez del navegador (un GPS externo, una
 * app nativa, una posición simulada...). Si falla, puede rechazar con un
 * objeto `{ code }` cuyo `code` sea un {@link LocateErrorCode}; con cualquier
 * otro error se toma como `'unavailable'`.
 */
export type LocateFunction = () => Promise<LocatedPosition>

/**
 * Props de `GBMapLocateButton`.
 *
 * Botón de encendido y apagado que lleva el mapa a la ubicación del usuario
 * y la pinta con su círculo de precisión; al apagarlo, la quita. Habla con el mapa a través del `MapAdapter` que
 * provee `GBMap` (o el de la prop `mapAdapter`), así que funciona igual con
 * Leaflet y con MapLibre.
 */
export interface LocateButtonProps {
  /**
   * Zoom al que volar. Si el círculo de precisión no cabe a ese zoom, se
   * aleja lo justo para encuadrarlo entero.
   * @default 16
   */
  zoom?: number
  /** Animar el viaje (`'flyTo'`) o saltar sin animación (`'goTo'`). @default 'flyTo' */
  navigation?: LocateNavigation
  /**
   * Duración del vuelo con `navigation: 'flyTo'`, en ms. Sin ella, los
   * motores tardan 4-5 s en bajar de un zoom regional al de calle.
   * @default 1500
   */
  flyDuration?: number
  /**
   * Seguir la posición mientras el botón está activo: el punto se mueve y el
   * mapa se recentra. Sin él, el punto se queda donde se localizó.
   * @default true
   */
  follow?: boolean
  /**
   * Si está siguiendo la posición. Úsalo con `v-model:following`: a `true`
   * activa el botón (con `follow`) y a `false` lo apaga. Sin `v-model`, el
   * botón lleva su propio estado.
   * @default false
   */
  following?: boolean
  /** Pintar el círculo de precisión y su radio junto al botón (« ± 12 m»). @default true */
  showAccuracy?: boolean
  /**
   * Función propia para obtener la posición en vez de la Geolocation API.
   * Con ella el botón funciona fuera de un contexto seguro, y al seguir la
   * posición se la llama cada `followInterval` milisegundos.
   */
  locate?: LocateFunction
  /** Cada cuánto se llama a `locate` mientras se sigue la posición, en ms. @default 5000 */
  followInterval?: number
  /** Tiempo máximo de espera de una posición, y de afinarla sin seguir, en ms. @default 10000 */
  timeout?: number
  /**
   * Afinar con la máxima precisión (GPS), a costa de batería. La primera
   * posición siempre es la rápida del navegador, para volar enseguida; con
   * `highAccuracy` se afina después en segundo plano y, al seguir, se
   * vigila con esa precisión.
   * @default true
   */
  highAccuracy?: boolean
  /**
   * Popup al pasar el ratón por encima del punto de la ubicación o al tocarlo: `'coordinates'`
   * (en grados), `'address'` (del geocodificador), `'both'` o `'none'`. Con
   * dirección, también se anuncia por `aria-live` al llegar.
   * @default 'none'
   */
  popup?: PointPopupContent
  /**
   * Geocodificador para la dirección del popup. Sin él, el de
   * `provideGeocoder` o, si no hay, Nominatim.
   */
  geocoder?: Geocoder
  /**
   * `MapAdapter` del mapa. Solo hace falta si el botón está fuera de
   * `GBMap`; dentro, lo toma del mapa.
   */
  mapAdapter?: MapAdapter
  /**
   * Color del botón activo y del punto en el mapa. Tiene que ser un color
   * concreto (no `var()`), porque lo pinta el motor de mapas.
   * @default El color primario del tema (`--gb-color-primary`)
   */
  accentColor?: string
  /**
   * Color del icono del botón: cualquier color CSS, también `var()`. Encendido, toma `accentColor`,
   * para que se vea el estado.
   * @default El color del texto del overlay (`--gb-overlay-text`)
   */
  iconColor?: string
  /** Tamaño del botón: 32, 40 o 48 px de lado. @default 'md' */
  size?: MapButtonSize
  /** Esquina donde se ancla. @default 'bottom-right' */
  position?: LocateButtonPosition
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

/** Eventos de `GBMapLocateButton`. */
export interface LocateButtonEmits {
  /** Se obtuvo una posición: la primera, cada una más precisa al afinar y cada una nueva al seguir. */
  located: [position: LocatedPosition]
  /** No se pudo obtener la posición. */
  'locate-error': [error: { code: LocateErrorCode }]
  /** Empezó o terminó el seguimiento (al activar o apagar el botón). Úsalo con `v-model:following`. */
  'update:following': [value: boolean]
}
