import { describe, expect, it } from 'vitest'
import { RADAR_BBOX, createRadarFrames, createRadarLegend } from './radarFrames'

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

describe('createRadarLegend', () => {
  const legend = createRadarLegend()

  it('has one square swatch per rain class, from light to heavy', () => {
    expect(legend).toHaveLength(6)
    expect(legend.every(({ symbol }) => symbol?.type === 'square')).toBe(true)
    expect(legend[0]?.label).toMatch(/^0,5–2\smm\/h$/)
    expect(legend.at(-1)?.label).toMatch(/^≥ 70\smm\/h$/)
  })

  it('uses the colors and transparency of the frame pixels', () => {
    expect(legend[0]).toMatchObject({ color: '#78c8ff', opacity: 200 / 255 })
  })
})
