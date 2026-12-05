import { describe, expect, it, vi } from 'vitest'
import type { MapLibreMap } from 'maplibre-gl'
import type { LayerConfig } from '@/map/types/layers'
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
