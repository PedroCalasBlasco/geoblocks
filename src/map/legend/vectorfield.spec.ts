import { describe, expect, it } from 'vitest'
import type { LayerConfig } from '@/map/types/layers'
import type { LegendItem } from '@/map/types/legend'
import type { ParticlesStyle } from '@/map/types/style'
import { CRESTS_DEFAULTS } from '@/map/layers/style/crests'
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
})
