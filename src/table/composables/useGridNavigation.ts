import { nextTick, onMounted, onUpdated, type Ref } from 'vue'

/** Filas que salta Re Pág / Av Pág. */
const PAGE_ROWS = 10
/**
 * Controles que reciben el foco en lugar de su celda (patrón grid de
 * WAI-ARIA). Los desactivados no pueden recibirlo.
 */
const CONTROL_SELECTOR =
  'input:not(:disabled), button:not(:disabled), a[href], select:not(:disabled), textarea:not(:disabled)'
/** Fila que no cuenta (los huecos de una tabla virtualizada). */
const NO_ROW = -1

/** Tecla de activación de una celda de datos. */
export type GridActivationKey = 'Enter' | ' '

/**
 * Para una tabla virtualizada, donde no todas las filas están en el DOM:
 * cada `<tr>` lleva su posición en `aria-rowindex` (desde 1, con la cabecera)
 * y la tabla sabe cuántas hay y cómo pintar una que no se ve.
 */
export interface GridVirtualRows {
  /** La tabla está virtualizada ahora. */
  isEnabled: () => boolean
  /** Filas en total, con las de cabecera. */
  rowCount: () => number
  /** Lleva a la vista (y al DOM) la fila `rowIndex`, desde 0 y con las de cabecera. */
  reveal: (rowIndex: number) => void
}

/** Qué necesita `useGridNavigation`. */
export interface GridNavigationOptions {
  /** La tabla. */
  table: Ref<HTMLTableElement | null>
  /** La tabla es un grid (tiene celdas interactivas); si no, no toca el foco. */
  isEnabled: () => boolean
  /**
   * Intro o espacio sobre una celda de datos que no es un control (sobre un
   * botón o una casilla actúan ellos). `rowIndex` cuenta desde la primera fila del cuerpo.
   */
  onActivate: (rowIndex: number, key: GridActivationKey) => void
  /** Filas virtualizadas; sin ellas, todas las filas están en el DOM. */
  virtual?: GridVirtualRows
}

/** Manejadores que la tabla conecta a su `<table>`. */
export interface GridNavigation {
  /** Mueve la celda activa con las flechas, Inicio/Fin y Re Pág/Av Pág, y activa con Intro/espacio. */
  handleKeydown: (event: KeyboardEvent) => void
  /** La celda que recibe el foco (con el ratón o el tabulador) pasa a ser la activa. */
  handleFocusin: (event: FocusEvent) => void
}

/**
 * Navegación con el teclado de una tabla con `role="grid"`, según el patrón
 * de WAI-ARIA: una sola parada de tabulador (la celda activa, o el control
 * que contiene) y las flechas para moverse. Lee la tabla del DOM
 * (`table.rows` / `row.cells`), así que vale para cualquier número de filas
 * de cabecera, y la fila de estado (vacía, cargando) también se recorre.
 * Virtualizada, cuenta las filas por su `aria-rowindex` y pide pintar la de
 * destino antes de darle el foco.
 *
 * @param options - La tabla, si está activa, qué hacer al activar una celda y las filas virtuales.
 * @returns Los manejadores de teclado y de foco.
 */
export function useGridNavigation(options: GridNavigationOptions): GridNavigation {
  let activeRow = 0
  let activeColumn = 0

  onMounted(sync)
  onUpdated(sync)

  function handleKeydown(event: KeyboardEvent): void {
    const table = options.table.value
    if (!table || !options.isEnabled()) return
    if (event.key === 'Enter' || event.key === ' ') return activate(event, table)
    if (moveWithinCell(event)) return
    const target = targetOf(event, rowCount())
    if (!target) return
    event.preventDefault()
    void moveTo(target.row, target.column)
  }

  function handleFocusin(event: FocusEvent): void {
    if (!options.isEnabled() || !(event.target instanceof Element)) return
    const cell = event.target.closest('td, th')
    const row = cell?.parentElement
    if (!(cell instanceof HTMLTableCellElement) || !(row instanceof HTMLTableRowElement)) return
    const index = indexOf(row)
    if (index === NO_ROW) return
    activeRow = index
    activeColumn = cell.cellIndex
    sync()
  }

  /** Celda de destino de una tecla de movimiento; `undefined` si la tecla no mueve. */
  function targetOf(
    event: KeyboardEvent,
    count: number,
  ): { row: number; column: number } | undefined {
    const last = count - 1
    const isCtrl = event.ctrlKey || event.metaKey
    switch (event.key) {
      case 'ArrowRight':
        return { row: activeRow, column: activeColumn + 1 }
      case 'ArrowLeft':
        return { row: activeRow, column: activeColumn - 1 }
      case 'ArrowDown':
        return { row: activeRow + 1, column: activeColumn }
      case 'ArrowUp':
        return { row: activeRow - 1, column: activeColumn }
      case 'PageDown':
        return { row: Math.min(activeRow + PAGE_ROWS, last), column: activeColumn }
      case 'PageUp':
        return { row: Math.max(activeRow - PAGE_ROWS, 0), column: activeColumn }
      case 'Home':
        return { row: isCtrl ? 0 : activeRow, column: 0 }
      case 'End':
        return { row: isCtrl ? last : activeRow, column: Number.MAX_SAFE_INTEGER }
      default:
        return undefined
    }
  }

  /**
   * Izquierda/derecha entre los controles de una misma celda (los botones de
   * una celda de acciones), antes de pasar a la celda vecina.
   * @returns `true` si el foco se quedó en la celda.
   */
  function moveWithinCell(event: KeyboardEvent): boolean {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return false
    if (!(event.target instanceof HTMLElement)) return false
    const cell = event.target.closest('td, th')
    if (!cell) return false
    const controls = Array.from(cell.querySelectorAll<HTMLElement>(CONTROL_SELECTOR))
    const index = controls.indexOf(event.target)
    if (index === -1) return false
    // En un idioma de derecha a izquierda, la flecha derecha va hacia el inicio.
    const isRtl = getComputedStyle(cell).direction === 'rtl'
    const step = (event.key === 'ArrowRight') !== isRtl ? 1 : -1
    const next = controls[index + step]
    if (!next) return false
    event.preventDefault()
    next.focus()
    return true
  }

  function activate(event: KeyboardEvent, table: HTMLTableElement): void {
    // Sobre un control (botón de orden, casilla), la tecla es suya.
    if (!(event.target instanceof HTMLTableCellElement)) return
    const headerRows = table.tHead?.rows.length ?? 0
    if (activeRow < headerRows) return
    event.preventDefault()
    options.onActivate(activeRow - headerRows, event.key as GridActivationKey)
  }

  async function moveTo(row: number, column: number): Promise<void> {
    const count = rowCount()
    if (!count) return
    activeRow = clamp(row, count - 1)
    if (!rowAt(activeRow) && isVirtual()) {
      options.virtual?.reveal(activeRow)
      await nextTick()
    }
    activeColumn = clamp(column, (rowAt(activeRow)?.cells.length ?? 1) - 1)
    sync()
    focusTargetOf(rowAt(activeRow)?.cells[activeColumn])?.focus()
  }

  /**
   * Deja una sola parada de tabulador: la de la celda activa. Si su fila no
   * está pintada (se apartó con el scroll), la de la fila pintada más cercana,
   * para que el tabulador siga entrando en la tabla.
   */
  function sync(): void {
    const table = options.table.value
    if (!table) return
    const isEnabled = options.isEnabled()
    activeRow = clamp(activeRow, rowCount() - 1)
    const tabRow = rowAt(activeRow) ?? nearestRow(table, activeRow)
    const tabColumn = clamp(activeColumn, (tabRow?.cells.length ?? 1) - 1)
    for (const row of Array.from(table.rows)) {
      const isRow = row === tabRow
      for (const cell of Array.from(row.cells)) {
        setTabStop(
          cell,
          isEnabled && indexOf(row) !== NO_ROW,
          isRow && cell.cellIndex === tabColumn,
        )
      }
    }
  }

  function isVirtual(): boolean {
    return options.virtual?.isEnabled() ?? false
  }

  function rowCount(): number {
    if (isVirtual()) return options.virtual?.rowCount() ?? 0
    return options.table.value?.rows.length ?? 0
  }

  /** Posición de una fila en la tabla entera (desde 0); `NO_ROW` en los huecos. */
  function indexOf(row: HTMLTableRowElement): number {
    if (!isVirtual()) return row.rowIndex
    const index = Number(row.getAttribute('aria-rowindex'))
    return index > 0 ? index - 1 : NO_ROW
  }

  /** La fila `index` si está en el DOM. */
  function rowAt(index: number): HTMLTableRowElement | undefined {
    const rows = options.table.value?.rows
    if (!rows) return undefined
    if (!isVirtual()) return rows[index]
    return Array.from(rows).find((row) => indexOf(row) === index)
  }

  function nearestRow(table: HTMLTableElement, index: number): HTMLTableRowElement | undefined {
    let nearest: HTMLTableRowElement | undefined
    for (const row of Array.from(table.rows)) {
      const position = indexOf(row)
      if (position === NO_ROW) continue
      if (!nearest || Math.abs(position - index) < Math.abs(indexOf(nearest) - index)) {
        nearest = row
      }
    }
    return nearest
  }

  return { handleKeydown, handleFocusin }
}

/**
 * La parada de tabulador de una celda: la propia celda o, si los tiene, sus
 * controles (todos: con varios, el tabulador los recorre antes de salir).
 */
function setTabStop(cell: HTMLTableCellElement, isEnabled: boolean, isActive: boolean): void {
  const controls = Array.from(cell.querySelectorAll<HTMLElement>(CONTROL_SELECTOR))
  if (!isEnabled) {
    cell.removeAttribute('tabindex')
    for (const control of controls) control.removeAttribute('tabindex')
    return
  }
  const tabIndex = isActive ? '0' : '-1'
  if (controls.length) {
    cell.removeAttribute('tabindex')
    for (const control of controls) control.setAttribute('tabindex', tabIndex)
  } else {
    cell.setAttribute('tabindex', tabIndex)
  }
}

function focusTargetOf(cell: HTMLTableCellElement | undefined): HTMLElement | undefined {
  if (!cell) return undefined
  return cell.querySelector<HTMLElement>(CONTROL_SELECTOR) ?? cell
}

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), Math.max(max, 0))
}
