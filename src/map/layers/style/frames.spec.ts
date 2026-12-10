import { describe, expect, it } from 'vitest'
import { FRAMES_DEFAULTS, resolveFramesStyle } from './frames'

describe('resolveFramesStyle', () => {
  it('uses the defaults without a style', () => {
    expect(resolveFramesStyle(undefined)).toEqual(FRAMES_DEFAULTS)
  })

  it('keeps its own values, also no fade and no preload', () => {
    expect(resolveFramesStyle({ fade: 0, preload: 0 })).toEqual({ fade: 0, preload: 0 })
    expect(resolveFramesStyle({ fade: 800, preload: 4 })).toEqual({ fade: 800, preload: 4 })
  })

  it.each([
    [{ fade: -1 }, 'frames.fade'],
    [{ fade: Number.NaN }, 'frames.fade'],
    [{ preload: 1.5 }, 'frames.preload'],
    [{ preload: -1 }, 'frames.preload'],
  ])('rejects %o', (frames, message) => {
    expect(() => resolveFramesStyle(frames)).toThrow(message)
  })
})
