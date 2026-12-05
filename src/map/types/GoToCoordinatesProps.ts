import type { LatLng, MapAdapter, MapNavigation } from './map'
import type { TimeControlsTheme } from './TimelineProps'
import type { CoordinateOrder, CoordinateParseError } from '@/map/utils/coordinates'

/** Esquina del mapa donde se ancla el botón (el panel se abre hacia dentro del mapa). */
export type GoToCoordinatesPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/**
 * Props de `GBMapGoToCoordinates`.
 *
 * Botón que abre un panel compacto donde se escriben unas coordenadas: las
 * valida al vuelo, lleva el mapa hasta ellas y deja un marcador. Habla con
 * el mapa a través del `MapAdapter` que provee `GBMap` (o el de la prop
 * `mapAdapter`), así que funciona igual con Leaflet y con MapLibre.
 */
export interface GoToCoordinatesProps {
  /** Zoom al que ir. @default 15 */
  zoom?: number
  /**
   * Orden de los dos valores cuando el texto no lleva hemisferios (N/S/E/O):
   * `'lat-lng'` («40.4168, -3.7038») o `'lng-lat'` («-3.7038, 40.4168»).
   * Con hemisferios, el orden lo dicen ellos.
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

/** Eventos de `GBMapGoToCoordinates`. */
export interface GoToCoordinatesEmits {
  /** Se fue a unas coordenadas válidas (EPSG:4326). */
  'go-to': [event: { coordinates: LatLng }]
  /** Se intentó ir con un texto que no son coordenadas válidas. */
  invalid: [event: { text: string; error: CoordinateParseError }]
  /** El panel se abrió o se cerró. Úsalo con `v-model:open`. */
  'update:open': [value: boolean]
}
