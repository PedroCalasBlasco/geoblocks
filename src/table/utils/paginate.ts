/** Filas que muestra una página: de la `start` a la `end` (contando desde 1, ambas incluidas). */
export interface PageRange {
  /** Primera fila; `0` si no hay filas. */
  start: number
  /** Última fila; `0` si no hay filas. */
  end: number
}

/**
 * Número de páginas: al menos una, aunque no haya filas (la página vacía).
 *
 * @param total - Filas en total.
 * @param pageSize - Filas por página.
 * @returns Las páginas.
 */
export function pageCount(total: number, pageSize: number): number {
  if (pageSize <= 0) return 1
  return Math.max(1, Math.ceil(total / pageSize))
}

/**
 * Lleva una página al intervalo válido (de 1 a la última). Sirve cuando un
 * filtro deja menos filas y la página actual ya no existe.
 *
 * @param page - La página (desde 1).
 * @param total - Filas en total.
 * @param pageSize - Filas por página.
 * @returns La página válida más cercana.
 */
export function clampPage(page: number, total: number, pageSize: number): number {
  const last = pageCount(total, pageSize)
  if (!Number.isFinite(page)) return 1
  return Math.min(Math.max(1, Math.trunc(page)), last)
}

/**
 * Las filas de una página, sin tocar el array original.
 *
 * @param rows - Todas las filas (ya filtradas y ordenadas).
 * @param page - La página (desde 1); fuera de rango, la válida más cercana.
 * @param pageSize - Filas por página.
 * @returns Un array nuevo con las filas de esa página.
 */
export function paginate<Row>(rows: readonly Row[], page: number, pageSize: number): Row[] {
  if (pageSize <= 0) return [...rows]
  const start = (clampPage(page, rows.length, pageSize) - 1) * pageSize
  return rows.slice(start, start + pageSize)
}

/**
 * Filas que muestra una página, para el texto "1–50 de 12.500".
 *
 * @param page - La página (desde 1); fuera de rango, la válida más cercana.
 * @param pageSize - Filas por página.
 * @param total - Filas en total.
 * @returns La primera y la última fila de la página (`0` y `0` si no hay filas).
 */
export function pageRange(page: number, pageSize: number, total: number): PageRange {
  if (total <= 0) return { start: 0, end: 0 }
  if (pageSize <= 0) return { start: 1, end: total }
  const start = (clampPage(page, total, pageSize) - 1) * pageSize + 1
  return { start, end: Math.min(start + pageSize - 1, total) }
}
