import { describe, expect, it } from 'vitest'
import { patternFillId, syncPattern, withPatternFill } from './leafletPatterns'

const SVG_NS = 'http://www.w3.org/2000/svg'
const PATTERN = {
  kind: 'dots' as const,
  colors: { background: 'rgba(0, 0, 0, 0.5)', stroke: '#fff' },
}

describe('patternFillId', () => {
  it('is the same for the same tile and different for another', () => {
    expect(patternFillId(PATTERN)).toBe(patternFillId({ ...PATTERN }))
    expect(patternFillId(PATTERN)).not.toBe(patternFillId({ ...PATTERN, kind: 'grid' }))
    expect(patternFillId(PATTERN)).toMatch(/^gb-pattern-[a-z0-9]+$/)
  })
})

describe('withPatternFill', () => {
  it('fills with the tile, or leaves the style as it is without pattern', () => {
    expect(withPatternFill({ fillColor: '#000', pattern: PATTERN }).fillColor).toBe(
      `url(#${patternFillId(PATTERN)})`,
    )
    expect(withPatternFill({ fillColor: '#000' })).toEqual({ fillColor: '#000' })
  })
})

describe('syncPattern', () => {
  it('adds the tile once to the defs of the SVG', () => {
    const svg = document.createElementNS(SVG_NS, 'svg')
    const sublayer = { options: { pattern: PATTERN }, _renderer: { _container: svg } }
    syncPattern(sublayer)
    syncPattern(sublayer)
    const patterns = svg.querySelectorAll('defs.gb-patterns > pattern')
    expect(patterns).toHaveLength(1)
    expect(patterns[0]?.id).toBe(patternFillId(PATTERN))
    expect(patterns[0]?.namespaceURI).toBe(SVG_NS)
    expect(svg.firstChild).toBe(svg.querySelector('defs'))
  })

  it('does nothing without pattern or outside an SVG renderer', () => {
    const svg = document.createElementNS(SVG_NS, 'svg')
    syncPattern({ options: {}, _renderer: { _container: svg } })
    expect(svg.childNodes).toHaveLength(0)
    const canvas = document.createElement('canvas')
    syncPattern({ options: { pattern: PATTERN }, _renderer: { _container: canvas } })
    expect(canvas.childNodes).toHaveLength(0)
    expect(() => syncPattern({ options: { pattern: PATTERN } })).not.toThrow()
  })
})
