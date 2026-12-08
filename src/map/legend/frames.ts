import type { FramesOptions } from '@/map/types/layers'
import type { LegendAdapter } from '@/map/types/legend'
import { wmsLegendAdapter } from './wms'

/**
 * Leyenda de una capa `'frames'`: la de su WMS (`GetLegendGraphic`) si los
 * fotogramas son de un WMS temporal. Los de teselas o imágenes son imagen
 * pura, como Tiles: sin leyenda.
 */
export const framesLegendAdapter: LegendAdapter = {
  name: 'Fotogramas',
  supports: 'frames',
  canHandle: (layer) => layer.type === 'frames',
  generateLegend: (layer, context) => {
    const { wms } = layer.options as FramesOptions
    if (!wms) return Promise.resolve([])
    return wmsLegendAdapter.generateLegend({ ...layer, type: 'wms', options: wms }, context)
  },
  getCapabilities: (layer) => {
    const hasWms = Boolean((layer.options as FramesOptions).wms)
    return {
      canGenerateLegend: hasWms,
      source: hasWms ? 'server' : 'auto',
      isEditable: false,
      supportsGroups: false,
    }
  },
}
