import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import GBMapExport from './GBMapExport.vue'
import type { ExportProps } from '@/map/types/ExportProps'
import type { LayerConfig } from '@/map/types/layers'
import type { LatLng, MapAdapter, MapImage } from '@/map/types/map'
import type { MapExportContent } from '@/map/utils/exportImage'

const PNG = new Blob(['png'], { type: 'image/png' })

const exportImage = vi.hoisted(() => ({
  contents: [] as MapExportContent[],
}))
vi.mock('@/map/utils/exportImage', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/map/utils/exportImage')>()
  return {
    ...original,
    composeMapExport: (content: MapExportContent, canvas: HTMLCanvasElement) => {
      exportImage.contents.push(content)
      return canvas
    },
    canvasToPng: async () => PNG,
  }
})

vi.mock('@/map/legend', () => ({
  getLegendCapabilities: (layer: LayerConfig) => ({ canGenerateLegend: layer.type !== 'tiles' }),
  generateLegend: async (layer: LayerConfig) => {
    if (layer.id === 'broken') throw new Error('sin leyenda')
    return [{ id: 'a', label: `Clase de ${layer.name}`, type: 'text' }]
  },
}))

const LAYERS = [
  { id: 'rivers', name: 'Ríos', type: 'geojson', visible: true, options: {} },
  { id: 'hidden', name: 'Oculta', type: 'geojson', visible: false, options: {} },
  { id: 'ortho', name: 'Ortofoto', type: 'tiles', visible: true, options: {} },
  { id: 'broken', name: 'Rota', type: 'geojson', visible: true, options: {} },
] as unknown as LayerConfig[]

function mapImage(): MapImage {
  return {
    canvas: document.createElement('canvas'),
    width: 400,
    height: 200,
    pixelRatio: 1,
    attribution: '© OpenStreetMap',
  }
}

function fakeAdapter() {
  return {
    getZoom: () => 10,
    setZoom: vi.fn(),
    getCenter: () => ({ lat: 0, lng: 0 }),
    on: vi.fn(),
    off: vi.fn(),
    // Zoom 10 en Web Mercator: ≈ 152,9 m/px en el ecuador.
    project: (latlng: LatLng) => ({ x: (latlng.lng * 256 * 2 ** 10) / 360, y: 0 }),
    captureImage: vi.fn(async () => mapImage()),
  } satisfies MapAdapter
}

const mounted: VueWrapper[] = []

function mountExport(props: Partial<ExportProps> = {}, adapter: MapAdapter = fakeAdapter()) {
  const wrapper = mount(GBMapExport, { props: { mapAdapter: adapter, layers: LAYERS, ...props } })
  mounted.push(wrapper)
  return { wrapper, adapter, button: wrapper.get('button') }
}

/** Lo último que se mandó a componer. */
function lastContent(): MapExportContent {
  const content = exportImage.contents.at(-1)
  if (!content) throw new Error('No se compuso ninguna imagen')
  return content
}

let downloads: string[] = []

beforeEach(() => {
  exportImage.contents = []
  downloads = []
  // jsdom no implementa las URL de blobs.
  URL.createObjectURL = vi.fn(() => 'blob:png')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download)
  })
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.restoreAllMocks()
})

describe('GBMapExport', () => {
  describe('render and ARIA', () => {
    it('is a button named after what it does, with a silent status', () => {
      const { button, wrapper } = mountExport()
      expect(button.attributes()).toMatchObject({
        'aria-label': 'Descargar el mapa como imagen',
        'aria-busy': 'false',
      })
      expect(wrapper.get('[role="status"]').text()).toBe('')
    })

    it('anchors to the top right corner by default', () => {
      const { wrapper } = mountExport()
      expect(wrapper.classes()).toContain('gb-map-export--top-right')
      expect(wrapper.attributes('style')).toContain('top: 20px')
    })

    it('takes another corner, offset and icon color', () => {
      const { wrapper } = mountExport({ position: 'bottom-left', offset: '2rem', iconColor: 'red' })
      expect(wrapper.classes()).toContain('gb-map-export--bottom-left')
      expect(wrapper.attributes('style')).toContain('bottom: 2rem')
      expect(wrapper.attributes('style')).toContain('--gb-map-export-icon: red')
    })
  })

  describe('export', () => {
    it('downloads the view with its legend, scale and attribution', async () => {
      const { button, wrapper } = mountExport({ title: 'Crecida' })
      await button.trigger('click')
      await flushPromises()

      const content = lastContent()
      expect(content.title).toBe('Crecida')
      expect(content.legendTitle).toBe('Leyenda')
      expect(content.legend).toEqual([
        { title: 'Ríos', entries: [{ kind: 'text', label: 'Clase de Ríos' }] },
      ])
      expect(content.scale?.label.replace(/\s/g, ' ')).toBe('10 km')
      expect(content.attribution).toBe('© OpenStreetMap')
      expect(downloads).toEqual(['mapa.png'])
      expect(wrapper.emitted('exported')).toEqual([[PNG]])
      expect(wrapper.get('[role="status"]').text()).toBe('Imagen del mapa descargada')
    })

    it('names the file after fileName', async () => {
      const { button } = mountExport({ fileName: 'crecida-ebro' })
      await button.trigger('click')
      await flushPromises()
      expect(downloads).toEqual(['crecida-ebro.png'])
    })

    it('names the file after the language with an empty fileName', async () => {
      const { button } = mountExport({ fileName: '' })
      await button.trigger('click')
      await flushPromises()
      expect(downloads).toEqual(['mapa.png'])
    })

    it('leaves out the legend, scale and attribution when asked', async () => {
      const { button } = mountExport({
        showLegend: false,
        showScale: false,
        showAttribution: false,
      })
      await button.trigger('click')
      await flushPromises()
      expect(lastContent()).toMatchObject({ legend: [], scale: null, attribution: '' })
    })

    it('uses miles with imperial units', async () => {
      const { button } = mountExport({ units: 'imperial' })
      await button.trigger('click')
      await flushPromises()
      expect(lastContent().scale?.label.replace(/\s/g, ' ')).toBe('10 mi')
    })

    it('gives the PNG without downloading it through exportImage', async () => {
      const { wrapper } = mountExport()
      const exposed = wrapper.vm as unknown as { exportImage: () => Promise<Blob> }
      await expect(exposed.exportImage()).resolves.toBe(PNG)
      expect(downloads).toEqual([])
    })

    it('ignores clicks while the image is being made', async () => {
      const adapter = fakeAdapter()
      const { button } = mountExport({}, adapter)
      await button.trigger('click')
      expect(button.attributes('aria-busy')).toBe('true')
      await button.trigger('click')
      await flushPromises()
      expect(adapter.captureImage).toHaveBeenCalledTimes(1)
      expect(button.attributes('aria-busy')).toBe('false')
    })
  })

  describe('errors', () => {
    it('warns when the map cannot be captured', async () => {
      const adapter = fakeAdapter()
      const error = new Error('Tainted')
      adapter.captureImage.mockRejectedValueOnce(error)
      const { button, wrapper } = mountExport({}, adapter)
      await button.trigger('click')
      await flushPromises()
      expect(wrapper.emitted('export-error')).toEqual([[error]])
      expect(wrapper.emitted('exported')).toBeUndefined()
      expect(downloads).toEqual([])
      expect(wrapper.get('[role="status"]').text()).toBe('No se pudo exportar el mapa')
    })

    it('warns when the map cannot capture its view at all', async () => {
      const { captureImage: _captureImage, ...adapter } = fakeAdapter()
      const { button, wrapper } = mountExport({}, adapter)
      await button.trigger('click')
      await flushPromises()
      expect(wrapper.emitted('export-error')).toHaveLength(1)
    })
  })

  describe('theme', () => {
    it('draws the panels of the image with the colors of its theme', async () => {
      const { button, wrapper } = mountExport({ theme: 'light' })
      expect(wrapper.classes()).toContain('gb-map-export--light')
      await button.trigger('click')
      await flushPromises()
      expect(lastContent().colors.text).toBe('#0f172a')
    })

    it('inherits the theme of provideTheme', async () => {
      const Host = defineComponent({
        setup() {
          provideTheme('light')
          return () => h(GBMapExport, { mapAdapter: fakeAdapter() })
        },
      })
      const wrapper = mount(Host)
      mounted.push(wrapper)
      expect(wrapper.get('.gb-map-export').classes()).toContain('gb-map-export--light')
    })

    it('is dark without a theme', () => {
      expect(mountExport().wrapper.classes()).toContain('gb-map-export--dark')
    })
  })
})
