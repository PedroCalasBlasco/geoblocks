import { ref, watch, type Ref } from 'vue'

/** Eje en que se redimensiona: `x` cambia el ancho (asa a la izquierda), `y` el alto (asa arriba). */
export type PanelResizeAxis = 'x' | 'y'

/** Qué necesita `usePanelResize` del panel que lo usa. */
export interface PanelResizeOptions {
  /** Eje del tamaño que cambia el asa. */
  axis: PanelResizeAxis
  /** El panel; su contenedor (`parentElement`) marca el espacio disponible. */
  panel: Ref<HTMLElement | null>
  /** Tamaño que pide el proyecto (la prop), en px; sin valor, todo lo disponible. */
  size: () => number | undefined
  /** Tamaño mínimo en px (si cabe). */
  minSize: () => number
  /**
   * Tamaño máximo en px, que recibe el tamaño del contenedor (p. ej. para un
   * porcentaje). Sin él, todo lo disponible.
   */
  maxSize?: (containerSize: number) => number
  /** Espacio del contenedor que no se puede ocupar (p. ej. los menús), en px. */
  offset?: () => number
  /** Se llama con cada cambio de tamaño, para emitir el `update:*` del `v-model`. */
  onChange: (size: number | undefined) => void
}

/** Estado y manejadores del asa, para enlazarlos en la plantilla del panel. */
export interface PanelResize {
  /** Tamaño actual en px; `undefined` = todo lo disponible. */
  currentSize: Ref<number | undefined>
  /** Se está arrastrando el asa. */
  isResizing: Ref<boolean>
  /** Fija el tamaño, acotado entre el mínimo y lo disponible; `undefined` lo devuelve al de por defecto. */
  setSize: (size: number | undefined) => void
  handlePointerDown: (event: PointerEvent) => void
  handlePointerMove: (event: PointerEvent) => void
  handlePointerUp: () => void
  handleKeydown: (event: KeyboardEvent) => void
}

/** Paso de las flechas del teclado (con Mayús, ×4). */
const KEY_STEP = 16
const SHIFT_FACTOR = 4

/** Teclas que agrandan y encogen el panel: el asa está en el borde de entrada (izquierda o arriba). */
const KEYS: Record<PanelResizeAxis, { grow: string; shrink: string }> = {
  x: { grow: 'ArrowLeft', shrink: 'ArrowRight' },
  y: { grow: 'ArrowUp', shrink: 'ArrowDown' },
}

/**
 * Lógica del asa con que se redimensiona un panel pegado al borde derecho
 * (`axis: 'x'`) o al inferior (`axis: 'y'`) de su contenedor: arrastrar con
 * el puntero, flechas del teclado (con Mayús, más rápido), Inicio para volver
 * al tamaño por defecto y Fin para ir al mínimo.
 *
 * El tamaño vive aquí también, así que el asa funciona aunque el proyecto no
 * enlace el `v-model`; si la prop cambia, manda la prop.
 *
 * @param options - El panel, el eje, el tamaño de la prop, el mínimo, el
 *   espacio reservado y a quién avisar de los cambios.
 * @returns El tamaño actual, si se está arrastrando y los manejadores del asa.
 */
export function usePanelResize(options: PanelResizeOptions): PanelResize {
  const currentSize = ref(options.size())
  const isResizing = ref(false)

  watch(options.size, (size) => (currentSize.value = size))

  /** Espacio disponible: del `offset` al borde del contenedor, sin pasar del máximo. */
  function available(): number {
    const container = options.panel.value?.parentElement
    const total = (options.axis === 'x' ? container?.clientWidth : container?.clientHeight) ?? 0
    const space = Math.max(0, total - (options.offset?.() ?? 0))
    return Math.min(space, options.maxSize?.(total) ?? Infinity)
  }

  function setSize(size: number | undefined): void {
    const space = available()
    const next =
      size === undefined
        ? undefined
        : Math.round(Math.max(Math.min(size, space), Math.min(options.minSize(), space)))
    if (next === currentSize.value) return
    currentSize.value = next
    options.onChange(next)
  }

  /** Tamaño que se ve ahora (sin tamaño fijo, todo lo disponible). */
  function shownSize(): number {
    return Math.min(currentSize.value ?? Infinity, available())
  }

  function handlePointerDown(event: PointerEvent): void {
    if (event.button !== 0) return
    event.preventDefault()
    ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
    isResizing.value = true
  }

  function handlePointerMove(event: PointerEvent): void {
    if (!isResizing.value) return
    const rect = options.panel.value?.parentElement?.getBoundingClientRect()
    // El panel va del puntero al borde del contenedor (derecho o inferior).
    if (options.axis === 'x') setSize((rect?.right ?? 0) - event.clientX)
    else setSize((rect?.bottom ?? 0) - event.clientY)
  }

  function handlePointerUp(): void {
    isResizing.value = false
  }

  function handleKeydown(event: KeyboardEvent): void {
    const step = event.shiftKey ? KEY_STEP * SHIFT_FACTOR : KEY_STEP
    const keys = KEYS[options.axis]
    if (event.key === keys.grow) setSize(shownSize() + step)
    else if (event.key === keys.shrink) setSize(shownSize() - step)
    else if (event.key === 'Home') setSize(undefined)
    else if (event.key === 'End') setSize(options.minSize())
    else return
    event.preventDefault()
  }

  return {
    currentSize,
    isResizing,
    setSize,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleKeydown,
  }
}
