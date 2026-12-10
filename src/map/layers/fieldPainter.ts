import type { AnimationFrame } from '@/map/utils/animationClock'
import type { ParticleView } from '@/map/utils/particles'

/**
 * Lo que pinta el efecto de una capa `'vectorfield'` (partículas o crestas)
 * en el canvas de la capa. Los dos motores solo dicen qué rectángulo de
 * Mercator cubre el canvas y le pasan los fotogramas del reloj del mapa.
 */
export interface FieldPainter {
  /** Cambia lo que cubre el canvas: lo redimensiona, lo borra y vuelve a preparar el efecto. */
  setView: (view: ParticleView) => void
  /**
   * Pinta un fotograma del reloj.
   *
   * @returns Si ha pintado algo nuevo (MapLibre solo sube el canvas entonces).
   */
  frame: (frame: AnimationFrame) => boolean
  /** Vuelve a leer el estilo (tema, cambios) y repinta en el siguiente fotograma. */
  restyle: () => void
  /**
   * Los valores del campo han cambiado en el sitio (un campo que cambia en el
   * tiempo): rehace lo que dependa de ellos sin volver a empezar el efecto
   * (las partículas y las gotas siguen donde estaban) y repinta en el
   * siguiente fotograma.
   */
  fieldChanged: () => void
}

/**
 * Píxeles del dispositivo por píxel CSS.
 *
 * @param ratio - El que se pida (en los tests); si no, el de la ventana.
 */
export function devicePixelRatio(ratio: number | undefined): number {
  return ratio ?? (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1)
}
