import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h, type VNode } from 'vue'
import type { TableStatusProps } from '@/table/types/TableStatusProps'
import GBTableStatus from './GBTableStatus.vue'

function mountStatus(
  props: TableStatusProps,
  slots: { error?: (props: { message: string }) => VNode } = {},
) {
  const table = document.createElement('table')
  const body = document.createElement('tbody')
  table.append(body)
  document.body.append(table)
  return mount(GBTableStatus, { props, slots, attachTo: body })
}

describe('GBTableStatus', () => {
  it('spans the given columns', () => {
    expect(mountStatus({ status: 'empty', colspan: 4 }).find('td').attributes('colspan')).toBe('4')
  })

  it('renders a paragraph instead of a row as a block', () => {
    const wrapper = mount(GBTableStatus, { props: { status: 'empty', colspan: 4, block: true } })
    expect(wrapper.find('tr').exists()).toBe(false)
    const paragraph = wrapper.find('p.gb-table__status')
    expect(paragraph.text()).toBe('No hay datos')
    expect(paragraph.attributes('colspan')).toBeUndefined()
  })

  it.each([
    [{ status: 'empty', colspan: 1 }, 'No hay datos'],
    [{ status: 'empty', colspan: 1, emptyText: 'Sin estaciones' }, 'Sin estaciones'],
    [{ status: 'loading', colspan: 1 }, 'Cargando datos…'],
    [{ status: 'error', colspan: 1, error: '' }, 'No se han podido cargar los datos'],
    [{ status: 'error', colspan: 1, error: 'Sin conexión' }, 'Sin conexión'],
  ] as const)('shows %j as %j', (props, text) => {
    const cell = mountStatus(props).find('td')
    expect(cell.text()).toBe(text)
    expect(cell.classes()).toContain(`gb-table__status--${props.status}`)
  })

  it('renders the slot of the state, with the error message', () => {
    const wrapper = mountStatus(
      { status: 'error', colspan: 1, error: 'Sin conexión' },
      { error: (props: { message: string }) => h('i', props.message.toUpperCase()) },
    )
    expect(wrapper.find('i').text()).toBe('SIN CONEXIÓN')
  })
})
