import type { LayerSpecification } from 'maplibre-gl'
import { CYCLE_STILL_PHASE } from '@/map/utils/animationPhase'
import { waveRings } from '@/map/utils/lineWaves'
import type { ResolvedLineWaves } from './line'
import type { ResolvedLineStyle } from './resolve'
import type { LineLayerOptions } from './maplibreLines'
import { plus, stateValue, times } from './maplibreStates'
import { toMaplibreValue, type PaintValue } from './maplibreValues'

/**
 * El oleaje de las líneas en MapLibre: una capa `line` por onda, debajo de
 * las líneas del grupo, cuyo `line-offset` y `line-opacity` cambian con la
 * fase ({@link wavePaint}). Cada onda parte del borde de la línea: la mitad
 * de su grosor (también si cambia con el zoom o los datos) más su distancia.
 */

/** Las propiedades de una onda que cambian con la fase. */
export interface WavePaint {
  'line-offset': PaintValue
  'line-opacity': PaintValue
}

/** La mitad del grosor de la línea: de su eje a su borde. */
const HALF = 0.5

/**
 * El id de la capa de una onda.
 *
 * @param prefix - Prefijo del grupo de reglas.
 * @param index - Número de la onda, de la más cercana a la más lejana.
 */
export function waveLayerId(prefix: string, index: number): string {
  return `${prefix}-wave-${index}`
}

/**
 * Las capas de las ondas de un grupo, en su versión quieta: {@link wavePaint}
 * las mueve después.
 *
 * @param prefix - Prefijo del grupo de reglas.
 * @param line - Líneas con oleaje.
 * @param options - Fuente, filtro, opacidad y estados.
 * @returns Una capa por onda, o ninguna sin oleaje.
 */
export function waveLayers(
  prefix: string,
  line: ResolvedLineStyle,
  options: LineLayerOptions,
): LayerSpecification[] {
  const waves = line.waves
  if (!waves) return []
  const still = wavePaint(line, waves, options, CYCLE_STILL_PHASE)
  return still.map(
    (paint, index) =>
      ({
        ...options.base,
        id: waveLayerId(prefix, index),
        type: 'line',
        filter: options.filter,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': toMaplibreValue(waves.color),
          'line-width': waves.width,
          ...paint,
          // Sin el fundido por defecto entre un fotograma y el siguiente.
          'line-offset-transition': { duration: 0, delay: 0 },
          'line-opacity-transition': { duration: 0, delay: 0 },
        },
      }) as unknown as LayerSpecification,
  )
}

/**
 * El desplazamiento y la opacidad de cada onda en una fase.
 *
 * @param line - Líneas con oleaje.
 * @param waves - Su oleaje.
 * @param options - Opacidad de la capa y estados.
 * @param phase - Fase del ciclo (`cycleFramePhase`).
 * @returns Una entrada por onda.
 */
export function wavePaint(
  line: ResolvedLineStyle,
  waves: ResolvedLineWaves,
  options: Pick<LineLayerOptions, 'opacity' | 'context'>,
  phase: number,
): WavePaint[] {
  return waveRings(phase, waves.count, waves.spacing).map(({ distance, fade }) => ({
    'line-offset': toMaplibreValue(line.width, (width) =>
      plus(times(width, HALF * waves.side), distance * waves.side),
    ),
    'line-opacity': stateValue(line.opacity, options.context, (value, state) =>
      times(value, options.opacity * (state?.opacity ?? 1) * fade),
    ),
  }))
}
