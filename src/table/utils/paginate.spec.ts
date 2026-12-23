import { describe, expect, it } from 'vitest'
import { clampPage, pageCount, pageRange, paginate } from './paginate'

describe('pageCount', () => {
  it.each([
    [0, 25, 1],
    [1, 25, 1],
    [25, 25, 1],
    [26, 25, 2],
    [12500, 50, 250],
    [10, 0, 1],
  ])('%d rows in pages of %d make %d pages', (total, pageSize, expected) => {
    expect(pageCount(total, pageSize)).toBe(expected)
  })
})

describe('clampPage', () => {
  it.each([
    [0, 1],
    [1, 1],
    [3, 3],
    [4, 4],
    [5, 4],
    [2.7, 2],
    [Number.NaN, 1],
  ])('clamps page %d to %d of 4', (page, expected) => {
    expect(clampPage(page, 100, 25)).toBe(expected)
  })
})

describe('paginate', () => {
  const rows = Array.from({ length: 7 }, (_, index) => index + 1)

  it.each([
    [1, [1, 2, 3]],
    [2, [4, 5, 6]],
    [3, [7]],
    [9, [7]],
  ])('page %d holds %j', (page, expected) => {
    expect(paginate(rows, page, 3)).toEqual(expected)
  })

  it('returns every row without a page size', () => {
    expect(paginate(rows, 2, 0)).toEqual(rows)
  })

  it('returns a new array', () => {
    expect(paginate(rows, 1, 10)).not.toBe(rows)
  })
})

describe('pageRange', () => {
  it.each([
    [1, 50, 12500, { start: 1, end: 50 }],
    [250, 50, 12500, { start: 12451, end: 12500 }],
    [3, 25, 60, { start: 51, end: 60 }],
    [9, 25, 60, { start: 51, end: 60 }],
    [1, 25, 0, { start: 0, end: 0 }],
    [1, 0, 8, { start: 1, end: 8 }],
  ])('page %d of %d rows (total %d) shows %j', (page, pageSize, total, expected) => {
    expect(pageRange(page, pageSize, total)).toEqual(expected)
  })
})
