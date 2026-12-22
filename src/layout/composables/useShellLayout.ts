import { computed, onMounted, onScopeDispose, ref, type ComputedRef, type Ref } from 'vue'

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
}

/** Geometría del layout, derivada de su ancho y de los paneles abiertos. */
export interface ShellLayout {
  /** El layout está por debajo de su `breakpoint`. */
  mobile: ComputedRef<boolean>
  /** Borde izquierdo del detalle, en px: tras la barra de iconos y, si está abierto, el panel. */
  detailLeft: ComputedRef<number>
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

  return { mobile, detailLeft }
}
