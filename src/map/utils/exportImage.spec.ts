import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ThemeTokens } from '@/core/types/theme'
import type { LatLng, MapImage } from '@/map/types/map'
import type { LegendItem, LegendRamp } from '@/map/types/legend'
import {
  canvasToPng,
  composeMapExport,
  ellipsize,
  exportColors,
  exportFont,
  layoutExport,
  scaleForView,
  toExportEntries,
  type ExportLegendSection,
  type MapExportContent,
} from './exportImage'

/** Cada carácter mide 6 px. */
const measure = (text: string) => text.length * 6

const COLORS = {
  surface: '#fff',
  panel: '#eee',
  text: '#000',
  textMuted: '#555',
  border: '#ccc',
}

function mapImage(width = 800, height = 500): MapImage {
  return {
    canvas: document.createElement('canvas'),
    width,
    height,
    pixelRatio: 2,
    attribution: '© OSM',
  }
}

function content(overrides: Partial<MapExportContent> = {}): MapExportContent {
  return {
    map: mapImage(),
    legendTitle: 'Leyenda',
    legend: [],
    scale: null,
    attribution: '',
    colors: COLORS,
    fontFamily: 'Inter',
    ...overrides,
  }
}

const SECTION: ExportLegendSection = {
  title: 'Estaciones',
  entries: [
    {
      kind: 'symbol',
      label: 'Aforo',
      symbol: { type: 'circle', color: '#f00', size: 8, opacity: 1 },
    },
    { kind: 'text', label: 'Sin datos' },
  ],
}

describe('exportColors', () => {
  it('takes the colors of the overlay tokens', () => {
    const tokens = {
      colorSurface: '#fafafa',
      overlay: { bg: '#111', text: '#eee', textMuted: '#999', border: '#333', surfaceMuted: '' },
    } as ThemeTokens
    expect(exportColors(tokens, 'dark')).toEqual({
      surface: '#fafafa',
      panel: '#111',
      text: '#eee',
      textMuted: '#999',
      border: '#333',
    })
  })

  it('falls back to the colors of the mode without tokens.css', () => {
    const tokens = {
      colorSurface: '',
      overlay: { bg: '', text: '', textMuted: '', border: '', surfaceMuted: '' },
      fontFamily: '',
    } as ThemeTokens
    expect(exportColors(tokens, 'light').text).toBe('#0f172a')
    expect(exportColors(tokens, 'dark').text).toBe('#ffffff')
    expect(exportFont(tokens)).toBe('system-ui, sans-serif')
  })
})

describe('scaleForView', () => {
  /** Web Mercator a zoom 0 con teselas de 256 px: 1° de longitud son 256/360 px. */
  const project = (latlng: LatLng) => ({ x: (latlng.lng * 256 * 2 ** 10) / 360, y: 0 })

  it('measures a round distance no wider than asked', () => {
    const scale = scaleForView({ lat: 0, lng: 0 }, project, 100, 'metric')
    // A zoom 10 en el ecuador, ≈ 152,9 m/px: 100 px son 15,3 km → 10 km.
    expect(scale?.meters).toBeCloseTo(10_000, 0)
    expect(scale?.widthPx).toBeLessThanOrEqual(100)
    expect(scale?.widthPx).toBeGreaterThan(60)
  })

  it('uses miles with imperial units', () => {
    const scale = scaleForView({ lat: 0, lng: 0 }, project, 100, 'imperial')
    expect(scale?.meters).toBeCloseTo(5 * 1609.344, 0)
  })

  it('gives nothing without a map', () => {
    expect(scaleForView({ lat: 0, lng: 0 }, () => null, 100, 'metric')).toBeNull()
  })
})

describe('toExportEntries', () => {
  it('turns symbols, images and texts into rows', async () => {
    const image = Object.assign(document.createElement('img'), {})
    Object.defineProperty(image, 'naturalWidth', { value: 440 })
    Object.defineProperty(image, 'naturalHeight', { value: 100 })
    const items: LegendItem[] = [
      {
        id: 'a',
        label: 'Aforo',
        type: 'symbol',
        symbol: { type: 'square', color: '#f00', size: 8, opacity: 1 },
      },
      { id: 'b', label: 'Calados', type: 'image', image: 'https://wms.example.com/legend.png' },
      { id: 'c', label: 'Roto', type: 'image', image: 'https://other.example.com/legend.png' },
      { id: 'd', label: 'Nota', type: 'text' },
    ]
    const loadImage = vi.fn(async (url: string) => (url.includes('wms') ? image : null))
    const entries = await toExportEntries(items, loadImage)
    expect(entries.map((entry) => entry.kind)).toEqual(['symbol', 'image', 'text', 'text'])
    // Cabe en el panel sin deformarse: 220 px de ancho como mucho.
    expect(entries[1]).toMatchObject({ width: 220, height: 50 })
  })

  it('turns a ramp into one row with its ends', async () => {
    const ramp: LegendRamp = {
      type: 'ramp',
      min: 0,
      max: 100,
      colormap: 'viridis',
      steps: [
        { id: '0', label: '0 mm', type: 'symbol', color: '#000' },
        { id: '1', label: '100 mm', type: 'symbol', color: '#fff' },
      ],
    }
    expect(await toExportEntries(ramp, vi.fn())).toEqual([
      { kind: 'ramp', colors: ['#000', '#fff'], minLabel: '0 mm', maxLabel: '100 mm' },
    ])
  })
})

describe('ellipsize', () => {
  it('keeps a text that fits', () => {
    expect(ellipsize('Hola', 24, 12, measure)).toBe('Hola')
  })

  it('cuts a text that does not fit', () => {
    expect(ellipsize('Embalse de Mequinenza', 60, 12, measure)).toBe('Embalse d…')
  })
})

describe('layoutExport', () => {
  it('is just the map without title, legend or attribution', () => {
    expect(layoutExport(content(), measure)).toEqual({
      width: 800,
      height: 500,
      mapTop: 0,
      legend: null,
    })
  })

  it('adds a band for the title and another for the attribution', () => {
    const layout = layoutExport(content({ title: 'Crecida', attribution: '© OSM' }), measure)
    expect(layout).toMatchObject({ height: 40 + 500 + 22, mapTop: 40 })
  })

  it('puts the legend over the bottom right corner of the map when it fits', () => {
    const layout = layoutExport(content({ legend: [SECTION] }), measure)
    expect(layout.width).toBe(800)
    expect(layout.legend?.isBeside).toBe(false)
    expect((layout.legend?.x ?? 0) + (layout.legend?.width ?? 0)).toBe(800 - 12)
    expect((layout.legend?.y ?? 0) + (layout.legend?.height ?? 0)).toBe(500 - 12)
  })

  it('puts the legend beside the map when it does not fit over it', () => {
    const tall = { ...SECTION, entries: Array.from({ length: 30 }, () => SECTION.entries[1]!) }
    const layout = layoutExport(content({ map: mapImage(800, 300), legend: [tall] }), measure)
    expect(layout.legend?.isBeside).toBe(true)
    expect(layout.legend?.x).toBe(812)
    expect(layout.width).toBe(800 + (layout.legend?.width ?? 0) + 24)
    expect(layout.height).toBeGreaterThan(300)
  })
})

describe('composeMapExport', () => {
  afterEach(() => vi.restoreAllMocks())

  function fakeContext() {
    const texts: string[] = []
    const context = {
      font: '',
      fillStyle: '' as unknown,
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1,
      textAlign: 'left',
      textBaseline: 'alphabetic',
      scale: vi.fn(),
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      measureText: (text: string) => ({ width: measure(text) }),
      fillText: vi.fn((text: string) => texts.push(text)),
      beginPath: vi.fn(),
      roundRect: vi.fn(),
      rect: vi.fn(),
      arc: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      createLinearGradient: () => ({ addColorStop: vi.fn() }),
    }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D,
    )
    return { context, texts }
  }

  it('draws the map with its title, scale, legend and attribution', () => {
    const { context, texts } = fakeContext()
    const map = mapImage()
    const canvas = composeMapExport(
      content({
        map,
        title: 'Crecida',
        legend: [SECTION],
        scale: { widthPx: 80, label: '500 m' },
        attribution: '© OpenStreetMap',
      }),
      document.createElement('canvas'),
    )
    expect(canvas.width).toBe(800 * 2)
    expect(canvas.height).toBe((40 + 500 + 22) * 2)
    expect(context.scale).toHaveBeenCalledWith(2, 2)
    expect(context.drawImage).toHaveBeenCalledWith(map.canvas, 0, 40, 800, 500)
    expect(texts).toEqual([
      'Crecida',
      '500 m',
      'Leyenda',
      'Estaciones',
      'Aforo',
      'Sin datos',
      '© OpenStreetMap',
    ])
    expect(context.arc).toHaveBeenCalled()
  })

  it('fails when the browser cannot draw on a canvas', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(() => composeMapExport(content(), document.createElement('canvas'))).toThrow()
  })
})

describe('canvasToPng', () => {
  it('gives the PNG of the canvas', async () => {
    const canvas = document.createElement('canvas')
    const blob = new Blob(['png'], { type: 'image/png' })
    canvas.toBlob = (callback) => callback(blob)
    await expect(canvasToPng(canvas)).resolves.toBe(blob)
  })

  it('fails when the browser gives no PNG', async () => {
    const canvas = document.createElement('canvas')
    canvas.toBlob = (callback) => callback(null)
    await expect(canvasToPng(canvas)).rejects.toThrow()
  })

  it('fails when the canvas is tainted', async () => {
    const canvas = document.createElement('canvas')
    canvas.toBlob = () => {
      throw new DOMException('Tainted canvases may not be exported.', 'SecurityError')
    }
    await expect(canvasToPng(canvas)).rejects.toThrow('Tainted')
  })
})
