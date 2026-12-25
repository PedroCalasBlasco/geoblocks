import {
  computed,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  type ComputedRef,
  type Ref,
} from 'vue'
import { warnOnce } from '@/core/utils/warn'
import { revealScrollTop, virtualWindow, type VirtualWindow } from '@/table/utils/virtual'

/** Filas de más que se pintan por cada lado de lo visible. */
const OVERSCAN = 8
/**
 * Con más filas que estas pintadas a la vez, la virtualización no está
 * sirviendo (el contenedor crece con sus filas): se avisa una vez.
 */
const UNBOUNDED_ROWS = 500

/** Qué necesita `useVirtualRows`. */
export interface VirtualRowsOptions {
  /** El contenedor con scroll (la raíz de la tabla). */
  container: Ref<HTMLElement | null>
  /** Filas en total. */
  count: () => number
  /** Se virtualiza (la prop `virtual`); si no, se pintan todas. */
  isEnabled: () => boolean
  /** Alto estimado de una fila, hasta que se pueda medir. */
  estimatedRowHeight: () => number
  /** Alto real de una fila pintada (`0` si no hay ninguna o no se puede medir). */
  measureRow: () => number
  /** Alto de la cabecera fija. */
  headerHeight: () => number
}

/** Ventana de filas de una tabla virtualizada. */
export interface VirtualRows {
  /** Filas que se pintan y huecos; sin virtualizar, todas y sin huecos. */
  range: ComputedRef<VirtualWindow>
  /** Lleva la fila `index` (desde 0, sin la cabecera) a la vista y a la ventana pintada. */
  reveal: (index: number) => void
}

/**
 * Virtualiza las filas de una tabla de alto de fila fijo: sigue el scroll y
 * el alto del contenedor y calcula qué filas pintar (`virtualWindow`). Mide
 * una fila pintada para usar su alto real (con bordes y densidad). Uso interno de `GBTable`.
 *
 * @param options - El contenedor, el total, si está activa y cómo medir.
 * @returns La ventana de filas y cómo llevar una a la vista.
 */
export function useVirtualRows(options: VirtualRowsOptions): VirtualRows {
  let observer: ResizeObserver | undefined

  const scrollTop = ref(0)
  const viewportHeight = ref(0)
  const measuredRowHeight = ref(0)

  const rowHeight = computed(() => measuredRowHeight.value || options.estimatedRowHeight())
  const range = computed<VirtualWindow>(() => {
    const count = options.count()
    if (!options.isEnabled()) return { start: 0, end: count, paddingTop: 0, paddingBottom: 0 }
    return virtualWindow({
      // Las filas empiezan bajo la cabecera, que también ocupa su sitio en el scroll.
      scrollTop: scrollTop.value - options.headerHeight(),
      viewportHeight: viewportHeight.value,
      rowHeight: rowHeight.value,
      count,
      overscan: OVERSCAN,
    })
  })

  onMounted(() => {
    const container = options.container.value
    if (!container) return
    container.addEventListener('scroll', handleScroll, { passive: true })
    viewportHeight.value = container.clientHeight
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => (viewportHeight.value = container.clientHeight))
      observer.observe(container)
    }
    measure()
  })
  onUpdated(measure)
  onBeforeUnmount(() => {
    options.container.value?.removeEventListener('scroll', handleScroll)
    observer?.disconnect()
  })

  return { range, reveal }

  function handleScroll(): void {
    scrollTop.value = options.container.value?.scrollTop ?? 0
  }

  function measure(): void {
    if (!options.isEnabled()) return
    const height = options.measureRow()
    if (height > 0 && height !== measuredRowHeight.value) measuredRowHeight.value = height
    const { start, end } = range.value
    if (end - start > UNBOUNDED_ROWS) warnOnce('warn.tableVirtualHeight')
  }

  function reveal(index: number): void {
    const container = options.container.value
    if (!container || !options.isEnabled()) return
    const top = revealScrollTop({
      index,
      rowHeight: rowHeight.value,
      scrollTop: container.scrollTop,
      viewportHeight: container.clientHeight,
      headerHeight: options.headerHeight(),
    })
    container.scrollTop = top
    // Sin esperar al evento de scroll: la fila tiene que estar pintada ya en el próximo render.
    scrollTop.value = top
  }
}
