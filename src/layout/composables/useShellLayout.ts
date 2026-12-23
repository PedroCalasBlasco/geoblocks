import { computed, onMounted, onScopeDispose, ref, type ComputedRef, type Ref } from 'vue'
import type { AppBottomPanelMaxHeight, AppBottomPanelSpan } from '@/layout/types/AppPanelsProps'

/** Estado del detalle y del panel inferior, para colocar uno respecto al otro. */
export interface ShellPanelsState {
  /** El detalle está abierto. */
  detailOpen: boolean
  /** Ancho del detalle en px; sin él, tapa todo el contenido. */
  detailWidth: number | undefined
  /** El panel inferior está abierto. */
  bottomOpen: boolean
  /** El panel inferior está plegado (solo la cabecera). */
  bottomCollapsed: boolean
  /** Altura del panel inferior en px; sin ella, la de por defecto. */
  bottomHeight: number | undefined
  /** Altura máxima del panel inferior. */
  bottomMaxHeight: AppBottomPanelMaxHeight
  /** Hasta dónde llega el panel inferior en horizontal. */
  bottomSpan: AppBottomPanelSpan
}

/** Altura del panel inferior sin `bottomHeight` (la misma que usa `GBAppBottomPanel`). */
const DEFAULT_BOTTOM_HEIGHT = '40%'
/** Altura de la cabecera del panel inferior, que es lo que queda plegado. */
const BOTTOM_HEADER_HEIGHT = 'var(--gb-app-bottom-header-height, 48px)'
const NO_OFFSET = '0px'

/** Medidas de `GBAppShell` que necesita `useShellLayout`. */
export interface ShellLayoutOptions {
  /** Raíz del layout: su ancho decide si está en móvil. */
  root: Ref<HTMLElement | null>
  /** Ancho en px por debajo del cual el layout pasa a móvil. */
  breakpoint: () => number
  /** Ancho de la barra de iconos, en px. */
  railWidth: () => number
  /** Ancho del panel de sección, en px. */
  drawerWidth: () => number
  /** El panel de sección está abierto. */
  isDrawerOpen: () => boolean
  /** Estado del detalle y del panel inferior. */
  panels: () => ShellPanelsState
}

/** Geometría del layout, derivada de su ancho y de los paneles abiertos. */
export interface ShellLayout {
  /** El layout está por debajo de su `breakpoint`. */
  mobile: ComputedRef<boolean>
  /** Borde izquierdo del detalle, en px: tras la barra de iconos y, si está abierto, el panel. */
  detailLeft: ComputedRef<number>
  /**
   * Hueco a la derecha del panel inferior (CSS), con `bottomSpan: 'main'`:
   * el ancho del detalle, si está abierto con ancho fijo.
   */
  bottomRight: ComputedRef<string>
  /**
   * Hueco bajo el detalle (CSS), con `bottomSpan: 'full'`: la altura del
   * panel inferior abierto. Un porcentaje vale igual para los dos, que miden lo mismo de alto.
   */
  detailBottom: ComputedRef<string>
}

/**
 * Geometría de `GBAppShell`: mide el propio layout (no la ventana, así
 * funciona también dentro de un contenedor) para saber si está en móvil, y
 * calcula dónde empieza cada panel según lo que haya abierto a su izquierda.
 *
 * Sin `ResizeObserver` (SSR, entornos antiguos), se queda en escritorio.
 *
 * @param options - La raíz del layout, el breakpoint y los anchos de los menús.
 * @returns Si está en móvil y los offsets de los paneles.
 */
export function useShellLayout(options: ShellLayoutOptions): ShellLayout {
  let observer: ResizeObserver | undefined

  const width = ref(Infinity)

  const mobile = computed(() => width.value < options.breakpoint())
  const detailLeft = computed(() =>
    mobile.value ? 0 : options.railWidth() + (options.isDrawerOpen() ? options.drawerWidth() : 0),
  )
  const bottomRight = computed(() => {
    const panels = options.panels()
    const isBeside = !mobile.value && panels.bottomSpan === 'main' && panels.detailOpen
    return isBeside && panels.detailWidth !== undefined ? `${panels.detailWidth}px` : NO_OFFSET
  })
  const detailBottom = computed(() => {
    const panels = options.panels()
    if (mobile.value || panels.bottomSpan !== 'full' || !panels.bottomOpen) return NO_OFFSET
    return bottomPanelHeight(panels)
  })

  onMounted(() => {
    const root = options.root.value
    if (!root || typeof ResizeObserver === 'undefined') return
    width.value = root.clientWidth || Infinity
    observer = new ResizeObserver(([entry]) => {
      if (entry) width.value = entry.contentRect.width
    })
    observer.observe(root)
  })

  onScopeDispose(() => observer?.disconnect())

  return { mobile, detailLeft, bottomRight, detailBottom }
}

/** Altura que se ve del panel inferior abierto (CSS), como la calcula `GBAppBottomPanel`. */
function bottomPanelHeight(panels: ShellPanelsState): string {
  if (panels.bottomCollapsed) return BOTTOM_HEADER_HEIGHT
  const height =
    panels.bottomHeight === undefined ? DEFAULT_BOTTOM_HEIGHT : `${panels.bottomHeight}px`
  const max =
    typeof panels.bottomMaxHeight === 'number'
      ? `${panels.bottomMaxHeight}px`
      : panels.bottomMaxHeight
  return `min(${height}, ${max})`
}
