import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MapLibreMap } from 'maplibre-gl'
import { markerIconKey, markerImageId, type MarkerSymbol } from '@/map/utils/markerSymbol'
import { registerMarkerIcons, renderMarkerImage } from './maplibreMarkers'

const ICON = 'M12 2L2 22h20z'
const MARKER: MarkerSymbol = {
  shape: 'circle',
  size: 20,
  color: 'rgba(255,0,0,1)',
  strokeColor: 'rgba(255,255,255,1)',
  strokeWidth: 1,
  icon: ICON,
  iconColor: 'rgba(255,255,255,1)',
  anchor: 'center',
  glow: '',
}

/**
 * Mapa simulado que guarda cómo pide las imágenes que faltan, para pedirlas a
 * mano: con `setMissingStyleImageResolver` (MapLibre 6) o, sin él, con el evento.
 */
function fakeMap({ hasResolver = true } = {}) {
  let resolver: ((id: string) => void) | undefined
  let listener: ((event: { id: string }) => void) | undefined
  const images = new Set<string>()
  const map = {
    on: vi.fn((event: string, handler: (event: { id: string }) => void) => {
      if (event === 'styleimagemissing') listener = handler
    }),
    hasImage: vi.fn((id: string) => images.has(id)),
    addImage: vi.fn((id: string) => images.add(id)),
    ...(hasResolver
      ? {
          setMissingStyleImageResolver: vi.fn(
            (handler: (id: string) => void) => (resolver = handler),
          ),
        }
      : {}),
  }
  return {
    map,
    ask: (id: string) => (resolver ? resolver(id) : listener?.({ id })),
    asMap: map as unknown as MapLibreMap,
  }
}

/** jsdom no tiene canvas: un contexto 2D mínimo que devuelve píxeles vacíos. */
function stubCanvas() {
  const context = {
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    translate: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    getImageData: vi.fn((_x: number, _y: number, width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    })),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  )
  vi.stubGlobal('Path2D', class {})
  return context
}

describe('registerMarkerIcons', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('sets the missing image resolver once per map', () => {
    const { map, asMap } = fakeMap()
    registerMarkerIcons(asMap, {})
    registerMarkerIcons(asMap, { a: ICON })
    expect(map.setMissingStyleImageResolver).toHaveBeenCalledTimes(1)
    expect(map.on).not.toHaveBeenCalled()
  })

  it('falls back to the styleimagemissing event without a resolver', () => {
    stubCanvas()
    const { map, ask, asMap } = fakeMap({ hasResolver: false })
    registerMarkerIcons(asMap, {})
    expect(map.on).toHaveBeenCalledWith('styleimagemissing', expect.any(Function))
    ask(markerImageId({ ...MARKER, icon: '' }))
    expect(map.addImage).toHaveBeenCalledTimes(1)
  })

  it('draws the image of a marker the first time MapLibre asks for it', () => {
    stubCanvas()
    const { map, ask, asMap } = fakeMap()
    const key = markerIconKey(ICON)
    registerMarkerIcons(asMap, { [key]: ICON })
    const id = markerImageId({ ...MARKER, icon: key })
    ask(id)
    ask(id)
    expect(map.addImage).toHaveBeenCalledTimes(1)
    const [addedId, image, options] = map.addImage.mock.calls[0] as unknown as [
      string,
      ImageData,
      { pixelRatio: number },
    ]
    expect(addedId).toBe(id)
    expect(image.width).toBe(Math.ceil(24 * options.pixelRatio))
  })

  it('ignores images that are not markers or whose icon it does not know', () => {
    stubCanvas()
    const { map, ask, asMap } = fakeMap()
    registerMarkerIcons(asMap, {})
    ask('otra-imagen')
    ask(markerImageId({ ...MARKER, icon: 'idesconocido' }))
    expect(map.addImage).not.toHaveBeenCalled()
  })
})

describe('renderMarkerImage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('sizes the canvas to the marker box times the pixel ratio', () => {
    const context = stubCanvas()
    const image = renderMarkerImage(MARKER, 2)
    expect(image?.width).toBe(48)
    expect(image?.height).toBe(48)
    expect(context.scale).toHaveBeenCalledWith(2, 2)
  })

  it('gives nothing without a 2D context', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(renderMarkerImage(MARKER, 1)).toBeNull()
  })
})
