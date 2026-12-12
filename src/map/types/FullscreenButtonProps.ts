import type { MapButtonSize } from './mapButton'
import type { TimeControlsTheme } from './TimelineProps'

/** Esquina del mapa donde se ancla el botón. */
export type FullscreenButtonPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/**
 * Props de `GBMapFullscreenButton`.
 *
 * Botón que pone el mapa, con sus widgets, a pantalla completa y lo devuelve.
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapFullscreenButton @fullscreen-changed="onFullscreen" />
 * </GBMap>
 * ```
 */
export interface FullscreenButtonProps {
  /**
   * Qué se pone a pantalla completa: un elemento o un selector CSS. Úsalo
   * para incluir lo que rodea al mapa (un panel lateral, una cabecera).
   * @default El `GBMap` que contiene el botón
   */
  target?: HTMLElement | string
  /**
   * Si el navegador no deja poner un elemento a pantalla completa (Safari en
   * iPhone), ocupar toda la ventana con CSS. Con `false`, el botón no se
   * muestra en esos navegadores.
   * @default true
   */
  windowFallback?: boolean
  /**
   * Color del icono. Cualquier color CSS (`'#16a34a'`, `'var(--gb-color-primary)'`).
   * @default El color del texto del tema
   */
  iconColor?: string
  /** Tamaño del botón: 32, 40 o 48 px de lado. @default 'md' */
  size?: MapButtonSize
  /** Esquina donde se ancla. @default 'top-right' */
  position?: FullscreenButtonPosition
  /**
   * Distancia entre el botón y los bordes del mapa. Un `number` son
   * píxeles; un `string` se usa tal cual. @default 20
   */
  offset?: string | number
  /**
   * Tema visual. Si se omite, hereda el de `provideTheme` y, si no hay
   * ninguno, `'dark'`.
   */
  theme?: TimeControlsTheme
}

/** Eventos de `GBMapFullscreenButton`. */
export interface FullscreenButtonEmits {
  /**
   * El mapa entró o salió de pantalla completa, también si salió el
   * navegador (tecla Esc).
   */
  'fullscreen-changed': [isFullscreen: boolean]
  /** El navegador rechazó la pantalla completa (sin permiso, en un iframe sin `allowfullscreen`...). */
  'fullscreen-error': [error: unknown]
}
