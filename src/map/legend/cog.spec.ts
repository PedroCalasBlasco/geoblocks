import { describe, expect, it } from 'vitest'
import type { COGColorScale, LayerConfig } from '@/map/types/layers'
import type { LegendContext, LegendItem, LegendRamp } from '@/map/types/legend'
import type { RasterStyle } from '@/map/types/style'
import { en } from '@/core/i18n/messages'
import { formatNumber, formatUnit } from '@/core/utils/format'
import { cogLegendAdapter } from './cog'

function cogLayer(colorScale?: COGColorScale, raster?: RasterStyle): LayerConfig {
  return {
    id: 'dem',
    name: 'Elevación',
    type: 'cog',
    options: { url: 'https://example.com/dem.tif', ...(colorScale ? { colorScale } : {}) },
    ...(raster ? { style: { raster } } : {}),
  } as LayerConfig
}

const ENGLISH: LegendContext = {
  t: (key, params) =>
    en[key].replace(/\{(\w+)\}/g, (match, name: string) => String(params?.[name] ?? match)),
  formatNumber: (value, options) => formatNumber(value, { ...options, locale: 'en-GB' }),
  formatUnit: (value, unit, options) => formatUnit(value, unit, { ...options, locale: 'en-GB' }),
}

describe('cogLegendAdapter', () => {
  it('has no legend without a color scale', async () => {
    expect(await cogLegendAdapter.generateLegend(cogLayer())).toEqual([])
    expect(cogLegendAdapter.getCapabilities(cogLayer()).canGenerateLegend).toBe(false)
  })

  describe('continuous ramp', () => {
    it('samples the ramp from min to max with the painted colors', async () => {
      const ramp = (await cogLegendAdapter.generateLegend(
        cogLayer({ min: 0, max: 1000, colors: ['#000000', '#ffffff'] }),
      )) as LegendRamp
      expect(ramp.type).toBe('ramp')
      expect(ramp.steps.map(({ color }) => color)).toEqual([
        '#000000',
        '#404040',
        '#808080',
        '#bfbfbf',
        '#ffffff',
      ])
    })

    it('formats the labels in the active language (Spanish by default)', async () => {
      const layer = cogLayer({ min: 0, max: 4000, colors: 'elevacion' })
      const spanish = (await cogLegendAdapter.generateLegend(layer)) as LegendRamp
      expect(spanish.steps.map(({ label }) => label)).toEqual(['0', '1000', '2000', '3000', '4000'])
      const english = (await cogLegendAdapter.generateLegend(layer, ENGLISH)) as LegendRamp
      expect(english.steps[4]?.label).toBe('4,000')
    })

    it('applies the raster adjustments, as the map does', async () => {
      const ramp = (await cogLegendAdapter.generateLegend(
        cogLayer({ min: 0, max: 1, colors: ['#ff0000', '#ff0000'] }, { saturation: -1 }),
      )) as LegendRamp
      const [r, g, b] = [1, 3, 5].map((start) =>
        parseInt(ramp.steps[0]!.color!.slice(start, start + 2), 16),
      )
      expect(r).toBe(g)
      expect(g).toBe(b)
    })
  })

  describe('classes', () => {
    it('lists one swatch per class, labelled like the classes of a layer style', async () => {
      const items = (await cogLegendAdapter.generateLegend(
        cogLayer({ min: 0, max: 100, colors: ['#ff0000', '#00ff00', '#0000ff'], breaks: [10, 50] }),
      )) as LegendItem[]
      expect(items.map(({ label }) => label)).toEqual(['Menos de 10', '10 – 50', '50 o más'])
      expect(items.map(({ symbol }) => symbol?.color)).toEqual(['#ff0000', '#00ff00', '#0000ff'])
      expect(items.every(({ symbol }) => symbol?.type === 'square')).toBe(true)
    })

    it('uses the labels of the active language', async () => {
      const items = (await cogLegendAdapter.generateLegend(
        cogLayer({ min: 0, max: 5000, colors: 'precipitacion', breaks: [1500] }),
        ENGLISH,
      )) as LegendItem[]
      expect(items.map(({ label }) => label)).toEqual(['Below 1,500', '1,500 or more'])
    })
  })
})
