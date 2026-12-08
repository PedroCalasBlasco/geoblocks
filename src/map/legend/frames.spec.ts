import { describe, expect, it } from 'vitest'
import type { FramesOptions, LayerConfig } from '@/map/types/layers'
import { getLegendAdapter } from './index'
import { framesLegendAdapter } from './frames'
import { wmsLegendAdapter } from './wms'

function framesLayer(options: FramesOptions): LayerConfig {
  return { id: 'radar', name: 'Radar', type: 'frames', visible: true, options }
}

const WMS = { url: 'https://wms.example.com', layers: 'radar' }

describe('framesLegendAdapter', () => {
  it('is the adapter of the frames layers', () => {
    expect(getLegendAdapter(framesLayer({ frames: [], current: 0 }))).toBe(framesLegendAdapter)
  })

  it('shows the legend of the WMS of its frames', async () => {
    const layer = framesLayer({ frames: [{ time: 't' }], current: 0, wms: WMS })
    expect(await framesLegendAdapter.generateLegend(layer)).toEqual(
      await wmsLegendAdapter.generateLegend({ ...layer, type: 'wms', options: WMS }),
    )
    expect(framesLegendAdapter.getCapabilities(layer)).toMatchObject({
      canGenerateLegend: true,
      source: 'server',
    })
  })

  it('has no legend for tile or image frames', async () => {
    const layer = framesLayer({ frames: [{ time: 't', url: 'a/{z}/{x}/{y}' }], current: 0 })
    expect(await framesLegendAdapter.generateLegend(layer)).toEqual([])
    expect(framesLegendAdapter.getCapabilities(layer).canGenerateLegend).toBe(false)
  })
})
