import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MapLibreMap } from 'maplibre-gl'
import { clusterImageId, type ClusterSymbol } from '@/map/utils/clusterSymbol'
import { markerIconKey, markerImageId, type MarkerSymbol } from '@/map/utils/markerSymbol'
import { PATTERN_SIZE } from '@/core/utils/patterns'
import { patternImageId } from '@/map/utils/fillPattern'
import { arrowImageId } from '@/map/utils/lineArrow'
import { registerMarkerIcons, renderClusterImage, renderMarkerImage } from './maplibreMarkers'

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

const CLUSTER: ClusterSymbol = {
  radius: 18,
  color: '#2563eb',
  opacity: 0.9,
  strokeColor: '#ffffff',
  strokeWidth: 2,
  ring: { width: 5, segments: [{ count: 3, color: '#dc2626' }] },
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
    arc: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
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

  it('draws the image of a cluster with a donut, without registered icons', () => {
    stubCanvas()
    const { map, ask, asMap } = fakeMap()
    registerMarkerIcons(asMap, {})
    const id = clusterImageId(CLUSTER)
    ask(id)
    expect(map.addImage).toHaveBeenCalledWith(id, expect.anything(), expect.anything())
  })

  it('draws the arrow of a line in its color', () => {
    const context = stubCanvas()
    const { map, ask, asMap } = fakeMap()
    registerMarkerIcons(asMap, {})
    const id = arrowImageId('#ff0000')
    ask(id)
    expect(map.addImage).toHaveBeenCalledWith(id, expect.anything(), expect.anything())
    expect(context.fill).toHaveBeenCalledTimes(1)
    expect((context as unknown as { fillStyle: string }).fillStyle).toBe('#ff0000')
  })

  it('draws the tile of a pattern on a transparent background', () => {
    const context = stubCanvas()
    const { map, ask, asMap } = fakeMap()
    registerMarkerIcons(asMap, {})
    const id = patternImageId('grid', '#ff0000')
    ask(id)
    const [addedId, image, options] = map.addImage.mock.calls[0] as unknown as [
      string,
      ImageData,
      { pixelRatio: number },
    ]
    expect(addedId).toBe(id)
    expect(image.width).toBe(Math.ceil(PATTERN_SIZE * options.pixelRatio))
    expect(context.stroke).toHaveBeenCalledTimes(2)
    expect((context as unknown as { strokeStyle: string }).strokeStyle).toBe('#ff0000')
  })

  it('draws an empty tile for no pattern, and ignores unknown ones', () => {
    const context = stubCanvas()
    const { map, ask, asMap } = fakeMap()
    registerMarkerIcons(asMap, {})
    ask(patternImageId('none', '#ff0000'))
    expect(map.addImage).toHaveBeenCalledTimes(1)
    expect(context.stroke).not.toHaveBeenCalled()
    ask('gb-pattern|zigzag|#000')
    expect(map.addImage).toHaveBeenCalledTimes(1)
  })

  it('ignores an arrow image without color', () => {
    stubCanvas()
    const { map, ask, asMap } = fakeMap()
    registerMarkerIcons(asMap, {})
    ask(arrowImageId(''))
    expect(map.addImage).not.toHaveBeenCalled()
  })

  it('ignores malformed cluster images', () => {
    stubCanvas()
    const { map, ask, asMap } = fakeMap()
    registerMarkerIcons(asMap, {})
    ask('gb-cluster|x')
    expect(map.addImage).not.toHaveBeenCalled()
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

describe('renderClusterImage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('sizes the canvas to the cluster box times the pixel ratio and draws the ring', () => {
    const context = stubCanvas()
    const image = renderClusterImage(CLUSTER, 2)
    expect(image?.width).toBe(80)
    expect(context.arc).toHaveBeenCalled()
  })

  it('gives nothing without a 2D context', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(renderClusterImage(CLUSTER, 1)).toBeNull()
  })
})
