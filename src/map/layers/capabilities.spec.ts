import { describe, expect, it } from 'vitest'
import type { LayerConfig, LayerFrame } from '@/map/types/layers'
import { detectCapabilities, detectFramesCapabilities } from './capabilities'

function framesLayer(frames: LayerFrame[]): LayerConfig {
  return {
    id: 'radar',
    name: 'Radar',
    type: 'frames',
    visible: true,
    options: { frames, current: 0 },
  }
}

const tile = (time: string): LayerFrame => ({
  time,
  url: `https://radar.example.com/${time}/{z}/{x}/{y}.png`,
})

describe('detectFramesCapabilities', () => {
  it('is temporal, from the first to the last frame, with the mean step in hours', () => {
    const capabilities = detectFramesCapabilities(
      framesLayer([
        tile('2026-12-08T10:00Z'),
        tile('2026-12-08T10:30Z'),
        tile('2026-12-08T11:00Z'),
      ]),
    )
    expect(capabilities).toMatchObject({ isTemporal: true, isEditable: false, hasSearch: false })
    expect(capabilities.timeRange).toEqual({
      start: new Date('2026-12-08T10:00Z'),
      end: new Date('2026-12-08T11:00Z'),
      step: 0.5,
    })
  })

  it('has a zero step with a single frame', () => {
    expect(detectFramesCapabilities(framesLayer([tile('2026-12-08T10:00Z')])).timeRange?.step).toBe(
      0,
    )
  })

  it('skips the times it cannot read, and has no range without any', () => {
    expect(detectFramesCapabilities(framesLayer([tile('ayer')])).timeRange).toBeUndefined()
    expect(detectFramesCapabilities(framesLayer([])).isTemporal).toBe(true)
  })

  it('is what detectCapabilities gives a frames layer', () => {
    const layer = framesLayer([tile('2026-12-08T10:00Z')])
    expect(detectCapabilities(layer)).toEqual(detectFramesCapabilities(layer))
  })
})
