/**
 * Props de `GBTablePagination`: la paginación de una tabla, controlada. Muestra
 * qué filas se ven ("1–50 de 12.500"), los botones de primera, anterior,
 * siguiente y última página, y el selector de filas por página.
 *
 * @example
 * ```vue
 * <GBTablePagination v-model:page="page" v-model:page-size="pageSize" :total="total" />
 * ```
 */
export interface TablePaginationProps {
  /** Página actual, desde 1 (`v-model:page`). */
  page: number
  /**
   * Filas por página (`v-model:page-size`). `null` (sin paginar) muestra
   * todas: el rango cubre el total y los botones quedan deshabilitados.
   */
  pageSize: number | null
  /** Filas en total (las que pasan la búsqueda y los filtros). */
  total: number
  /**
   * Opciones del selector de filas por página. Vacío, no hay selector.
   * @default [25, 50, 100]
   */
  pageSizes?: readonly number[]
  /** Deshabilita los controles (p. ej. mientras carga la página siguiente del servidor). */
  disabled?: boolean
  /**
   * Tema. Si se omite, hereda el de `provideTheme` y, si no hay ninguno, oscuro.
   */
  theme?: 'light' | 'dark'
}

/** Eventos de `GBTablePagination`. */
export interface TablePaginationEmits {
  /** Nueva página (para `v-model:page`). */
  'update:page': [page: number]
  /** Nuevas filas por página (para `v-model:page-size`). Quien pagina vuelve a la página 1. */
  'update:pageSize': [pageSize: number]
}
