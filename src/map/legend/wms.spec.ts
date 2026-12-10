import { describe, expect, it } from 'vitest'
import type { LayerConfig, WMSOptions } from '@/map/types/layers'
import type { LegendItem } from '@/map/types/legend'
import { wmsLegendAdapter } from './wms'

async function legendUrl(options: WMSOptions): Promise<URL> {
  const layer = { id: 'flood', name: 'Inundación', type: 'wms', options } as LayerConfig
  const [item] = (await wmsLegendAdapter.generateLegend(layer)) as LegendItem[]
  return new URL(item!.image!)
}

describe('wmsLegendAdapter', () => {
  it('asks the server for the legend of the layer and its style', async () => {
    const url = await legendUrl({ url: 'https://wms.example.com', layers: 'flood', style: 'q100' })
    expect(url.searchParams.get('request')).toBe('GetLegendGraphic')
    expect(url.searchParams.get('layer')).toBe('flood')
    expect(url.searchParams.get('style')).toBe('q100')
    expect(url.searchParams.has('sld_body')).toBe(false)
  })

  it('sends the client SLD, so the legend matches what the layer paints', async () => {
    const sldBody = '<StyledLayerDescriptor version="1.0.0"></StyledLayerDescriptor>'
    const url = await legendUrl({ url: 'https://wms.example.com', layers: 'flood', sldBody })
    expect(url.searchParams.get('sld_body')).toBe(sldBody)
  })
})
