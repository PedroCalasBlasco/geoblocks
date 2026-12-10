import type { PatternColors, PatternKind } from '@/core/utils/patterns'
import { withAlpha } from './color'

/**
 * Tramas de las series rellenas (barras, áreas y bandas): con `patterns`, cada
 * una lleva una trama distinta además de su color. Las tramas y su tesela son
 * comunes con los mapas (`@/core/utils/patterns`); aquí, sus colores.
 */

/** Una trama de una serie. */
export type ChartPatternKind = PatternKind

/** Opacidad a partir de la cual el relleno se considera opaco (barras). */
const OPAQUE = 0.6

/**
 * Colores de la tesela: el fondo es el relleno de la serie y la trama...
 *
 * - En rellenos opacos (barras), del color de la superficie: contrasta con
 *   la serie tanto como la serie con el fondo (≥ 3:1, ver tokens.spec.ts).
 * - En rellenos translúcidos (áreas, bandas), del color de la serie: sobre
 *   un relleno casi del color del fondo, una trama clara no se vería.
 */
export function patternColors(color: string, opacity: number, surface: string): PatternColors {
  return {
    background: withAlpha(color, opacity),
    stroke: opacity >= OPAQUE ? surface : color,
  }
}
