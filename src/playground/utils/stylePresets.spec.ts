import { describe, expect, it, vi } from 'vitest'
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec'
import type { StyleSpecification } from 'maplibre-gl'
import type { GeoJsonFeature } from '@/map/types/layers'
import { resolveLayerStyle } from '@/map/layers/style/resolve'
import { toMaplibreLayers } from '@/map/layers/style/maplibre'
import { createLeafletStyler } from '@/map/layers/style/leaflet'
import { featureGeometries, legendFromStyle } from '@/map/legend/fromStyle'
import { vectorFieldLegendAdapter } from '@/map/legend/vectorfield'
import { particleColorScale, resolveParticles } from '@/map/layers/style/particles'
import { resolveFramesStyle } from '@/map/layers/style/frames'
import { checkCurrentFrame, parseFrames } from '@/map/layers/frames'
import { parseVectorField } from '@/map/utils/vectorField'
import {
  STYLE_PRESETS,
  STYLE_PRESETS_BY_GROUP,
  STYLE_PRESET_GROUPS,
  getStylePreset,
  type StylePreset,
} from './stylePresets'
import {
  changesRasterColor,
  maplibreRasterPaint,
  rasterColorMatrix,
  resolveRasterStyle,
} from '@/map/layers/style/raster'
import {
  STRESS_POINT_COUNT,
  TESTBED_BOUNDS,
  TESTBED_DATA,
  TESTBED_RASTER_TILES,
  TESTBED_STORM,
  TESTBED_WIND,
  isRasterDataset,
  type VectorDataset,
} from './styleTestbedData'

type VectorPreset = StylePreset & { dataset: VectorDataset }

const VECTOR_PRESETS = STYLE_PRESETS.filter(
  (preset): preset is VectorPreset => !isRasterDataset(preset.dataset),
)
const RASTER_PRESETS = STYLE_PRESETS.filter((preset) => preset.dataset === 'raster')
const PARTICLE_PRESETS = STYLE_PRESETS.filter((preset) => preset.dataset === 'wind')
const FRAME_PRESETS = STYLE_PRESETS.filter((preset) => preset.dataset === 'storm')

/** En el navegador los `var(--gb-*)` los resuelve el mapa; aquí basta un color fijo válido. */
function resolveColor(color: string): string {
  return color.startsWith('var(') ? '#2563eb' : color
}

describe('STYLE_PRESETS', () => {
  it('has unique ids', () => {
    const ids = STYLE_PRESETS.map((preset) => preset.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  describe.each(VECTOR_PRESETS)('$id', (preset) => {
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

describe('raster presets', () => {
  it('has some', () => {
    expect(RASTER_PRESETS.length).toBeGreaterThan(0)
  })

  it.each(RASTER_PRESETS)('$id translates to a valid MapLibre raster layer', (preset) => {
    const style = {
      version: 8,
      sources: { testbed: { type: 'raster', tiles: [TESTBED_RASTER_TILES.url], tileSize: 256 } },
      layers: [
        {
          id: 'testbed',
          type: 'raster',
          source: 'testbed',
          paint: maplibreRasterPaint(resolveRasterStyle(preset.style)),
        },
      ],
    } as unknown as StyleSpecification
    expect(validateStyleMin(style)).toEqual([])
  })

  it.each(RASTER_PRESETS)('$id gives Leaflet a color matrix or a resampling', (preset) => {
    const raster = resolveRasterStyle(preset.style)
    expect(changesRasterColor(raster) || raster.resampling === 'nearest').toBe(true)
    expect(rasterColorMatrix(raster).every(Number.isFinite)).toBe(true)
  })
})

describe('particle presets', () => {
  const field = parseVectorField(TESTBED_WIND.data)

  it('has some, over a wind with calm and strong areas', () => {
    expect(PARTICLE_PRESETS.length).toBeGreaterThan(0)
    expect(field.maxSpeed).toBeGreaterThan(10)
  })

  it.each(PARTICLE_PRESETS)('$id resolves to colors the canvas can paint', (preset) => {
    const particles = resolveParticles(preset.style.particles, resolveColor)
    const { colors } = particleColorScale(particles.color, field.maxSpeed)
    expect(colors.every((color) => /^#|^rgb/.test(color))).toBe(true)
  })

  it.each(PARTICLE_PRESETS)('$id builds a legend with a label on every row', async (preset) => {
    const items = await vectorFieldLegendAdapter.generateLegend({
      id: 'testbed',
      name: preset.name,
      type: 'vectorfield',
      visible: true,
      options: TESTBED_WIND,
      style: preset.style,
    })
    expect(Array.isArray(items) && items.every((item) => item.label.length > 0)).toBe(true)
  })
})

describe('frame presets', () => {
  it('has some, over valid radar frames', () => {
    expect(FRAME_PRESETS.length).toBeGreaterThan(0)
    const frames = parseFrames(TESTBED_STORM)
    expect(checkCurrentFrame(TESTBED_STORM.current, frames.length)).toBe(TESTBED_STORM.current)
  })

  it.each(FRAME_PRESETS)('$id resolves its frames and raster style', (preset) => {
    expect(() => resolveFramesStyle(preset.style.frames)).not.toThrow()
    expect(() => resolveRasterStyle(preset.style)).not.toThrow()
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

describe('STYLE_PRESETS_BY_GROUP', () => {
  it('lists every preset once, in the order of the groups', () => {
    const listed = STYLE_PRESETS_BY_GROUP.flatMap(({ presets }) => presets.map(({ id }) => id))
    expect([...listed].sort()).toEqual(STYLE_PRESETS.map(({ id }) => id).sort())
    const order = Object.keys(STYLE_PRESET_GROUPS)
    const groups = STYLE_PRESETS_BY_GROUP.map(({ group }) => order.indexOf(group))
    expect(groups).toEqual([...groups].sort((a, b) => a - b))
  })

  it('leaves out empty groups', () => {
    expect(STYLE_PRESETS_BY_GROUP.every(({ presets }) => presets.length > 0)).toBe(true)
  })
})

describe('stress dataset', () => {
  const features = TESTBED_DATA.stress.features
  const [[west, south], [east, north]] = TESTBED_BOUNDS

  it('has the announced number of points, all inside the testbed area', () => {
    expect(features).toHaveLength(STRESS_POINT_COUNT)
    // Una sola aserción al final: 10 000 expect() sueltos superan el timeout con la suite en paralelo
    const outside = features.filter((feature) => {
      const [lng, lat] = (feature.geometry as { coordinates: [number, number] }).coordinates
      return lng < west || lng > east || lat < south || lat > north
    })
    expect(outside).toEqual([])
  })

  it('gives every point a kind, an alert level and a flow between 0 and 1000', () => {
    const invalid = features.filter(
      ({ properties }) =>
        !['aforo', 'pluviometro', 'embalse'].includes(String(properties.kind)) ||
        !['normal', 'amarillo', 'naranja', 'rojo'].includes(String(properties.alert)) ||
        !(Number(properties.flow) >= 0 && Number(properties.flow) <= 1000),
    )
    expect(invalid).toEqual([])
  })

  it('is the same on every load, so timings can be compared', async () => {
    const first = features[0]
    vi.resetModules()
    const again = await import('./styleTestbedData')
    expect(again.TESTBED_DATA.stress.features[0]).toEqual(first)
  })
})
