import type { MapAdapter, MapNavigation, MapTarget } from './map'
import type { MapButtonSize } from './mapButton'
import type { TimeControlsTheme } from './TimelineProps'

/** Esquina del mapa donde se ancla el grupo de botones. */
export type ZoomControlsPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/**
 * Cuándo se ve la brújula: `'auto'` solo si el mapa puede girar (MapLibre),
 * `'always'` siempre (en Leaflet, que no gira, apunta siempre al norte) y
 * `'never'` nunca.
 */
export type ZoomControlsCompass = 'auto' | 'always' | 'never'

/**
 * Props de `GBMapZoomControls`.
 *
 * Botones de acercar, alejar, vista inicial y brújula con el estilo de la
 * librería, para sustituir los nativos de Leaflet y MapLibre (desactívalos
 * con `:zoom-control="false"` en `GBMap`).
 *
 * @example
 * ```vue
 * <GBMap :zoom-control="false">
 *   <GBMapZoomControls :home-view="{ center: { lat: 40.4, lng: -3.7 }, zoom: 6 }" />
 * </GBMap>
 * ```
 */
export interface ZoomControlsProps {
  /** Botones de acercar y alejar. @default true */
  showZoom?: boolean
  /** Botón de vista inicial. @default true */
  showHome?: boolean
  /** Cuándo se ve la brújula, que devuelve el mapa al norte. @default 'auto' */
  compass?: ZoomControlsCompass
  /**
   * Vista a la que lleva «Vista inicial»: un punto con zoom o una extensión.
   * Por defecto, la que tenía el mapa al montarse el widget.
   */
  homeView?: MapTarget
  /** Cuánto acerca o aleja cada pulsación, en niveles de zoom. @default 1 */
  zoomStep?: number
  /** Botones en columna o en fila. @default 'vertical' */
  orientation?: 'vertical' | 'horizontal'
  /** Moverse animando (`'flyTo'`) o saltando (`'goTo'`). @default 'flyTo' */
  navigation?: MapNavigation
  /** Duración del vuelo a la vista inicial con `navigation: 'flyTo'`, en ms. @default 1000 */
  flyDuration?: number
  /**
   * `MapAdapter` del mapa. Solo hace falta si los botones están fuera de
   * `GBMap`; dentro, lo toman del mapa.
   */
  mapAdapter?: MapAdapter
  /**
   * Color de los iconos: cualquier color CSS, también `var()`.
   * @default El color del texto del overlay (`--gb-overlay-text`)
   */
  iconColor?: string
  /** Tamaño de los botones: 32, 40 o 48 px de lado. @default 'md' */
  size?: MapButtonSize
  /** Esquina donde se ancla. @default 'top-left' */
  position?: ZoomControlsPosition
  /**
   * Distancia entre los botones y los bordes del mapa. Un `number` son
   * píxeles; un `string` se usa tal cual. @default 20
   */
  offset?: string | number
  /**
   * Tema visual. Si se omite, hereda el de `provideTheme` y, si no hay
   * ninguno, `'dark'`.
   */
  theme?: TimeControlsTheme
}

/** Eventos de `GBMapZoomControls`. */
export interface ZoomControlsEmits {
  /** Se pulsó acercar; `zoom` es el nivel al que se va. */
  'zoom-in': [event: { zoom: number }]
  /** Se pulsó alejar; `zoom` es el nivel al que se va. */
  'zoom-out': [event: { zoom: number }]
  /** Se pulsó «Vista inicial»; `target` es la vista a la que se va. */
  home: [event: { target: MapTarget }]
  /** Se pulsó la brújula: el mapa vuelve al norte. */
  'north-reset': []
}
