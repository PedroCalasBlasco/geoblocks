import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideMaplibreWorker } from '@/map/composables/useMaplibreWorker'

/** Opciones con que se creó cada mapa de MapLibre simulado. */
const created = vi.hoisted(() => [] as Record<string, unknown>[])
/** URLs que GBMap pasó a `setWorkerUrl`. */
const setWorkerUrl = vi.hoisted(() => vi.fn())

/** Lo que GBMap comprobó del CSS del motor (`engineCss` se prueba aparte). */
const engineCssChecks = vi.hoisted(() => vi.fn())
vi.mock('@/map/utils/engineCss', () => ({ warnIfEngineCssMissing: engineCssChecks }))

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
  const maplibregl = { Map, NavigationControl: class {}, setWorkerUrl }
  return { default: maplibregl, ...maplibregl }
})

const { default: GBMap } = await import('./GBMap.vue')

const mounted: VueWrapper[] = []

async function mountMaplibre(props: Record<string, unknown> = {}) {
  const wrapper = mount(GBMap, {
    props: {
      mapLibrary: 'maplibre',
      center: [40.4, -3.7],
      zoom: 6,
      maplibreWorkerUrl: 'worker.js',
      ...props,
    },
  })
  mounted.push(wrapper)
  await flushPromises()
  return created.at(-1)
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  created.length = 0
  setWorkerUrl.mockClear()
})

describe('GBMap with MapLibre', () => {
  describe('CSS', () => {
    it('checks that the project loaded the MapLibre CSS', async () => {
      engineCssChecks.mockClear()
      await mountMaplibre()
      expect(engineCssChecks).toHaveBeenCalledWith(expect.any(HTMLElement), 'maplibre')
    })
  })

  describe('worker', () => {
    it('warns once, and leaves MapLibre its own worker, when no URL is given', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await mountMaplibre({ maplibreWorkerUrl: undefined })
      await mountMaplibre({ maplibreWorkerUrl: undefined })
      expect(setWorkerUrl).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0]?.[0]).toContain('provideMaplibreWorker')
      warn.mockRestore()
    })

    it('passes the maplibreWorkerUrl prop to MapLibre before creating the map', async () => {
      await mountMaplibre({ maplibreWorkerUrl: '/assets/worker.js' })
      expect(setWorkerUrl).toHaveBeenCalledWith('/assets/worker.js')
    })

    it('uses the URL given with provideMaplibreWorker', async () => {
      const Parent = defineComponent({
        setup() {
          provideMaplibreWorker('/provided-worker.js')
          return () => h(GBMap, { mapLibrary: 'maplibre', center: [40.4, -3.7], zoom: 6 })
        },
      })
      mounted.push(mount(Parent))
      await flushPromises()
      expect(setWorkerUrl).toHaveBeenCalledWith('/provided-worker.js')
    })
  })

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
