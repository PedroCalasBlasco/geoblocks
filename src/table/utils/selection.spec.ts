import { describe, expect, it } from 'vitest'
import { selectionState, toggleAllSelection, toggleRowSelection } from './selection'

describe('toggleRowSelection', () => {
  it.each([
    ['multiple', [1], 2, [1, 2]],
    ['multiple', [1, 2], 1, [2]],
    ['single', [1], 2, [2]],
    ['single', [2], 2, []],
    ['none', [1], 2, [1]],
  ] as const)('in %s mode, %o toggling %o gives %o', (mode, selection, key, expected) => {
    expect(toggleRowSelection(selection, key, mode)).toEqual(expected)
  })
})

describe('toggleAllSelection', () => {
  it('adds the visible rows that are missing, keeping the others', () => {
    expect(toggleAllSelection(['x', 'a'], ['a', 'b', 'c'])).toEqual(['x', 'a', 'b', 'c'])
  })

  it('removes the visible rows when all of them are selected', () => {
    expect(toggleAllSelection(['x', 'a', 'b'], ['a', 'b'])).toEqual(['x'])
  })
})

describe('selectionState', () => {
  it.each([
    [[], ['a', 'b'], 'none'],
    [['a'], ['a', 'b'], 'some'],
    [['b', 'a', 'x'], ['a', 'b'], 'all'],
    [['x'], ['a', 'b'], 'none'],
    [['a'], [], 'none'],
  ] as const)('%o of %o is %s', (selection, visible, expected) => {
    expect(selectionState(selection, visible)).toBe(expected)
  })
})
