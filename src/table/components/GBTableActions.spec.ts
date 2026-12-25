import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, type Component } from 'vue'
import { provideRowActions } from '@/table/composables/useRowActions'
import type { TableActionsCell } from '@/table/types/table'
import GBTableActionsGeneric from './GBTableActions.vue'

const GBTableActions = GBTableActionsGeneric as unknown as Component

interface Row {
  id: string
  locked: boolean
}

const row: Row = { id: 'a', locked: true }

const cell: TableActionsCell<Row> = {
  type: 'actions',
  actions: [
    { id: 'zoom', label: 'Centrar', icon: 'M0 0h24v24H0z' },
    { id: 'edit', label: 'Editar', disabled: (candidate) => candidate.locked },
    { id: 'delete', label: 'Borrar', hidden: (candidate) => candidate.locked },
  ],
}

function mountInTable(run = vi.fn()) {
  const wrapper = mount(
    defineComponent({
      setup() {
        provideRowActions({ run, theme: () => 'dark' })
        return () => h(GBTableActions, { row, cell, label: 'Acciones' })
      },
    }),
  )
  return { wrapper, run }
}

describe('GBTableActions', () => {
  it('renders the shown actions in order, as a named group', () => {
    const { wrapper } = mountInTable()
    const buttons = wrapper.findAll('button')
    expect(buttons.map((button) => button.attributes('aria-label') ?? button.text())).toEqual([
      'Centrar',
      'Editar',
    ])
    expect(buttons[1]!.attributes('disabled')).toBeDefined()
    expect(wrapper.find('[role="group"]').attributes('aria-label')).toBe('Acciones')
  })

  it('runs the action of the table with its id and the row', async () => {
    const { wrapper, run } = mountInTable()
    await wrapper.find('button').trigger('click')
    expect(run).toHaveBeenCalledWith('zoom', row)
  })

  it('follows the theme of the table', () => {
    const { wrapper } = mountInTable()
    expect(wrapper.find('button').classes()).toContain('gb-button--dark')
  })

  it('does nothing outside a table', async () => {
    const wrapper = mount(GBTableActions, { props: { row, cell, label: 'Acciones' } })
    await wrapper.find('button').trigger('click')
    expect(wrapper.findAll('button')).toHaveLength(2)
  })
})
