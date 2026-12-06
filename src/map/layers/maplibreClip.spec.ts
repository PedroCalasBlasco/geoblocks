import { describe, expect, it, vi } from 'vitest'
import type { CustomLayerInterface, MapLibreMap } from 'maplibre-gl'
import { createMaplibreLayerClip } from './maplibreClip'

const SCISSOR_TEST = 0x0c11

/** Mapa de MapLibre simulado: un orden de capas, un canvas de 400 × 200 CSS y pixel ratio 2. */
function fakeMap(order = ['base', 'flood-fill', 'flood-line', 'labels']) {
  const layers = [...order]
  const custom = new Map<string, CustomLayerInterface>()
  const map = {
    getLayersOrder: () => [...layers],
    getLayer: (id: string) => (layers.includes(id) ? { id } : undefined),
    addLayer: vi.fn((layer: CustomLayerInterface, beforeId?: string) => {
      custom.set(layer.id, layer)
      const index = beforeId ? layers.indexOf(beforeId) : layers.length
      layers.splice(index, 0, layer.id)
    }),
    removeLayer: vi.fn((id: string) => {
      layers.splice(layers.indexOf(id), 1)
      custom.delete(id)
    }),
    getCanvas: () => ({ clientWidth: 400 }),
    getTerrain: vi.fn((): unknown => null),
    triggerRepaint: vi.fn(),
  }
  return { map, layers, custom }
}

function fakeGl() {
  return {
    SCISSOR_TEST,
    drawingBufferWidth: 800,
    drawingBufferHeight: 400,
    enable: vi.fn(),
    disable: vi.fn(),
    scissor: vi.fn(),
  }
}

function render(layer: CustomLayerInterface | undefined, gl: ReturnType<typeof fakeGl>) {
  layer?.render(gl as unknown as WebGL2RenderingContext, {} as never)
}

const RECT = { x: 100, y: 20, width: 150, height: 60 }

describe('createMaplibreLayerClip', () => {
  it('wraps the style layers of the layer between two custom layers', () => {
    const { map, layers } = fakeMap()
    createMaplibreLayerClip(map as unknown as MapLibreMap, 'flood', ['flood-line', 'flood-fill'])(
      RECT,
    )
    expect(layers).toEqual([
      'base',
      'flood-gb-clip-start',
      'flood-fill',
      'flood-line',
      'flood-gb-clip-end',
      'labels',
    ])
    expect(map.triggerRepaint).toHaveBeenCalled()
  })

  it('puts the closing layer on top when the layer is the last one', () => {
    const { map, layers } = fakeMap(['base', 'flood-fill'])
    createMaplibreLayerClip(map as unknown as MapLibreMap, 'flood', ['flood-fill'])(RECT)
    expect(layers.at(-1)).toBe('flood-gb-clip-end')
  })

  it('turns the scissor on with the rectangle in canvas pixels, counted from the bottom', () => {
    const { map, custom } = fakeMap()
    createMaplibreLayerClip(map as unknown as MapLibreMap, 'flood', ['flood-fill'])(RECT)
    const gl = fakeGl()
    render(custom.get('flood-gb-clip-start'), gl)
    expect(gl.enable).toHaveBeenCalledWith(SCISSOR_TEST)
    // 400 px de alto de canvas - (20 + 60) CSS × 2.
    expect(gl.scissor).toHaveBeenCalledWith(200, 240, 300, 120)
    render(custom.get('flood-gb-clip-end'), gl)
    expect(gl.disable).toHaveBeenCalledWith(SCISSOR_TEST)
  })

  it('moves the rectangle without adding the layers again', () => {
    const { map, custom } = fakeMap()
    const clip = createMaplibreLayerClip(map as unknown as MapLibreMap, 'flood', ['flood-fill'])
    clip(RECT)
    clip({ ...RECT, x: 0 })
    expect(map.addLayer).toHaveBeenCalledTimes(2)
    const gl = fakeGl()
    render(custom.get('flood-gb-clip-start'), gl)
    expect(gl.scissor.mock.lastCall?.[0]).toBe(0)
  })

  it('does not clip with 3D terrain', () => {
    const { map, custom } = fakeMap()
    map.getTerrain.mockReturnValue({ source: 'dem' })
    createMaplibreLayerClip(map as unknown as MapLibreMap, 'flood', ['flood-fill'])(RECT)
    const gl = fakeGl()
    render(custom.get('flood-gb-clip-start'), gl)
    expect(gl.enable).not.toHaveBeenCalled()
  })

  it('removes both custom layers with null', () => {
    const { map, layers } = fakeMap()
    const clip = createMaplibreLayerClip(map as unknown as MapLibreMap, 'flood', ['flood-fill'])
    clip(RECT)
    clip(null)
    expect(layers).toEqual(['base', 'flood-fill', 'flood-line', 'labels'])
  })

  it('does nothing when none of the style layers is on the map', () => {
    const { map } = fakeMap()
    createMaplibreLayerClip(map as unknown as MapLibreMap, 'flood', ['gone'])(RECT)
    expect(map.addLayer).not.toHaveBeenCalled()
  })
})
