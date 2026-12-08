import { describe, expect, it } from 'vitest'
import { parsePatternImageId, patternImageId } from './fillPattern'

describe('patternImageId / parsePatternImageId', () => {
  it.each([
    ['diagonal', '#ff0000'],
    ['none', 'rgba(1, 2, 3, 0.5)'],
  ] as const)('round-trips %s in %s', (kind, color) => {
    expect(parsePatternImageId(patternImageId(kind, color))).toEqual({ kind, color })
  })

  it.each(['gb-pattern|zigzag|#000', 'gb-pattern|dots|', 'gb-marker|dots|#000', 'other'])(
    'rejects %s',
    (id) => {
      expect(parsePatternImageId(id)).toBeNull()
    },
  )
})
