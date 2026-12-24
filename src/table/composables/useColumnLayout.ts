import {
  computed,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  shallowRef,
  type ComputedRef,
  type Ref,
} from 'vue'
import type { TableColumn } from '@/table/types/table'
import { columnLayouts, type ColumnLayouts } from '@/table/utils/columns'

/** Qué necesita `useColumnLayout`. */
export interface ColumnLayoutOptions<Row extends object> {
  /** El contenedor con scroll (la raíz de la tabla). */
  container: Ref<HTMLElement | null>
  /** La tabla: se miden las celdas de su cabecera. */
  table: Ref<HTMLTableElement | null>
  /** Las columnas, en orden. */
  columns: () => readonly TableColumn<Row>[]
  /** Anchos fijados al redimensionar, en px, por `id`. */
  widths: () => Readonly<Record<string, number>>
  /** La tabla tiene columna de casillas (va la primera). */
  hasSelect: () => boolean
}

/** Colocación de las columnas y estado del scroll horizontal. */
export interface ColumnLayoutState {
  /** Ancho y fijación de las casillas y de cada columna. */
  layouts: ComputedRef<ColumnLayouts>
  /** Hay columnas pasando por debajo de las fijas al inicio (se ha hecho scroll). */
  isScrolledStart: Ref<boolean>
  /** Quedan columnas por ver al final (pasan por debajo de las fijas al final). */
  hasMoreEnd: Ref<boolean>
  /** Ancho medido de una columna, en px (`0` si no se conoce). */
  measuredWidth: (id: string) => number
}

/**
 * Coloca las columnas de una tabla: mide las celdas de la cabecera para
 * saber a qué distancia va cada columna fija (`columnLayouts`) y sigue el
 * scroll horizontal para sombrear el borde de las fijas solo cuando algo pasa
 * por debajo. Uso interno de `GBTable`.
 *
 * @param options - Contenedor, tabla, columnas, anchos fijados y si hay casillas.
 * @returns La colocación, el estado del scroll y los anchos medidos.
 */
export function useColumnLayout<Row extends object>(
  options: ColumnLayoutOptions<Row>,
): ColumnLayoutState {
  let observer: ResizeObserver | undefined

  /** Anchos medidos de las celdas de la cabecera, casillas incluidas, en orden. */
  const measured = shallowRef<number[]>([])
  const isScrolledStart = ref(false)
  const hasMoreEnd = ref(false)

  const layouts = computed(() => {
    const offset = options.hasSelect() ? 1 : 0
    return columnLayouts({
      columns: options.columns(),
      widths: options.widths(),
      measured: measured.value.slice(offset),
      selectWidth: options.hasSelect() ? (measured.value[0] ?? 0) : undefined,
    })
  })

  onMounted(() => {
    options.container.value?.addEventListener('scroll', updateScroll, { passive: true })
    if (typeof ResizeObserver !== 'undefined' && options.table.value) {
      observer = new ResizeObserver(() => {
        measure()
        updateScroll()
      })
      observer.observe(options.table.value)
    }
    measure()
    updateScroll()
  })
  onUpdated(measure)
  onBeforeUnmount(() => {
    options.container.value?.removeEventListener('scroll', updateScroll)
    observer?.disconnect()
  })

  return { layouts, isScrolledStart, hasMoreEnd, measuredWidth }

  function measure(): void {
    const cells = options.table.value?.tHead?.rows[0]?.cells
    if (!cells) return
    const widths = Array.from(cells, (cell) => cell.getBoundingClientRect().width)
    // Solo si cambia: cada medida nueva vuelve a pintar las filas.
    const isSame =
      widths.length === measured.value.length &&
      widths.every((width, index) => width === measured.value[index])
    if (!isSame) measured.value = widths
  }

  function updateScroll(): void {
    const container = options.container.value
    if (!container) return
    // En escritura de derecha a izquierda, `scrollLeft` es negativo.
    const scrolled = Math.abs(container.scrollLeft)
    isScrolledStart.value = scrolled > 0
    hasMoreEnd.value = container.scrollWidth - container.clientWidth - scrolled > 1
  }

  function measuredWidth(id: string): number {
    const index = options.columns().findIndex((column) => column.id === id)
    if (index < 0) return 0
    return measured.value[index + (options.hasSelect() ? 1 : 0)] ?? 0
  }
}
