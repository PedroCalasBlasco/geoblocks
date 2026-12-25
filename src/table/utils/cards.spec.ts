import { describe, expect, it } from 'vitest'
import type { TableColumn, TableSort } from '@/table/types/table'
import { UNSORTED_KEY, cardLayout, sortFromKey, sortKey } from './cards'

interface Row {
  name: string
}

function column(id: string, priority?: number): TableColumn<Row> {
  return { id, label: id, field: 'name', priority }
}

function ids(columns: TableColumn<Row>[]): string[] {
  return columns.map((candidate) => candidate.id)
}

describe('cardLayout', () => {
  it('uses the first column as the title', () => {
    const layout = cardLayout([column('name'), column('flow'), column('date')])
    expect(layout.title?.id).toBe('name')
    expect(ids(layout.fields)).toEqual(['flow', 'date'])
  })

  it('orders the fields by priority, lowest first', () => {
    const layout = cardLayout([column('name'), column('a', 3), column('b', 1), column('c', 2)])
    expect(ids(layout.fields)).toEqual(['b', 'c', 'a'])
  })

  it('puts the fields without priority last, in their order', () => {
    const layout = cardLayout([column('name'), column('a'), column('b', 5), column('c')])
    expect(ids(layout.fields)).toEqual(['b', 'a', 'c'])
  })

  it('keeps the order of fields with the same priority', () => {
    const layout = cardLayout([column('name'), column('a', 1), column('b', 1)])
    expect(ids(layout.fields)).toEqual(['a', 'b'])
  })

  it('ignores the priority of the first column', () => {
    const layout = cardLayout([column('name', 9), column('a', 1)])
    expect(layout.title?.id).toBe('name')
  })

  it('has no title without columns', () => {
    expect(cardLayout([])).toEqual({ title: undefined, fields: [], actions: [] })
  })

  it('puts the actions columns apart, never as title or field', () => {
    const actions: TableColumn<Row> = {
      id: 'actions',
      label: 'Actions',
      cell: { type: 'actions', actions: [{ id: 'zoom', label: 'Zoom' }] },
    }
    const layout = cardLayout([actions, column('name'), column('flow')])
    expect(layout.title?.id).toBe('name')
    expect(ids(layout.fields)).toEqual(['flow'])
    expect(ids(layout.actions)).toEqual(['actions'])
  })
})

describe('sortKey and sortFromKey', () => {
  it.each<TableSort>([
    { column: 'flow', direction: 'asc' },
    { column: 'flow', direction: 'desc' },
    { column: 'a:b', direction: 'desc' },
  ])('round-trips $column $direction', (sort) => {
    expect(sortFromKey(sortKey(sort))).toEqual(sort)
  })

  it('uses the unsorted key without sort', () => {
    expect(sortKey(null)).toBe(UNSORTED_KEY)
    expect(sortFromKey(UNSORTED_KEY)).toBeNull()
  })

  it.each(['flow', 'flow:up', ':asc'])('rejects the invalid key %s', (key) => {
    expect(sortFromKey(key)).toBeNull()
  })
})
