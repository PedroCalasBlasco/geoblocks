import { formatNumber } from '@/core/utils/format'
import type { FeatureProperties } from '@/map/utils/styleExpressions'

/**
 * Plantillas de texto de las etiquetas (`LabelStyle.text`): texto fijo con
 * propiedades del elemento entre llaves, como `'{nombre} ({caudal} m³/s)'`.
 * La misma plantilla se traduce a una expresión de MapLibre y se evalúa en JS
 * para Leaflet, con el mismo formato de los números.
 */

/** Un trozo de la plantilla: texto fijo o el valor de una propiedad. */
export type LabelTextPart = string | { property: string }

/** Cómo se escriben los números del texto. */
export interface LabelNumberFormat {
  /** Idioma de `Intl` (`'es-ES'`, `'en-GB'`...). */
  locale: string
  /** Decimales máximos. */
  decimals: number
}

const PLACEHOLDER = /\{([^{}]+)\}/g

/**
 * Divide una plantilla en texto fijo y propiedades. Unas llaves sin cerrar se
 * quedan como texto.
 *
 * @param template - Plantilla, p. ej. `'{nombre} ({caudal} m³/s)'`.
 * @returns Los trozos en orden, sin trozos de texto vacíos.
 */
export function parseLabelTemplate(template: string): LabelTextPart[] {
  const parts: LabelTextPart[] = []
  let last = 0
  for (const match of template.matchAll(PLACEHOLDER)) {
    const start = match.index
    if (start > last) parts.push(template.slice(last, start))
    parts.push({ property: (match[1] ?? '').trim() })
    last = start + match[0].length
  }
  if (last < template.length) parts.push(template.slice(last))
  return parts
}

/**
 * Escribe el texto de un elemento: los números con el formato del idioma, el
 * resto como texto y lo que falta, vacío (igual que la expresión de MapLibre).
 *
 * @param parts - Trozos de la plantilla (`parseLabelTemplate`).
 * @param properties - Propiedades del elemento.
 * @param format - Idioma y decimales de los números.
 * @returns El texto (puede quedar vacío o solo con espacios: entonces no se pinta).
 */
export function formatLabelText(
  parts: LabelTextPart[],
  properties: FeatureProperties,
  format: LabelNumberFormat,
): string {
  return parts
    .map((part) => (typeof part === 'string' ? part : valueText(properties[part.property])))
    .join('')

  function valueText(value: unknown): string {
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) return ''
      return formatNumber(value, { locale: format.locale, maximumFractionDigits: format.decimals })
    }
    if (value === null || value === undefined) return ''
    return typeof value === 'object' ? JSON.stringify(value) : String(value)
  }
}

/**
 * Fuentes de las etiquetas, en orden de preferencia: las del sistema, como el
 * resto de la interfaz (`--gb-font-family`). Las mismas en los dos motores.
 */
export const LABEL_FONT_FAMILIES = ['system-ui', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial']
