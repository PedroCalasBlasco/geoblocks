import type { FilterSpecification, LayerSpecification } from 'maplibre-gl'
import { CYCLE_STILL_PHASE } from '@/map/utils/animationPhase'
import { pulseShape } from '@/map/utils/pointPulse'
import type { ResolvedPointPulse } from './pulse'
import type { ResolvedPointStyle } from './resolve'
import { plus, stateValue, times, type StateContext } from './maplibreStates'
import { toMaplibreValue, type PaintValue } from './maplibreValues'

/**
 * El pulso de los puntos en MapLibre: una capa `circle` debajo de los puntos
 * del grupo, cuyo radio y opacidad cambian en cada fotograma
 * ({@link pulsePaint}). Su radio parte del borde del símbolo: el del círculo
 * o la mitad del ancho del marcador o del icono.
 */

/** Lo que comparten las capas de los puntos de un grupo. */
export interface PulseLayerOptions {
  /** `source` y, en MVT, `source-layer`. */
  base: Record<string, string>
  /** Filtro de los puntos del grupo. */
  filter: FilterSpecification
  /** Opacidad de la capa. */
  opacity: number
  context: StateContext
}

/** Las propiedades de la capa del pulso que cambian en cada fotograma. */
export interface PulsePaint {
  'circle-radius': PaintValue
  'circle-opacity': PaintValue
}

/** La mitad del ancho de un marcador o un icono: lo que ocupa desde su coordenada. */
const SYMBOL_HALF = 0.5

/**
 * La capa del pulso de un grupo, en su versión quieta: {@link pulsePaint} la
 * mueve después.
 *
 * @param id - Id de la capa.
 * @param point - Puntos con pulso.
 * @param options - Fuente, filtro, opacidad y estados.
 * @returns La capa, o `null` si los puntos no tienen pulso.
 */
export function pulseLayer(
  id: string,
  point: ResolvedPointStyle,
  options: PulseLayerOptions,
): LayerSpecification | null {
  const pulse = point.pulse
  if (!pulse) return null
  return {
    ...options.base,
    id,
    type: 'circle',
    filter: options.filter,
    paint: {
      'circle-color': toMaplibreValue(pulse.color),
      ...pulsePaint(point, pulse, options, CYCLE_STILL_PHASE),
      // Sin el fundido por defecto entre un fotograma y el siguiente.
      'circle-radius-transition': { duration: 0, delay: 0 },
      'circle-opacity-transition': { duration: 0, delay: 0 },
    },
  } as unknown as LayerSpecification
}

/**
 * El radio y la opacidad del pulso en una fase: lo que sobresale del borde
 * del símbolo (que crece con el estado, como el punto) y la opacidad del
 * punto por el desvanecido.
 *
 * @param point - Puntos con pulso.
 * @param pulse - Su pulso.
 * @param options - Opacidad de la capa y estados.
 * @param phase - Fase del pulso (`cycleFramePhase`).
 * @returns Las dos propiedades de pintado.
 */
export function pulsePaint(
  point: ResolvedPointStyle,
  pulse: ResolvedPointPulse,
  options: Pick<PulseLayerOptions, 'opacity' | 'context'>,
  phase: number,
): PulsePaint {
  const { growth, fade } = pulseShape(phase, pulse.radius)
  const isCircle = point.type === 'circle'
  return {
    'circle-radius': stateValue(isCircle ? point.radius : point.size, options.context, (r, state) =>
      plus(isCircle ? r : times(r, SYMBOL_HALF), growth + (state?.grow ?? 0)),
    ),
    'circle-opacity': stateValue(point.opacity, options.context, (value, state) =>
      times(value, options.opacity * (state?.opacity ?? 1) * fade),
    ),
  }
}
