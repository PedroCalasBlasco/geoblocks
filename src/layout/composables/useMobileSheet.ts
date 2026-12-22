import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { AppShellSheetContent } from '@/layout/types/AppShellPartsProps'

/** Qué necesita `useMobileSheet`: el estado de la sección y del panel inferior. */
export interface MobileSheetOptions {
  /** El layout está en móvil: solo entonces abrir uno cierra el otro. */
  mobile: () => boolean
  /** Sección abierta según el proyecto (la prop `activeSection`); `null`, ninguna. */
  activeSection: () => string | null
  /** El panel de la sección se ve (va un paso por detrás de la prop al cambiar de sección). */
  isSectionShown: () => boolean
  /** El panel inferior está abierto (la prop `bottomOpen`). */
  bottomOpen: () => boolean
  /** Pide al proyecto cerrar la sección. */
  closeSection: () => void
  /** Pide al proyecto cerrar el panel inferior. */
  closeBottom: () => void
}

/** El bottom sheet móvil de `GBAppShell`, compartido por las secciones y el panel inferior. */
export interface MobileSheet {
  /** Qué muestra; se queda mientras el sheet sale, para que no se vacíe al cerrarse. */
  content: Ref<AppShellSheetContent | null>
  /** El sheet está abierto con su contenido. */
  isOpen: ComputedRef<boolean>
  /** Cierra lo que muestra (para Escape); `false` si no había nada abierto. */
  closeTop: () => boolean
}

/**
 * En móvil, la sección y el panel inferior comparten el bottom sheet: gana
 * el último que se abrió y, al abrirse uno, se pide cerrar el otro. Si los
 * dos siguen abiertos (al pasar de escritorio a móvil, o si el proyecto no
 * enlaza los `v-model`), se ve el más reciente; al cerrarlo, aparece el otro.
 *
 * En escritorio no cierra nada: solo recuerda cuál fue el último, por si el
 * layout pasa a móvil.
 *
 * @param options - El estado de la sección y del panel inferior, y cómo cerrarlos.
 * @returns Qué muestra el sheet, si está abierto y cómo cerrar lo que muestra.
 */
export function useMobileSheet(options: MobileSheetOptions): MobileSheet {
  const content = ref<AppShellSheetContent | null>(initialContent())

  const isOpen = computed(() => {
    if (content.value === 'section') return options.isSectionShown()
    return content.value === 'bottom' && options.bottomOpen()
  })

  watch(
    () => options.activeSection() !== null,
    (isSectionOpen) => {
      if (isSectionOpen) return show('section', options.bottomOpen(), options.closeBottom)
      if (options.bottomOpen()) content.value = 'bottom'
    },
  )
  watch(options.bottomOpen, (isBottomOpen) => {
    if (isBottomOpen) return show('bottom', options.activeSection() !== null, options.closeSection)
    if (options.activeSection() !== null) content.value = 'section'
  })

  /** Pone `next` encima y, en móvil, pide cerrar el otro si estaba abierto. */
  function show(next: AppShellSheetContent, isOtherOpen: boolean, closeOther: () => void): void {
    content.value = next
    if (options.mobile() && isOtherOpen) closeOther()
  }

  function closeTop(): boolean {
    if (content.value === 'section' && options.activeSection() !== null) {
      options.closeSection()
      return true
    }
    if (content.value === 'bottom' && options.bottomOpen()) {
      options.closeBottom()
      return true
    }
    return false
  }

  function initialContent(): AppShellSheetContent | null {
    if (options.activeSection() !== null) return 'section'
    return options.bottomOpen() ? 'bottom' : null
  }

  return { content, isOpen, closeTop }
}
