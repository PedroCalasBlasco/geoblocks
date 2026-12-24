import { describe, expect, it } from 'vitest'
import type { TableColumn } from '@/table/types/table'
import { cellClasses, cellStyle, columnLayouts, pinnedSides } from './columns'

const A: TableColumn = { id: 'a', label: 'A' }
const B: TableColumn = { id: 'b', label: 'B' }
const C: TableColumn = { id: 'c', label: 'C' }
const D: TableColumn = { id: 'd', label: 'D' }

describe('pinnedSides', () => {
  it('pins the first column to the start when none declares it', () => {
    expect(pinnedSides([A, B, C])).toEqual(['start', undefined, undefined])
  })

  it('keeps the declared sides only', () => {
    expect(pinnedSides([A, { ...B, pinned: 'start' }, { ...C, pinned: 'end' }])).toEqual([
      undefined,
      'start',
      'end',
    ])
  })

  it('pins nothing when the first column says pinned: false', () => {
    expect(pinnedSides([{ ...A, pinned: false }, B])).toEqual([undefined, undefined])
  })

  it('returns nothing for no columns', () => {
    expect(pinnedSides([])).toEqual([])
  })
})

describe('columnLayouts', () => {
  const measured = [100, 80, 60, 40]

  it('offsets the start columns by the pinned columns before them, checkboxes included', () => {
    const columns = [{ ...A, pinned: 'start' as const }, { ...B, pinned: 'start' as const }, C, D]
    const { select, columns: layouts } = columnLayouts({
      columns,
      widths: {},
      measured,
      selectWidth: 48,
    })
    expect(select).toMatchObject({ pinned: 'start', offset: 0 })
    expect(layouts.map((layout) => layout.offset)).toEqual([48, 148, undefined, undefined])
    expect(layouts.map((layout) => layout.isPinEdge)).toEqual([false, true, false, false])
  })

  it('offsets the end columns from the end of the row', () => {
    const columns = [A, B, { ...C, pinned: 'end' as const }, { ...D, pinned: 'end' as const }]
    const { columns: layouts } = columnLayouts({ columns, widths: {}, measured })
    expect(layouts.map((layout) => layout.pinned)).toEqual([undefined, undefined, 'end', 'end'])
    expect(layouts.map((layout) => layout.offset)).toEqual([undefined, undefined, 40, 0])
    expect(layouts.map((layout) => layout.isPinEdge)).toEqual([false, false, true, false])
  })

  it('does not pin the checkboxes when no column is pinned to the start', () => {
    const columns = [{ ...A, pinned: false as const }, B]
    expect(columnLayouts({ columns, widths: {}, measured, selectWidth: 48 }).select).toEqual({
      isExact: false,
      isPinEdge: false,
      size: 48,
    })
  })

  it('uses the resized width, exact, before the declared width', () => {
    const columns = [{ ...A, width: 120 }, { ...B, width: '20%' }, C]
    const { columns: layouts } = columnLayouts({ columns, widths: { a: 200 }, measured })
    expect(layouts.map(({ width, isExact, size }) => ({ width, isExact, size }))).toEqual([
      { width: '200px', isExact: true, size: 200 },
      { width: '20%', isExact: false, size: 80 },
      { width: undefined, isExact: false, size: 60 },
    ])
  })
})

describe('cellStyle', () => {
  it('sets the width, exact when resized', () => {
    expect(cellStyle({ width: '120px', isExact: false, isPinEdge: false, size: 0 })).toEqual({
      width: '120px',
    })
    expect(cellStyle({ width: '200px', isExact: true, isPinEdge: false, size: 0 })).toEqual({
      width: '200px',
      minWidth: '200px',
      maxWidth: '200px',
    })
  })

  it.each([
    ['start', { insetInlineStart: '48px' }],
    ['end', { insetInlineEnd: '48px' }],
  ] as const)('offsets a %s column', (pinned, expected) => {
    expect(cellStyle({ pinned, offset: 48, isExact: false, isPinEdge: false, size: 0 })).toEqual(
      expected,
    )
  })

  it('is empty without a layout', () => {
    expect(cellStyle(undefined)).toEqual({})
  })
})

describe('cellClasses', () => {
  it('names the pinned side, the edge and the exact width', () => {
    expect(
      cellClasses(
        { pinned: 'start', offset: 0, isPinEdge: true, isExact: true, size: 0 },
        'gb-table',
      ),
    ).toEqual([
      'gb-table--pinned',
      'gb-table--pinned-start',
      'gb-table--pin-edge-start',
      'gb-table--exact',
    ])
    expect(cellClasses({ isExact: false, isPinEdge: false, size: 0 }, 'gb-table')).toEqual([])
  })
})
