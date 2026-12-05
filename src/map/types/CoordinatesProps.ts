import type { CoordinateFormat } from '@/map/utils/coordinates'
import type { LatLng, MapAdapter } from './map'
import type { TimeControlsTheme } from './TimelineProps'

/** Esquina del mapa donde se ancla el indicador. */
export type CoordinatesPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/**
 * Props de `GBMapCoordinates`.
 *
 * Indicador con las coordenadas del cursor en vivo (o del centro del mapa,
 * si el cursor no está encima) y el zoom. Un clic en el mapa las fija para
 * copiarlas.
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapCoordinates v-model:pinned="pinned" format="decimal" />
 * </GBMap>
 * ```
 */
export interface CoordinatesProps {
  /**
   * Cómo se escriben: grados, minutos y segundos (`'dms'`), grados decimales
   * con hemisferio (`'decimal'`) o decimales con signo (`'signed'`).
   * @default 'dms'
   */
  format?: CoordinateFormat
  /** Enseñar el nivel de zoom. @default true */
  showZoom?: boolean
  /** Fijar las coordenadas con un clic en el mapa. @default true */
  pinOnClick?: boolean
  /**
   * Coordenadas fijadas, o `null` si se siguen en vivo. Úsalo con
   * `v-model:pinned`; sin `v-model`, el indicador lleva su propio estado.
   * @default null
   */
  pinned?: LatLng | null
  /** Dejar un marcador en las coordenadas fijadas. @default true */
  showMarker?: boolean
  /**
   * `MapAdapter` del mapa. Solo hace falta si el indicador está fuera de
   * `GBMap`; dentro, lo toma del mapa.
   */
  mapAdapter?: MapAdapter
  /**
   * Color de los iconos. Cualquier color CSS (`'#16a34a'`, `'var(--gb-color-primary)'`).
   * @default El color del texto del tema
   */
  iconColor?: string
  /**
   * Color del marcador. Tiene que ser un color concreto (no `var()`), porque
   * lo pinta el motor de mapas.
   * @default El color primario del tema (`--gb-color-primary`)
   */
  accentColor?: string
  /** Esquina donde se ancla. @default 'bottom-left' */
  position?: CoordinatesPosition
  /**
   * Distancia entre el indicador y los bordes del mapa. Un `number` son
   * píxeles; un `string` se usa tal cual. @default 20
   */
  offset?: string | number
  /**
   * Tema visual. Si se omite, hereda el de `provideTheme` y, si no hay
   * ninguno, `'dark'`.
   */
  theme?: TimeControlsTheme
}

/** Eventos de `GBMapCoordinates`. */
export interface CoordinatesEmits {
  /** Se fijaron unas coordenadas (clic en el mapa) o se soltaron (`null`). Úsalo con `v-model:pinned`. */
  'update:pinned': [value: LatLng | null]
}
