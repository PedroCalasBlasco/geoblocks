import { describe, expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'
import type { MapLibreMap } from 'maplibre-gl'
import type { GeoJsonFeature, LayerConfig } from '@/map/types/layers'
import { useLayerManager } from './useLayerManager'

/** Lo que cada capa simulada recibe en `setSelected`, por id de capa. */
const selections = new Map<string, ReturnType<typeof vi.fn>>()
/** Lo que cada capa simulada recibe en `setClip`, por id de capa (la última carga). */
const clips = new Map<string, ReturnType<typeof vi.fn>>()

vi.mock('@/map/layers', () => ({
  toErrorInstance: (error: unknown) => (error instanceof Error ? error : new Error(String(error))),
  getLayerRegistry: () => ({
    geojson: {
      detectCapabilities: () => ({}),
      render: async (_map: unknown, config: LayerConfig) => {
        const setSelected = vi.fn()
        const setClip = vi.fn()
        selections.set(config.id, setSelected)
        clips.set(config.id, setClip)
        return {
          event: { layerId: config.id },
          remove: vi.fn(),
          setVisible: vi.fn(),
          setSelected,
          setClip,
        }
      },
    },
  }),
}))

function layer(id: string): LayerConfig {
  return {
    id,
    name: id,
    type: 'geojson',
    visible: true,
    options: { data: { type: 'FeatureCollection', features: [] } },
  }
}

function feature(name: string): GeoJsonFeature {
  return { type: 'Feature', geometry: null, properties: { name } }
}

async function managerWith(...ids: string[]) {
  const manager = useLayerManager(shallowRef<MapLibreMap | null>({} as MapLibreMap), 'maplibre')
  for (const id of ids) await manager.loadLayer(layer(id))
  return manager
}

describe('useLayerManager', () => {
  describe('selectFeature', () => {
    it('marks the feature in its layer', async () => {
      const manager = await managerWith('rivers')
      const river = feature('Tajo')
      manager.selectFeature({ layerId: 'rivers', feature: river })
      expect(selections.get('rivers')?.mock.calls).toEqual([[river]])
    })

    it('unmarks the previous layer when a feature of another layer is selected', async () => {
      const manager = await managerWith('rivers', 'reservoirs')
      manager.selectFeature({ layerId: 'rivers', feature: feature('Tajo') })
      manager.selectFeature({ layerId: 'reservoirs', feature: feature('Entrepeñas') })
      expect(selections.get('rivers')?.mock.lastCall).toEqual([null])
      expect(selections.get('reservoirs')).toHaveBeenCalledTimes(1)
    })

    it('lets the layer replace its own selection without unmarking it first', async () => {
      const manager = await managerWith('rivers')
      const jarama = feature('Jarama')
      manager.selectFeature({ layerId: 'rivers', feature: feature('Tajo') })
      manager.selectFeature({ layerId: 'rivers', feature: jarama })
      expect(selections.get('rivers')?.mock.calls.map(([value]) => value)).not.toContain(null)
      expect(selections.get('rivers')?.mock.lastCall).toEqual([jarama])
    })

    it('unmarks the selected layer with null', async () => {
      const manager = await managerWith('rivers')
      manager.selectFeature({ layerId: 'rivers', feature: feature('Tajo') })
      manager.selectFeature(null)
      expect(selections.get('rivers')?.mock.lastCall).toEqual([null])
    })

    it('forgets the selection of an unloaded layer', async () => {
      const manager = await managerWith('rivers', 'reservoirs')
      manager.selectFeature({ layerId: 'rivers', feature: feature('Tajo') })
      const riverSelection = selections.get('rivers')
      manager.unloadLayer('rivers')
      manager.selectFeature({ layerId: 'reservoirs', feature: feature('Entrepeñas') })
      expect(riverSelection).toHaveBeenCalledTimes(1)
    })
  })

  describe('setLayerClip', () => {
    const RECT = { x: 0, y: 0, width: 100, height: 50 }

    it('clips a loaded layer and removes the clip with null', async () => {
      const manager = await managerWith('flood')
      manager.setLayerClip('flood', RECT)
      manager.setLayerClip('flood', null)
      expect(clips.get('flood')?.mock.calls).toEqual([[RECT], [null]])
    })

    it('clips a layer that loads later, and again when it reloads after a reset', async () => {
      const manager = await managerWith()
      manager.setLayerClip('flood', RECT)
      await manager.loadLayer(layer('flood'))
      expect(clips.get('flood')?.mock.calls).toEqual([[RECT]])
      manager.reset()
      await manager.loadLayer(layer('flood'))
      expect(clips.get('flood')?.mock.calls).toEqual([[RECT]])
    })

    it('forgets a clip removed with null', async () => {
      const manager = await managerWith()
      manager.setLayerClip('flood', RECT)
      manager.setLayerClip('flood', null)
      await manager.loadLayer(layer('flood'))
      expect(clips.get('flood')).not.toHaveBeenCalled()
    })
  })
})
