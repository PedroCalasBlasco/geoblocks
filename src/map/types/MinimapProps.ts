import type { MapAdapter, MapBaseLayer } from './map'
import type { MapButtonSize } from './mapButton'
import type { TimeControlsTheme } from './TimelineProps'

/** Esquina del mapa donde se ancla el minimapa. */
export type MinimapPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/**
 * Props de `GBMapMinimap`.
 *
 * Mapa de situación pequeño, con el recuadro de la vista del mapa.
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapMinimap v-model:collapsed="isMinimapCollapsed" :zoom-offset="4" />
 * </GBMap>
 * ```
 */
export interface MinimapProps {
  /** Niveles de zoom por debajo del mapa principal. @default 5 */
  zoomOffset?: number
  /** Zoom mínimo del minimapa. @default 0 */
  minZoom?: number
  /** Zoom máximo del minimapa. @default 18 */
  maxZoom?: number
  /**
   * Capa base propia del minimapa (teselas o, en MapLibre, un estilo), p. ej.
   * un mapa más sencillo que el principal.
   * @default La capa base activa del mapa
   */
  basemap?: MapBaseLayer
  /** Ancho del minimapa, en píxeles. @default 200 */
  width?: number
  /** Alto del minimapa, en píxeles. @default 150 */
  height?: number
  /** Si está plegado (solo se ve su botón). Úsalo con `v-model:collapsed`. @default false */
  collapsed?: boolean
  /** Si tiene botón para plegarlo y desplegarlo. @default true */
  collapsible?: boolean
  /**
   * Color del recuadro de la vista. Color concreto (no `var()`): lo pinta el
   * motor de mapas.
   * @default El color primario del tema
   */
  accentColor?: string
  /**
   * `MapAdapter` del mapa. Solo hace falta si el minimapa está fuera de
   * `GBMap`; dentro, lo toma del mapa.
   */
  mapAdapter?: MapAdapter
  /**
   * Color del icono del botón. Cualquier color CSS (`'#16a34a'`, `'var(--gb-color-primary)'`).
   * @default El color del texto del tema
   */
  iconColor?: string
  /** Tamaño del botón de plegar (el del mapa, con `width` y `height`): 32, 40 o 48 px de lado. @default 'md' */
  size?: MapButtonSize
  /** Esquina donde se ancla. @default 'bottom-right' */
  position?: MinimapPosition
  /**
   * Distancia entre el minimapa y los bordes del mapa. Un `number` son
   * píxeles; un `string` se usa tal cual. @default 20
   */
  offset?: string | number
  /**
   * Tema visual del marco y del botón. Si se omite, hereda el de
   * `provideTheme` y, si no hay ninguno, `'dark'`.
   */
  theme?: TimeControlsTheme
}

/** Eventos de `GBMapMinimap`. */
export interface MinimapEmits {
  /** Se plegó (`true`) o se desplegó (`false`) con su botón. Úsalo con `v-model:collapsed`. */
  'update:collapsed': [value: boolean]
}
