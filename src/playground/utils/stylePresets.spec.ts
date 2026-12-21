import { describe, expect, it, vi } from 'vitest'
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec'
import type { StyleSpecification } from 'maplibre-gl'
import type { GeoJsonFeature } from '@/map/types/layers'
import { resolveLayerStyle } from '@/map/layers/style/resolve'
import { toMaplibreLayers } from '@/map/layers/style/maplibre'
import { createLeafletStyler } from '@/map/layers/style/leaflet'
import { featureGeometries, legendFromStyle } from '@/map/legend/fromStyle'
import { vectorFieldLegendAdapter } from '@/map/legend/vectorfield'
import {
  assertParticleBand,
  particleColorScale,
  resolveParticles,
} from '@/map/layers/style/particles'
import { resolveFramesStyle } from '@/map/layers/style/frames'
import { assertEffectBands, resolveVectorFieldEffect } from '@/map/layers/vectorFieldEffect'
import { loadFieldTimeline } from '@/map/layers/vectorFieldData'
import { resolveFieldTime } from '@/map/layers/style/fieldTime'
import { buildCrestGrid, crestTravelTimes } from '@/map/utils/waveCrests'
import { coastDistanceField, metersToViewPixels } from '@/map/utils/fieldMask'
import { checkCurrentFrame, parseFrames } from '@/map/layers/frames'
import { isMaskAllowed, prepareFieldMask, rasterizeFieldMask } from '@/map/utils/fieldMask'
import {
  parseVectorField,
  sampleFieldBand,
  sampleVectorField,
  toMercator,
  vectorFieldSettings,
} from '@/map/utils/vectorField'
import type { VectorFieldGrid, VectorFieldOptions } from '@/map/types/layers'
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
  TESTBED_COAST_WAVES,
  TESTBED_CURRENTS,
  TESTBED_FIELDS,
  TESTBED_FLOOD,
  TESTBED_AQUIFER,
  TESTBED_CLOUD_FRONT,
  TESTBED_DUST,
  TESTBED_RAIN_STORM,
  TESTBED_FRONT_RUN,
  TESTBED_STORM,
  TESTBED_SURF,
  TESTBED_WIND,
  isFieldDataset,
  isRasterDataset,
  type VectorDataset,
} from './styleTestbedData'
import { localize } from './text'

type VectorPreset = StylePreset & { dataset: VectorDataset }

const VECTOR_PRESETS = STYLE_PRESETS.filter(
  (preset): preset is VectorPreset => !isRasterDataset(preset.dataset),
)
const RASTER_PRESETS = STYLE_PRESETS.filter((preset) => preset.dataset === 'raster')
const PARTICLE_PRESETS = STYLE_PRESETS.filter((preset) => preset.group === 'particles')
const CREST_PRESETS = STYLE_PRESETS.filter((preset) => preset.group === 'crests')
const SYMBOL_PRESETS = STYLE_PRESETS.filter((preset) => preset.group === 'symbols')
const CLOUD_PRESETS = STYLE_PRESETS.filter((preset) => preset.group === 'clouds')
const PRECIPITATION_PRESETS = STYLE_PRESETS.filter((preset) => preset.group === 'precipitation')
const TIME_PRESETS = STYLE_PRESETS.filter((preset) => preset.group === 'time')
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
        label: localize(preset.name, 'es'),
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

/** Las opciones de la capa de un preset de partículas: su campo de vectores. */
function fieldOptionsOf(preset: StylePreset): VectorFieldOptions {
  if (!isFieldDataset(preset.dataset)) throw new Error(`${preset.id} no usa un campo de vectores`)
  return TESTBED_FIELDS[preset.dataset]
}

/** El campo de unas opciones, como lo lee la capa (sin la máscara geométrica). */
function fieldOf(options: VectorFieldOptions) {
  const data = options.data ?? options.times?.[options.current ?? 0]?.data
  return parseVectorField(data as VectorFieldGrid, vectorFieldSettings(options))
}

/** Una vista de 600 × 600 px del mar sintético, con su máscara rasterizada. */
function seaMask(options: VectorFieldOptions) {
  const northWest = toMercator(-0.8, 41.6)
  const southEast = toMercator(2.6, 38.9)
  const view = { x0: northWest.x, y0: northWest.y, x1: southEast.x, y1: southEast.y }
  const size = { width: 600, height: 600 }
  const mask = rasterizeFieldMask(prepareFieldMask(options.mask), { ...view, ...size })
  return (lng: number, lat: number) => {
    const point = toMercator(lng, lat)
    const x = ((point.x - view.x0) / (view.x1 - view.x0)) * size.width
    const y = ((point.y - view.y0) / (view.y1 - view.y0)) * size.height
    return isMaskAllowed(mask, x, y)
  }
}

describe('particle presets', () => {
  it('has some, over a wind with calm and strong areas', () => {
    expect(PARTICLE_PRESETS.length).toBeGreaterThan(0)
    expect(fieldOf(TESTBED_WIND).maxSpeed).toBeGreaterThan(10)
  })

  it.each(PARTICLE_PRESETS)('$id colors by a band its field has', (preset) => {
    const options = fieldOptionsOf(preset)
    const particles = resolveParticles(preset.style.particles, resolveColor)
    expect(() => assertParticleBand(particles, fieldOf(options))).not.toThrow()
    expect(() => prepareFieldMask(options.mask)).not.toThrow()
  })

  it.each(PARTICLE_PRESETS)('$id resolves to colors the canvas can paint', (preset) => {
    const field = fieldOf(fieldOptionsOf(preset))
    const particles = resolveParticles(preset.style.particles, resolveColor)
    const { colors } = particleColorScale(particles, field.ranges[particles.colorBy] ?? [0, 0])
    expect(colors.every((color) => /^#|^rgb/.test(color))).toBe(true)
  })

  it.each(PARTICLE_PRESETS)('$id builds a legend with a label on every row', async (preset) => {
    const items = await vectorFieldLegendAdapter.generateLegend({
      id: 'testbed',
      name: localize(preset.name, 'es'),
      type: 'vectorfield',
      visible: true,
      options: fieldOptionsOf(preset),
      style: preset.style,
    })
    expect(Array.isArray(items) && items.every((item) => item.label.length > 0)).toBe(true)
  })
})

describe('crest presets', () => {
  it('has one for each way of painting the crests', () => {
    const modes = CREST_PRESETS.map((preset) => preset.style.crests?.mode ?? 'both')
    expect(modes.sort()).toEqual(['both', 'lines', 'texture'])
  })

  it.each(CREST_PRESETS)('$id asks for bands its field has', (preset) => {
    const effect = resolveVectorFieldEffect(preset.style, resolveColor)
    expect(effect.kind).toBe('crests')
    expect(() => assertEffectBands(effect, fieldOf(fieldOptionsOf(preset)))).not.toThrow()
  })

  it.each(CREST_PRESETS)('$id builds a legend with a label on every row', async (preset) => {
    const items = await vectorFieldLegendAdapter.generateLegend({
      id: 'testbed',
      name: localize(preset.name, 'es'),
      type: 'vectorfield',
      visible: true,
      options: fieldOptionsOf(preset),
      style: preset.style,
    })
    expect(Array.isArray(items) && items.every((item) => item.label.length > 0)).toBe(true)
  })

  it('brings the waves to the whole coastal band in the view of the Ebro delta', () => {
    // 600 × 600 px en torno al delta, como el encuadre de `surf` (zoom 10).
    const northWest = toMercator(0.4, 40.95)
    const southEast = toMercator(1.25, 40.4)
    const view = { x0: northWest.x, y0: northWest.y, x1: southEast.x, y1: southEast.y }
    const size = { width: 600, height: 600 }
    const mask = prepareFieldMask(TESTBED_SURF.mask)
    const field = { ...fieldOf(TESTBED_SURF), mask }
    const shallow = metersToViewPixels(15000, { ...view, ...size })
    const grid = buildCrestGrid(
      field,
      { ...view, ...size },
      {
        cell: 3,
        mask: rasterizeFieldMask(mask, { ...view, ...size }),
        coastDistance: coastDistanceField(mask, { ...view, ...size }, 3, shallow + 3),
        height: 'hs',
        period: 'tp',
        colorBy: 'speed',
      },
    )
    const travel = crestTravelTimes(grid, shallow)
    // Junto a la costa el temporal sintético tiene unos 7 s de periodo.
    expect(grid.period).toBeGreaterThanOrEqual(7)
    const reached = Array.from(travel ?? []).filter(
      (time, index) => grid.hasData[index] === 1 && Number.isFinite(time),
    )
    const withData = Array.from(grid.hasData).filter((value) => value === 1)
    // Las olas llegan a toda la franja de costa que se ve.
    expect(withData.length).toBeGreaterThan(1000)
    expect(reached.length).toBe(withData.length)
  })
})

describe('static symbol presets', () => {
  it('has one for each symbol', () => {
    const kinds = SYMBOL_PRESETS.map(
      (preset) => resolveVectorFieldEffect(preset.style, resolveColor).kind,
    )
    expect(new Set(kinds)).toEqual(new Set(['arrows', 'barbs', 'streamlines']))
  })

  it.each(SYMBOL_PRESETS)('$id colors by a band its field has', (preset) => {
    const effect = resolveVectorFieldEffect(preset.style, resolveColor)
    expect(() => assertEffectBands(effect, fieldOf(fieldOptionsOf(preset)))).not.toThrow()
  })

  it.each(SYMBOL_PRESETS)('$id builds a legend with a label on every row', async (preset) => {
    const items = await vectorFieldLegendAdapter.generateLegend({
      id: 'testbed',
      name: localize(preset.name, 'es'),
      type: 'vectorfield',
      visible: true,
      options: fieldOptionsOf(preset),
      style: preset.style,
    })
    expect(Array.isArray(items) && items.every((item) => item.label.length > 0)).toBe(true)
  })

  it('makes the groundwater flow down to the Ebro from both banks', () => {
    const aquifer = fieldOf(TESTBED_AQUIFER)
    // Al norte del río el agua baja hacia el sur, y al sur, hacia el norte.
    const [, north] = sampleVectorField(aquifer, -0.92, 41.72) ?? [NaN, NaN]
    const [, south] = sampleVectorField(aquifer, -0.92, 41.6) ?? [NaN, NaN]
    expect(north).toBeLessThan(0)
    expect(south).toBeGreaterThan(0)
  })

  it('draws the groundwater into the cone of a pumping well', () => {
    const aquifer = fieldOf(TESTBED_AQUIFER)
    // Al este del pozo de (−0,99, 41,62) el agua va hacia el oeste, contra la corriente general.
    const [u] = sampleVectorField(aquifer, -0.975, 41.62) ?? [NaN]
    expect(u).toBeLessThan(0)
    // En m/km: pendientes de unos pocos metros por kilómetro.
    expect(aquifer.maxSpeed).toBeGreaterThan(2)
    expect(aquifer.maxSpeed).toBeLessThan(200)
  })
})

describe('cloud presets', () => {
  it('has one for each look', () => {
    const looks = CLOUD_PRESETS.map((preset) => {
      const effect = resolveVectorFieldEffect(preset.style, resolveColor)
      return effect.kind === 'clouds' ? effect.clouds.look : effect.kind
    })
    expect(new Set(looks)).toEqual(new Set(['clouds', 'haze']))
  })

  it.each(CLOUD_PRESETS)('$id takes its density from a band its field has', (preset) => {
    const effect = resolveVectorFieldEffect(preset.style, resolveColor)
    expect(() => assertEffectBands(effect, fieldOf(fieldOptionsOf(preset)))).not.toThrow()
  })

  it.each(CLOUD_PRESETS)('$id builds a legend with a label on every row', async (preset) => {
    const items = await vectorFieldLegendAdapter.generateLegend({
      id: 'testbed',
      name: localize(preset.name, 'es'),
      type: 'vectorfield',
      visible: true,
      options: fieldOptionsOf(preset),
      style: preset.style,
    })
    expect(Array.isArray(items) && items.length > 0).toBe(true)
    expect(Array.isArray(items) && items.every((item) => item.label.length > 0)).toBe(true)
  })

  it('covers the sky along the front, scatters clouds behind it and clears ahead', () => {
    const front = fieldOf(TESTBED_CLOUD_FRONT)
    // Sobre el eje del frente (Zamora), al oeste (Atlántico) y al este (Valencia).
    expect(sampleFieldBand(front, 'cover', -5.6, 40.6)).toBeGreaterThan(90)
    const behind = sampleFieldBand(front, 'cover', -9.5, 40.6) ?? NaN
    expect(behind).toBeGreaterThan(10)
    expect(behind).toBeLessThan(60)
    expect(sampleFieldBand(front, 'cover', -0.4, 39.4)).toBeLessThan(10)
  })

  it('blows the front from the west, turning around the low', () => {
    const front = fieldOf(TESTBED_CLOUD_FRONT)
    const [u] = sampleVectorField(front, -3.7, 40.4) ?? [NaN]
    expect(u).toBeGreaterThan(0)
    expect(front.maxSpeed).toBeGreaterThan(10)
    expect(front.maxSpeed).toBeLessThan(40)
  })

  it('brings the dust from the south, thicker in the south than in the north', () => {
    const dust = fieldOf(TESTBED_DUST)
    const [, v] = sampleVectorField(dust, -1, 38) ?? [NaN, NaN]
    expect(v).toBeGreaterThan(0)
    const south = sampleFieldBand(dust, 'dust', -2.2, 35.8) ?? NaN
    const north = sampleFieldBand(dust, 'dust', 1.6, 42.4) ?? NaN
    expect(south).toBeGreaterThan(250)
    expect(north).toBeLessThan(south / 2)
    // Lejos del eje no hay polvo (Lisboa).
    expect(sampleFieldBand(dust, 'dust', -7.9, 38.7)).toBeLessThan(20)
  })
})

describe('precipitation presets', () => {
  it('has rain, snow and both with a snow line', () => {
    const kinds = PRECIPITATION_PRESETS.map((preset) => {
      const effect = resolveVectorFieldEffect(preset.style, resolveColor)
      if (effect.kind !== 'precipitation') return effect.kind
      return effect.precipitation.snow ? 'snow line' : effect.precipitation.look
    })
    expect(kinds.sort()).toEqual(['rain', 'snow', 'snow line'])
  })

  it.each(PRECIPITATION_PRESETS)('$id takes its bands from its field', (preset) => {
    const effect = resolveVectorFieldEffect(preset.style, resolveColor)
    expect(() => assertEffectBands(effect, fieldOf(fieldOptionsOf(preset)))).not.toThrow()
  })

  it.each(PRECIPITATION_PRESETS)(
    '$id builds a legend with a label on every row',
    async (preset) => {
      const items = await vectorFieldLegendAdapter.generateLegend({
        id: 'testbed',
        name: localize(preset.name, 'es'),
        type: 'vectorfield',
        visible: true,
        options: fieldOptionsOf(preset),
        style: preset.style,
      })
      expect(Array.isArray(items) && items.length > 0).toBe(true)
      expect(Array.isArray(items) && items.every((item) => item.label.length > 0)).toBe(true)
    },
  )

  it('rains along the line of storms, hardest in its cores, and not away from it', () => {
    const storm = fieldOf(TESTBED_RAIN_STORM)
    // El núcleo de los Monegros, la banda entre núcleos y lejos de la línea (Soria).
    expect(sampleFieldBand(storm, 'rate', -0.4, 41.75)).toBeGreaterThan(40)
    const band = sampleFieldBand(storm, 'rate', -2.6, 39.8) ?? NaN
    expect(band).toBeGreaterThan(5)
    expect(band).toBeLessThan(25)
    expect(sampleFieldBand(storm, 'rate', -2.5, 42.8)).toBeLessThan(0.5)
  })

  it('freezes on the Pyrenees and stays mild in the Ebro valley', () => {
    const storm = fieldOf(TESTBED_RAIN_STORM)
    expect(sampleFieldBand(storm, 't2m', 0.9, 42.7)).toBeLessThan(0)
    expect(sampleFieldBand(storm, 't2m', -0.9, 41.6)).toBeGreaterThan(5)
    // El núcleo del Pirineo cae como nieve y el de los Monegros, como lluvia.
    expect(sampleFieldBand(storm, 't2m', 0.9, 42.6)).toBeLessThan(1)
    expect(sampleFieldBand(storm, 't2m', -0.4, 41.75)).toBeGreaterThan(1)
  })

  it('blows the storm from the southwest', () => {
    const storm = fieldOf(TESTBED_RAIN_STORM)
    const [u, v] = sampleVectorField(storm, -0.4, 41.75) ?? [NaN, NaN]
    expect(u).toBeGreaterThan(0)
    expect(v).toBeGreaterThan(0)
  })
})

describe('time presets', () => {
  it('shows particles, clouds and rain moving through the same run', () => {
    expect(TIME_PRESETS.map((preset) => preset.dataset)).toEqual([
      'frontRun',
      'frontRun',
      'frontRun',
    ])
    const kinds = TIME_PRESETS.map(
      (preset) => resolveVectorFieldEffect(preset.style, resolveColor).kind,
    )
    expect(kinds).toEqual(['particles', 'clouds', 'precipitation'])
  })

  it.each(TIME_PRESETS)('$id loads every instant and takes its bands from them', async (preset) => {
    const timeline = await loadFieldTimeline(fieldOptionsOf(preset))
    expect(timeline.count).toBe(9)
    const effect = resolveVectorFieldEffect(preset.style, resolveColor)
    expect(() => assertEffectBands(effect, timeline.field)).not.toThrow()
    expect(() => resolveFieldTime(preset.style.time)).not.toThrow()
  })

  it('moves the front east every three hours', () => {
    const times = TESTBED_FRONT_RUN.times ?? []
    expect(times.map((instant) => instant.time.slice(11, 16))).toEqual([
      '00:00',
      '03:00',
      '06:00',
      '09:00',
      '12:00',
      '15:00',
      '18:00',
      '21:00',
      '00:00',
    ])
    const coverAt = (index: number, lng: number) =>
      sampleFieldBand(fieldOf({ data: times[index]?.data }), 'cover', lng, 40.6) ?? NaN
    // A la latitud de Madrid, el eje del frente está en −10,1° al principio
    // (frente a Portugal) y en 1,1° al final (Castellón): ha cruzado la Península.
    expect(coverAt(0, -10.1)).toBeGreaterThan(90)
    expect(coverAt(0, 1.1)).toBeLessThan(20)
    expect(coverAt(8, 1.1)).toBeGreaterThan(90)
  })

  it('rains along the front of each instant', () => {
    const times = TESTBED_FRONT_RUN.times ?? []
    const last = fieldOf({ data: times[8]?.data })
    expect(last.ranges.rate?.[1]).toBeGreaterThan(20)
  })
})

describe('synthetic sea and flood fields', () => {
  it('keeps the currents at sea and off the land, which has data too', () => {
    const isAllowed = seaMask(TESTBED_CURRENTS)
    expect(isAllowed(1.5, 40.2)).toBe(true)
    expect(isAllowed(-0.5, 40.5)).toBe(false)
    expect(sampleVectorField(fieldOf(TESTBED_CURRENTS), -0.5, 40.5)).not.toBeNull()
  })

  it('has currents under 1 m/s, as at sea', () => {
    const { maxSpeed } = fieldOf(TESTBED_CURRENTS)
    expect(maxSpeed).toBeGreaterThan(0.3)
    expect(maxSpeed).toBeLessThan(1)
  })

  it('keeps the waves in the coastal band, on the sea side only', () => {
    const isAllowed = seaMask(TESTBED_COAST_WAVES)
    // Frente a Peñíscola: a ~3 km dentro de la franja, a ~25 km fuera, y en tierra tampoco.
    expect(isAllowed(0.44, 40.35)).toBe(true)
    expect(isAllowed(0.7, 40.3)).toBe(false)
    expect(isAllowed(0.3, 40.4)).toBe(false)
  })

  it('has no false coast where the land polygon closes inland', () => {
    const isAllowed = seaMask(TESTBED_COAST_WAVES)
    // Tierra adentro al sur de Valencia y al norte de Barcelona: bordes del polígono, no costa.
    expect(isAllowed(-0.6, 39.1)).toBe(false)
    expect(isAllowed(2.3, 41.55)).toBe(false)
  })

  it('brings the waves from the east, as in a levante storm', () => {
    const [u] = sampleVectorField(fieldOf(TESTBED_COAST_WAVES), 1, 40) ?? [NaN]
    expect(u).toBeLessThan(0)
  })

  it('leaves the dry cells of the flood without data', () => {
    const flood = fieldOf(TESTBED_FLOOD)
    expect(sampleVectorField(flood, -0.92, 41.6)).toBeNull()
    expect(sampleVectorField(flood, -1.06, 41.65)).not.toBeNull()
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
