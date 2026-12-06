import { describe, expect, it, vi } from 'vitest'
import type { Feature } from 'geojson'
import type * as L from 'leaflet'
import type { LayerConfig } from '@/map/types/layers'
import { leafletLayerRegistry, withOpacity } from './leaflet'

const tileLayer = vi.hoisted(() => {
  const create = () => ({ addTo: () => undefined, remove: () => undefined })
  return Object.assign(vi.fn(create), { wms: vi.fn(create) })
})
vi.mock('leaflet', () => ({ default: { tileLayer } }))

/** Mapa de Leaflet simulado, con lo que usan las capas de teselas. */
function fakeMap() {
  const panes = new Map<string, HTMLElement>()
  return {
    getPane: (name: string) => panes.get(name),
    createPane: (name: string) => {
      const pane = document.createElement('div')
      panes.set(name, pane)
      return pane
    },
    on: () => undefined,
    off: () => undefined,
  } as unknown as L.Map
}

const feature = { type: 'Feature', properties: {}, geometry: null } as unknown as Feature

describe('withOpacity', () => {
  it('sin estilo ni opacidad, Leaflet usa los suyos', () => {
    expect(withOpacity(undefined, undefined)).toBeUndefined()
  })

  it('la opacidad de la capa multiplica la del estilo (no la sustituye)', () => {
    const style = withOpacity(() => ({ color: '#f00', fillOpacity: 0.25, opacity: 0.8 }), 0.5)!
    expect(style(feature)).toEqual({ color: '#f00', fillOpacity: 0.125, opacity: 0.4 })
  })

  it('sin opacidades en el estilo, parte de las de Leaflet (1 y 0,2)', () => {
    expect(withOpacity(undefined, 0.5)!(feature)).toEqual({ opacity: 0.5, fillOpacity: 0.1 })
  })

  it('con opacidad 1 deja el estilo tal cual', () => {
    const style = withOpacity(() => ({ fillOpacity: 0.25 }), 1)!
    expect(style(feature)).toMatchObject({ fillOpacity: 0.25, opacity: 1 })
  })

  it('sin opacidad de capa, el estilo sin tocar', () => {
    expect(withOpacity(() => ({ fillOpacity: 0.3 }), undefined)!(feature)).toEqual({
      fillOpacity: 0.3,
    })
  })
})

describe('tile layers', () => {
  const hooks = {}

  it.each([
    ['tiles', { url: 'https://tiles.example.com/{z}/{x}/{y}.png' }, tileLayer],
    ['wmts', { url: 'https://wmts.example.com', layer: 'ortho' }, tileLayer],
    ['wms', { url: 'https://wms.example.com', layers: 'flood' }, tileLayer.wms],
  ] as const)(
    'asks for %s with CORS, so the map can be exported',
    async (type, options, factory) => {
      factory.mockClear()
      const layer = { id: type, name: type, type, options } as unknown as LayerConfig
      await leafletLayerRegistry[type].render(fakeMap(), layer, hooks)
      expect(factory).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ crossOrigin: 'anonymous' }),
      )
    },
  )
})
