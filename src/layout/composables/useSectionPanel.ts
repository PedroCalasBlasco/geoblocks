import { onScopeDispose, ref, watch, type Ref } from 'vue'

/** Qué necesita `useSectionPanel`: la sección que pide el proyecto y el retardo al cambiar. */
export interface SectionPanelOptions {
  /** Sección abierta según el proyecto (la prop `activeSection`); `null`, ninguna. */
  activeSection: () => string | null
  /** Ms entre cerrar el panel y reabrirlo con otra sección. */
  switchDelay: () => number
}

/** Lo que se ve del panel de sección, que va un paso por detrás de la prop. */
export interface SectionPanel {
  /** Sección cuyo contenido se pinta; se queda mientras el panel sale. */
  shownSection: Ref<string | null>
  /** El panel está abierto (o abriéndose). */
  isPanelOpen: Ref<boolean>
}

/**
 * Estado visible del panel de sección de `GBAppShell`: al cerrar, el
 * contenido se queda mientras el panel sale; al cambiar de una sección
 * abierta a otra, el panel se cierra y se reabre con la nueva pasados
 * `switchDelay` ms, como en los visores SAIH.
 *
 * @param options - La sección que pide el proyecto y el retardo del cambio.
 * @returns La sección que se pinta y si el panel está abierto.
 */
export function useSectionPanel(options: SectionPanelOptions): SectionPanel {
  let switchTimer: ReturnType<typeof setTimeout> | undefined

  const shownSection = ref<string | null>(options.activeSection())
  const isPanelOpen = ref(options.activeSection() !== null)

  watch(options.activeSection, (next, previous) => {
    clearTimeout(switchTimer)
    if (next === null) {
      isPanelOpen.value = false
      return
    }
    if (previous !== null && next !== previous && isPanelOpen.value) {
      isPanelOpen.value = false
      switchTimer = setTimeout(() => open(next), options.switchDelay())
      return
    }
    open(next)
  })

  onScopeDispose(() => clearTimeout(switchTimer))

  function open(section: string): void {
    shownSection.value = section
    isPanelOpen.value = true
  }

  return { shownSection, isPanelOpen }
}
