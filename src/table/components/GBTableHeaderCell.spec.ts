import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { TableColumn, TableSort } from '@/table/types/table'
import GBTableHeaderCell from './GBTableHeaderCell.vue'

const sortable: TableColumn = { id: 'flow', label: 'Caudal', sortable: true, width: 120 }

function mountCell(column: TableColumn, sort: TableSort | null = null) {
  // La celda necesita una fila de tabla para que el DOM sea válido.
  const table = document.createElement('table')
  const row = table.createTHead().insertRow()
  return mount(GBTableHeaderCell, { props: { column, sort }, attachTo: row })
}

describe('GBTableHeaderCell', () => {
  it('shows the label and the width of the column', () => {
    const wrapper = mountCell(sortable)
    expect(wrapper.text()).toBe('Caudal')
    expect(wrapper.attributes('scope')).toBe('col')
    expect(wrapper.attributes('style')).toContain('width: 120px')
  })

  it.each([
    [null, 'none', undefined],
    [{ column: 'flow', direction: 'asc' }, 'ascending', 'asc'],
    [{ column: 'flow', direction: 'desc' }, 'descending', 'desc'],
    [{ column: 'other', direction: 'asc' }, 'none', undefined],
  ] as const)('with sort %o is %s', (sort, ariaSort, arrow) => {
    const wrapper = mountCell(sortable, sort)
    expect(wrapper.attributes('aria-sort')).toBe(ariaSort)
    const classes = wrapper.find('.gb-table-header-cell__arrow').classes()
    expect(classes.some((name) => name.endsWith('--asc') || name.endsWith('--desc'))).toBe(
      arrow !== undefined,
    )
  })

  it('emits sort with its column id when the button is clicked', async () => {
    const wrapper = mountCell(sortable)
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('sort')).toEqual([['flow']])
  })

  it('has no button nor aria-sort when it does not sort', () => {
    const wrapper = mountCell({ id: 'name', label: 'Nombre', format: 'number' })
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.attributes('aria-sort')).toBeUndefined()
    expect(wrapper.classes()).toContain('gb-table-header-cell--end')
  })
})
