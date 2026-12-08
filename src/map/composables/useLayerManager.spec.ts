import { describe, expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'
import type { MapLibreMap } from 'maplibre-gl'
import type { GeoJsonFeature, LayerConfig } from '@/map/types/layers'
import type { LayerRenderHooks } from '@/map/layers/types'
import { useLayerManager } from './useLayerManager'

/** Lo que cada capa simulada recibe en `setSelected`, por id de capa. */
const selections = new Map<string, ReturnType<typeof vi.fn>>()
/** Lo que cada capa simulada recibe en `setHovered`, por id de capa. */
const hovers = new Map<string, ReturnType<typeof vi.fn>>()
/** Lo que cada capa simulada recibe en `setClip`, por id de capa (la última carga). */
const clips = new Map<string, ReturnType<typeof vi.fn>>()
/** El `restyle` de cada capa simulada, por id de capa. */
const restyles = new Map<string, ReturnType<typeof vi.fn>>()
/** El `update` de cada capa simulada: aplica cualquier cambio salvo un nombre que empiece por «recargar». */
const updates = new Map<string, ReturnType<typeof vi.fn>>()
/** El `setVisible` de cada capa simulada, por id de capa. */
const visibilities = new Map<string, ReturnType<typeof vi.fn>>()
/** Los ganchos con que se renderizó cada capa simulada, por id de capa. */
const renderHooks = new Map<string, LayerRenderHooks>()

vi.mock('@/map/layers', () => ({
  toErrorInstance: (error: unknown) => (error instanceof Error ? error : new Error(String(error))),
  getLayerRegistry: () => ({
    geojson: {
      detectCapabilities: () => ({}),
      render: async (_map: unknown, config: LayerConfig, hooks: LayerRenderHooks) => {
        const setSelected = vi.fn()
        const setHovered = vi.fn()
        hovers.set(config.id, setHovered)
        const setClip = vi.fn()
        const restyle = vi.fn()
        selections.set(config.id, setSelected)
        clips.set(config.id, setClip)
        restyles.set(config.id, restyle)
        renderHooks.set(config.id, hooks)
        const update = vi.fn((next: LayerConfig) => !next.name.startsWith('recargar'))
        updates.set(config.id, update)
        const setVisible = vi.fn()
        visibilities.set(config.id, setVisible)
        return {
          event: { layerId: config.id },
          remove: vi.fn(),
          setVisible,
          update,
          setSelected,
          setHovered,
          setClip,
          restyle,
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
  describe('styles', () => {
    it('hands the color resolver to every layer it renders', async () => {
      const resolveColor = (color: string) => `resuelto(${color})`
      const manager = useLayerManager(
        shallowRef<MapLibreMap | null>({} as MapLibreMap),
        'maplibre',
        {
          resolveColor,
        },
      )
      await manager.loadLayer(layer('rivers'))
      expect(renderHooks.get('rivers')?.resolveColor).toBe(resolveColor)
    })

    it('hands the locale of the labels to every layer it renders', async () => {
      const locale = () => 'en-GB'
      const manager = useLayerManager(
        shallowRef<MapLibreMap | null>({} as MapLibreMap),
        'maplibre',
        { locale },
      )
      await manager.loadLayer(layer('rivers'))
      expect(renderHooks.get('rivers')?.locale).toBe(locale)
    })

    it('repaints every loaded layer with restyleLayers', async () => {
      const manager = await managerWith('rivers', 'reservoirs')
      manager.restyleLayers()
      expect(restyles.get('rivers')).toHaveBeenCalledTimes(1)
      expect(restyles.get('reservoirs')).toHaveBeenCalledTimes(1)
    })

    it('does not repaint a layer once it is unloaded', async () => {
      const manager = await managerWith('rivers')
      manager.unloadLayer('rivers')
      manager.restyleLayers()
      expect(restyles.get('rivers')).not.toHaveBeenCalled()
    })
  })

  describe('updateLayer', () => {
    it('applies a change in place and keeps the new config with the detected capabilities', async () => {
      const manager = await managerWith('radar')
      const capabilities = manager.layers.value.get('radar')?.capabilities
      const next = { ...layer('radar'), name: 'Radar 10:10' }
      expect(manager.updateLayer(next)).toBe(true)
      expect(updates.get('radar')).toHaveBeenCalledWith({ ...next, capabilities })
      expect(manager.layers.value.get('radar')?.name).toBe('Radar 10:10')
    })

    it('shows or hides the layer when the change also touches its visibility', async () => {
      const manager = await managerWith('radar')
      visibilities.get('radar')?.mockClear()
      manager.updateLayer({ ...layer('radar'), visible: false })
      expect(visibilities.get('radar')).toHaveBeenCalledWith(false)
    })

    it('asks for a reload when the layer cannot apply the change', async () => {
      const manager = await managerWith('radar')
      expect(manager.updateLayer({ ...layer('radar'), name: 'recargar' })).toBe(false)
      expect(manager.layers.value.get('radar')?.name).toBe('radar')
    })

    it('asks for a reload for a layer that is not loaded or changes its type', async () => {
      const manager = await managerWith('radar')
      expect(manager.updateLayer(layer('rivers'))).toBe(false)
      expect(manager.updateLayer({ ...layer('radar'), type: 'wms' } as LayerConfig)).toBe(false)
      expect(updates.get('radar')).not.toHaveBeenCalled()
    })
  })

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

  describe('hover', () => {
    function hovered(layerId: string, name: string) {
      return {
        layerId,
        feature: feature(name),
        properties: { name },
        coordinates: [0, 0] as [number, number],
      }
    }

    it('paints the hovered feature in its layer and moves it between layers', async () => {
      const manager = await managerWith('rivers', 'reservoirs')
      const tajo = hovered('rivers', 'Tajo')
      renderHooks.get('rivers')?.onFeatureHovered?.(tajo)
      expect(hovers.get('rivers')).toHaveBeenLastCalledWith(tajo.feature)
      manager.hoverFeature({ layerId: 'reservoirs', feature: feature('Entrepeñas') })
      expect(hovers.get('rivers')).toHaveBeenLastCalledWith(null)
      expect(hovers.get('reservoirs')).toHaveBeenLastCalledWith(feature('Entrepeñas'))
    })

    it('emits feature-hovered for what the layers report, not for hoverFeature', async () => {
      const manager = await managerWith('rivers')
      const onHovered = vi.fn()
      manager.on('feature-hovered', onHovered)
      const tajo = hovered('rivers', 'Tajo')
      renderHooks.get('rivers')?.onFeatureHovered?.(tajo)
      renderHooks.get('rivers')?.onFeatureHovered?.(null)
      manager.hoverFeature({ layerId: 'rivers', feature: feature('Jarama') })
      expect(onHovered.mock.calls).toEqual([[tajo], [null]])
    })

    it('ignores the leave of a layer once another one has the hover', async () => {
      const manager = await managerWith('rivers', 'reservoirs')
      const onHovered = vi.fn()
      manager.on('feature-hovered', onHovered)
      const lake = hovered('reservoirs', 'Entrepeñas')
      renderHooks.get('rivers')?.onFeatureHovered?.(hovered('rivers', 'Tajo'))
      renderHooks.get('reservoirs')?.onFeatureHovered?.(lake)
      renderHooks.get('rivers')?.onFeatureHovered?.(null)
      expect(onHovered).toHaveBeenLastCalledWith(lake)
      expect(hovers.get('reservoirs')).not.toHaveBeenCalledWith(null)
    })

    it('emits null when the layer under the pointer is unloaded', async () => {
      const manager = await managerWith('rivers')
      const onHovered = vi.fn()
      manager.on('feature-hovered', onHovered)
      renderHooks.get('rivers')?.onFeatureHovered?.(hovered('rivers', 'Tajo'))
      manager.unloadLayer('rivers')
      expect(onHovered).toHaveBeenLastCalledWith(null)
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
