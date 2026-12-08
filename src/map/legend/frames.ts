import type { FramesOptions } from '@/map/types/layers'
import type { LegendAdapter, LegendItem } from '@/map/types/legend'
import { hexToRgb, rgbToHex } from '@/map/layers/cog'
import {
  adjustRasterColor,
  resolveRasterStyle,
  type ResolvedRaster,
} from '@/map/layers/style/raster'
import { wmsLegendAdapter } from './wms'

/** Solo estos colores se pueden ajustar con `style.raster`; el resto se deja como viene. */
const HEX_COLOR = /^#[0-9a-f]{6}$/i

/**
 * Leyenda de una capa `'frames'`. Si la capa declara `options.legend`, es
 * esa, con los colores ajustados por `style.raster` para que coincida con
 * lo que se ve. Si no, la de su WMS (`GetLegendGraphic`) cuando los
 * fotogramas son de un WMS temporal. Los de teselas o imágenes sin leyenda
 * declarada son imagen pura, como Tiles: no hay nada que generar.
 */
export const framesLegendAdapter: LegendAdapter = {
  name: 'Fotogramas',
  supports: 'frames',
  canHandle: (layer) => layer.type === 'frames',
  generateLegend: (layer, context) => {
    const { wms, legend } = layer.options as FramesOptions
    if (legend?.length) {
      const raster = resolveRasterStyle(layer.style)
      return Promise.resolve(legend.map((item) => adjustItem(item, raster)))
    }
    if (!wms) return Promise.resolve([])
    return wmsLegendAdapter.generateLegend({ ...layer, type: 'wms', options: wms }, context)
  },
  getCapabilities: (layer) => {
    const { wms, legend } = layer.options as FramesOptions
    const hasLegend = Boolean(legend?.length)
    return {
      canGenerateLegend: hasLegend || Boolean(wms),
      source: hasLegend ? 'config' : wms ? 'server' : 'auto',
      isEditable: false,
      supportsGroups: false,
    }
  },
}

/** La fila con su color y el de su símbolo pasados por los ajustes ráster. */
function adjustItem(item: LegendItem, raster: ResolvedRaster): LegendItem {
  const adjusted: LegendItem = { ...item }
  if (item.color) adjusted.color = adjustColor(item.color, raster)
  if (item.symbol)
    adjusted.symbol = { ...item.symbol, color: adjustColor(item.symbol.color, raster) }
  return adjusted
}

function adjustColor(color: string, raster: ResolvedRaster): string {
  if (!HEX_COLOR.test(color)) return color
  return rgbToHex(adjustRasterColor(hexToRgb(color), raster))
}
