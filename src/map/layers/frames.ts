import type { FramesOptions, LayerConfig, WMSOptions } from '@/map/types/layers'
import type { AnimationClock } from '@/map/utils/animationClock'
import { assignFrameSlots, frameSlotCount, frameWindow } from '@/map/utils/frameSlots'

/**
 * Lo común a los dos motores de una capa `'frames'` (radar, satélite): leer y
 * comprobar los fotogramas, decidir qué hueco carga cada uno y qué hueco se
 * ve (`createFrameController`), y saber si un cambio de la capa se puede
 * aplicar sin recargarla (`canUpdateFramesInPlace`). Cada motor solo pone un
 * fotograma en un hueco y cambia su opacidad.
 */

/** Un fotograma leído y comprobado. */
export type ResolvedFrame =
  | { kind: 'tiles'; time: string; url: string }
  | { kind: 'image'; time: string; url: string; bbox: [number, number, number, number] }
  | { kind: 'wms'; time: string; wms: Omit<WMSOptions, 'time'> }

/** Lo que hace cada motor con los huecos de la capa. */
export interface FrameSlotRenderer {
  /** Carga un fotograma en un hueco, sin cambiar su opacidad. */
  load: (slot: number, frame: ResolvedFrame) => void
  /**
   * Cambia la opacidad de un hueco (de 0 a 1, antes de la opacidad de la
   * capa), con un fundido de `fade` milisegundos (0, inmediato).
   */
  setOpacity: (slot: number, opacity: number, fade: number) => void
}

/** Qué fotograma se ve y cuáles se tienen cargados. */
export interface FrameController {
  /** Número de huecos (capas del motor) de la capa. */
  slotCount: number
  /** Enseña un fotograma, con un fundido desde el anterior. */
  show: (current: number, fade: number) => void
  /** El hueco que se ve ahora, o `null` antes del primer `show`. */
  visibleSlot: () => number | null
}

/**
 * Lee los fotogramas de una capa.
 *
 * @param options - Las opciones de la capa.
 * @returns Los fotogramas comprobados, en orden.
 * @throws Si no hay fotogramas, si son de tipos distintos, si un WMS no tiene
 *   `options.wms` o si la extensión de una imagen no es válida.
 */
export function parseFrames(options: FramesOptions): ResolvedFrame[] {
  const frames = options.frames ?? []
  if (frames.length === 0) throw new Error('La capa de fotogramas no tiene ningún fotograma.')
  const resolved = frames.map((frame): ResolvedFrame => {
    if ('image' in frame) {
      const [west, south, east, north] = frame.bbox
      if (!(west < east && south < north)) {
        throw new Error(
          `La extensión del fotograma ${frame.time} no es válida: [oeste, sur, este, norte].`,
        )
      }
      return { kind: 'image', time: frame.time, url: frame.image, bbox: frame.bbox }
    }
    if ('url' in frame) return { kind: 'tiles', time: frame.time, url: frame.url }
    if (!options.wms) {
      throw new Error(
        `El fotograma ${frame.time} no tiene url ni imagen, y la capa no tiene \`wms\`.`,
      )
    }
    return { kind: 'wms', time: frame.time, wms: options.wms }
  })
  const kind = resolved[0]?.kind
  if (resolved.some((frame) => frame.kind !== kind)) {
    throw new Error('Todos los fotogramas de una capa tienen que ser del mismo tipo.')
  }
  return resolved
}

/**
 * Comprueba el fotograma que se ve.
 *
 * @param current - `options.current`.
 * @param count - Fotogramas de la capa.
 * @throws Si no es un índice de la lista.
 */
export function checkCurrentFrame(current: number, count: number): number {
  if (!isFrameIndex(current, count)) {
    throw new Error(
      `El fotograma actual (\`current\`) tiene que ir de 0 a ${count - 1}, y es ${current}.`,
    )
  }
  return current
}

/**
 * Crea el controlador de los huecos de una capa.
 *
 * @param frames - Los fotogramas, para pasárselos al motor.
 * @param preload - Fotogramas cargados a cada lado del que se ve.
 * @param renderer - Cómo pone el motor un fotograma en un hueco y cambia su opacidad.
 * @returns Cómo enseñar un fotograma.
 */
export function createFrameController(
  frames: readonly ResolvedFrame[],
  preload: number,
  renderer: FrameSlotRenderer,
): FrameController {
  const slotCount = frameSlotCount(frames.length, preload)
  let assigned: (number | null)[] = Array.from({ length: slotCount }, () => null)
  let visible: number | null = null

  function show(current: number, fade: number): void {
    const next = assignFrameSlots(assigned, frameWindow(current, frames.length, preload))
    next.forEach((frame, slot) => {
      if (frame === null || frame === assigned[slot]) return
      // Un hueco que se veía y pasa a otro fotograma (un salto lejos) se apaga antes.
      if (slot === visible) renderer.setOpacity(slot, 0, 0)
      const resolved = frames[frame]
      if (resolved) renderer.load(slot, resolved)
    })
    const previous = visible
    const wasReloaded = previous !== null && next[previous] !== assigned[previous]
    assigned = next
    visible = next.indexOf(current)
    // Tras un salto, el fotograma nuevo puede caer en el hueco que se veía: hay que volver a encenderlo.
    if (visible === previous && !wasReloaded) return
    renderer.setOpacity(visible, 1, previous === null ? 0 : fade)
    if (previous !== null && previous !== visible && !wasReloaded) {
      renderer.setOpacity(previous, 0, fade)
    }
  }

  return { slotCount, show, visibleSlot: () => visible }
}

/**
 * Si un cambio de la capa se puede aplicar sin recargarla: solo cambian el
 * fotograma que se ve (`options.current`), la opacidad o la visibilidad.
 *
 * @param previous - La configuración con la que se cargó o se actualizó la capa.
 * @param next - La configuración nueva.
 */
export function canUpdateFramesInPlace(previous: LayerConfig, next: LayerConfig): boolean {
  return framesKey(previous) === framesKey(next)
}

/** Lo que cambia un motor al actualizar una capa `'frames'` en el sitio. */
export interface FramesUpdateTarget {
  /** Cambia la opacidad de la capa. */
  setOpacity: (opacity: number) => void
  /** Enseña otro fotograma (`FrameController.show`). */
  show: (current: number, fade: number) => void
}

/**
 * El `RenderedLayer.update` de una capa `'frames'`, igual en los dos motores:
 * aplica otro fotograma y la opacidad sin recargarla. El fundido es
 * inmediato si las animaciones están quietas (movimiento reducido,
 * `animations="off"`, exportación) o no hay reloj.
 *
 * @param initial - La configuración con la que se cargó la capa.
 * @param count - Fotogramas de la capa.
 * @param fade - El fundido de `style.frames`, en milisegundos.
 * @param clock - El reloj del mapa.
 * @param target - Cómo cambia el motor la opacidad y el fotograma.
 * @returns La función `update`: `false` si el cambio necesita recargar la capa.
 */
export function createFramesUpdate(
  initial: LayerConfig,
  count: number,
  fade: number,
  clock: AnimationClock | undefined,
  target: FramesUpdateTarget,
): (next: LayerConfig) => boolean {
  let current = initial
  return (next) => {
    const nextCurrent = (next.options as FramesOptions).current
    // Un índice fuera de la lista se recarga, para que la carga avise del error.
    if (!canUpdateFramesInPlace(current, next) || !isFrameIndex(nextCurrent, count)) return false
    target.setOpacity(next.opacity ?? 1)
    target.show(nextCurrent, !clock || clock.isStill() ? 0 : fade)
    current = next
    return true
  }
}

function isFrameIndex(current: number, count: number): boolean {
  return Number.isInteger(current) && current >= 0 && current < count
}

function framesKey(layer: LayerConfig): string {
  const options = layer.options as FramesOptions
  return JSON.stringify({
    ...layer,
    opacity: undefined,
    visible: undefined,
    capabilities: undefined,
    options: { ...options, current: undefined },
  })
}
