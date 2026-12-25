import type {
  TableColumn,
  TableDensity,
  TableField,
  TableRowKey,
  TableSelectionMode,
  TableSort,
} from './table'

/**
 * Props de `GBTable`: una tabla de datos controlada. Pinta las filas tal
 * como llegan (ya ordenadas, filtradas o paginadas por el proyecto, o por
 * `useTableState` en el cliente) y avisa de lo que pide el usuario.
 */
export interface TableProps<Row extends object = object> {
  /** Columnas, en orden. */
  columns: TableColumn<Row>[]
  /** Filas que se muestran, ya resueltas. */
  rows: Row[]
  /**
   * Identificador estable de cada fila (para la selección y para que Vue no
   * reutilice filas al reordenar): una propiedad o una función.
   */
  rowKey: TableField<Row> | ((row: Row) => TableRowKey)
  /**
   * Nombre accesible de la tabla (su `<caption>`, oculto a la vista). Sin él,
   * nombra la tabla con `aria-label` o `aria-labelledby` desde fuera.
   */
  caption?: string
  /** Orden actual (`v-model:sort`); `null`, sin orden. @default null */
  sort?: TableSort | null
  /** Claves de las filas seleccionadas (`v-model:selection`). @default [] */
  selection?: TableRowKey[]
  /**
   * Selección: `'single'` selecciona la fila al pulsarla; `'multiple'` añade
   * una casilla por fila y otra en la cabecera para todas las visibles.
   * @default 'none'
   */
  selectionMode?: TableSelectionMode
  /**
   * Las filas se pueden pulsar (`row-clicked`), también con Intro desde el
   * teclado: p. ej. para abrir la ficha de una estación.
   * @default false
   */
  clickableRows?: boolean
  /** Densidad de las filas. @default 'comfortable' */
  density?: TableDensity
  /**
   * Cargando: sin filas, ocupa la tabla el slot `loading` (o un texto); con
   * filas, se quedan y la tabla se anuncia como ocupada.
   * @default false
   */
  loading?: boolean
  /**
   * Mensaje de error: si lo hay, sustituye a las filas (slot `error`). Un
   * texto vacío muestra el mensaje genérico.
   */
  error?: string
  /** Texto cuando no hay filas. Por defecto, "No hay datos" (traducido). */
  emptyText?: string
  /**
   * Alto máximo (CSS): por encima, la tabla hace scroll con la cabecera fija.
   * Sin él, crece con sus filas (o llena su contenedor, si este la limita).
   */
  maxHeight?: string
  /**
   * Virtualiza las filas: solo pinta las visibles (más un margen) y pone
   * huecos del mismo alto en lugar del resto, para miles de filas. Necesita
   * un alto limitado (`maxHeight` o un contenedor con alto) y filas de alto
   * fijo: un slot de celda no debe hacer crecer la fila. La búsqueda del
   * navegador (Ctrl+F) solo encuentra las filas pintadas.
   * @default false
   */
  virtual?: boolean
  /**
   * Las columnas se pueden redimensionar: arrastrando el borde de su
   * cabecera, o con ←/→ desde el teclado; doble clic vuelve al ancho
   * automático. Cada columna puede decir lo contrario con su `resizable`.
   * @default false
   */
  resizable?: boolean
  /**
   * Anchos fijados al redimensionar, en px, por `id` de columna
   * (`v-model:column-widths`). Tienen prioridad sobre el `width` de la
   * columna, y una celda más estrecha que su texto lo corta con "…".
   * @default {}
   */
  columnWidths?: Record<string, number>
  /**
   * Ancho del contenedor, en px, por debajo del cual las filas pasan a ser
   * tarjetas: la primera columna como título y el resto como pares
   * etiqueta–valor (en el orden de su `priority`), con un selector para
   * ordenar. Sin ella, la tabla siempre hace scroll horizontal. En tarjetas
   * no se virtualiza: conviene paginar si hay muchas filas.
   */
  cardsBelow?: number
  /**
   * Tema. Si se omite, hereda el de `provideTheme` y, si no hay ninguno, oscuro.
   */
  theme?: 'light' | 'dark'
}

/** Eventos de `GBTable`. */
export interface TableEmits<Row extends object = object> {
  /** Para `v-model:sort`: el usuario pulsó una cabecera ordenable. */
  'update:sort': [sort: TableSort | null]
  /** Para `v-model:column-widths`: los anchos tras redimensionar una columna. */
  'update:columnWidths': [widths: Record<string, number>]
  /** Para `v-model:selection`: las claves seleccionadas tras el cambio. */
  'update:selection': [selection: TableRowKey[]]
  /** Se pulsó una fila (con `clickableRows`), con el ratón o con Intro. */
  'row-clicked': [row: Row]
  /** El ratón entró en una fila (`null` al salir de la tabla): p. ej. para resaltarla en el mapa. */
  'row-hovered': [row: Row | null]
  /** Se pulsó un botón de una columna de acciones (`cell: { type: 'actions' }`). */
  'row-action': [action: string, row: Row]
}

/** Lo que recibe el slot `#cell-<id>` de una columna. */
export interface TableCellSlotProps<Row extends object = object> {
  /** La fila. */
  row: Row
  /** La columna. */
  column: TableColumn<Row>
  /** El valor de la celda, sin formatear. */
  value: unknown
  /** El valor ya formateado, como lo pintaría la tabla. */
  formatted: string
}

/** Lo que recibe el slot `error`. */
export interface TableErrorSlotProps {
  /** El mensaje de la prop `error`. */
  message: string
}
