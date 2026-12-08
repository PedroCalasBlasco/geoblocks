import type { ExpressionSpecification, FilterSpecification, LayerSpecification } from 'maplibre-gl'
import type { LineGradientStop, StyleValue } from '@/map/types/style'
import { ARROW_BOX, arrowImageId } from '@/map/utils/lineArrow'
import { mapStyleValue } from '@/map/utils/styleExpressions'
import type { ResolvedLineStyle } from './resolve'
import { plus, stateValue, times, type StateContext } from './maplibreStates'
import { colorText, toMaplibreValue, type PaintValue } from './maplibreValues'

/**
 * Borde, flechas y degradado de las líneas en MapLibre: el borde es otra capa
 * `line` más ancha debajo de la línea, las flechas una capa `symbol` que las
 * reparte a lo largo de ella, y el degradado `line-gradient` (que necesita
 * `lineMetrics` en la fuente GeoJSON).
 */

/** Lo que comparten las capas de las líneas de un grupo. */
export interface LineLayerOptions {
  /** `source` y, en MVT, `source-layer`. */
  base: Record<string, string>
  /** Filtro de las líneas del grupo. */
  filter: FilterSpecification
  /** Opacidad de la capa. */
  opacity: number
  context: StateContext
}

/**
 * La capa del borde de una línea: la misma línea, más ancha por cada lado,
 * creciendo y atenuándose con ella en cada estado. Va siempre continua.
 *
 * @param id - Id de la capa.
 * @param line - Línea con borde.
 * @param options - Fuente, filtro, opacidad y estados.
 */
export function casingLayer(
  id: string,
  line: ResolvedLineStyle,
  options: LineLayerOptions,
): LayerSpecification | null {
  const casing = line.casing
  if (!casing) return null
  const { context, opacity } = options
  return {
    ...options.base,
    id,
    type: 'line',
    filter: options.filter,
    layout: { 'line-cap': line.cap, 'line-join': line.join },
    paint: {
      'line-color': toMaplibreValue(casing.color),
      'line-width': stateValue(line.width, context, (output, state) =>
        plus(output, (state?.grow ?? 0) + 2 * casing.width),
      ),
      'line-opacity': lineOpacity(line.opacity, context, opacity),
    },
  } as unknown as LayerSpecification
}

/**
 * La capa de las flechas de una línea: una imagen por color (ver
 * `arrowImageId`) cada `spacing` píxeles, girada con la línea.
 *
 * @param id - Id de la capa.
 * @param line - Línea con flechas.
 * @param options - Fuente, filtro, opacidad y estados.
 */
export function arrowLayer(
  id: string,
  line: ResolvedLineStyle,
  options: LineLayerOptions,
): LayerSpecification | null {
  const arrows = line.arrows
  if (!arrows) return null
  return {
    ...options.base,
    id,
    type: 'symbol',
    filter: options.filter,
    layout: {
      'symbol-placement': 'line',
      'symbol-spacing': arrows.spacing,
      'icon-image': arrowImage(arrows.color),
      'icon-size': toMaplibreValue(mapStyleValue(arrows.size, (size) => size / ARROW_BOX)),
      'icon-rotate': arrows.reverse ? 180 : 0,
      'icon-rotation-alignment': 'map',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
    paint: { 'icon-opacity': lineOpacity(line.opacity, options.context, options.opacity) },
  } as unknown as LayerSpecification
}

/**
 * `line-gradient` de un degradado: el color según `line-progress`.
 *
 * @param stops - Paradas resueltas.
 */
export function lineGradient(stops: LineGradientStop[]): ExpressionSpecification {
  return [
    'interpolate',
    ['linear'],
    ['line-progress'],
    ...stops.flat(),
  ] as unknown as ExpressionSpecification
}

/** El id de la imagen: fijo con un color fijo, o una expresión con uno calculado. */
function arrowImage(color: StyleValue<string>): PaintValue {
  if (typeof color === 'string') return arrowImageId(color)
  return ['concat', arrowImageId(''), colorText(color)] as ExpressionSpecification
}

/** La opacidad de la línea, con la de la capa y la del estado. */
function lineOpacity(
  value: StyleValue<number>,
  context: StateContext,
  opacity: number,
): PaintValue {
  return stateValue(value, context, (output, state) =>
    times(output, opacity * (state?.opacity ?? 1)),
  )
}
