import { onMounted, onUpdated, type Ref } from 'vue'

/** Filas que salta Re Pág / Av Pág. */
const PAGE_ROWS = 10
/** Controles que reciben el foco en lugar de su celda (patrón grid de WAI-ARIA). */
const CONTROL_SELECTOR = 'input, button, a[href], select, textarea'

/** Tecla de activación de una celda de datos. */
export type GridActivationKey = 'Enter' | ' '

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
 *
 * @param options - La tabla, si está activa y qué hacer al activar una celda.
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
    const target = targetOf(event, table.rows.length)
    if (!target) return
    event.preventDefault()
    moveTo(target.row, target.column)
  }

  function handleFocusin(event: FocusEvent): void {
    if (!options.isEnabled() || !(event.target instanceof Element)) return
    const cell = event.target.closest('td, th')
    const row = cell?.parentElement
    if (!(cell instanceof HTMLTableCellElement) || !(row instanceof HTMLTableRowElement)) return
    activeRow = row.rowIndex
    activeColumn = cell.cellIndex
    sync()
  }

  /** Celda de destino de una tecla de movimiento; `undefined` si la tecla no mueve. */
  function targetOf(
    event: KeyboardEvent,
    rowCount: number,
  ): { row: number; column: number } | undefined {
    const last = rowCount - 1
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

  function activate(event: KeyboardEvent, table: HTMLTableElement): void {
    // Sobre un control (botón de orden, casilla), la tecla es suya.
    if (!(event.target instanceof HTMLTableCellElement)) return
    const headerRows = table.tHead?.rows.length ?? 0
    if (activeRow < headerRows) return
    event.preventDefault()
    options.onActivate(activeRow - headerRows, event.key as GridActivationKey)
  }

  function moveTo(row: number, column: number): void {
    const rows = options.table.value?.rows
    if (!rows?.length) return
    activeRow = clamp(row, rows.length - 1)
    activeColumn = clamp(column, (rows[activeRow]?.cells.length ?? 1) - 1)
    sync()
    focusTargetOf(cellAt(activeRow, activeColumn))?.focus()
  }

  /** Deja una sola parada de tabulador: la de la celda activa. */
  function sync(): void {
    const table = options.table.value
    if (!table) return
    const isEnabled = options.isEnabled()
    activeRow = clamp(activeRow, table.rows.length - 1)
    activeColumn = clamp(activeColumn, (table.rows[activeRow]?.cells.length ?? 1) - 1)
    for (const row of Array.from(table.rows)) {
      for (const cell of Array.from(row.cells)) {
        const isActive = row.rowIndex === activeRow && cell.cellIndex === activeColumn
        setTabStop(cell, isEnabled, isActive)
      }
    }
  }

  function cellAt(row: number, column: number): HTMLTableCellElement | undefined {
    return options.table.value?.rows[row]?.cells[column]
  }

  return { handleKeydown, handleFocusin }
}

function setTabStop(cell: HTMLTableCellElement, isEnabled: boolean, isActive: boolean): void {
  const control = cell.querySelector<HTMLElement>(CONTROL_SELECTOR)
  if (!isEnabled) {
    cell.removeAttribute('tabindex')
    control?.removeAttribute('tabindex')
    return
  }
  const tabIndex = isActive ? '0' : '-1'
  if (control) {
    cell.removeAttribute('tabindex')
    control.setAttribute('tabindex', tabIndex)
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
