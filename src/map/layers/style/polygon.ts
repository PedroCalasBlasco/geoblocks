import { PATTERN_KINDS } from '@/core/utils/patterns'
import type {
  ColorValue,
  NumberValue,
  PolygonExtrusionStyle,
  PolygonPatternKind,
  PolygonPatternStyle,
  StyleValue,
} from '@/map/types/style'
import { isStyleInterpolate, mapStyleValue, usesZoom } from '@/map/utils/styleExpressions'

/**
 * Resolución de la trama y la extrusión de los polígonos: los valores por
 * defecto y las comprobaciones, comunes a los dos motores.
 */

/** Valores por defecto de la extrusión. */
export const POLYGON_EXTRUSION_DEFAULTS = {
  base: 0,
  opacity: 0.9,
} as const

/** Tramas válidas, con la que no pinta nada. */
const PATTERN_VALUES: readonly string[] = [...PATTERN_KINDS, 'none']

/** La trama de un polígono, con todo resuelto. */
export interface ResolvedPolygonPattern {
  /** La trama; sin zoom ni interpolación. */
  kind: StyleValue<PolygonPatternKind>
  /** Color de la trama; sin zoom. */
  color: ColorValue
}

/** La extrusión de un polígono, con todo resuelto. */
export interface ResolvedPolygonExtrusion {
  height: NumberValue
  base: NumberValue
  color: ColorValue
  opacity: number
}

/** Cómo resolver los colores (tokens del tema incluidos) de un valor del estilo. */
type ColorMapper = (value: ColorValue) => ColorValue

/**
 * Resuelve la trama de un polígono.
 *
 * @param pattern - La de `PolygonStyle.pattern`.
 * @param fill - Color del relleno ya resuelto: el de la trama sin color propio.
 * @param color - Cómo resolver sus colores.
 * @returns La trama, o `null` si no tiene.
 * @throws Si una trama no existe, si la trama se interpola o si ella o su color dependen del
 *   zoom (van en la imagen de la tesela en MapLibre, como los marcadores).
 */
export function resolvePolygonPattern(
  pattern: PolygonPatternStyle | undefined,
  fill: ColorValue,
  color: ColorMapper,
): ResolvedPolygonPattern | null {
  if (!pattern) return null
  const { kind } = pattern
  if (typeof kind === 'object' && (usesZoom(kind) || isStyleInterpolate(kind))) {
    throw new Error('La trama de un polígono puede depender de los datos, pero no del zoom.')
  }
  mapStyleValue(kind, (output) => {
    if (!PATTERN_VALUES.includes(output)) {
      throw new Error(`Trama desconocida: «${output}». Usa ${PATTERN_VALUES.join(', ')}.`)
    }
    return output
  })
  const patternColor = pattern.color === undefined ? fill : color(pattern.color)
  if (typeof patternColor === 'object' && usesZoom(patternColor)) {
    throw new Error('El color de la trama de un polígono no puede depender del zoom.')
  }
  return { kind, color: patternColor }
}

/**
 * Resuelve la extrusión de un polígono.
 *
 * @param extrusion - La de `PolygonStyle.extrusion`.
 * @param fill - Color del relleno ya resuelto: el de la extrusión sin color propio.
 * @param color - Cómo resolver sus colores.
 * @param hasPattern - Si el polígono tiene trama, que no se combina con la extrusión.
 * @returns La extrusión, o `null` si no tiene.
 * @throws Si el polígono también tiene trama o si la opacidad no va de 0 a 1.
 */
export function resolvePolygonExtrusion(
  extrusion: PolygonExtrusionStyle | undefined,
  fill: ColorValue,
  color: ColorMapper,
  hasPattern: boolean,
): ResolvedPolygonExtrusion | null {
  if (!extrusion) return null
  if (hasPattern) {
    throw new Error('Un polígono no puede tener a la vez trama (`pattern`) y extrusión.')
  }
  const opacity = extrusion.opacity ?? POLYGON_EXTRUSION_DEFAULTS.opacity
  if (!(opacity >= 0 && opacity <= 1)) {
    throw new Error('La opacidad de la extrusión (`extrusion.opacity`) va de 0 a 1.')
  }
  return {
    height: extrusion.height,
    base: extrusion.base ?? POLYGON_EXTRUSION_DEFAULTS.base,
    color: extrusion.color === undefined ? fill : color(extrusion.color),
    opacity,
  }
}
