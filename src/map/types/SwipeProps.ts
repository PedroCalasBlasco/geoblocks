import type { MapAdapter } from './map'
import type { TimeControlsTheme } from './TimelineProps'

/**
 * Hacia dónde corre la barra:
 * - `'vertical'`: barra vertical, que se mueve a izquierda y derecha.
 * - `'horizontal'`: barra horizontal, que se mueve arriba y abajo.
 */
export type SwipeOrientation = 'vertical' | 'horizontal'

/**
 * Props de `GBMapSwipe`.
 *
 * Cortinilla para comparar capas del mapa (p. ej. antes y después de una
 * crecida): una barra que se arrastra y deja ver unas capas a un lado y
 * otras al otro.
 *
 * @example
 * ```vue
 * <GBMap :layers="layers">
 *   <GBMapSwipe
 *     v-model="position"
 *     :left-layers="['orto-2023']"
 *     :right-layers="['orto-crecida', 'inundacion']"
 *     left-label="Antes"
 *     right-label="Después"
 *   />
 * </GBMap>
 * ```
 */
export interface SwipeProps {
  /**
   * Posición de la barra, de 0 (a la izquierda, o arriba) a 1. Úsalo con
   * `v-model`; sin `v-model`, el widget lleva su propio estado.
   * @default 0.5
   */
  modelValue?: number
  /**
   * Ids de las capas (`LayerConfig.id`) que se ven a la izquierda de la barra
   * (arriba, en horizontal). Las capas que no están en ninguna lista, como el
   * mapa base, se ven enteras.
   * @default []
   */
  leftLayers?: string[]
  /**
   * Ids de las capas que se ven a la derecha de la barra (abajo, en horizontal).
   * @default []
   */
  rightLayers?: string[]
  /** Hacia dónde corre la barra. @default 'vertical' */
  orientation?: SwipeOrientation
  /** Etiqueta del lado izquierdo (o de arriba), p. ej. «Antes». Sin ella, no se muestra. */
  leftLabel?: string
  /** Etiqueta del lado derecho (o de abajo), p. ej. «Después». Sin ella, no se muestra. */
  rightLabel?: string
  /**
   * `MapAdapter` del mapa. Solo hace falta si la cortinilla está fuera de
   * `GBMap`; dentro, lo toma del mapa.
   */
  mapAdapter?: MapAdapter
  /**
   * Color del icono del asa. Cualquier color CSS (`'#16a34a'`, `'var(--gb-color-primary)'`).
   * @default El color del texto del tema
   */
  iconColor?: string
  /**
   * Tema visual. Si se omite, hereda el de `provideTheme` y, si no hay
   * ninguno, `'dark'`.
   */
  theme?: TimeControlsTheme
}

/** Eventos de `GBMapSwipe`. */
export interface SwipeEmits {
  /** La barra se movió (arrastrándola o con el teclado). Úsalo con `v-model`. */
  'update:modelValue': [value: number]
}
