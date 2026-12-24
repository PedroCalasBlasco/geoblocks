import type { TableColumn, TablePinSide } from '@/table/types/table'
import { defined } from '@/core/utils/defined'
import { columnWidth } from './cells'

/** Cómo se coloca una columna: su ancho y, si está fija, en qué lado y a qué distancia. */
export interface ColumnLayout {
  /** Ancho CSS (`'120px'`, `'20%'`); sin él, el que pida su contenido. */
  width?: string
  /**
   * El ancho es exacto (lo fijó el usuario al redimensionar): la celda no
   * crece con su contenido y lo corta con puntos suspensivos.
   */
  isExact: boolean
  /** Lado en que queda fija al hacer scroll horizontal. */
  pinned?: TablePinSide
  /** Distancia a su borde, en px: la suma de las columnas fijas que tiene delante. */
  offset?: number
  /** Es la última fija de su lado: lleva la sombra que la separa de las que pasan por debajo. */
  isPinEdge: boolean
  /** Ancho actual en px: el fijado o, si no, el medido (`0` si no se conoce). */
  size: number
}

/** Lo que necesita `columnLayouts`. */
export interface ColumnLayoutsInput<Row extends object> {
  /** Las columnas, en orden. */
  columns: readonly TableColumn<Row>[]
  /** Anchos fijados al redimensionar, en px, por `id` de columna. */
  widths: Readonly<Record<string, number>>
  /** Ancho medido de cada columna, en px y en el orden de `columns` (`0` si no se conoce). */
  measured: readonly number[]
  /** Ancho medido de la columna de casillas; `undefined` si no la hay. */
  selectWidth?: number
}

/** Colocación de la columna de casillas y de cada columna, en orden. */
export interface ColumnLayouts {
  /** La columna de casillas, si la hay: fija al inicio cuando lo está alguna columna. */
  select?: ColumnLayout
  columns: ColumnLayout[]
}

/**
 * Lado fijo de cada columna: el que declara con `pinned`. Si ninguna lo
 * declara, la primera queda fija al inicio (para no perder de vista qué fila
 * es al hacer scroll horizontal), salvo que diga `pinned: false`.
 *
 * @param columns - Las columnas, en orden.
 * @returns El lado de cada una, en el mismo orden (`undefined`, no fija).
 */
export function pinnedSides<Row extends object>(
  columns: readonly TableColumn<Row>[],
): (TablePinSide | undefined)[] {
  const declared = columns.map((column) => column.pinned || undefined)
  if (declared.some(Boolean) || columns[0]?.pinned === false) return declared
  return columns.map((_, index) => (index === 0 ? 'start' : undefined))
}

/**
 * Colocación de las columnas: el ancho de cada una (el fijado al
 * redimensionar o su `width`) y, para las fijas, la distancia a su borde,
 * que es la suma de los anchos medidos de las fijas del mismo lado que tiene
 * delante. La columna de casillas va fija al inicio si alguna lo está.
 *
 * @param input - Columnas, anchos fijados, anchos medidos y el de las casillas.
 * @returns La colocación de las casillas y de cada columna.
 */
export function columnLayouts<Row extends object>({
  columns,
  widths,
  measured,
  selectWidth,
}: ColumnLayoutsInput<Row>): ColumnLayouts {
  const sides = pinnedSides(columns)
  const hasStart = sides.includes('start')
  const layouts = columns.map((column, index) =>
    widthLayout(column, widths[column.id], measured[index] ?? 0),
  )

  let start = hasStart ? (selectWidth ?? 0) : 0
  sides.forEach((side, index) => {
    if (side !== 'start') return
    Object.assign(defined(layouts[index], 'colocación de la columna'), {
      pinned: side,
      offset: start,
    })
    start += measured[index] ?? 0
  })
  let end = 0
  for (let index = sides.length - 1; index >= 0; index--) {
    if (sides[index] !== 'end') continue
    Object.assign(defined(layouts[index], 'colocación de la columna'), {
      pinned: 'end',
      offset: end,
    })
    end += measured[index] ?? 0
  }

  markEdge(layouts, sides.lastIndexOf('start'))
  markEdge(layouts, sides.indexOf('end'))
  const select: ColumnLayout | undefined =
    selectWidth === undefined
      ? undefined
      : hasStart
        ? { isExact: false, pinned: 'start', offset: 0, isPinEdge: false, size: selectWidth }
        : { isExact: false, isPinEdge: false, size: selectWidth }
  return { select, columns: layouts }
}

/**
 * Estilo en línea de una celda según su colocación: ancho (exacto, si se
 * redimensionó) y distancia al borde si es fija. Va en `:style` porque se
 * calcula al medir.
 *
 * @param layout - La colocación de su columna.
 * @returns Las propiedades CSS.
 */
export function cellStyle(layout: ColumnLayout | undefined): Record<string, string> {
  if (!layout) return {}
  const style: Record<string, string> = {}
  if (layout.width) style.width = layout.width
  if (layout.isExact && layout.width) {
    style.minWidth = layout.width
    style.maxWidth = layout.width
  }
  if (layout.pinned === 'start') style.insetInlineStart = `${layout.offset ?? 0}px`
  if (layout.pinned === 'end') style.insetInlineEnd = `${layout.offset ?? 0}px`
  return style
}

/**
 * Clases de una celda según su colocación: fija (y de qué lado), borde de
 * las fijas y ancho exacto.
 *
 * @param layout - La colocación de su columna.
 * @param block - El bloque BEM de la celda (`'gb-table'`, `'gb-table-header-cell'`).
 * @returns Las clases.
 */
export function cellClasses(layout: ColumnLayout | undefined, block: string): string[] {
  if (!layout) return []
  const classes: string[] = []
  if (layout.pinned) classes.push(`${block}--pinned`, `${block}--pinned-${layout.pinned}`)
  if (layout.isPinEdge && layout.pinned) classes.push(`${block}--pin-edge-${layout.pinned}`)
  if (layout.isExact) classes.push(`${block}--exact`)
  return classes
}

function widthLayout<Row extends object>(
  column: TableColumn<Row>,
  fixed: number | undefined,
  measured: number,
): ColumnLayout {
  if (fixed !== undefined) {
    return { width: `${fixed}px`, isExact: true, isPinEdge: false, size: fixed }
  }
  return { width: columnWidth(column.width), isExact: false, isPinEdge: false, size: measured }
}

function markEdge(layouts: ColumnLayout[], index: number): void {
  const layout = layouts[index]
  if (layout) layout.isPinEdge = true
}
