import type { IconValue } from '@/core/types/icon'

/*
 * Tipos de las piezas internas de `GBAppShell` (no se exportan): solo las usa
 * el propio shell, para no crecer más allá de lo que se lee de un vistazo.
 */

/** Props de `GBAppBarButton`: botón redondo de icono sobre la barra corporativa. */
export interface AppBarButtonProps {
  /** El icono. */
  icon: IconValue
  /** Nombre accesible y tooltip (el botón no tiene texto). */
  label: string
  /** Estado de lo que abre (`aria-expanded`); sin él, no se anuncia. */
  expanded?: boolean
  /** Id de lo que abre (`aria-controls`). */
  controls?: string
}

/** Eventos de `GBAppMobileSearch`. */
export interface AppMobileSearchEmits {
  /** Se pulsó el botón de cerrar el buscador. */
  close: []
}

/** Qué hay en el bottom sheet móvil de `GBAppShell`. */
export type AppShellSheetContent = 'section' | 'bottom'

/** Props de `GBAppShellSheet`: el bottom sheet móvil, con una sección o el panel inferior. */
export interface AppShellSheetProps {
  /** Id del panel (para el `aria-controls` del menú). */
  id: string
  /** El sheet está abierto. */
  open: boolean
  /** Qué contenido muestra. */
  content: AppShellSheetContent | null
  /** Nombre accesible del sheet con una sección: su nombre. */
  sectionLabel?: string
  /** Título del panel inferior. Por defecto, "Panel inferior" (traducido). */
  bottomLabel?: string
  /** Botón de cerrar en la cabecera del panel inferior. */
  bottomCloseButton: boolean
}

/** Eventos de `GBAppShellSheet`. */
export interface AppShellSheetEmits {
  /** Se pidió cerrar el panel inferior (botón de su cabecera). */
  'close-bottom': []
}
