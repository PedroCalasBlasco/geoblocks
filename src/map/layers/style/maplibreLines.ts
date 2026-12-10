import type { ExpressionSpecification, FilterSpecification, LayerSpecification } from 'maplibre-gl'
import type { LineGradientStop, StyleValue } from '@/map/types/style'
import { ARROW_BOX, arrowImageId } from '@/map/utils/lineArrow'
import { mapStyleValue } from '@/map/utils/styleExpressions'
import type { AnimationFrame } from '@/map/utils/animationClock'
import {
  FLOW_PHASE_STEPS,
  flowPhaseStep,
  shiftedDash,
  speedLevelThresholds,
} from '@/map/utils/lineFlow'
import type { ResolvedLineFlow } from './line'
import type { ResolvedLineStyle } from './resolve'
import { plus, stateValue, times, type StateContext } from './maplibreStates'
import { colorText, toMaplibreValue, type PaintValue } from './maplibreValues'

/**
 * Borde, flechas, degradado y flujo de las líneas en MapLibre: el borde es
 * otra capa `line` más ancha debajo de la línea, las flechas una capa `symbol`
 * que las reparte a lo largo de ella, el degradado `line-gradient` (que
 * necesita `lineMetrics` en la fuente GeoJSON) y el flujo otra capa `line`
 * discontinua encima, cuyo `line-dasharray` cambia en cada fotograma.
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

/**
 * La capa del flujo animado: la misma línea, más fina y discontinua, encima.
 * No recibe clics ni crece con los estados; sí se atenúa con la línea. Sale
 * con los trazos quietos: {@link flowDashArray} los mueve después.
 *
 * @param id - Id de la capa.
 * @param line - Línea con flujo.
 * @param options - Fuente, filtro, opacidad y estados.
 */
export function flowLayer(
  id: string,
  line: ResolvedLineStyle,
  options: LineLayerOptions,
): LayerSpecification | null {
  const flow = line.flow
  if (!flow) return null
  return {
    ...options.base,
    id,
    type: 'line',
    filter: options.filter,
    // Extremos rectos: con redondos, cada trazo sería más largo que en el patrón.
    layout: { 'line-cap': 'butt', 'line-join': line.join },
    paint: {
      'line-color': toMaplibreValue(flow.color),
      'line-width': toMaplibreValue(line.width, (width) => times(width, flow.width)),
      'line-opacity': lineOpacity(line.opacity, options.context, options.opacity),
      'line-dasharray': flowDashArray(flow, { time: 0, isStill: true }, 1),
      // Sin el fundido por defecto entre un patrón y el siguiente: se vería borroso.
      'line-dasharray-transition': { duration: 0, delay: 0 },
    },
  } as unknown as LayerSpecification
}

/**
 * El `line-dasharray` del flujo en un instante: el patrón desplazado según la
 * velocidad. Con la velocidad según los datos, un `step` elige el patrón del
 * nivel de cada elemento (`speedLevelThresholds`), el mismo que usa Leaflet.
 *
 * @param flow - El flujo resuelto.
 * @param frame - Instante y si va quieto (entonces, el patrón sin desplazar).
 * @param speedFactor - `LayerStyle.animation.speed`.
 * @returns Un patrón fijo o una expresión por elemento.
 */
export function flowDashArray(
  flow: ResolvedLineFlow,
  frame: AnimationFrame,
  speedFactor: number,
): PaintValue {
  const patterns = flow.speedLevels.map((level) => {
    const step = frame.isStill ? 0 : flowPhaseStep(frame.time, level * speedFactor, flow.reverse)
    return ['literal', shiftedDash(flow.dash, step / FLOW_PHASE_STEPS)]
  })
  const [first, ...rest] = patterns
  if (!first || rest.length === 0) return (first ?? ['literal', flow.dash]) as PaintValue
  const thresholds = speedLevelThresholds(flow.speedLevels)
  return [
    'step',
    toMaplibreValue(flow.speed),
    first,
    ...rest.flatMap((pattern, index) => [thresholds[index], pattern]),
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
