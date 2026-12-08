import { describe, expect, it } from 'vitest'
import { PATTERN_KINDS } from '@/core/utils/patterns'
import { patternBackground } from './patternCss'

describe('patternBackground', () => {
  it.each(PATTERN_KINDS)('paints "%s" with the given color', (kind) => {
    const background = patternBackground(kind, 'var(--gb-data-cat-1)')
    expect(background).toContain('var(--gb-data-cat-1)')
    expect(background).toMatch(/gradient\(/)
  })

  it('draws the grid as two stripes', () => {
    expect(patternBackground('grid', 'red').match(/repeating-linear-gradient/g)).toHaveLength(2)
  })

  it('repeats the stripes every tile, centered as in the map tile', () => {
    expect(patternBackground('horizontal', 'red')).toBe(
      'repeating-linear-gradient(0deg, transparent 0 4.25px, red 4.25px 5.75px, transparent 5.75px 10px)',
    )
  })

  it('draws the diagonal as «/» and the reverse the other way, as the map tile', () => {
    expect(patternBackground('diagonal', 'red')).toContain('(-45deg')
    expect(patternBackground('diagonal-reverse', 'red')).toContain('(45deg')
  })

  it('places one dot per tile', () => {
    expect(patternBackground('dots', 'red')).toContain('0 0 / 10px 10px')
  })
})
