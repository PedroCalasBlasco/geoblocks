import { defined } from '@/core/utils/defined'
import type { VectorField } from './vectorField'
import { SPEED_BAND } from './vectorFieldBands'

/**
 * Campos de vectores que cambian en el tiempo: varios instantes con la misma
 * rejilla y un campo «vivo» que es el que se pinta. Cambiar de instante
 * interpola el campo vivo celda a celda (`u`, `v` y las bandas), en el sitio:
 * los pintores siguen con el mismo objeto y ven los valores nuevos. Todo es
 * independiente del motor de mapas y del reloj (el tiempo llega de fuera).
 */

/** Los instantes de un campo y el que se pinta. */
export interface FieldTimeline {
  /**
   * El campo que se pinta: sus `u`, `v` y bandas cambian en el sitio. Sus
   * rangos y su velocidad máxima son los de todos los instantes, para que los
   * colores no cambien de significado al avanzar.
   */
  field: VectorField
  /** Cuántos instantes hay. */
  count: number
  /** El instante al que va (o en el que está) el campo. */
  current: () => number
  /** Si está a media transición. */
  isMoving: () => boolean
  /** Pone el campo en un instante, sin transición. */
  jump: (index: number) => void
  /**
   * Empieza a ir hacia un instante desde el campo de ahora (también a media
   * transición: sigue desde donde esté). El tiempo empieza a contar en el
   * siguiente {@link FieldTimeline.advance}.
   *
   * @param index - El instante.
   * @param seconds - Duración de la transición; 0 o menos, salta.
   */
  goTo: (index: number, seconds: number) => void
  /**
   * Avanza la transición al instante `time` del reloj.
   *
   * @param time - Segundos del reloj.
   * @returns Si los valores del campo han cambiado.
   */
  advance: (time: number) => boolean
  /** Acaba la transición en el acto. @returns Si los valores del campo han cambiado. */
  finish: () => boolean
}

/** Los valores de una rejilla que cambian de un instante a otro. */
interface FieldValues {
  u: Float32Array
  v: Float32Array
  bands: Record<string, Float32Array>
}

/** Una transición en curso. */
interface Transition {
  from: FieldValues
  to: number
  seconds: number
  startedAt: number | null
}

/**
 * Comprueba que los instantes se pueden interpolar: la misma rejilla y las
 * mismas bandas.
 *
 * @param instants - Los campos de cada instante, ya leídos.
 * @param labels - Cómo se llama cada instante en los errores (su `time`).
 * @throws Si no hay instantes, o si alguno tiene otra rejilla u otras bandas.
 */
export function assertSameGrid(instants: VectorField[], labels: string[]): void {
  const first = instants[0]
  if (!first) throw new Error('Un campo en el tiempo (`times`) necesita al menos un instante.')
  const bands = Object.keys(first.bands).sort().join(', ')
  instants.forEach((instant, index) => {
    const label = labels[index] ?? String(index)
    if (!sameGeometry(first, instant)) {
      throw new Error(
        `El instante ${label} tiene otra rejilla (extensión o tamaño) que el primero: ` +
          'todos los instantes de `times` tienen que tener la misma.',
      )
    }
    const own = Object.keys(instant.bands).sort().join(', ')
    if (own !== bands) {
      throw new Error(
        `El instante ${label} tiene las bandas [${own}] y el primero [${bands}]: ` +
          'todos los instantes de `times` tienen que tener las mismas.',
      )
    }
  })
}

/**
 * Crea la línea de tiempo de un campo.
 *
 * @param instants - Los campos de cada instante, con la misma rejilla (ver {@link assertSameGrid}).
 * @param current - El instante que se ve al empezar.
 * @returns El campo vivo y cómo moverlo de un instante a otro.
 */
export function createFieldTimeline(instants: VectorField[], current: number): FieldTimeline {
  const first = instants[current] ?? instants[0]
  if (!first) throw new Error('Un campo en el tiempo (`times`) necesita al menos un instante.')
  const maxSpeed = Math.max(...instants.map((instant) => instant.maxSpeed))
  const field: VectorField = {
    ...first,
    u: Float32Array.from(first.u),
    v: Float32Array.from(first.v),
    bands: copyBands(first.bands),
    maxSpeed,
    ranges: { ...mergedRanges(instants), [SPEED_BAND]: [0, maxSpeed] },
  }
  let target = clampIndex(current, instants.length)
  let transition: Transition | null = null

  function jump(index: number): void {
    target = clampIndex(index, instants.length)
    transition = null
    write(valuesOf(target), valuesOf(target), 1)
  }

  function goTo(index: number, seconds: number): void {
    const next = clampIndex(index, instants.length)
    if (seconds <= 0) return jump(next)
    if (next === target && !transition) return
    transition = { from: snapshot(), to: next, seconds, startedAt: null }
    target = next
  }

  function advance(time: number): boolean {
    if (!transition) return false
    transition.startedAt ??= time
    const progress = Math.min(1, Math.max(0, (time - transition.startedAt) / transition.seconds))
    write(transition.from, valuesOf(transition.to), progress)
    if (progress >= 1) transition = null
    return true
  }

  function finish(): boolean {
    if (!transition) return false
    jump(transition.to)
    return true
  }

  function valuesOf(index: number): FieldValues {
    const instant = defined(instants[index], 'el instante de la línea de tiempo')
    return { u: instant.u, v: instant.v, bands: instant.bands }
  }

  function snapshot(): FieldValues {
    return {
      u: Float32Array.from(field.u),
      v: Float32Array.from(field.v),
      bands: copyBands(field.bands),
    }
  }

  function write(from: FieldValues, to: FieldValues, progress: number): void {
    blendInto(field.u, from.u, to.u, progress)
    blendInto(field.v, from.v, to.v, progress)
    for (const [name, values] of Object.entries(field.bands)) {
      const start = from.bands[name]
      const end = to.bands[name]
      if (start && end) blendInto(values, start, end, progress)
    }
  }

  return {
    field,
    count: instants.length,
    current: () => target,
    isMoving: () => transition !== null,
    jump,
    goTo,
    advance,
    finish,
  }
}

/**
 * Escribe en `out` la mezcla lineal de dos rejillas. Una celda sin dato al
 * principio toma el valor del final (aparece entera); una sin dato al final
 * queda sin dato desde el principio de la transición.
 *
 * @param out - Dónde se escribe.
 * @param from - Los valores al principio.
 * @param to - Los valores al final.
 * @param progress - De 0 (`from`) a 1 (`to`).
 */
export function blendInto(
  out: Float32Array,
  from: Float32Array,
  to: Float32Array,
  progress: number,
): void {
  for (let index = 0; index < out.length; index++) {
    const start = from[index] ?? Number.NaN
    const end = to[index] ?? Number.NaN
    out[index] = Number.isNaN(start) ? end : start + (end - start) * progress
  }
}

function sameGeometry(a: VectorField, b: VectorField): boolean {
  return (
    a.west === b.west &&
    a.south === b.south &&
    a.east === b.east &&
    a.north === b.north &&
    a.width === b.width &&
    a.height === b.height
  )
}

/** El `[mín, máx]` de cada banda en todos los instantes. */
function mergedRanges(instants: VectorField[]): Record<string, [number, number]> {
  const ranges: Record<string, [number, number]> = {}
  for (const instant of instants) {
    for (const [name, [min, max]] of Object.entries(instant.ranges)) {
      const known = ranges[name]
      ranges[name] = known ? [Math.min(known[0], min), Math.max(known[1], max)] : [min, max]
    }
  }
  return ranges
}

function copyBands(bands: Record<string, Float32Array>): Record<string, Float32Array> {
  return Object.fromEntries(
    Object.entries(bands).map(([name, values]) => [name, Float32Array.from(values)]),
  )
}

function clampIndex(index: number, count: number): number {
  return Math.min(Math.max(0, Math.round(index)), Math.max(0, count - 1))
}
