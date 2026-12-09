import { describe, expect, it } from 'vitest'
import { prepareFieldMask } from '@/map/utils/fieldMask'
import type { ParticleView } from '@/map/utils/particles'
import { parseVectorField, toMercator, type VectorField } from '@/map/utils/vectorField'
import { createCloudCanvas } from './cloudCanvas'
import { fakeContext } from './particleCanvas.fixtures'
import { resolveClouds, type ResolvedClouds } from './style/clouds'
import type { ResolvedLayerAnimation } from './style/resolve'
import type { CloudsStyle } from '@/map/types/style'

function fakeCanvas(context: ReturnType<typeof fakeContext> | null) {
  return { width: 0, height: 0, getContext: () => context } as unknown as HTMLCanvasElement
}

/** Viento hacia el este; sin nube en la mitad oeste y cubierto del todo en la este. */
const FIELD = parseVectorField({
  bbox: [-2, -1, 2, 1],
  width: 4,
  height: 2,
  u: [10, 10, 10, 10, 10, 10, 10, 10],
  v: [0, 0, 0, 0, 0, 0, 0, 0],
  values: { cover: [0, 0, 100, 100, 0, 0, 100, 100] },
})

function viewOf(west: number, east: number, width = 160): ParticleView {
  // Dentro de los centros de las celdas de los bordes (±1,5°, ±0,5°): fuera no hay dato.
  const northWest = toMercator(west, 0.4)
  const southEast = toMercator(east, -0.4)
  return {
    x0: northWest.x,
    y0: northWest.y,
    x1: southEast.x,
    y1: southEast.y,
    width,
    height: 64,
  }
}
const VIEW = viewOf(-1.4, 1.4)

function setup(
  style: CloudsStyle = { band: 'cover' },
  animation: Partial<ResolvedLayerAnimation> = {},
  field: VectorField = FIELD,
) {
  const context = fakeContext()
  const smalls: ReturnType<typeof fakeContext>[] = []
  let clouds: ResolvedClouds = resolveClouds(style, (color) => color)
  const painter = createCloudCanvas({
    canvas: fakeCanvas(context),
    field,
    clouds: () => clouds,
    animation: () => ({ speed: 1, isPaused: false, ...animation }),
    pixelRatio: 1,
    createCanvas: () => {
      const small = fakeContext()
      smalls.push(small)
      return fakeCanvas(small)
    },
  })
  return {
    context,
    painter,
    setClouds: (next: CloudsStyle) => (clouds = resolveClouds(next, (color) => color)),
    /** Los píxeles del velo (lo último que se dibuja, encima de la sombra) que se subieron la última vez. */
    image: () => {
      const veil = context.drawImage.mock.calls.at(-1)?.[0] as HTMLCanvasElement | undefined
      const small = veil?.getContext('2d') as unknown as ReturnType<typeof fakeContext> | undefined
      return small?.putImageData.mock.calls.at(-1)?.[0] as ImageData | undefined
    },
    smalls,
  }
}

/** Opacidad media de las celdas de una franja de columnas. */
function meanAlpha(image: ImageData, from: number, to: number): number {
  let sum = 0
  let count = 0
  for (let row = 0; row < image.height; row++) {
    for (let column = from; column < to; column++) {
      sum += image.data[(row * image.width + column) * 4 + 3] ?? 0
      count++
    }
  }
  return sum / count
}

describe('createCloudCanvas', () => {
  it('paints nothing before it has a view or without a context', () => {
    const { painter } = setup()
    expect(painter.frame({ time: 0, isStill: false })).toBe(false)
    const blind = createCloudCanvas({
      canvas: fakeCanvas(null),
      field: FIELD,
      clouds: () => resolveClouds({}, (color) => color),
      animation: () => ({ speed: 1, isPaused: false }),
    })
    blind.setView(VIEW)
    expect(blind.frame({ time: 0, isStill: false })).toBe(false)
  })

  it('paints the veil where the band is dense and leaves the rest clear', () => {
    // Grumos pequeños: en una franja estrecha, unos grandes podrían caer en un hueco del ruido.
    const { painter, image } = setup({ band: 'cover', range: [0, 100], scale: 4 })
    painter.setView(VIEW)
    expect(painter.frame({ time: 0, isStill: false })).toBe(true)
    const texture = image()
    expect(texture?.width).toBe(40)
    if (!texture) return
    expect(meanAlpha(texture, 0, 8)).toBe(0)
    expect(meanAlpha(texture, 32, 40)).toBeGreaterThan(150)
  })

  it('paints the veil with its color', () => {
    const { painter, image } = setup({ look: 'haze', color: '#102030' })
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: false })
    expect([...(image()?.data.slice(0, 3) ?? [])]).toEqual([16, 32, 48])
  })

  it('covers the whole field without a band', () => {
    const { painter, image } = setup({ look: 'haze' })
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: false })
    const texture = image()
    if (!texture) throw new Error('sin textura')
    expect(meanAlpha(texture, 0, 8)).toBeGreaterThan(50)
  })

  it('draws a shadow under the clouds, and none under the haze', () => {
    const clouds = setup({ band: 'cover' })
    clouds.painter.setView(VIEW)
    clouds.painter.frame({ time: 0, isStill: false })
    expect(clouds.context.drawImage).toHaveBeenCalledTimes(2)
    expect(clouds.context.drawImage.mock.calls[0]?.slice(1, 3)).toEqual([3, 4])
    const haze = setup({ look: 'haze', band: 'cover' })
    haze.painter.setView(VIEW)
    haze.painter.frame({ time: 0, isStill: false })
    expect(haze.context.drawImage).toHaveBeenCalledTimes(1)
  })

  it('moves the texture as the clock runs, and keeps it with speed 0', () => {
    const moving = setup({ band: 'cover' })
    moving.painter.setView(VIEW)
    moving.painter.frame({ time: 0, isStill: false })
    const before = [...(moving.image()?.data ?? [])]
    moving.painter.frame({ time: 0.1, isStill: false })
    expect([...(moving.image()?.data ?? [])]).not.toEqual(before)

    const quiet = setup({ band: 'cover', speed: 0 })
    quiet.painter.setView(VIEW)
    quiet.painter.frame({ time: 0, isStill: false })
    const first = [...(quiet.image()?.data ?? [])]
    quiet.painter.frame({ time: 0.1, isStill: false })
    expect([...(quiet.image()?.data ?? [])]).toEqual(first)
  })

  it.each([
    ['still', { time: 0, isStill: true }, false],
    ['paused', { time: 0, isStill: false }, true],
  ])('paints once when %s', (_case, at, isPaused) => {
    const { painter, context } = setup({ band: 'cover' }, { isPaused })
    painter.setView(VIEW)
    expect(painter.frame(at)).toBe(true)
    expect(painter.frame({ ...at, time: 1 })).toBe(false)
    expect(context.drawImage).toHaveBeenCalledTimes(2)
  })

  it('anchors the texture to the map: panning by whole cells shifts it', () => {
    const cellDegrees = (2.8 / 160) * 4
    const here = setup({ look: 'haze' })
    here.painter.setView(VIEW)
    here.painter.frame({ time: 0, isStill: true })
    const there = setup({ look: 'haze' })
    there.painter.setView(viewOf(-1.4 - 5 * cellDegrees, 1.4 - 5 * cellDegrees))
    there.painter.frame({ time: 0, isStill: true })
    const a = here.image()
    const b = there.image()
    if (!a || !b) throw new Error('sin textura')
    // Con la calima la opacidad cambia de celda a celda: la columna 30 de una es la 35 de la otra.
    let differs = 0
    for (let row = 0; row < a.height; row++) {
      if (a.data[(row * a.width + 30) * 4 + 3] !== a.data[(row * a.width + 31) * 4 + 3]) differs++
      expect(b.data[(row * b.width + 35) * 4 + 3]).toBeCloseTo(
        a.data[(row * a.width + 30) * 4 + 3] ?? 0,
        -1,
      )
    }
    expect(differs).toBeGreaterThan(0)
  })

  it('leaves out what the mask hides', () => {
    const masked: VectorField = {
      ...FIELD,
      mask: prepareFieldMask({
        outside: {
          type: 'Polygon',
          coordinates: [
            [
              [0.5, -2],
              [3, -2],
              [3, 2],
              [0.5, 2],
              [0.5, -2],
            ],
          ],
        },
      }),
    }
    const { painter, image } = setup({ band: 'cover', range: [0, 100] }, {}, masked)
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: false })
    const texture = image()
    if (!texture) throw new Error('sin textura')
    expect(meanAlpha(texture, 34, 40)).toBe(0)
    expect(meanAlpha(texture, 22, 26)).toBeGreaterThan(0)
  })

  it('takes the new style after a restyle', () => {
    const { painter, setClouds, context } = setup({ band: 'cover' })
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: false })
    setClouds({ look: 'haze', band: 'cover' })
    painter.restyle()
    context.drawImage.mockClear()
    painter.frame({ time: 0.1, isStill: false })
    expect(context.drawImage).toHaveBeenCalledTimes(1)
  })

  it('reads the density again when the field changes in place', () => {
    const field = parseVectorField({
      bbox: [-2, -1, 2, 1],
      width: 4,
      height: 2,
      u: [10, 10, 10, 10, 10, 10, 10, 10],
      v: [0, 0, 0, 0, 0, 0, 0, 0],
      values: { cover: [0, 0, 100, 100, 0, 0, 100, 100] },
    })
    const { painter, image } = setup({ band: 'cover', range: [0, 100] }, {}, field)
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: true })
    const before = image()
    expect(before && meanAlpha(before, 0, before.width)).toBeGreaterThan(10)
    field.bands.cover?.fill(0)
    painter.fieldChanged()
    expect(painter.frame({ time: 0, isStill: true })).toBe(true)
    const after = image()
    expect(after && meanAlpha(after, 0, after.width)).toBe(0)
  })
})
