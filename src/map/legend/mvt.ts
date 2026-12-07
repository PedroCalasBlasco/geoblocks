import type { MVTOptions } from '@/map/types/layers'
import type { LegendAdapter } from '@/map/types/legend'
import { generateVectorLegend } from './vector'

/**
 * Una tesela MVT puede empaquetar varias sub-capas, pero cada `LayerConfig`
 * solo pinta una (`options.sourceLayer`): su leyenda sale de
 * `LayerConfig.style`, con esa sub-capa como texto si hay un solo símbolo.
 */
export const mvtLegendAdapter: LegendAdapter = {
  name: 'MVT',
  supports: 'mvt',
  canHandle: (layer) => layer.type === 'mvt',
  generateLegend: (layer, context) =>
    generateVectorLegend(layer, (layer.options as MVTOptions).sourceLayer, context),
  getCapabilities: () => ({
    canGenerateLegend: true,
    source: 'auto',
    isEditable: false,
    supportsGroups: false,
  }),
}
