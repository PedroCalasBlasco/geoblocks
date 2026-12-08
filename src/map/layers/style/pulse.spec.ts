import { describe, expect, it } from 'vitest'
import type { ColorValue } from '@/map/types/style'
import { POINT_PULSE_DEFAULTS, resolvePointPulse } from './pulse'
import { resolveLayerStyle } from './resolve'

function upper(color: ColorValue): ColorValue {
  return typeof color === 'string' ? color.toUpperCase() : color
}

describe('resolvePointPulse', () => {
  it('has no pulse when it is missing or false', () => {
    expect(resolvePointPulse(undefined, '#fff', upper)).toBeNull()
    expect(resolvePointPulse(false, '#fff', upper)).toBeNull()
  })

  it('uses the defaults and the color of the point with true', () => {
    expect(resolvePointPulse(true, '#dc2626', upper)).toEqual({
      color: '#dc2626',
      radius: POINT_PULSE_DEFAULTS.radius,
      period: POINT_PULSE_DEFAULTS.period,
    })
  })

  it('resolves its own color, radius and period', () => {
    expect(resolvePointPulse({ color: '#f59e0b', radius: 20, period: 0.8 }, '#000', upper)).toEqual(
      { color: '#F59E0B', radius: 20, period: 0.8 },
    )
  })

  it.each([
    [{ radius: 0 }, 'pulse.radius'],
    [{ radius: Number.POSITIVE_INFINITY }, 'pulse.radius'],
    [{ period: -1 }, 'pulse.period'],
    [{ period: 0 }, 'pulse.period'],
  ])('rejects %o', (pulse, message) => {
    expect(() => resolvePointPulse(pulse, '#000', upper)).toThrow(message)
  })

  it('reaches the point of each rule through the resolved style', () => {
    const style = resolveLayerStyle(
      {
        point: { color: '#2563eb' },
        rules: [
          { label: 'Rojo', filter: ['==', 'nivel', 'rojo'], style: { point: { pulse: true } } },
        ],
      },
      (color) => color,
    )
    expect(style.base.point.pulse).toBeNull()
    expect(style.rules[0]?.symbolizer.point.pulse).toMatchObject({ color: '#2563eb' })
  })
})
