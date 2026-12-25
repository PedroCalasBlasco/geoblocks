import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { Component } from 'vue'
import type { TableColumn } from '@/table/types/table'
import GBTableHeadGeneric from './GBTableHead.vue'

// `mount` no infiere el genérico `Row` (las plantillas sí), como en GBTable.spec.
const GBTableHead = GBTableHeadGeneric as unknown as Component

const columns: TableColumn[] = [
  { id: 'name', label: 'Estación', sortable: true },
  { id: 'flow', label: 'Caudal' },
]

function mountHead(props: Record<string, unknown> = {}) {
  const table = document.createElement('table')
  document.body.append(table)
  return mount(GBTableHead, {
    props: {
      columns,
      sort: null,
      selectionMode: 'none',
      allState: 'none',
      hasRows: true,
      ...props,
    },
    attachTo: table,
  })
}

describe('GBTableHead', () => {
  it('renders a header cell per column', () => {
    const wrapper = mountHead()
    expect(wrapper.findAll('th').map((cell) => cell.text())).toEqual(['Estación', 'Caudal'])
    expect(wrapper.find('input').exists()).toBe(false)
  })

  it('forwards the sort of a header cell', async () => {
    const wrapper = mountHead()
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('sort')).toEqual([['name']])
  })

  it.each([
    ['none', false, false],
    ['some', false, true],
    ['all', true, false],
  ] as const)('shows the select-all checkbox as %s', (allState, checked, indeterminate) => {
    const input = mountHead({ selectionMode: 'multiple', allState }).find('input')
    const element = input.element as HTMLInputElement
    expect(element.checked).toBe(checked)
    expect(element.indeterminate).toBe(indeterminate)
  })

  it('emits toggle-all and disables the checkbox without rows', async () => {
    const wrapper = mountHead({ selectionMode: 'multiple' })
    await wrapper.find('input').setValue(true)
    expect(wrapper.emitted('toggle-all')).toHaveLength(1)
    const empty = mountHead({ selectionMode: 'multiple', hasRows: false })
    expect(empty.find('input').attributes('disabled')).toBeDefined()
  })

  it('sets aria-rowindex only when given', () => {
    expect(mountHead().find('tr').attributes('aria-rowindex')).toBeUndefined()
    expect(mountHead({ rowIndex: 1 }).find('tr').attributes('aria-rowindex')).toBe('1')
  })
})
