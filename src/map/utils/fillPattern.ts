import { PATTERN_KINDS, type PatternKind } from '@/core/utils/patterns'

/**
 * Las tramas de los polígonos (`PolygonStyle.pattern`) en MapLibre: la capa
 * `fill-pattern` pide cada tesela por un id con la trama y su color, y se
 * dibuja la primera vez que la pide (ver `maplibreMarkers.ts`), sobre fondo
 * transparente: el relleno va en su propia capa, debajo.
 */

/** Prefijo de los ids de imagen de las tramas. */
export const PATTERN_IMAGE_PREFIX = 'gb-pattern'

/** Separador de los campos del id. */
export const PATTERN_IMAGE_SEPARATOR = '|'

/** Una tesela de trama: cuál y de qué color. */
export interface PatternImage {
  kind: PatternKind | 'none'
  color: string
}

/**
 * Id de la imagen de una trama.
 *
 * @param kind - La trama (`'none'`, una tesela vacía).
 * @param color - Color CSS de la trama.
 */
export function patternImageId(kind: PatternKind | 'none', color: string): string {
  return [PATTERN_IMAGE_PREFIX, kind, color].join(PATTERN_IMAGE_SEPARATOR)
}

/**
 * Lee un id de imagen de trama.
 *
 * @param id - Id que pide MapLibre.
 * @returns La trama y su color, o `null` si el id no es de una trama o no se entiende.
 */
export function parsePatternImageId(id: string): PatternImage | null {
  const [prefix, kind, ...rest] = id.split(PATTERN_IMAGE_SEPARATOR)
  const color = rest.join(PATTERN_IMAGE_SEPARATOR)
  if (prefix !== PATTERN_IMAGE_PREFIX || !kind || !color) return null
  if (kind !== 'none' && !(PATTERN_KINDS as readonly string[]).includes(kind)) return null
  return { kind: kind as PatternKind | 'none', color }
}
