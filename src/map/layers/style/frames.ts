import type { FramesStyle } from '@/map/types/style'

/**
 * Resolución de `LayerStyle.frames` (capa `'frames'`): valores por defecto y
 * comprobaciones, comunes a los dos motores.
 */

/** Valores por defecto del paso entre fotogramas. */
export const FRAMES_DEFAULTS = { fade: 300, preload: 2 } as const

/** El paso entre fotogramas de una capa, con todo resuelto. */
export interface ResolvedFramesStyle {
  /** Duración del fundido, en milisegundos. */
  fade: number
  /** Fotogramas cargados a cada lado del que se ve. */
  preload: number
}

/**
 * Resuelve el paso entre fotogramas de una capa.
 *
 * @param frames - `LayerStyle.frames`.
 * @returns El fundido y la precarga, con sus valores por defecto.
 * @throws Si el fundido es negativo o la precarga no es un entero no negativo.
 */
export function resolveFramesStyle(frames: FramesStyle | undefined): ResolvedFramesStyle {
  const fade = frames?.fade ?? FRAMES_DEFAULTS.fade
  if (!(fade >= 0) || !Number.isFinite(fade)) {
    throw new Error('El fundido de los fotogramas (`frames.fade`) no puede ser negativo.')
  }
  const preload = frames?.preload ?? FRAMES_DEFAULTS.preload
  if (!Number.isInteger(preload) || preload < 0) {
    throw new Error('La precarga de los fotogramas (`frames.preload`) tiene que ser un entero ≥ 0.')
  }
  return { fade, preload }
}
