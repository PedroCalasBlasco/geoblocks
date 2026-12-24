/** Lo que se sabe del scroll para calcular las filas que se pintan. */
export interface VirtualWindowInput {
  /** Scroll vertical del contenedor, en px. */
  scrollTop: number
  /** Alto visible del contenedor, en px. */
  viewportHeight: number
  /** Alto de una fila, en px (todas iguales). */
  rowHeight: number
  /** Filas en total. */
  count: number
  /** Filas de más que se pintan por encima y por debajo de lo visible. */
  overscan: number
}

/** Filas que se pintan y el hueco que ocupan las demás. */
export interface VirtualWindow {
  /** Primera fila pintada (incluida). */
  start: number
  /** Fila tras la última pintada (excluida). */
  end: number
  /** Alto de las filas sin pintar por encima, en px. */
  paddingTop: number
  /** Alto de las filas sin pintar por debajo, en px. */
  paddingBottom: number
}

/** Lo que se necesita para llevar una fila a la vista. */
export interface RevealInput {
  /** La fila (desde 0, sin la cabecera). */
  index: number
  /** Alto de una fila, en px. */
  rowHeight: number
  /** Scroll vertical actual, en px. */
  scrollTop: number
  /** Alto visible del contenedor, en px. */
  viewportHeight: number
  /** Alto de la cabecera fija, que tapa la parte de arriba de lo visible. */
  headerHeight: number
}

/**
 * Filas que hay que pintar para un scroll dado: las visibles más `overscan`
 * por cada lado, para que no se vea el hueco al hacer scroll deprisa. Con
 * filas de alto fijo, el resto se sustituye por dos huecos del mismo alto,
 * así la barra de scroll mide lo mismo que con todas las filas.
 *
 * @param input - Scroll, alto visible, alto de fila, total y margen.
 * @returns Las filas que se pintan y el alto de los huecos.
 */
export function virtualWindow({
  scrollTop,
  viewportHeight,
  rowHeight,
  count,
  overscan,
}: VirtualWindowInput): VirtualWindow {
  if (count <= 0 || rowHeight <= 0) return { start: 0, end: 0, paddingTop: 0, paddingBottom: 0 }
  const first = Math.floor(Math.max(0, scrollTop) / rowHeight)
  const last = Math.ceil((Math.max(0, scrollTop) + Math.max(0, viewportHeight)) / rowHeight)
  const start = Math.min(Math.max(0, first - overscan), count)
  const end = Math.min(Math.max(start, last + overscan), count)
  return {
    start,
    end,
    paddingTop: start * rowHeight,
    paddingBottom: (count - end) * rowHeight,
  }
}

/**
 * Scroll que deja una fila a la vista moviéndose lo mínimo: si ya se ve
 * entera, el mismo; si está encima, la pone justo bajo la cabecera fija; si
 * está debajo, la pone al pie.
 *
 * @param input - La fila, el alto de fila, el scroll, el alto visible y el de la cabecera.
 * @returns El nuevo scroll vertical, en px.
 */
export function revealScrollTop({
  index,
  rowHeight,
  scrollTop,
  viewportHeight,
  headerHeight,
}: RevealInput): number {
  // Las filas empiezan bajo la cabecera, que también ocupa su sitio en el scroll.
  const top = headerHeight + index * rowHeight
  const bottom = top + rowHeight
  if (top - headerHeight < scrollTop) return Math.max(0, top - headerHeight)
  if (bottom > scrollTop + viewportHeight) return Math.max(0, bottom - viewportHeight)
  return scrollTop
}
