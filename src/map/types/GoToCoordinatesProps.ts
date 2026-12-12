import type { LatLng, MapAdapter, MapNavigation } from './map'
import type { MapButtonSize } from './mapButton'
import type { TimeControlsTheme } from './TimelineProps'
import type { Geocoder } from './geocoding'
import type { PointPopupContent } from './pointPopup'
import type { CoordinateAxis, CoordinateAxisError, CoordinateOrder } from '@/map/utils/coordinates'

/** Esquina del mapa donde se ancla el botón (el panel se abre hacia dentro del mapa). */
export type GoToCoordinatesPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/**
 * Props de `GBMapGoToCoordinates`.
 *
 * Botón que abre un panel compacto con un campo para la latitud y otro para
 * la longitud: los valida al vuelo, lleva el mapa hasta ellas y deja un marcador. Habla con
 * el mapa a través del `MapAdapter` que provee `GBMap` (o el de la prop
 * `mapAdapter`), así que funciona igual con Leaflet y con MapLibre.
 */
export interface GoToCoordinatesProps {
  /** Zoom al que ir. @default 15 */
  zoom?: number
  /**
   * Qué campo va primero: la latitud (`'lat-lng'`) o la longitud (`'lng-lat'`).
   * @default 'lat-lng'
   */
  order?: CoordinateOrder
  /** Animar el viaje (`'flyTo'`) o saltar sin animación (`'goTo'`). @default 'flyTo' */
  navigation?: MapNavigation
  /**
   * Duración del vuelo con `navigation: 'flyTo'`, en ms. Sin ella, los
   * motores tardan 4-5 s en bajar de un zoom regional al de calle.
   * @default 1500
   */
  flyDuration?: number
  /** Dejar un marcador en el punto. Se quita desde el panel o con `clear()`. @default true */
  showMarker?: boolean
  /**
   * Si el panel está abierto. Úsalo con `v-model:open`; sin `v-model`, el
   * botón lleva su propio estado.
   * @default false
   */
  open?: boolean
  /**
   * Popup al pasar el ratón por encima del marcador o al tocarlo: `'coordinates'`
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
   * Color del marcador y del botón cuando hay marcador. Tiene que ser un
   * color concreto (no `var()`), porque lo pinta el motor de mapas.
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
  /** Esquina donde se ancla. @default 'top-right' */
  position?: GoToCoordinatesPosition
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

/** Datos del evento `invalid` de `GBMapGoToCoordinates`. */
export interface GoToCoordinatesInvalidEvent {
  /** Lo escrito en el campo de la latitud. */
  latitude: string
  /** Lo escrito en el campo de la longitud. */
  longitude: string
  /** Por qué no vale cada campo; solo están los que fallan. */
  errors: Partial<Record<CoordinateAxis, CoordinateAxisError>>
}

/** Eventos de `GBMapGoToCoordinates`. */
export interface GoToCoordinatesEmits {
  /** Se fue a unas coordenadas válidas (EPSG:4326). */
  'go-to': [event: { coordinates: LatLng }]
  /** Se intentó ir con algún campo vacío o que no es una coordenada válida. */
  invalid: [event: GoToCoordinatesInvalidEvent]
  /** El panel se abrió o se cerró. Úsalo con `v-model:open`. */
  'update:open': [value: boolean]
}
