import { describe, expect, it } from 'vitest'
import { revealScrollTop, virtualWindow } from './virtual'

const BASE = { rowHeight: 40, count: 10_000, overscan: 5, viewportHeight: 400 }

describe('virtualWindow', () => {
  it('paints the visible rows plus the overscan below at the top', () => {
    expect(virtualWindow({ ...BASE, scrollTop: 0 })).toEqual({
      start: 0,
      end: 15,
      paddingTop: 0,
      paddingBottom: (10_000 - 15) * 40,
    })
  })

  it('paints the overscan on both sides in the middle', () => {
    const range = virtualWindow({ ...BASE, scrollTop: 4000 })
    expect(range).toMatchObject({ start: 95, end: 115 })
    expect(range.paddingTop + (range.end - range.start) * 40 + range.paddingBottom).toBe(400_000)
  })

  it('stops at the last row', () => {
    expect(virtualWindow({ ...BASE, scrollTop: 399_600 })).toMatchObject({
      start: 9985,
      end: 10_000,
      paddingBottom: 0,
    })
  })

  it('clamps a scroll beyond the end', () => {
    const range = virtualWindow({ ...BASE, count: 20, scrollTop: 10_000 })
    expect(range.end).toBe(20)
    expect(range.start).toBeLessThanOrEqual(range.end)
  })

  it('paints only the overscan without a known viewport', () => {
    expect(virtualWindow({ ...BASE, viewportHeight: 0, scrollTop: 0 })).toMatchObject({
      start: 0,
      end: 5,
    })
  })

  it.each([[{ count: 0 }], [{ rowHeight: 0 }]])('paints nothing with %j', (override) => {
    expect(virtualWindow({ ...BASE, scrollTop: 0, ...override })).toEqual({
      start: 0,
      end: 0,
      paddingTop: 0,
      paddingBottom: 0,
    })
  })

  it('paints every row when they all fit', () => {
    expect(virtualWindow({ ...BASE, count: 6, scrollTop: 0 })).toMatchObject({ start: 0, end: 6 })
  })
})

describe('revealScrollTop', () => {
  const VIEW = { rowHeight: 40, viewportHeight: 400, headerHeight: 40 }

  it('keeps the scroll when the row is in view', () => {
    expect(revealScrollTop({ ...VIEW, index: 3, scrollTop: 0 })).toBe(0)
  })

  it('puts a row above the view just under the header', () => {
    expect(revealScrollTop({ ...VIEW, index: 10, scrollTop: 2000 })).toBe(400)
  })

  it('puts a row below the view at the bottom', () => {
    // Fila 20: de 840 a 880 px (la cabecera ocupa los 40 primeros).
    expect(revealScrollTop({ ...VIEW, index: 20, scrollTop: 0 })).toBe(480)
  })

  it('goes back to the top for the first row', () => {
    expect(revealScrollTop({ ...VIEW, index: 0, scrollTop: 500 })).toBe(0)
  })
})
