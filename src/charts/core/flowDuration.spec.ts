import { describe, expect, it } from 'vitest'
import { EXCEEDANCE_STEPS, flowDurationCurve, flowQuantile } from './flowDuration'
import type { HydroPoint } from '@/charts/types/HydrographProps'

const day = (index: number): Date => new Date(2024, 0, 1 + index)
/** 101 días con caudales 0, 1, 2... 100 (desordenados): Qp = 100 − p. */
const linear: HydroPoint[] = Array.from({ length: 101 }, (_, i) => [day(i), (i * 37) % 101])

describe('EXCEEDANCE_STEPS', () => {
  it('goes from 0 to 100, ascending, with finer steps at both ends', () => {
    expect(EXCEEDANCE_STEPS[0]).toBe(0)
    expect(EXCEEDANCE_STEPS.at(-1)).toBe(100)
    expect(EXCEEDANCE_STEPS.slice(0, 5)).toEqual([0, 0.1, 0.2, 0.5, 1])
    expect(EXCEEDANCE_STEPS.slice(-5)).toEqual([99, 99.5, 99.8, 99.9, 100])
    expect([...EXCEEDANCE_STEPS].sort((a, b) => a - b)).toEqual(EXCEEDANCE_STEPS)
    expect(new Set(EXCEEDANCE_STEPS).size).toBe(EXCEEDANCE_STEPS.length)
  })
})

describe('flowQuantile', () => {
  it.each([
    [0, 100],
    [10, 90],
    [50, 50],
    [90, 10],
    [100, 0],
  ])('Q%d of 0..100 is %d', (p, expected) => {
    expect(flowQuantile(linear, p)).toBeCloseTo(expected)
  })

  it('interpolates between the two nearest values', () => {
    expect(flowQuantile([1, 2, 3, 4], 50)).toBe(2.5)
    expect(flowQuantile([1, 2, 3, 4], 25)).toBe(3.25)
  })

  it('ignores nulls and returns null without values', () => {
    expect(
      flowQuantile(
        [
          [day(0), null],
          [day(1), 5],
        ],
        90,
      ),
    ).toBe(5)
    expect(flowQuantile([null, null], 50)).toBeNull()
    expect(flowQuantile([], 50)).toBeNull()
  })

  it('clamps the exceedance to 0–100', () => {
    expect(flowQuantile([1, 9], -5)).toBe(9)
    expect(flowQuantile([1, 9], 120)).toBe(1)
  })
})

describe('flowDurationCurve', () => {
  it('gives the flow exceeded at every step, from the maximum to the minimum', () => {
    const curve = flowDurationCurve(linear)
    expect(curve.map(([p]) => p)).toEqual(EXCEEDANCE_STEPS)
    expect(curve[0]).toEqual([0, 100])
    expect(curve.at(-1)).toEqual([100, 0])
    for (const [p, flow] of curve) expect(flow).toBeCloseTo(100 - p)
  })

  it('never increases: more time exceeded means a lower flow', () => {
    const flows = flowDurationCurve([3, 8, 1, 1, 20, 4, null, 7]).map(([, flow]) => flow)
    flows.slice(1).forEach((flow, i) => expect(flow).toBeLessThanOrEqual(flows[i]!))
  })

  it('is flat with a single value and empty without values', () => {
    expect(new Set(flowDurationCurve([7]).map(([, flow]) => flow))).toEqual(new Set([7]))
    expect(flowDurationCurve([])).toEqual([])
    expect(flowDurationCurve([[day(0), null]])).toEqual([])
  })
})
