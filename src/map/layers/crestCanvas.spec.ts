import { describe, expect, it } from 'vitest'
import { prepareFieldMask } from '@/map/utils/fieldMask'
import type { ParticleView } from '@/map/utils/particles'
import { parseVectorField, toMercator, type VectorField } from '@/map/utils/vectorField'
import { createCrestCanvas } from './crestCanvas'
import { fakeContext } from './particleCanvas.fixtures'
import { CRESTS_DEFAULTS, type ResolvedCrests } from './style/crests'
import type { ResolvedLayerAnimation } from './style/resolve'

function fakeCanvas(context: ReturnType<typeof fakeContext> | null) {
  return { width: 0, height: 0, getContext: () => context } as unknown as HTMLCanvasElement
}

/** Oleaje hacia el este con 2 m de altura y una costa norte-sur en la longitud 0,5. */
const COAST = {
  type: 'LineString',
  coordinates: [
    [0.5, -2],
    [0.5, 2],
  ],
}
const FIELD: VectorField = {
  ...parseVectorField({
    bbox: [-1, -1, 1, 1],
    width: 2,
    height: 2,
    u: [1, 1, 1, 1],
    v: [0, 0, 0, 0],
    values: { hs: [2, 2, 2, 2] },
  }),
  mask: prepareFieldMask({ coast: COAST, width: 60_000 }),
}

/** 2° en 120 px: unos 1,9 km por píxel, la franja somera de 60 km son ~32 px. */
const VIEW: ParticleView = (() => {
  const northWest = toMercator(-1, 1)
  const southEast = toMercator(1, -1)
  return {
    x0: northWest.x,
    y0: northWest.y,
    x1: southEast.x,
    y1: southEast.y,
    width: 120,
    height: 120,
  }
})()

function setup(
  crests: Partial<ResolvedCrests> = {},
  animation: Partial<ResolvedLayerAnimation> = {},
) {
  const context = fakeContext()
  const small = fakeContext()
  let current: ResolvedCrests = {
    ...CRESTS_DEFAULTS,
    color: '#ff0000',
    colorBy: 'speed',
    height: 'hs',
    shallow: undefined,
    ...crests,
  }
  let seed = 0.37
  const painter = createCrestCanvas({
    canvas: fakeCanvas(context),
    field: FIELD,
    crests: () => current,
    animation: () => ({ speed: 1, isPaused: false, ...animation }),
    pixelRatio: 1,
    random: () => (seed = (seed * 9301 + 0.4927) % 1),
    createCanvas: () => fakeCanvas(small),
  })
  return {
    context,
    small,
    painter,
    setCrests: (next: Partial<ResolvedCrests>) => (current = { ...current, ...next }),
    /** Los píxeles de la textura que se subieron la última vez. */
    image: () => small.putImageData.mock.calls.at(-1)?.[0] as ImageData | undefined,
  }
}

/** Opacidad media de la textura en una columna de celdas. */
function columnAlpha(image: ImageData, column: number): number {
  let sum = 0
  for (let row = 0; row < image.height; row++)
    sum += image.data[(row * image.width + column) * 4 + 3] ?? 0
  return sum / image.height
}

function run(painter: ReturnType<typeof setup>['painter'], seconds: number): void {
  for (let time = 0; time <= seconds; time += 1 / 30) painter.frame({ time, isStill: false })
}

describe('createCrestCanvas', () => {
  it('paints nothing before it has a view or without a context', () => {
    const { painter } = setup()
    expect(painter.frame({ time: 0, isStill: false })).toBe(false)
    const blind = createCrestCanvas({
      canvas: fakeCanvas(null),
      field: FIELD,
      crests: () => ({ ...CRESTS_DEFAULTS, colorBy: 'speed', shallow: undefined }),
      animation: () => ({ speed: 1, isPaused: false }),
      createCanvas: () => fakeCanvas(null),
    })
    blind.setView(VIEW)
    expect(blind.frame({ time: 0, isStill: false })).toBe(false)
  })

  it('sizes the canvas to the view and the texture to its cells', () => {
    const { painter, small } = setup()
    painter.setView(VIEW)
    expect(small.createImageData).toHaveBeenCalledWith(40, 40)
  })

  it('draws the texture stretched and the crest lines on top in both mode', () => {
    const { painter, context } = setup()
    painter.setView(VIEW)
    run(painter, 0.5)
    expect(context.drawImage).toHaveBeenCalled()
    expect(context.drawImage.mock.calls.at(-1)?.slice(1)).toEqual([0, 0, 120, 120])
    expect(context.imageSmoothingEnabled).toBe(true)
    expect(context.strokes.length).toBeGreaterThan(0)
  })

  it('draws only the texture in texture mode', () => {
    const { painter, context } = setup({ mode: 'texture' })
    painter.setView(VIEW)
    run(painter, 0.5)
    expect(context.drawImage).toHaveBeenCalled()
    expect(context.stroke).not.toHaveBeenCalled()
  })

  it('draws only lines in lines mode without foam', () => {
    const { painter, context } = setup({ mode: 'lines', foam: false })
    painter.setView(VIEW)
    run(painter, 0.5)
    expect(context.drawImage).not.toHaveBeenCalled()
    expect(context.stroke).toHaveBeenCalled()
  })

  it('makes the lines thicker near the shore', () => {
    const { painter, context } = setup({ mode: 'lines', foam: false, width: 1 })
    const widths: number[] = []
    context.stroke.mockImplementation(() => widths.push(context.lineWidth))
    painter.setView(VIEW)
    run(painter, 0.5)
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(1)
    expect(Math.max(...widths)).toBeGreaterThan(1.5)
  })

  it('writes the color of the crests in the texture', () => {
    const { painter, image } = setup()
    painter.setView(VIEW)
    run(painter, 0.5)
    const data = image()?.data ?? new Uint8ClampedArray()
    const lit = Array.from({ length: data.length / 4 }, (_, index) => index).find(
      (index) => (data[index * 4 + 3] ?? 0) > 0,
    )
    expect(lit).toBeDefined()
    const offset = (lit ?? 0) * 4
    expect([data[offset], data[offset + 1], data[offset + 2]]).toEqual([255, 0, 0])
  })

  it('leaves the land side of the coast and what the field does not cover transparent', () => {
    const { painter, image } = setup()
    painter.setView(VIEW)
    run(painter, 1)
    const texture = image()
    if (!texture) throw new Error('sin textura')
    // La línea de costa (sin polígono) deja franja a los dos lados; lejos de ella, nada.
    expect(columnAlpha(texture, 2)).toBe(0)
  })

  it('piles up foam where the crests break, next to the shore', () => {
    const withFoam = setup()
    withFoam.painter.setView(VIEW)
    run(withFoam.painter, 3)
    const without = setup({ foam: false })
    without.painter.setView(VIEW)
    run(without.painter, 3)
    // La costa cae en la columna de celdas 30 (de 40).
    const near = (texture: ImageData | undefined) =>
      texture ? columnAlpha(texture, 29) + columnAlpha(texture, 31) : 0
    expect(near(withFoam.image())).toBeGreaterThan(near(without.image()) + 20)
  })

  it('moves the crests as time goes by', () => {
    const { painter, image } = setup({ mode: 'texture', foam: false })
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: false })
    painter.frame({ time: 0.05, isStill: false })
    const before = Array.from(image()?.data ?? [])
    for (let time = 0.1; time < 1; time += 0.05) painter.frame({ time, isStill: false })
    expect(Array.from(image()?.data ?? [])).not.toEqual(before)
  })

  it('stands still with zero speed', () => {
    const { painter, image } = setup({ mode: 'texture', foam: false, speed: 0 })
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: false })
    const before = Array.from(image()?.data ?? [])
    run(painter, 1)
    expect(Array.from(image()?.data ?? [])).toEqual(before)
  })

  it('paints a still moment once, with its foam, when still or paused', () => {
    const { painter, context } = setup({}, { isPaused: true })
    painter.setView(VIEW)
    expect(painter.frame({ time: 0, isStill: false })).toBe(true)
    expect(context.drawImage).toHaveBeenCalledTimes(1)
    expect(painter.frame({ time: 1, isStill: false })).toBe(false)
    expect(painter.frame({ time: 2, isStill: true })).toBe(false)
    expect(context.drawImage).toHaveBeenCalledTimes(1)
  })

  it('repaints the still moment after a new view', () => {
    const { painter, context } = setup()
    painter.setView(VIEW)
    painter.frame({ time: 0, isStill: true })
    painter.setView(VIEW)
    expect(painter.frame({ time: 0, isStill: true })).toBe(true)
    expect(context.drawImage).toHaveBeenCalledTimes(2)
  })

  it('takes the new color after a restyle', () => {
    const { painter, setCrests, image } = setup({ mode: 'texture' })
    painter.setView(VIEW)
    setCrests({ color: '#00ff00' })
    painter.restyle()
    run(painter, 0.5)
    const data = image()?.data ?? new Uint8ClampedArray()
    const offset = Array.from({ length: data.length / 4 }, (_, i) => i * 4).find(
      (index) => (data[index + 3] ?? 0) > 0,
    )
    expect(data[(offset ?? 0) + 1]).toBe(255)
    expect(data[offset ?? 0]).toBe(0)
  })

  it('paints nothing when the view has no waves to follow', () => {
    const calm: VectorField = { ...FIELD, u: new Float32Array(4), v: new Float32Array(4) }
    const context = fakeContext()
    const painter = createCrestCanvas({
      canvas: fakeCanvas(context),
      field: calm,
      crests: () => ({ ...CRESTS_DEFAULTS, colorBy: 'speed', shallow: undefined }),
      animation: () => ({ speed: 1, isPaused: false }),
      createCanvas: () => fakeCanvas(fakeContext()),
    })
    painter.setView(VIEW)
    expect(painter.frame({ time: 0, isStill: false })).toBe(false)
    expect(context.drawImage).not.toHaveBeenCalled()
  })
})
