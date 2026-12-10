import { describe, expect, it } from 'vitest'
import type { LayerConfig } from '@/map/types/layers'
import type { LegendItem } from '@/map/types/legend'
import type { ParticlesStyle } from '@/map/types/style'
import { CLOUDS_LOOK_DEFAULTS } from '@/map/layers/style/clouds'
import { CRESTS_DEFAULTS } from '@/map/layers/style/crests'
import { PRECIPITATION_COLORS } from '@/map/layers/style/precipitation'
import { BARBS_DEFAULTS } from '@/map/layers/style/fieldSymbols'
import { PARTICLES_DEFAULTS } from '@/map/layers/style/particles'
import { getLegendAdapter } from './index'
import { legendFromStyle } from './fromStyle'
import { vectorFieldLegendAdapter } from './vectorfield'

function windLayer(particles?: ParticlesStyle): LayerConfig {
  return {
    id: 'wind',
    name: 'Viento',
    type: 'vectorfield',
    options: { data: 'wind.json' },
    ...(particles ? { style: { particles } } : {}),
  } as LayerConfig
}

describe('vectorFieldLegendAdapter', () => {
  it('is the adapter of the vectorfield layers', () => {
    expect(getLegendAdapter(windLayer())).toBe(vectorFieldLegendAdapter)
    expect(vectorFieldLegendAdapter.getCapabilities(windLayer())).toMatchObject({
      canGenerateLegend: true,
      source: 'client',
    })
  })

  it('shows a line of the default color with the name of the layer', async () => {
    const items = (await vectorFieldLegendAdapter.generateLegend(windLayer())) as LegendItem[]
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      label: 'Viento',
      symbol: { type: 'line', color: PARTICLES_DEFAULTS.color },
    })
  })

  it('explains a color by speed like a line colored by speed', async () => {
    const color = {
      property: 'speed',
      steps: [
        [5, '#fbbf24'],
        [15, '#dc2626'],
      ],
      default: '#2563eb',
    } as ParticlesStyle['color'] & object
    const items = await vectorFieldLegendAdapter.generateLegend(windLayer({ color, width: 2 }))
    expect(items).toEqual(
      legendFromStyle({ line: { color, width: 2 } }, { label: 'Viento', geometries: ['line'] }),
    )
    expect((items as LegendItem[]).length).toBe(3)
  })

  it('explains a veil as a fill of its color and opacity, with a border', async () => {
    const layer = { ...windLayer(), name: 'Calima', style: { clouds: { look: 'haze' } } }
    const items = (await vectorFieldLegendAdapter.generateLegend(
      layer as LayerConfig,
    )) as LegendItem[]
    const polygon = {
      fill: CLOUDS_LOOK_DEFAULTS.haze.color,
      fillOpacity: CLOUDS_LOOK_DEFAULTS.haze.opacity,
      stroke: { color: 'var(--gb-color-text-muted, #64748b)', width: 1 },
    }
    expect(items).toEqual(
      legendFromStyle({ polygon }, { label: 'Calima', geometries: ['polygon'] }),
    )
  })

  it('uses the color and opacity the clouds give', async () => {
    const style = { clouds: { color: '#888888', opacity: 0.5 } }
    const layer = { ...windLayer(), name: 'Ceniza', style } as LayerConfig
    const items = (await vectorFieldLegendAdapter.generateLegend(layer)) as LegendItem[]
    expect(JSON.stringify(items)).toContain('#888888')
  })

  describe('precipitation', () => {
    function precipitationLayer(name: string, precipitation: object): LayerConfig {
      return { ...windLayer(), name, style: { precipitation } } as LayerConfig
    }

    it('explains rain as a line of its color with the name of the layer', async () => {
      const layer = precipitationLayer('Lluvia', {})
      const items = (await vectorFieldLegendAdapter.generateLegend(layer)) as LegendItem[]
      expect(items).toHaveLength(1)
      expect(items[0]).toMatchObject({
        label: 'Lluvia',
        symbol: { type: 'line', color: PRECIPITATION_COLORS.rain },
      })
    })

    it('explains snow as a bordered point of its color', async () => {
      const layer = precipitationLayer('Nevada', { look: 'snow', color: '#eeeeee' })
      const items = (await vectorFieldLegendAdapter.generateLegend(layer)) as LegendItem[]
      expect(items).toHaveLength(1)
      expect(items[0]).toMatchObject({ label: 'Nevada', symbol: { type: 'circle' } })
      expect(JSON.stringify(items)).toContain('#eeeeee')
      expect(JSON.stringify(items)).toContain('var(--gb-color-text-muted, #64748b)')
    })

    it('explains both, labelled rain and snow, when there is a snow line', async () => {
      const snow = { band: 't2m', below: 1 }
      const layer = precipitationLayer('Frente', { band: 'rate', snow })
      const items = (await vectorFieldLegendAdapter.generateLegend(layer)) as LegendItem[]
      expect(items.map((item) => item.label)).toEqual(['Lluvia', 'Nieve'])
      expect(items.map((item) => item.symbol?.type)).toEqual(['line', 'circle'])
    })
  })

  it('explains the crests of the waves with their color and width', async () => {
    const layer = { ...windLayer(), name: 'Oleaje', style: { crests: { width: 3 } } } as LayerConfig
    const items = (await vectorFieldLegendAdapter.generateLegend(layer)) as LegendItem[]
    expect(items).toEqual(
      legendFromStyle(
        { line: { color: CRESTS_DEFAULTS.color, width: 3 } },
        { label: 'Oleaje', geometries: ['line'] },
      ),
    )
  })

  it.each([
    ['arrows', { arrows: { color: '#123456', width: 2 } }, '#123456'],
    ['barbs', { barbs: {} }, BARBS_DEFAULTS.color],
    ['streamlines', { streamlines: { color: '#abcdef' } }, '#abcdef'],
  ] as const)('explains the %s with their color', async (_, style, color) => {
    const layer = { ...windLayer(), style } as LayerConfig
    const items = (await vectorFieldLegendAdapter.generateLegend(layer)) as LegendItem[]
    expect(items[0]).toMatchObject({ symbol: { type: 'line', color } })
  })
})
