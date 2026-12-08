import { PATTERN_SIZE, type PatternKind } from '@/core/utils/patterns'

/**
 * Las tramas como fondos CSS, para la leyenda: degradados que se repiten con
 * la misma separación que la tesela de los mapas. A diferencia de un SVG en
 * una data URL, admiten colores `var(--gb-*)`, que la leyenda no resuelve.
 */

/** Grosor de las líneas, en px (el de la tesela). */
const LINE = 1.5
/** Radio de los puntos, en px (el de la tesela). */
const DOT = 1.8
/** Separación de las diagonales: la diagonal de la tesela entre dos. */
const DIAGONAL_STEP = PATTERN_SIZE / Math.SQRT2

/**
 * Fondo CSS (`background-image`) de una trama, que se pinta encima del color
 * de fondo.
 *
 * @param kind - La trama.
 * @param color - Color CSS de la trama (también `var(--gb-*)`).
 * @returns Uno o varios degradados, separados por comas.
 */
export function patternBackground(kind: PatternKind, color: string): string {
  const half = PATTERN_SIZE / 2
  const from = half - LINE / 2
  const to = half + LINE / 2
  function stripes(angle: number): string {
    return (
      `repeating-linear-gradient(${angle}deg, transparent 0 ${from}px, ` +
      `${color} ${from}px ${to}px, transparent ${to}px ${PATTERN_SIZE}px)`
    )
  }
  function diagonal(angle: number): string {
    const step = round(DIAGONAL_STEP)
    return `repeating-linear-gradient(${angle}deg, ${color} 0 ${LINE}px, transparent ${LINE}px ${step}px)`
  }
  switch (kind) {
    // Las bandas van perpendiculares al ángulo: `-45deg` dibuja «/», como la tesela.
    case 'diagonal':
      return diagonal(-45)
    case 'diagonal-reverse':
      return diagonal(45)
    case 'horizontal':
      return stripes(0)
    case 'vertical':
      return stripes(90)
    case 'grid':
      return `${stripes(0)}, ${stripes(90)}`
    case 'dots':
      return (
        `radial-gradient(circle at ${half}px ${half}px, ${color} ${DOT}px, transparent ${DOT}px) ` +
        `0 0 / ${PATTERN_SIZE}px ${PATTERN_SIZE}px`
      )
  }
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
