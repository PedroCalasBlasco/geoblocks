import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'

/** Opciones con que se creó cada mapa de MapLibre simulado. */
const created = vi.hoisted(() => [] as Record<string, unknown>[])

vi.mock('maplibre-gl/dist/maplibre-gl.css', () => ({}))
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url', () => ({ default: 'worker.js' }))
vi.mock('maplibre-gl', () => {
  class Map {
    constructor(options: Record<string, unknown>) {
      created.push(options)
    }
    on(): void {}
    once(): void {}
    off(): void {}
    addControl(): void {}
    isStyleLoaded(): boolean {
      return false
    }
    getCanvas(): HTMLCanvasElement {
      return document.createElement('canvas')
    }
    remove(): void {}
  }
  const maplibregl = { Map, NavigationControl: class {}, setWorkerUrl: () => {} }
  return { default: maplibregl, ...maplibregl }
})

const { default: GBMap } = await import('./GBMap.vue')

const mounted: VueWrapper[] = []

async function mountMaplibre(props: Record<string, unknown> = {}) {
  const wrapper = mount(GBMap, {
    props: { mapLibrary: 'maplibre', center: [40.4, -3.7], zoom: 6, ...props },
  })
  mounted.push(wrapper)
  await flushPromises()
  return created.at(-1)
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  created.length = 0
})

describe('GBMap with MapLibre', () => {
  describe('attribution', () => {
    it('shows the attribution control, with the options of MapLibre', async () => {
      // `undefined` pisaría las opciones por defecto de MapLibre y no habría control.
      expect((await mountMaplibre())?.attributionControl).toEqual({})
    })

    it('hides it with attributionControl false', async () => {
      expect((await mountMaplibre({ attributionControl: false }))?.attributionControl).toBe(false)
    })
  })
})
