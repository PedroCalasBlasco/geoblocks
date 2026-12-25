import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h, type Component } from 'vue'
import type { TableColumn } from '@/table/types/table'
import GBTableRowGeneric from './GBTableRow.vue'

// `mount` no infiere el genérico `Row` (las plantillas sí), como en GBTable.spec.
const GBTableRow = GBTableRowGeneric as unknown as Component

interface Station {
  name: string
  flow: number
}

const columns: TableColumn<Station>[] = [
  { id: 'name', label: 'Estación', field: 'name' },
  { id: 'flow', label: 'Caudal', field: 'flow', format: { unit: 'm³/s' } },
]

function mountRow(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  const table = document.createElement('table')
  const body = document.createElement('tbody')
  table.append(body)
  document.body.append(table)
  return mount(GBTableRow, {
    props: {
      row: { name: 'Talavera', flow: 48.2 },
      columns,
      selectionMode: 'none',
      selected: false,
      clickable: false,
      ...props,
    },
    slots,
    attachTo: body,
  })
}

/** El número y la unidad van separados por un espacio de no separación. */
function normalize(text: string): string {
  return text.replace(/\s/g, ' ')
}

describe('GBTableRow', () => {
  it('renders the formatted cells aligned by their format', () => {
    const cells = mountRow().findAll('td')
    expect(cells.map((cell) => normalize(cell.text()))).toEqual(['Talavera', '48,2 m³/s'])
    expect(cells[1]!.classes()).toContain('gb-table__cell--end')
  })

  it('marks the selection with aria-selected only when the table selects', () => {
    expect(mountRow().attributes('aria-selected')).toBeUndefined()
    const selected = mountRow({ selectionMode: 'single', selected: true })
    expect(selected.attributes('aria-selected')).toBe('true')
    expect(selected.classes()).toContain('gb-table__row--selected')
  })

  it('adds a checkbox named after the first column in multiple mode', async () => {
    const wrapper = mountRow({ selectionMode: 'multiple' })
    const checkbox = wrapper.find('input[type="checkbox"]')
    expect(wrapper.find('.gb-table__select').text()).toBe('Seleccionar Talavera')
    await checkbox.setValue(true)
    expect(wrapper.emitted('toggle')).toHaveLength(1)
    expect(wrapper.emitted('click')).toBeUndefined()
  })

  it('emits click and hover', async () => {
    const wrapper = mountRow({ clickable: true })
    expect(wrapper.classes()).toContain('gb-table__row--clickable')
    await wrapper.trigger('click')
    await wrapper.trigger('mouseenter')
    expect(wrapper.emitted('click')).toHaveLength(1)
    expect(wrapper.emitted('hover')).toHaveLength(1)
  })

  it('sets aria-rowindex only when given', () => {
    expect(mountRow().attributes('aria-rowindex')).toBeUndefined()
    expect(mountRow({ rowIndex: 7 }).attributes('aria-rowindex')).toBe('7')
  })

  it('renders a cell slot with the cell data', () => {
    const wrapper = mountRow(
      {},
      { 'cell-flow': (props: { formatted: string }) => h('b', props.formatted) },
    )
    expect(normalize(wrapper.find('b').text())).toBe('48,2 m³/s')
  })
})
