import { formatDate, formatNumber, MISSING_VALUE } from './format'

/**
 * Piezas comunes para exportar CSV (gráficas y tablas): escapar celdas,
 * elegir los separadores según el idioma, escribir números y fechas que
 * cualquier hoja de cálculo entienda, y descargarlo con BOM para Excel.
 */

/** Separadores de un CSV. */
export interface CsvSeparators {
  /** Entre columnas. */
  separator: string
  /** Decimal de los números. */
  decimal: '.' | ','
}

/** Separadores pedidos por el proyecto; los que falten salen del idioma. */
export interface CsvSeparatorOptions {
  /** Separador de columnas. @default `';'` si el idioma usa coma decimal (español); si no, `','` */
  separator?: string
  /** Separador decimal. @default el del idioma (`','` en español) */
  decimalSeparator?: '.' | ','
}

/** Decimales máximos de un número en el CSV: más que cualquier formato, sin ruido de coma flotante. */
const MAX_DECIMALS = 6
/** Marca de orden de bytes: sin ella, Excel abre el UTF-8 como ANSI y estropea tildes y "m³/s". */
const BOM = '\uFEFF'

/**
 * Separadores para el idioma: en español `;` entre columnas y coma decimal
 * (para que Excel lo abra bien con doble clic); en inglés `,` y punto.
 *
 * @param intlLocale - Etiqueta BCP 47 del idioma (`'es-ES'`).
 * @param options - Separadores fijados por el proyecto.
 * @returns Los dos separadores.
 * @throws Si el separador de columnas coincide con el decimal.
 */
export function csvSeparators(
  intlLocale: string,
  options: CsvSeparatorOptions = {},
): CsvSeparators {
  const decimal =
    options.decimalSeparator ??
    (formatNumber(1.5, { locale: intlLocale }).includes(',') ? ',' : '.')
  const separator = options.separator ?? (decimal === ',' ? ';' : ',')
  if (separator === decimal) {
    throw new Error('[GeoBlocks] El separador de columnas no puede ser el separador decimal.')
  }
  return { separator, decimal }
}

/**
 * Celda de texto escapada según RFC 4180. Además, un texto que empieza por
 * `=`, `+`, `-` o `@` se precede de `'`: si no, Excel lo ejecutaría como
 * fórmula (inyección CSV con nombres o categorías hostiles).
 *
 * @param text - El texto.
 * @param separator - El separador de columnas.
 * @returns La celda lista para el CSV.
 */
export function csvText(text: string, separator: string): string {
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text
  return safe.includes(separator) || /["\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/**
 * Número sin separador de miles y con hasta 6 decimales; vacío si falta.
 *
 * @param value - El número.
 * @param decimal - El separador decimal.
 * @returns La celda.
 */
export function csvNumber(value: number | null | undefined, decimal: '.' | ','): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return ''
  return formatNumber(value, {
    locale: 'en-US',
    useGrouping: false,
    maximumFractionDigits: MAX_DECIMALS,
  }).replace('.', decimal)
}

/**
 * Fecha en hora local como `aaaa-mm-dd hh:mm` (con segundos si se piden):
 * la entiende cualquier hoja de cálculo y se ordena como texto. Vacía si falta.
 *
 * @param date - La fecha (o milisegundos).
 * @param withSeconds - Añadir los segundos.
 * @returns La celda.
 */
export function csvDate(date: Date | number | null | undefined, withSeconds = false): string {
  if (date === null || date === undefined) return ''
  const pattern = withSeconds ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd HH:mm'
  const text = formatDate(date, { pattern })
  return text === MISSING_VALUE ? '' : text
}

/**
 * Une las filas de celdas ya escapadas en un CSV, con CRLF entre filas (RFC 4180).
 *
 * @param rows - Las filas, con sus celdas.
 * @param separator - El separador de columnas.
 * @returns El texto del CSV.
 */
export function joinCsv(rows: readonly (readonly string[])[], separator: string): string {
  return rows.map((cells) => cells.join(separator)).join('\r\n')
}

/**
 * Descarga un CSV como archivo, con BOM para que Excel respete las tildes.
 *
 * @param csv - El texto del CSV.
 * @param fileName - Nombre del archivo, sin extensión.
 */
export function downloadCsv(csv: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([BOM, csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${fileName}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url))
}
