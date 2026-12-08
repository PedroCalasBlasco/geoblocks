import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type * as L from 'leaflet'
import { applyColorMatrix, captureLeafletView, parsePolygon, serializeSvg } from './leafletCapture'

/** Contexto 2D simulado: registra los dibujos con la opacidad y los recortes vigentes. */
function fakeContext() {
  const draws: {
    source: unknown
    args: number[]
    alpha: number
    clips: number
    smoothing: boolean
  }[] = []
  const pixels = { data: new Uint8ClampedArray([255, 0, 0, 255]) }
  let clips = 0
  const saved: number[] = []
  const context = {
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    scale: vi.fn(),
    getImageData: vi.fn(() => pixels),
    putImageData: vi.fn(),
    save: vi.fn(() => saved.push(clips)),
    restore: vi.fn(() => {
      clips = saved.pop() ?? 0
      context.globalAlpha = 1
    }),
    beginPath: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    clip: vi.fn(() => clips++),
    drawImage: vi.fn((source: unknown, ...args: number[]) =>
      draws.push({
        source,
        args,
        alpha: context.globalAlpha,
        clips,
        smoothing: context.imageSmoothingEnabled,
      }),
    ),
  }
  return { context, draws, pixels }
}

function setBox(element: Element, left: number, top: number, width: number, height: number) {
  element.getBoundingClientRect = () =>
    ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect
}

/** Un `<img>` ya cargado (jsdom no carga imágenes). */
function loadedImage(src: string, crossOrigin?: string) {
  const image = document.createElement('img')
  if (crossOrigin !== undefined) image.crossOrigin = crossOrigin
  image.src = src
  Object.defineProperty(image, 'complete', { value: true })
  Object.defineProperty(image, 'naturalWidth', { value: 256 })
  return image
}

function pane(zIndex: number, className = '') {
  const element = document.createElement('div')
  element.className = className
  element.style.zIndex = String(zIndex)
  setBox(element, 10, 20, 0, 0)
  return element
}

/** Mapa de Leaflet simulado: contenedor de 400 × 200 en (10, 20) con su pane raíz. */
function fakeMap() {
  const container = document.createElement('div')
  Object.defineProperty(container, 'clientWidth', { value: 400 })
  Object.defineProperty(container, 'clientHeight', { value: 200 })
  setBox(container, 10, 20, 400, 200)
  const mapPane = document.createElement('div')
  container.appendChild(mapPane)
  const map = { getContainer: () => container, getPane: () => mapPane }
  return { map: map as unknown as L.Map, container, mapPane }
}

describe('parsePolygon', () => {
  it('reads a polygon in pixels', () => {
    expect(parsePolygon('polygon(0px 0px, 10.5px 0px, 10.5px 20px, 0px 20px)')).toEqual([
      [0, 0],
      [10.5, 0],
      [10.5, 20],
      [0, 20],
    ])
  })

  it.each(['', 'none', 'polygon(0% 0%, 100% 0%, 100% 100%)', 'circle(10px)', 'polygon(1px 1px)'])(
    'ignores %j',
    (value) => {
      expect(parsePolygon(value)).toBeNull()
    },
  )
})

describe('serializeSvg', () => {
  it('gives standalone markup at the size it is shown', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 100 50')
    svg.style.transform = 'translate3d(5px, 5px, 0)'
    svg.innerHTML = '<path d="M0 0L10 10" stroke="#f00"/>'
    const markup = serializeSvg(svg, 200, 100)
    expect(markup).toContain('xmlns="http://www.w3.org/2000/svg"')
    expect(markup).toContain('width="200"')
    expect(markup).toContain('stroke="#f00"')
    expect(markup).not.toContain('translate3d')
    expect(svg.getAttribute('width')).toBeNull()
  })
})

describe('applyColorMatrix', () => {
  it('turns red into its grey with the greyscale matrix of saturation -1', () => {
    const third = 1 / 3
    const matrix = [
      third,
      third,
      third,
      0,
      0,
      third,
      third,
      third,
      0,
      0,
      third,
      third,
      third,
      0,
      0,
      0,
      0,
      0,
      1,
      0,
    ]
    const data = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 128])
    applyColorMatrix(data, matrix)
    expect([...data]).toEqual([85, 85, 85, 255, 0, 0, 0, 128])
  })

  it('adds the offset column and clamps to 0..255', () => {
    const matrix = [2, 0, 0, 0, 0.5, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0]
    const data = new Uint8ClampedArray([200, 100, 50, 255])
    applyColorMatrix(data, matrix)
    expect([...data]).toEqual([255, 0, 50, 255])
  })
})

describe('captureLeafletView', () => {
  let fake: ReturnType<typeof fakeContext>

  beforeEach(() => {
    fake = fakeContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      fake.context as unknown as CanvasRenderingContext2D,
    )
    vi.stubGlobal('devicePixelRatio', 2)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('draws the view at the device pixel ratio, with the attribution', async () => {
    const { map, container } = fakeMap()
    const attribution = document.createElement('div')
    attribution.className = 'leaflet-control-attribution'
    attribution.textContent = 'Leaflet |  © OpenStreetMap'
    container.appendChild(attribution)
    const image = await captureLeafletView(map)
    expect(image).toMatchObject({
      width: 400,
      height: 200,
      pixelRatio: 2,
      attribution: 'Leaflet | © OpenStreetMap',
    })
    expect(image.canvas.width).toBe(800)
    expect(fake.context.scale).toHaveBeenCalledWith(2, 2)
  })

  it('draws the pieces where they are on screen, in the order of their panes', async () => {
    const { map, mapPane } = fakeMap()
    const markers = pane(600)
    const tiles = pane(200)
    mapPane.append(markers, tiles)
    const marker = loadedImage('/marker.png')
    setBox(marker, 110, 70, 25, 41)
    markers.appendChild(marker)
    const tile = loadedImage('/tile.png')
    setBox(tile, -90, -80, 256, 256)
    tiles.appendChild(tile)

    await captureLeafletView(map)

    expect(fake.draws.map((draw) => draw.source)).toEqual([tile, marker])
    expect(fake.draws[0]?.args).toEqual([-100, -100, 256, 256])
    expect(fake.draws[1]?.args).toEqual([100, 50, 25, 41])
  })

  it('applies the opacity of the layer', async () => {
    const { map, mapPane } = fakeMap()
    const tiles = pane(200)
    const layer = document.createElement('div')
    layer.style.opacity = '0.5'
    const tile = loadedImage('/tile.png')
    setBox(tile, 10, 20, 256, 256)
    layer.appendChild(tile)
    tiles.appendChild(layer)
    mapPane.appendChild(tiles)
    await captureLeafletView(map)
    expect(fake.draws[0]?.alpha).toBe(0.5)
  })

  it('leaves out hidden layers, popups, images still loading and images without CORS', async () => {
    const { map, mapPane } = fakeMap()
    const hidden = pane(300)
    hidden.style.display = 'none'
    hidden.appendChild(loadedImage('/hidden.png'))
    const popups = pane(700, 'leaflet-popup-pane')
    popups.appendChild(loadedImage('/photo.png'))
    const tiles = pane(200)
    const loading = document.createElement('img')
    loading.src = '/loading.png'
    const foreign = loadedImage('https://tiles.example.com/1/2/3.png')
    const shared = loadedImage('https://cors.example.com/1/2/3.png', 'anonymous')
    for (const image of [loading, foreign, shared]) setBox(image, 10, 20, 256, 256)
    tiles.append(loading, foreign, shared)
    mapPane.append(hidden, popups, tiles)

    await captureLeafletView(map)

    expect(fake.draws.map((draw) => draw.source)).toEqual([shared])
  })

  it('keeps the clip of a swiped layer', async () => {
    const { map, mapPane } = fakeMap()
    const clipped = pane(300)
    clipped.style.clipPath = 'polygon(0px 0px, 200px 0px, 200px 200px, 0px 200px)'
    const tile = loadedImage('/tile.png')
    setBox(tile, 10, 20, 256, 256)
    clipped.appendChild(tile)
    mapPane.appendChild(clipped)

    await captureLeafletView(map)

    expect(fake.draws[0]?.clips).toBe(1)
    expect(fake.context.lineTo).toHaveBeenCalledWith(200, 0)
  })

  it('applies the color adjustments of a raster pane and its resampling', async () => {
    const { map, container, mapPane } = fakeMap()
    const filterSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    filterSvg.innerHTML =
      '<filter id="gb-raster-filter-9"><feColorMatrix type="matrix" values="0 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0"/></filter>'
    container.appendChild(filterSvg)
    const tiles = pane(200)
    tiles.style.filter = 'url("#gb-raster-filter-9")'
    tiles.style.imageRendering = 'pixelated'
    const tile = loadedImage('/tile.png')
    Object.defineProperty(tile, 'naturalHeight', { value: 256 })
    setBox(tile, 10, 20, 256, 256)
    tiles.appendChild(tile)
    mapPane.appendChild(tiles)

    await captureLeafletView(map)

    // El rojo pierde su canal rojo con la matriz, y se dibuja el canvas filtrado.
    expect([...fake.pixels.data]).toEqual([0, 0, 0, 255])
    expect(fake.context.putImageData).toHaveBeenCalled()
    const last = fake.draws[fake.draws.length - 1]
    expect(last?.source).toBeInstanceOf(HTMLCanvasElement)
    expect(last?.smoothing).toBe(false)
  })

  it('draws the vector layers from their SVG', async () => {
    class LoadingImage {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      set src(_value: string) {
        queueMicrotask(() => this.onload?.())
      }
    }
    vi.stubGlobal('Image', LoadingImage)
    const { map, mapPane } = fakeMap()
    const overlay = pane(400)
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    setBox(svg, 0, 0, 480, 240)
    overlay.appendChild(svg)
    mapPane.appendChild(overlay)

    await captureLeafletView(map)

    expect(fake.draws).toHaveLength(1)
    expect(fake.draws[0]?.source).toBeInstanceOf(LoadingImage)
    expect(fake.draws[0]?.args).toEqual([-10, -20, 480, 240])
  })
})
