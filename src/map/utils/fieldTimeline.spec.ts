import { describe, expect, it } from 'vitest'
import { assertSameGrid, blendInto, createFieldTimeline } from './fieldTimeline'
import { parseVectorField, sampleFieldBand, sampleVectorField } from './vectorField'

/** Un instante de 2 × 2 con el mismo viento y la misma banda en todas las celdas. */
function instant(u: number, hs: number, bbox: [number, number, number, number] = [0, 0, 2, 2]) {
  return parseVectorField({
    bbox,
    width: 2,
    height: 2,
    u: [u, u, u, u],
    v: [0, 0, 0, 0],
    values: { hs: [hs, hs, hs, hs] },
  })
}

function windAt(timeline: ReturnType<typeof createFieldTimeline>): number {
  return sampleVectorField(timeline.field, 1, 1)?.[0] ?? Number.NaN
}

describe('createFieldTimeline', () => {
  const INSTANTS = [instant(2, 1), instant(10, 3), instant(4, 5)]

  it('starts on the instant it is given, without touching the instants', () => {
    const timeline = createFieldTimeline(INSTANTS, 1)
    expect(windAt(timeline)).toBe(10)
    expect(timeline.current()).toBe(1)
    expect(timeline.count).toBe(3)
    timeline.jump(0)
    expect(INSTANTS[1]?.u[0]).toBe(10)
  })

  it('takes the ranges and the top speed of all the instants', () => {
    const timeline = createFieldTimeline(INSTANTS, 0)
    expect(timeline.field.maxSpeed).toBe(10)
    expect(timeline.field.ranges.speed).toEqual([0, 10])
    expect(timeline.field.ranges.hs).toEqual([1, 5])
  })

  it('jumps to another instant at once', () => {
    const timeline = createFieldTimeline(INSTANTS, 0)
    timeline.jump(2)
    expect(windAt(timeline)).toBe(4)
    expect(sampleFieldBand(timeline.field, 'hs', 1, 1)).toBe(5)
    expect(timeline.isMoving()).toBe(false)
  })

  it('blends the wind and the bands while it goes to another instant', () => {
    const timeline = createFieldTimeline(INSTANTS, 0)
    timeline.goTo(1, 2)
    expect(timeline.isMoving()).toBe(true)
    // El tiempo empieza a contar en el primer avance.
    expect(timeline.advance(100)).toBe(true)
    expect(windAt(timeline)).toBe(2)
    timeline.advance(100.5)
    expect(windAt(timeline)).toBeCloseTo(4)
    expect(sampleFieldBand(timeline.field, 'hs', 1, 1)).toBeCloseTo(1.5)
    timeline.advance(102)
    expect(windAt(timeline)).toBe(10)
    expect(timeline.isMoving()).toBe(false)
    expect(timeline.advance(103)).toBe(false)
  })

  it('carries on from where it is when the instant changes halfway', () => {
    const timeline = createFieldTimeline(INSTANTS, 0)
    timeline.goTo(1, 2)
    timeline.advance(0)
    timeline.advance(1)
    expect(windAt(timeline)).toBeCloseTo(6)
    timeline.goTo(2, 1)
    timeline.advance(5)
    expect(windAt(timeline)).toBeCloseTo(6)
    timeline.advance(5.5)
    expect(windAt(timeline)).toBeCloseTo(5)
    expect(timeline.current()).toBe(2)
  })

  it('finishes a transition at once, and says whether there was one', () => {
    const timeline = createFieldTimeline(INSTANTS, 0)
    expect(timeline.finish()).toBe(false)
    timeline.goTo(2, 3)
    expect(timeline.finish()).toBe(true)
    expect(windAt(timeline)).toBe(4)
    expect(timeline.isMoving()).toBe(false)
  })

  it('jumps when the transition lasts nothing', () => {
    const timeline = createFieldTimeline(INSTANTS, 0)
    timeline.goTo(1, 0)
    expect(windAt(timeline)).toBe(10)
    expect(timeline.isMoving()).toBe(false)
  })

  it('does nothing when it goes to the instant it is already on', () => {
    const timeline = createFieldTimeline(INSTANTS, 1)
    timeline.goTo(1, 2)
    expect(timeline.isMoving()).toBe(false)
  })

  it('keeps the instant inside the list', () => {
    const timeline = createFieldTimeline(INSTANTS, 0)
    timeline.jump(9)
    expect(timeline.current()).toBe(2)
    timeline.jump(-3)
    expect(timeline.current()).toBe(0)
  })
})

describe('blendInto', () => {
  it('mixes two grids linearly', () => {
    const out = new Float32Array(2)
    blendInto(out, Float32Array.of(0, 10), Float32Array.of(10, 20), 0.25)
    expect(Array.from(out)).toEqual([2.5, 12.5])
  })

  it('shows a cell that has no data at first with its final value', () => {
    const out = new Float32Array(1)
    blendInto(out, Float32Array.of(Number.NaN), Float32Array.of(8), 0.1)
    expect(out[0]).toBe(8)
  })

  it('leaves a cell without data when it has none at the end', () => {
    const out = new Float32Array(1)
    blendInto(out, Float32Array.of(3), Float32Array.of(Number.NaN), 0.1)
    expect(Number.isNaN(out[0])).toBe(true)
  })
})

describe('assertSameGrid', () => {
  it('accepts instants with the same grid and bands', () => {
    expect(() => assertSameGrid([instant(1, 1), instant(2, 2)], ['00', '03'])).not.toThrow()
  })

  it('refuses an empty list', () => {
    expect(() => assertSameGrid([], [])).toThrow('al menos un instante')
  })

  it('names the instant with another grid', () => {
    expect(() =>
      assertSameGrid([instant(1, 1), instant(1, 1, [0, 0, 4, 4])], ['00', '03']),
    ).toThrow('El instante 03 tiene otra rejilla')
  })

  it('names the instant with other bands', () => {
    const other = parseVectorField({
      bbox: [0, 0, 2, 2],
      width: 2,
      height: 2,
      u: [1, 1, 1, 1],
      v: [0, 0, 0, 0],
    })
    expect(() => assertSameGrid([instant(1, 1), other], ['00', '03'])).toThrow(
      'El instante 03 tiene las bandas [] y el primero [hs]',
    )
  })
})
