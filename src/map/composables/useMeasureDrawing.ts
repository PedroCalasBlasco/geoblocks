import { computed, readonly, ref, shallowRef, watch, type ComputedRef, type Ref } from 'vue'
import type { LatLng } from '@/map/types/map'
import type { MeasureResult, MeasureTool } from '@/map/types/MeasureProps'
import { MIN_POINTS, TWO_POINT_TOOLS, measureShape } from '@/map/utils/measure'

/** Opciones de {@link useMeasureDrawing}. */
export interface MeasureDrawingOptions {
  /** Herramienta activa, o `null`. Al cambiar, se descarta la figura a medias. */
  tool: () => MeasureTool | null
  /** Conservar las medidas anteriores al empezar otra. */
  multiple: () => boolean
  /**
   * Si dos puntos son «el mismo» (p. ej. a menos de unos píxeles). Un punto
   * igual al anterior se ignora: así el segundo clic de un doble clic no
   * añade un vértice repetido. Por defecto, solo si coinciden exactamente.
   */
  isNear?: (a: LatLng, b: LatLng) => boolean
  /** La medida en curso cambió (o pasó a no haber ninguna, con `null`). */
  onChange(result: MeasureResult | null): void
  /** Se terminó una medida. */
  onComplete(result: MeasureResult): void
}

/** Lo que devuelve {@link useMeasureDrawing}. */
export interface MeasureDrawing {
  /** Vértices ya puestos de la figura en curso. */
  vertices: Readonly<Ref<readonly LatLng[]>>
  /** Dónde está el cursor, o `null` fuera del mapa. */
  cursor: Readonly<Ref<LatLng | null>>
  /** Medidas terminadas. */
  completed: Readonly<Ref<readonly MeasureResult[]>>
  /** La medida en curso, hasta el cursor; `null` si aún faltan puntos. */
  current: ComputedRef<MeasureResult | null>
  /** Si hay una figura a medias. */
  isDrawing: ComputedRef<boolean>
  /** Si la figura en curso se puede terminar ya (tiene los vértices mínimos). */
  canFinish: ComputedRef<boolean>
  /** Añade un vértice (en el rectángulo y el círculo, el segundo termina la figura). */
  addPoint(point: LatLng): void
  /** Mueve el cursor (o lo quita con `null`). */
  moveCursor(point: LatLng | null): void
  /** Termina la figura en curso. Devuelve si se pudo. */
  finish(): boolean
  /** Quita el último vértice. */
  undo(): void
  /** Descarta la figura en curso. Devuelve si había alguna. */
  cancel(): boolean
  /** Borra la figura en curso y todas las medidas. */
  clearAll(): void
}

/**
 * Estado del dibujo de medidas, sin mapa ni interfaz: vértices, cursor,
 * medidas terminadas y la medida en vivo. La línea y el polígono se terminan
 * con {@link MeasureDrawing.finish}; el rectángulo y el círculo, al poner el
 * segundo punto.
 *
 * @param options - Herramienta, si se conservan las medidas y a quién avisar.
 * @returns El estado y las acciones del dibujo.
 */
export function useMeasureDrawing(options: MeasureDrawingOptions): MeasureDrawing {
  const isNear = options.isNear ?? ((a, b) => a.lat === b.lat && a.lng === b.lng)
  const vertices = ref<LatLng[]>([])
  const cursor = shallowRef<LatLng | null>(null)
  const completed = shallowRef<MeasureResult[]>([])

  const current = computed(() => {
    const tool = options.tool()
    if (!tool || !vertices.value.length) return null
    return measureShape(tool, cursor.value ? [...vertices.value, cursor.value] : vertices.value)
  })
  const isDrawing = computed(() => vertices.value.length > 0)
  const canFinish = computed(() => {
    const tool = options.tool()
    return !!tool && vertices.value.length >= MIN_POINTS[tool]
  })

  watch(current, (result) => options.onChange(result))
  watch(options.tool, () => cancel())

  function addPoint(point: LatLng): void {
    const tool = options.tool()
    if (!tool) return
    const last = vertices.value.at(-1)
    if (last && isNear(last, point)) return
    if (!vertices.value.length && !options.multiple()) completed.value = []
    vertices.value = [...vertices.value, point]
    if (TWO_POINT_TOOLS.has(tool) && vertices.value.length === MIN_POINTS[tool]) finish()
  }

  function moveCursor(point: LatLng | null): void {
    cursor.value = point
  }

  function finish(): boolean {
    const tool = options.tool()
    if (!tool || !canFinish.value) return false
    const result = measureShape(tool, vertices.value)
    if (!result) return false
    completed.value = [...completed.value, result]
    vertices.value = []
    options.onComplete(result)
    return true
  }

  function undo(): void {
    vertices.value = vertices.value.slice(0, -1)
  }

  function cancel(): boolean {
    if (!vertices.value.length) return false
    vertices.value = []
    return true
  }

  function clearAll(): void {
    vertices.value = []
    completed.value = []
  }

  return {
    vertices: readonly(vertices),
    cursor: readonly(cursor),
    completed: computed(() => completed.value),
    current,
    isDrawing,
    canFinish,
    addPoint,
    moveCursor,
    finish,
    undo,
    cancel,
    clearAll,
  }
}
