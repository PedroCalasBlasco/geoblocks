import { describe, expect, it } from 'vitest'
import { WAVE_MAX_OPACITY, WAVE_MITER_LIMIT, offsetPolyline, waveRings } from './lineWaves'

describe('waveRings', () => {
  /** Las ondas, con la opacidad redondeada (las cuentas dejan restos de coma flotante). */
  function rounded(phase: number) {
    return waveRings(phase, 3, 6).map(({ distance, fade }) => ({
      distance,
      fade: Number(fade.toFixed(6)),
    }))
  }

  it('starts the first wave at the edge with the most opacity', () => {
    expect(rounded(0)).toEqual([
      { distance: 0, fade: Number(WAVE_MAX_OPACITY.toFixed(6)) },
      { distance: 6, fade: Number(((WAVE_MAX_OPACITY * 2) / 3).toFixed(6)) },
      { distance: 12, fade: Number((WAVE_MAX_OPACITY / 3).toFixed(6)) },
    ])
  })

  it('moves every wave out and fades it as the phase goes on', () => {
    const [first, , last] = rounded(0.5)
    expect(first).toEqual({ distance: 3, fade: Number(((WAVE_MAX_OPACITY * 5) / 6).toFixed(6)) })
    expect(last?.distance).toBe(15)
    expect(last?.fade).toBeCloseTo(WAVE_MAX_OPACITY / 6)
  })

  it('joins the end of one cycle with the start of the next', () => {
    // Casi al final de la vuelta, cada onda está donde empieza la siguiente.
    const end = waveRings(0.9999, 3, 6)
    const start = waveRings(0, 3, 6)
    end.slice(0, -1).forEach((ring, index) => {
      expect(ring.distance).toBeCloseTo(start[index + 1]!.distance, 2)
      expect(ring.fade).toBeCloseTo(start[index + 1]!.fade, 3)
    })
    expect(end.at(-1)?.fade).toBeCloseTo(0, 3)
  })
})

describe('offsetPolyline', () => {
  it('moves a straight line to its right, in screen pixels', () => {
    // Hacia el este, la derecha es el sur: y crece hacia abajo.
    expect(
      offsetPolyline(
        [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
        ],
        4,
      ),
    ).toEqual([
      { x: 0, y: 4 },
      { x: 10, y: 4 },
    ])
  })

  it('moves it to the left with a negative distance', () => {
    const [start] = offsetPolyline(
      [
        { x: 0, y: 0 },
        { x: 0, y: 10 },
      ],
      -3,
    )
    // Hacia el sur, la izquierda es el este.
    expect(start?.x).toBeCloseTo(3)
    expect(start?.y).toBeCloseTo(0)
  })

  it('keeps both segments at the same distance with a miter corner', () => {
    const shifted = offsetPolyline(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
      2,
    )
    expect(shifted).toHaveLength(3)
    // La esquina interior de un giro a la derecha queda a 2 px de los dos tramos.
    expect(shifted[1]?.x).toBeCloseTo(8)
    expect(shifted[1]?.y).toBeCloseTo(2)
  })

  it('cuts a sharp corner with a bevel past the miter limit', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 0, y: 1 },
    ]
    const shifted = offsetPolyline(points, -2)
    expect(shifted).toHaveLength(4)
    for (const point of shifted) {
      const fromCorner = Math.hypot(point.x - 10, point.y)
      if (Math.abs(point.x - 10) < 3) expect(fromCorner).toBeLessThanOrEqual(2 * WAVE_MITER_LIMIT)
    }
  })

  it('ignores repeated vertices and leaves a single point alone', () => {
    expect(
      offsetPolyline(
        [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
          { x: 5, y: 0 },
        ],
        1,
      ),
    ).toEqual([
      { x: 0, y: 1 },
      { x: 5, y: 1 },
    ])
    expect(offsetPolyline([{ x: 1, y: 1 }], 3)).toEqual([{ x: 1, y: 1 }])
  })
})
