import type { WFSOptions } from '@/map/types/layers'
import type { LegendAdapter } from '@/map/types/legend'
import { generateVectorLegend } from './vector'

/**
 * La leyenda de WFS sale de su `LayerConfig.style`, como la de GeoJSON; con
 * un solo símbolo, el `typeName` del servidor es su texto.
 */
export const wfsLegendAdapter: LegendAdapter = {
  name: 'WFS',
  supports: 'wfs',
  canHandle: (layer) => layer.type === 'wfs',
  generateLegend: (layer, context) =>
    generateVectorLegend(layer, (layer.options as WFSOptions).typeName, context),
  getCapabilities: (layer) => {
    const options = layer.options as WFSOptions
    return {
      canGenerateLegend: true,
      source: 'auto',
      isEditable: options.editable ?? false,
      supportsGroups: false,
    }
  },
}
