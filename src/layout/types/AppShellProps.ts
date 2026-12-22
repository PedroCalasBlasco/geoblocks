import type { IconValue } from '@/core/types/icon'
import type { AppBottomPanelMaxHeight, AppBottomPanelSpan, AppDrawerMode } from './AppPanelsProps'

/**
 * Una sección de la aplicación: un icono en la barra lateral (y una línea
 * del menú en móvil) que abre su panel. Las define cada proyecto: cuántas,
 * cuáles y en qué orden.
 *
 * @example
 * ```ts
 * const secciones: AppSection[] = [
 *   { id: 'capas', label: 'Capas', icon: mdiLayers },
 *   { id: 'avisos', label: 'Avisos', icon: 'mdi:alert', badge: avisosActivos },
 *   { id: 'simulaciones', label: 'Simulaciones', icon: Sliders, disabled: !esAdmin,
 *     disabledReason: 'Solo para administradores' },
 *   { id: 'ajustes', label: 'Ajustes', icon: mdiCog, position: 'bottom' },
 * ]
 * ```
 */
export interface AppSection {
  /** Id estable (p. ej. `'capas'`). Es el valor de `v-model:active-section`. */
  id: string
  /** Nombre visible: nombre accesible del icono, tooltip y texto del menú en móvil. */
  label: string
  /**
   * Icono: un trazado SVG (`@mdi/js`), un componente de cualquier librería
   * o un nombre (`'mdi:layers'`) que traduce `provideIcons` (ver `IconValue`).
   */
  icon: IconValue
  /**
   * Grupo de la barra de iconos: arriba del todo o abajo del todo (p. ej.
   * mapas base y ajustes). En el menú móvil, las de abajo van al final.
   * @default 'top'
   */
  position?: 'top' | 'bottom'
  /** Oculta la sección (p. ej. según el rol del usuario). @default false */
  hidden?: boolean
  /** Contador sobre el icono (p. ej. avisos activos). `0` o vacío no se muestra. */
  badge?: number | string
  /** Se ve pero no se puede abrir (p. ej. sin permisos). @default false */
  disabled?: boolean
  /** Por qué está deshabilitada: se añade al tooltip y al nombre accesible. */
  disabledReason?: string
  /** Tooltip propio. Por defecto, `label`. */
  tooltip?: string
}

/** Props de `GBAppShell`. */
export interface AppShellProps {
  /** Secciones de la barra de iconos (escritorio) y del menú (móvil). */
  sections: AppSection[]
  /**
   * Sección abierta en el panel lateral (`v-model:active-section`), o `null`
   * con el panel cerrado. Pulsar la sección abierta la cierra; pulsar otra
   * cierra el panel y lo vuelve a abrir con la nueva (ver `switchDelay`).
   * @default null
   */
  activeSection?: string | null
  /**
   * Panel de detalle (`v-model:detail-open`): entra por la derecha y tapa
   * todo el contenido principal, desde el borde de los menús de la izquierda.
   * @default false
   */
  detailOpen?: boolean
  /**
   * Ancho (px) por debajo del cual se usa el diseño móvil: barra abajo,
   * menú desplegable y paneles que suben desde abajo. Se mide sobre el
   * propio layout, no sobre la ventana. @default 960
   */
  breakpoint?: number
  /** Ancho (px) de la barra de iconos. @default 56 */
  railWidth?: number
  /** Ancho (px) del panel lateral. @default 320 */
  drawerWidth?: number
  /**
   * Cómo se abre el panel lateral en escritorio: `'push'` empuja el mapa (se
   * estrecha y se reajusta), `'overlay'` entra encima y el mapa no se mueve.
   * En móvil no influye: el panel siempre sube desde abajo.
   * @default 'push'
   */
  drawerMode?: AppDrawerMode
  /**
   * Al cambiar de sección, el panel lateral se cierra y se vuelve a abrir
   * con la nueva pasados estos milisegundos. @default 280
   */
  switchDelay?: number
  /** Botón para cerrar el panel de detalle, en su esquina superior derecha. @default true */
  detailCloseButton?: boolean
  /** Nombre accesible del panel de detalle. Por defecto, "Detalle" (traducido). */
  detailLabel?: string
  /**
   * Ancho del detalle en escritorio, en px (`v-model:detail-width`), pegado a
   * la derecha: el mapa se ve a su izquierda. Sin él, tapa todo el contenido
   * desde el borde de los menús. En móvil, el detalle siempre ocupa toda la pantalla.
   */
  detailWidth?: number
  /**
   * Asa en el borde izquierdo del detalle para cambiar su ancho arrastrando o
   * con las flechas; doble clic (o Inicio) lo vuelve a ocupar todo. Funciona
   * sin `v-model:detail-width`; con él, el proyecto puede guardar el ancho.
   * @default false
   */
  detailResizable?: boolean
  /** Ancho mínimo (px) del detalle al arrastrar. @default 320 */
  detailMinWidth?: number
  /**
   * Panel inferior (`v-model:bottom-open`): sube desde abajo del contenido
   * principal con lo que haya en el slot `bottom` (una tabla, una serie...).
   * En móvil sube en el mismo panel que las secciones: gana el último que se
   * abre, y abrir uno cierra el otro.
   * @default false
   */
  bottomOpen?: boolean
  /**
   * Panel inferior plegado: solo su cabecera, como una pestaña en el borde
   * (`v-model:bottom-collapsed`). Funciona sin enlazarlo.
   * @default false
   */
  bottomCollapsed?: boolean
  /** Altura del panel inferior en px (`v-model:bottom-height`). Sin ella, el 40 % del contenido. */
  bottomHeight?: number
  /**
   * Asa en el borde superior del panel inferior para cambiar su altura
   * arrastrando o con las flechas; doble clic (o Inicio) vuelve a la de por
   * defecto. Funciona sin `v-model:bottom-height`.
   * @default false
   */
  bottomResizable?: boolean
  /** Altura mínima (px) del panel inferior al arrastrar. @default 120 */
  bottomMinHeight?: number
  /** Altura máxima del panel inferior: en px o en porcentaje (`'70%'`). @default '70%' */
  bottomMaxHeight?: AppBottomPanelMaxHeight
  /**
   * Cómo se abre el panel inferior: `'push'` encoge el mapa (se reajusta) y
   * `'overlay'` lo tapa sin cambiarlo de tamaño.
   * @default 'push'
   */
  bottomMode?: AppDrawerMode
  /**
   * Ancho del panel inferior: `'main'` llega hasta el detalle si está
   * abierto con ancho fijo (el detalle sigue a toda altura); `'full'` ocupa
   * todo el ancho tras los menús y el detalle se acorta por encima.
   * @default 'main'
   */
  bottomSpan?: AppBottomPanelSpan
  /** Nombre accesible y título del panel inferior. Por defecto, "Panel inferior" (traducido). */
  bottomLabel?: string
  /** Botón de cerrar en la cabecera del panel inferior. @default true */
  bottomCloseButton?: boolean
  /** Botón de plegar y desplegar en la cabecera del panel inferior. @default true */
  bottomCollapsible?: boolean
  /** Alto del layout (CSS). @default '100%' */
  height?: string
  /**
   * Tema. Si se omite, hereda el de `provideTheme` y, si no hay ninguno, el
   * de la página. Los colores corporativos de la barra (`--gb-app-chrome*`)
   * son los mismos en los dos temas.
   */
  theme?: 'light' | 'dark'
}

/** Eventos de `GBAppShell`. */
export interface AppShellEmits {
  /**
   * Para `v-model:active-section`: la sección pulsada, o `null` al cerrar el
   * panel (en móvil, también al abrir el panel inferior).
   */
  'update:activeSection': [section: string | null]
  /** Para `v-model:detail-open`: `false` al cerrar el detalle (botón o Escape). */
  'update:detailOpen': [open: boolean]
  /**
   * Para `v-model:detail-width`: el ancho al arrastrar el asa del detalle, o
   * `undefined` al volver a ocuparlo todo.
   */
  'update:detailWidth': [width: number | undefined]
  /**
   * Para `v-model:bottom-open`: `false` al cerrar el panel inferior (botón o
   * Escape con el foco dentro) y, en móvil, al abrir una sección.
   */
  'update:bottomOpen': [open: boolean]
  /** Para `v-model:bottom-collapsed`: se plegó o desplegó el panel inferior. */
  'update:bottomCollapsed': [collapsed: boolean]
  /**
   * Para `v-model:bottom-height`: la altura al arrastrar el asa del panel
   * inferior, o `undefined` al volver a la de por defecto.
   */
  'update:bottomHeight': [height: number | undefined]
}

/** Lo que recibe el slot `section` de `GBAppShell`. */
export interface AppShellSectionSlotProps {
  /** Sección que se está mostrando. */
  section: AppSection
  /** Cierra el panel (para el botón de su cabecera). */
  close: () => void
  /** `true` en el diseño móvil: la cabecera usa la flecha hacia abajo. */
  mobile: boolean
}
