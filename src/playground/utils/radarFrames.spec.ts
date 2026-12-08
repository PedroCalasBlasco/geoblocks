import { describe, expect, it } from 'vitest'
import { RADAR_BBOX, createRadarFrames } from './radarFrames'

describe('createRadarFrames', () => {
  const frames = createRadarFrames()

  it('gives 12 PNG frames every 10 minutes over the Ebro valley', () => {
    expect(frames).toHaveLength(12)
    const times = frames.map(({ time }) => Date.parse(time))
    expect(times.slice(1).map((time, index) => time - (times[index] ?? 0))).toEqual(
      new Array(11).fill(600_000),
    )
    expect(
      frames.every(({ image, bbox }) => image.startsWith('data:image/png') && bbox === RADAR_BBOX),
    ).toBe(true)
  })

  it('is a different image in every frame, as the storm moves', () => {
    expect(new Set(frames.map(({ image }) => image)).size).toBe(frames.length)
  })

  it('is the same on every call', () => {
    expect(createRadarFrames()[3]).toEqual(frames[3])
  })
})
