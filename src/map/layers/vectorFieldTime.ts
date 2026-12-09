import type { LayerConfig, VectorFieldOptions } from '@/map/types/layers'
import type { AnimationFrame } from '@/map/utils/animationClock'
import type { FieldTimeline } from '@/map/utils/fieldTimeline'
import type { FieldPainter } from './fieldPainter'
import type { ResolvedLayerAnimation } from './style/resolve'

/**
 * Campos de vectores que cambian en el tiempo en los dos motores: el pintor
 * que mueve la línea de tiempo con el reloj del mapa y el
 * `RenderedLayer.update` que cambia de instante sin recargar la capa.
 */

/**
 * Cada cuánto, como mucho, se avisa al pintor de que el campo ha cambiado a
 * media transición (segundos). Las partículas leen el campo vivo en cada
 * paso; lo que rehacen los demás efectos (la densidad de las nubes, las
 * celdas de la lluvia, las crestas) es más caro y no hace falta en cada
 * fotograma.
 */
export const FIELD_REFRESH_SECONDS = 0.1

/** Opciones de {@link createTimedPainter}. */
export interface TimedPainterOptions {
  /** El pintor del efecto, que pinta el campo vivo de la línea. */
  painter: FieldPainter
  /** La línea de tiempo del campo. */
  timeline: FieldTimeline
  /** La transición de `style.time`, en milisegundos. */
  transition: () => number
  /** El control de animación de la capa. */
  animation: () => ResolvedLayerAnimation
}

/** Un pintor que además sabe cambiar de instante. */
export interface TimedPainter {
  /** El pintor que se da al motor: avanza la transición en cada fotograma. */
  painter: FieldPainter
  /**
   * Cambia el instante que se ve.
   *
   * @param index - El instante, dentro de `times`.
   * @param isAnimated - Si hay reloj que mueva la transición; si no, salta.
   */
  setCurrent: (index: number, isAnimated: boolean) => void
}

/**
 * Envuelve el pintor de un efecto para que el campo vaya de un instante a
 * otro con el reloj del mapa. Quieto (movimiento reducido, pausa,
 * exportación), una transición a medias acaba en el acto.
 *
 * @param options - El pintor, la línea de tiempo, la transición y el control de animación.
 * @returns El pintor para el motor y cómo cambiar de instante.
 */
export function createTimedPainter(options: TimedPainterOptions): TimedPainter {
  const { painter, timeline } = options
  let lastRefresh: number | null = null

  function frame(next: AnimationFrame): boolean {
    const isStill = next.isStill || options.animation().isPaused
    const hasChanged = isStill ? timeline.finish() : timeline.advance(next.time)
    if (hasChanged && shouldRefresh(next.time)) {
      painter.fieldChanged()
      lastRefresh = next.time
    }
    return painter.frame(next)
  }

  function shouldRefresh(time: number): boolean {
    return (
      !timeline.isMoving() || lastRefresh === null || time - lastRefresh >= FIELD_REFRESH_SECONDS
    )
  }

  function setCurrent(index: number, isAnimated: boolean): void {
    const seconds = options.transition() / 1000
    if (isAnimated && seconds > 0) return timeline.goTo(index, seconds)
    timeline.jump(index)
    painter.fieldChanged()
  }

  return {
    painter: { ...painter, frame },
    setCurrent,
  }
}

/** Lo que cambia un motor al actualizar una capa `'vectorfield'` en el sitio. */
export interface VectorFieldUpdateTarget {
  /** Cambia la opacidad de la capa. */
  setOpacity: (opacity: number) => void
  /** Cambia el instante (`TimedPainter.setCurrent`). */
  setCurrent: (index: number, isAnimated: boolean) => void
  /** Si las animaciones están quietas: entonces el instante salta. */
  isStill: () => boolean
  /** Repinta la versión quieta si nadie va a pedir otro fotograma. */
  refresh: () => void
}

/**
 * El `RenderedLayer.update` de una capa `'vectorfield'`, igual en los dos
 * motores: cambia de instante (`options.current`) y de opacidad sin
 * recargarla. Cualquier otro cambio, también en los datos o en el estilo, la
 * recarga.
 *
 * @param initial - La configuración con la que se cargó la capa.
 * @param target - Cómo cambia el motor la opacidad, el instante y el repintado.
 * @returns La función `update`: `false` si el cambio necesita recargar la capa.
 */
export function createVectorFieldUpdate(
  initial: LayerConfig,
  target: VectorFieldUpdateTarget,
): (next: LayerConfig) => boolean {
  let current = initial
  return (next) => {
    const options = next.options as VectorFieldOptions
    const index = options.current ?? 0
    // Un instante fuera de la lista se recarga, para que la carga avise del error.
    const count = options.times?.length ?? 1
    if (!canUpdateFieldInPlace(current, next) || !isIndex(index, count)) return false
    target.setOpacity(next.opacity ?? 1)
    target.setCurrent(index, !target.isStill())
    target.refresh()
    current = next
    return true
  }
}

/**
 * Si una capa `'vectorfield'` puede pasar de una configuración a otra sin
 * recargarse: solo cambian `options.current`, la opacidad o la visibilidad.
 * Los datos se comparan por identidad (pueden ser rejillas enormes).
 *
 * @param previous - La configuración de ahora.
 * @param next - La nueva.
 * @returns Si basta con `update`.
 */
export function canUpdateFieldInPlace(previous: LayerConfig, next: LayerConfig): boolean {
  const before = previous.options as VectorFieldOptions
  const after = next.options as VectorFieldOptions
  return before.data === after.data && sameTimes(before, after) && keyOf(previous) === keyOf(next)
}

function sameTimes(before: VectorFieldOptions, after: VectorFieldOptions): boolean {
  if (before.times === after.times) return true
  if (!before.times || !after.times || before.times.length !== after.times.length) return false
  return before.times.every((instant, index) => {
    const other = after.times?.[index]
    return other !== undefined && instant.time === other.time && instant.data === other.data
  })
}

function keyOf(layer: LayerConfig): string {
  const options = layer.options as VectorFieldOptions
  return JSON.stringify({
    ...layer,
    opacity: undefined,
    visible: undefined,
    capabilities: undefined,
    options: { ...options, data: undefined, times: undefined, current: undefined },
  })
}

function isIndex(index: number, count: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < count
}
