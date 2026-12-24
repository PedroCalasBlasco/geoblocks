import { computed, onMounted, onScopeDispose, ref, type ComputedRef, type Ref } from 'vue'

/** Qué necesita `useCardMode`. */
export interface CardModeOptions {
  /** El elemento cuyo ancho decide (la raíz de la tabla). */
  container: Ref<HTMLElement | null>
  /** Ancho en px por debajo del cual se pasa a tarjetas; `undefined`, nunca. */
  below: () => number | undefined
}

/**
 * Decide si una tabla se pinta como tarjetas: cuando su contenedor es más
 * estrecho que `below`. Sigue el ancho con un `ResizeObserver`, así que
 * responde al espacio de la tabla (un panel lateral, una columna) y no al de
 * la ventana. Sin `ResizeObserver` (SSR, entornos antiguos), se queda en tabla.
 * Uso interno de `GBTable`.
 *
 * @param options - El contenedor y el ancho de corte.
 * @returns `true` mientras se deban pintar tarjetas.
 */
export function useCardMode(options: CardModeOptions): ComputedRef<boolean> {
  let observer: ResizeObserver | undefined

  /** Ancho del contenedor; infinito hasta medirlo, para empezar en tabla. */
  const width = ref(Number.POSITIVE_INFINITY)

  onMounted(() => {
    const container = options.container.value
    if (!container || typeof ResizeObserver === 'undefined') return
    width.value = container.clientWidth || Number.POSITIVE_INFINITY
    observer = new ResizeObserver(([entry]) => {
      if (entry) width.value = entry.contentRect.width
    })
    observer.observe(container)
  })

  onScopeDispose(() => observer?.disconnect())

  return computed(() => {
    const below = options.below()
    return below !== undefined && width.value < below
  })
}
