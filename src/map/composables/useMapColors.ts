import { nextTick, onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { resolveCssColor } from '@/core/utils/readTokens'

/** Lo que devuelve {@link useMapColors}. */
export interface MapColors {
  /** Resuelve un color CSS (también `var(--gb-*)`) con el tema del mapa. */
  resolveColor: (color: string) => string
}

/** Consulta del tema del sistema, que sigue `.gb-theme-auto` sin pasar por `provideTheme`. */
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)'

/**
 * Colores del estilo de las capas para los motores de mapas, que no entienden
 * variables CSS: los resuelve con el tema del contenedor del mapa y avisa
 * cuando el tema cambia, para volver a pintar las capas con los nuevos.
 *
 * El tema cambia por `provideTheme` o, en modo automático, con el del
 * sistema; las dos vías llaman a `onThemeChange`.
 *
 * @param container - Contenedor del mapa: su tema es el que manda.
 * @param onThemeChange - Qué hacer cuando cambia el tema.
 * @returns Cómo resolver un color.
 */
export function useMapColors(
  container: Ref<HTMLElement | null>,
  onThemeChange: () => void,
): MapColors {
  const theme = useResolvedTheme(() => undefined, null)
  let media: MediaQueryList | undefined

  // nextTick: la clase del tema (`.gb-dark`...) se aplica en el render que sigue al cambio.
  watch(theme, () => nextTick(onThemeChange))

  onMounted(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    media = window.matchMedia(DARK_SCHEME_QUERY)
    media.addEventListener('change', onThemeChange)
  })
  onBeforeUnmount(() => media?.removeEventListener('change', onThemeChange))

  function resolveColor(color: string): string {
    const el = container.value
    return el ? resolveCssColor(el, color) : color
  }

  return { resolveColor }
}
