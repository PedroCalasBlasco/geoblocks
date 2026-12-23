import type { AppSection } from './AppShellProps'

/**
 * Cómo se abre el panel de sección:
 * - `'push'`: ocupa su sitio y **empuja** el contenido (el mapa se estrecha).
 * - `'overlay'`: entra **encima** del contenido, que no se mueve ni cambia de tamaño.
 */
export type AppDrawerMode = 'push' | 'overlay'

/**
 * Props de `GBAppDrawer`: panel de sección de escritorio, que empuja el
 * contenido al abrirse o lo tapa (va en una fila flex, junto a la barra de iconos).
 *
 * @example
 * ```vue
 * <GBAppDrawer :open="seccion !== null" label="Capas"><PanelCapas /></GBAppDrawer>
 * <GBAppDrawer :open="seccion !== null" mode="overlay" label="Capas"><PanelCapas /></GBAppDrawer>
 * ```
 */
export interface AppDrawerProps {
  /** Abierto: se ve con `width`; cerrado, oculto e inerte. */
  open: boolean
  /**
   * Ancho abierto, en px.
   * @default 320
   */
  width?: number
  /**
   * `'push'` empuja el contenido; `'overlay'` lo tapa sin moverlo (ver `AppDrawerMode`).
   * @default 'push'
   */
  mode?: AppDrawerMode
  /** Nombre accesible del panel (p. ej. el de la sección abierta). */
  label?: string
  /** Id del panel, para el `aria-controls` de quien lo abre. */
  id?: string
}

/**
 * Props de `GBAppDetailPanel`: panel de detalle que entra por la derecha y
 * tapa el contenido desde `offset` (va en un contenedor con `position: relative`).
 *
 * @example
 * ```vue
 * <GBAppDetailPanel :open="detalle" :offset="376" @close="detalle = false"><Ficha /></GBAppDetailPanel>
 * ```
 */
export interface AppDetailPanelProps {
  open: boolean
  /**
   * Distancia desde la izquierda del contenedor, en px: tapa desde ahí
   * (p. ej. tras la barra de iconos y el panel de sección). Cambia con transición.
   * @default 0
   */
  offset?: number
  /** Nombre accesible del panel. Por defecto, "Detalle". */
  label?: string
  /**
   * Botón de cerrar arriba a la derecha.
   * @default true
   */
  closeButton?: boolean
  /** Nombre accesible del botón de cerrar. Por defecto, "Cerrar detalle". */
  closeLabel?: string
  /**
   * Ancho en px (`v-model:width`), pegado a la derecha. Sin él, ocupa todo
   * desde `offset` hasta el borde derecho. Nunca pasa de `offset` por la izquierda.
   */
  width?: number
  /**
   * Asa en el borde izquierdo para cambiar el ancho arrastrando, con las
   * flechas del teclado, o volver a ocuparlo todo con doble clic (o Inicio).
   * Funciona sin `v-model:width`; con él, el proyecto puede guardar el ancho.
   * @default false
   */
  resizable?: boolean
  /**
   * Ancho mínimo al arrastrar, en px.
   * @default 320
   */
  minWidth?: number
}

/** Eventos de `GBAppDetailPanel`. */
export interface AppDetailPanelEmits {
  /** Se pulsó el botón de cerrar. */
  close: []
  /**
   * Para `v-model:width`: el ancho al arrastrar el asa o moverla con el
   * teclado, o `undefined` al volver a ocuparlo todo.
   */
  'update:width': [width: number | undefined]
}

/**
 * Hasta dónde llega el panel inferior en horizontal:
 * - `'main'`: el ancho del contenido principal, hasta el detalle si está
 *   abierto con ancho fijo. El detalle sigue a toda altura.
 * - `'full'`: todo el ancho tras los menús; el detalle se acorta por encima de él.
 */
export type AppBottomPanelSpan = 'main' | 'full'

/**
 * Altura máxima del panel inferior: en px o en porcentaje de su contenedor
 * (`'70%'`).
 */
export type AppBottomPanelMaxHeight = number | `${number}%`

/**
 * Props de `GBAppBottomPanel`: panel que sube desde abajo del contenido
 * principal (una tabla de atributos, una serie larga, un perfil), con tres
 * estados: cerrado, abierto y plegado (solo la cabecera).
 *
 * @example
 * ```vue
 * <GBAppBottomPanel v-model:open="tabla" v-model:height="altura" resizable label="Estaciones">
 *   <TablaEstaciones />
 * </GBAppBottomPanel>
 * ```
 */
export interface AppBottomPanelProps {
  /** Abierto (`v-model:open`); cerrado, oculto e inerte. */
  open: boolean
  /**
   * Plegado: abierto pero solo con la cabecera, como una pestaña en el borde
   * (`v-model:collapsed`). Funciona sin enlazarlo: el estado vive también en
   * el panel y, si el proyecto lo pasa, manda la prop.
   * @default false
   */
  collapsed?: boolean
  /**
   * Altura en px (`v-model:height`). Sin ella, el 40 % del contenedor.
   */
  height?: number
  /**
   * Asa en el borde superior para cambiar la altura arrastrando o con las
   * flechas del teclado; doble clic (o Inicio) vuelve a la altura por
   * defecto. Funciona sin `v-model:height`.
   * @default false
   */
  resizable?: boolean
  /**
   * Altura mínima al arrastrar, en px.
   * @default 120
   */
  minHeight?: number
  /**
   * Altura máxima: en px o en porcentaje del contenedor.
   * @default '70%'
   */
  maxHeight?: AppBottomPanelMaxHeight
  /**
   * `'push'` ocupa su sitio y el contenido se encoge; `'overlay'` lo tapa
   * sin cambiarlo de tamaño (ver `AppDrawerMode`).
   * @default 'push'
   */
  mode?: AppDrawerMode
  /** Nombre accesible y título de la cabecera. Por defecto, "Panel inferior". */
  label?: string
  /**
   * Botón de cerrar en la cabecera.
   * @default true
   */
  closeButton?: boolean
  /**
   * Botón de plegar y desplegar en la cabecera.
   * @default true
   */
  collapsible?: boolean
  /** Id del panel, para el `aria-controls` de quien lo abre. */
  id?: string
}

/** Eventos de `GBAppBottomPanel`. */
export interface AppBottomPanelEmits {
  /** Para `v-model:open`: `false` al cerrar (botón o Escape con el foco dentro). */
  'update:open': [open: boolean]
  /** Para `v-model:collapsed`: se pulsó el botón de plegar o desplegar. */
  'update:collapsed': [collapsed: boolean]
  /**
   * Para `v-model:height`: la altura al arrastrar el asa o moverla con el
   * teclado, o `undefined` al volver a la de por defecto.
   */
  'update:height': [height: number | undefined]
}

/** Lo que reciben los slots de `GBAppBottomPanel` (y `bottom`/`bottom-header` de `GBAppShell`). */
export interface AppBottomPanelSlotProps {
  /** El panel está plegado. */
  collapsed: boolean
  /** Cierra el panel. */
  close: () => void
}

/**
 * Props de `GBAppBottomSheet`: panel móvil que sube desde abajo, con un asa
 * para ampliarlo a toda la altura.
 *
 * @example
 * ```vue
 * <GBAppBottomSheet :open="seccion !== null" v-model:expanded="ampliado" label="Capas">
 *   <PanelCapas />
 * </GBAppBottomSheet>
 * ```
 */
export interface AppBottomSheetProps {
  open: boolean
  /** Ampliado a toda la altura (`v-model:expanded`). Al cerrarse, vuelve a su altura. */
  expanded?: boolean
  /**
   * Altura sin ampliar (CSS).
   * @default '60%'
   */
  height?: string
  label?: string
  id?: string
}

/** Eventos de `GBAppBottomSheet`. */
export interface AppBottomSheetEmits {
  /** Se pulsó el asa (para `v-model:expanded`). */
  'update:expanded': [expanded: boolean]
}

/**
 * Props de `GBAppMobileMenu`: lista de secciones que se despliega encima de
 * la barra móvil, con un fondo que la cierra al tocar fuera.
 *
 * @example
 * ```vue
 * <GBAppMobileMenu v-model:open="menu" :sections="secciones" :active-section="seccion" @select="abrir" />
 * ```
 */
export interface AppMobileMenuProps {
  /** Desplegado (`v-model:open`). */
  open: boolean
  /** Secciones; las `hidden` no se muestran. */
  sections: AppSection[]
  /** Sección abierta: se marca con `aria-pressed`. */
  activeSection?: string | null
  /** Id del menú, para el `aria-controls` del botón que lo abre. */
  id?: string
}

/** Eventos de `GBAppMobileMenu`. */
export interface AppMobileMenuEmits {
  /** Se cerró tocando fuera (para `v-model:open`). */
  'update:open': [open: boolean]
  /** Se eligió una sección (el menú no se cierra solo: lo decide quien lo usa). */
  select: [sectionId: string]
}
