import { describe, expect, it } from 'vitest'
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec'
import type { StyleSpecification } from 'maplibre-gl'
import type { GeoJsonFeature } from '@/map/types/layers'
import { resolveLayerStyle } from '@/map/layers/style/resolve'
import { toMaplibreLayers } from '@/map/layers/style/maplibre'
import { createLeafletStyler } from '@/map/layers/style/leaflet'
import { featureGeometries, legendFromStyle } from '@/map/legend/fromStyle'
import { STYLE_PRESETS, getStylePreset } from './stylePresets'
import { TESTBED_DATA } from './styleTestbedData'

/** En el navegador los `var(--gb-*)` los resuelve el mapa; aquí basta un color fijo válido. */
function resolveColor(color: string): string {
  return color.startsWith('var(') ? '#2563eb' : color
}

describe('STYLE_PRESETS', () => {
  it('has unique ids', () => {
    const ids = STYLE_PRESETS.map((preset) => preset.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  describe.each(STYLE_PRESETS)('$id', (preset) => {
    const resolved = resolveLayerStyle(preset.style, resolveColor)

    it('translates to a valid MapLibre style', () => {
      const { layers } = toMaplibreLayers(resolved, { sourceId: 'testbed', opacity: 1 })
      const style = {
        version: 8,
        sources: { testbed: { type: 'geojson', data: TESTBED_DATA[preset.dataset] } },
        layers,
      } as unknown as StyleSpecification
      expect(validateStyleMin(style)).toEqual([])
    })

    it('builds a legend with a label on every row', () => {
      const data = TESTBED_DATA[preset.dataset]
      const items = legendFromStyle(preset.style, {
        label: preset.name,
        geometries: featureGeometries(data.features),
      })
      expect(items.length).toBeGreaterThan(0)
      expect(items.every((item) => item.label.length > 0)).toBe(true)
    })

    it('styles every feature of its dataset in Leaflet', () => {
      const styler = createLeafletStyler(resolved, 1)
      for (const feature of TESTBED_DATA[preset.dataset].features) {
        const style = styler.featureStyle(feature as GeoJsonFeature, 9)
        expect(style.color ?? style.fillColor).toMatch(/^#|^rgb/)
      }
    })
  })
})

describe('getStylePreset', () => {
  it('returns the preset with that id', () => {
    expect(getStylePreset('choropleth').id).toBe('choropleth')
  })

  it('falls back to the first preset for an unknown id', () => {
    expect(getStylePreset('nope')).toBe(STYLE_PRESETS[0])
  })
})
