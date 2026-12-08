import type { ExpressionSpecification, FilterSpecification, LayerSpecification } from 'maplibre-gl'
import type { StyleValue } from '@/map/types/style'
import {
  PATTERN_IMAGE_PREFIX,
  PATTERN_IMAGE_SEPARATOR,
  patternImageId,
} from '@/map/utils/fillPattern'
import type { ResolvedPolygonExtrusion, ResolvedPolygonPattern } from './polygon'
import { stateValue, times, type StateContext } from './maplibreStates'
import { colorText, dataValue, toMaplibreValue, type PaintValue } from './maplibreValues'

/**
 * Trama y extrusión de los polígonos en MapLibre: la trama es otra capa
 * `fill` encima del relleno, con `fill-pattern` (que no admite
 * `feature-state`: el relleno de debajo es el que cambia con los estados), y
 * la extrusión una capa `fill-extrusion` en lugar del relleno.
 */

/** Lo que comparten las capas de los polígonos de un grupo. */
export interface PolygonLayerOptions {
  /** `source` y, en MVT, `source-layer`. */
  base: Record<string, string>
  /** Filtro de los polígonos del grupo. */
  filter: FilterSpecification
  /** Opacidad de la capa. */
  opacity: number
  context: StateContext
}

/**
 * La capa de la trama: opaca (con la opacidad de la capa y la del estado),
 * sobre el relleno translúcido.
 *
 * @param id - Id de la capa.
 * @param pattern - La trama.
 * @param options - Fuente, filtro, opacidad y estados.
 */
export function patternLayer(
  id: string,
  pattern: ResolvedPolygonPattern,
  options: PolygonLayerOptions,
): LayerSpecification {
  return {
    ...options.base,
    id,
    type: 'fill',
    filter: options.filter,
    paint: {
      'fill-pattern': patternImage(pattern),
      'fill-opacity': stateValue(1, options.context, (output, state) =>
        times(output, options.opacity * (state?.opacity ?? 1)),
      ),
    },
  } as unknown as LayerSpecification
}

/**
 * La capa de la extrusión, que sustituye al relleno.
 *
 * @param id - Id de la capa.
 * @param extrusion - La extrusión.
 * @param options - Fuente, filtro, opacidad y estados.
 */
export function extrusionLayer(
  id: string,
  extrusion: ResolvedPolygonExtrusion,
  options: PolygonLayerOptions,
): LayerSpecification {
  const { context, opacity } = options
  return {
    ...options.base,
    id,
    type: 'fill-extrusion',
    filter: options.filter,
    paint: {
      'fill-extrusion-color': stateValue(
        extrusion.color,
        context,
        (output, state) => state?.color ?? output,
      ),
      'fill-extrusion-height': toMaplibreValue(extrusion.height),
      'fill-extrusion-base': toMaplibreValue(extrusion.base),
      'fill-extrusion-opacity': stateValue(extrusion.opacity, context, (output, state) =>
        times(output, opacity * (state?.opacity ?? 1)),
      ),
    },
  } as unknown as LayerSpecification
}

/** El id de la tesela: fijo con trama y color fijos, o una expresión si dependen de los datos. */
function patternImage({ kind, color }: ResolvedPolygonPattern): PaintValue {
  if (typeof kind === 'string' && typeof color === 'string') return patternImageId(kind, color)
  const kindText = typeof kind === 'string' ? kind : dataValue(kind as StyleValue<string>)
  return [
    'concat',
    `${PATTERN_IMAGE_PREFIX}${PATTERN_IMAGE_SEPARATOR}`,
    kindText,
    PATTERN_IMAGE_SEPARATOR,
    colorText(color),
  ] as ExpressionSpecification
}
