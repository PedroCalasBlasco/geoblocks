import { describe, expect, it, vi } from 'vitest'
import type { FeatureSelectedEvent, LayerCapabilities, LayerConfig } from '@/map/types/layers'
import { rectContains, withLayerClip, type LayerClipEngine } from './clip'
import type { LayerRenderer, LayerRenderHooks, RenderedLayer } from './types'

interface FakeMap {
  name: string
}

const MAP: FakeMap = { name: 'map' }
const LAYER: LayerConfig = {
  id: 'flood',
  name: 'Crecida',
  type: 'geojson',
  visible: true,
  options: { data: { type: 'FeatureCollection', features: [] } },
}
const RECT = { x: 100, y: 0, width: 100, height: 200 }
const CAPABILITIES: LayerCapabilities = {
  isTemporal: false,
  isEditable: false,
  hasFilters: false,
  hasSearch: false,
}

function selection(lng: number): FeatureSelectedEvent {
  return {
    layerId: 'flood',
    feature: { type: 'Feature', geometry: null, properties: {} },
    properties: {},
    coordinates: [lng, 0],
  }
}

/** Un renderer que guarda sus ganchos y una capa con `remove` espiado. */
function fakeRenderer(result: Partial<RenderedLayer> = {}) {
  let hooks: LayerRenderHooks = {}
  const rendered: RenderedLayer = {
    event: { layerId: 'flood', type: 'geojson', capabilities: CAPABILITIES },
    remove: vi.fn(),
    setVisible: vi.fn(),
    ...result,
  }
  const renderer: LayerRenderer<FakeMap> = {
    render: vi.fn(async (_map, _layer, given) => {
      hooks = given
      return rendered
    }),
    detectCapabilities: () => CAPABILITIES,
  }
  return { renderer, rendered, click: (lng: number) => hooks.onFeatureSelected?.(selection(lng)) }
}

/** Un motor que proyecta la longitud como x (y la latitud como y). */
function fakeEngine(apply = vi.fn()): LayerClipEngine<FakeMap> & { apply: typeof apply } {
  return {
    apply,
    createClip: vi.fn(() => apply),
    project: (_map, [lng, lat]) => ({ x: lng, y: lat }),
  }
}

describe('rectContains', () => {
  it.each([
    [{ x: 150, y: 100 }, true],
    [{ x: 100, y: 0 }, true],
    [{ x: 200, y: 200 }, true],
    [{ x: 99, y: 100 }, false],
    [{ x: 150, y: 201 }, false],
  ])('says whether %o is inside', (point, expected) => {
    expect(rectContains(RECT, point)).toBe(expected)
  })
})

describe('withLayerClip', () => {
  it('adds setClip, which applies the clip through the engine', async () => {
    const { renderer } = fakeRenderer()
    const engine = fakeEngine()
    const layer = await withLayerClip(renderer, engine).render(MAP, LAYER, {})
    layer.setClip?.(RECT)
    layer.setClip?.(null)
    expect(engine.apply.mock.calls).toEqual([[RECT], [null]])
  })

  it('drops clicks outside the clip and lets the others through', async () => {
    const { renderer, click } = fakeRenderer()
    const onFeatureSelected = vi.fn()
    const layer = await withLayerClip(renderer, fakeEngine()).render(MAP, LAYER, {
      onFeatureSelected,
    })
    click(50)
    layer.setClip?.(RECT)
    click(50)
    click(150)
    expect(onFeatureSelected.mock.calls.map(([event]) => event.coordinates[0])).toEqual([50, 150])
  })

  it('removes the clip before removing the layer', async () => {
    const { renderer, rendered } = fakeRenderer()
    const engine = fakeEngine()
    const layer = await withLayerClip(renderer, engine).render(MAP, LAYER, {})
    layer.remove()
    expect(engine.apply).toHaveBeenCalledWith(null)
    expect(rendered.remove).toHaveBeenCalled()
  })

  it('leaves layers that failed or cannot be clipped as they are', async () => {
    const failed = fakeRenderer({
      event: {
        layerId: 'flood',
        type: 'geojson',
        capabilities: CAPABILITIES,
        error: new Error('x'),
      },
    })
    const engine = fakeEngine()
    const layer = await withLayerClip(failed.renderer, engine).render(MAP, LAYER, {})
    expect(layer.setClip).toBeUndefined()
    expect(engine.createClip).not.toHaveBeenCalled()

    const unclippable = { ...fakeEngine(), createClip: () => undefined }
    const other = await withLayerClip(fakeRenderer().renderer, unclippable).render(MAP, LAYER, {})
    expect(other.setClip).toBeUndefined()
  })
})
