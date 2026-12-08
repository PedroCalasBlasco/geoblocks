import { describe, expect, it } from 'vitest'
import type { FramesOptions, ImageFrame, LayerConfig } from '@/map/types/layers'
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

  describe('declared legend', () => {
    const ITEMS = [
      { id: 'weak', label: 'Débil', type: 'symbol' as const, color: '#28a046' },
      {
        id: 'strong',
        label: 'Fuerte',
        type: 'symbol' as const,
        color: 'var(--gb-alert-rojo)',
        symbol: { type: 'square' as const, color: '#dc2828', size: 14, opacity: 1 },
      },
    ]
    const IMAGE_FRAME: ImageFrame = {
      time: 't',
      image: 'data:image/png;base64,',
      bbox: [0, 0, 1, 1],
    }

    function declared(style?: LayerConfig['style'], wms?: typeof WMS): LayerConfig {
      return {
        ...framesLayer({ frames: [IMAGE_FRAME], current: 0, legend: ITEMS, wms }),
        style,
      }
    }

    it('shows the declared items for image frames', async () => {
      expect(await framesLegendAdapter.generateLegend(declared())).toEqual(ITEMS)
      expect(framesLegendAdapter.getCapabilities(declared())).toMatchObject({
        canGenerateLegend: true,
        source: 'config',
      })
    })

    it('takes precedence over the WMS legend', async () => {
      const layer = declared(undefined, WMS)
      expect(await framesLegendAdapter.generateLegend(layer)).toEqual(ITEMS)
      expect(framesLegendAdapter.getCapabilities(layer).source).toBe('config')
    })

    it('adjusts the hex colors with style.raster and keeps the rest', async () => {
      const legend = await framesLegendAdapter.generateLegend(
        declared({ raster: { saturation: -1 } }),
      )
      if (!Array.isArray(legend)) throw new Error('expected a list of items')
      const [weak, strong] = legend
      expect(weak?.color).not.toBe('#28a046')
      const [r, g, b] = [1, 3, 5].map((start) => weak?.color?.slice(start, start + 2))
      expect(r).toBe(g)
      expect(g).toBe(b)
      expect(strong?.color).toBe('var(--gb-alert-rojo)')
      expect(strong?.symbol?.color).not.toBe('#dc2828')
    })

    it('has no legend when the declared list is empty', () => {
      const layer = framesLayer({ frames: [IMAGE_FRAME], current: 0, legend: [] })
      expect(framesLegendAdapter.getCapabilities(layer).canGenerateLegend).toBe(false)
    })
  })
})
