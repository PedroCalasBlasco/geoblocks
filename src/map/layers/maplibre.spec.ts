import { describe, expect, it, vi } from 'vitest'
import type { MapLibreMap } from 'maplibre-gl'
import type { GeoJsonFeature, LayerConfig } from '@/map/types/layers'
import { maplibreLayerRegistry } from './maplibre'

type Handler = () => void

/**
 * Mapa de MapLibre simulado. `isStyleLoaded()` y `style._loaded` van por
 * separado, como en el real: tras arrancar, el primero vuelve a dar `false`
 * cada vez que cargan teselas, mientras que el segundo sigue en `true`.
 */
function fakeMap({ styleParsed, tilesLoading }: { styleParsed: boolean; tilesLoading: boolean }) {
  const once = new Map<string, Handler>()
  const map = {
    style: { _loaded: styleParsed },
    isStyleLoaded: () => styleParsed && !tilesLoading,
    once: vi.fn((event: string, handler: Handler) => once.set(event, handler)),
    addSource: vi.fn(),
    addLayer: vi.fn(),
    on: vi.fn(),
    getSource: vi.fn(() => ({})),
    setFeatureState: vi.fn(),
  }
  return {
    map,
    finishStyle: () => {
      map.style._loaded = true
      once.get('style.load')?.()
    },
  }
}

const LAYER: LayerConfig = {
  id: 'rios',
  name: 'Ríos',
  type: 'geojson',
  visible: true,
  options: { data: { type: 'FeatureCollection', features: [] } },
}

describe('maplibreLayerRegistry · style wait', () => {
  it('adds a layer right away while tiles are loading after the map has started', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: true })
    await maplibreLayerRegistry.geojson.render(fake.map as unknown as MapLibreMap, LAYER, {})
    expect(fake.map.addSource).toHaveBeenCalledWith(
      'rios',
      expect.objectContaining({ type: 'geojson' }),
    )
    expect(fake.map.once).not.toHaveBeenCalled()
  })

  it('waits for style.load when the style itself is not loaded yet', async () => {
    const fake = fakeMap({ styleParsed: false, tilesLoading: false })
    const rendering = maplibreLayerRegistry.geojson.render(
      fake.map as unknown as MapLibreMap,
      LAYER,
      {},
    )
    await Promise.resolve()
    expect(fake.map.addSource).not.toHaveBeenCalled()
    fake.finishStyle()
    await rendering
    expect(fake.map.addSource).toHaveBeenCalledTimes(1)
  })
})

describe('maplibreLayerRegistry · selection', () => {
  const TAJO: GeoJsonFeature = { type: 'Feature', id: 3, geometry: null, properties: {} }
  const JARAMA: GeoJsonFeature = { type: 'Feature', id: 7, geometry: null, properties: {} }

  async function renderStarted() {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const layer = await maplibreLayerRegistry.geojson.render(
      fake.map as unknown as MapLibreMap,
      LAYER,
      {},
    )
    return { map: fake.map, layer }
  }

  it('numbers the features so they can carry a selected state', async () => {
    const { map } = await renderStarted()
    expect(map.addSource).toHaveBeenCalledWith(
      'rios',
      expect.objectContaining({ generateId: true }),
    )
  })

  it('adds a glow layer under the lines and the points', async () => {
    const { map } = await renderStarted()
    const ids = map.addLayer.mock.calls.map(([spec]) => (spec as { id: string }).id)
    expect(ids).toHaveLength(5)
    expect(ids.filter((id) => id.includes('glow'))).toHaveLength(2)
  })

  it('moves the selected state from one feature to the next and clears it with null', async () => {
    const { map, layer } = await renderStarted()
    layer.setSelected?.(TAJO)
    layer.setSelected?.(JARAMA)
    layer.setSelected?.(null)
    expect(map.setFeatureState.mock.calls).toEqual([
      [{ source: 'rios', id: 3 }, { selected: true }],
      [{ source: 'rios', id: 3 }, { selected: false }],
      [{ source: 'rios', id: 7 }, { selected: true }],
      [{ source: 'rios', id: 7 }, { selected: false }],
    ])
  })

  it('does nothing once the source is gone', async () => {
    const { map, layer } = await renderStarted()
    map.getSource.mockReturnValue(undefined as unknown as object)
    layer.setSelected?.(TAJO)
    expect(map.setFeatureState).not.toHaveBeenCalled()
  })
})
