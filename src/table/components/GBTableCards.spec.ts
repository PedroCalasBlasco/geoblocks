import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h, type Component } from 'vue'
import GBSelect from '@/forms/components/GBSelect.vue'
import type { SelectOption } from '@/forms/types/common'
import type { TableColumn, TableRowKey } from '@/table/types/table'
import GBTableCardsGeneric from './GBTableCards.vue'

// `mount` no infiere el genérico `Row` (las plantillas sí), como en GBTable.spec.
const GBTableCards = GBTableCardsGeneric as unknown as Component

interface Station {
  id: number
  name: string
  flow: number
  river: string
}

const rows: Station[] = [
  { id: 1, name: 'Talavera', flow: 48.2, river: 'Tajo' },
  { id: 2, name: 'Alcalá', flow: 3.5, river: 'Henares' },
]

const columns: TableColumn<Station>[] = [
  { id: 'name', label: 'Estación', field: 'name', sortable: true },
  { id: 'river', label: 'Río', field: 'river' },
  { id: 'flow', label: 'Caudal', field: 'flow', format: { unit: 'm³/s' }, priority: 1 },
]

function mountCards(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  return mount(GBTableCards, {
    props: {
      rows,
      columns,
      rowKey: (row: Station) => row.id,
      selectedKeys: new Set<TableRowKey>(),
      selectionMode: 'none',
      allState: 'none',
      clickable: false,
      sort: null,
      theme: 'light',
      ...props,
    },
    slots,
    attachTo: document.body,
  })
}

/** El número y la unidad van separados por un espacio de no separación. */
function normalize(text: string): string {
  return text.replace(/\s/g, ' ')
}

describe('GBTableCards', () => {
  describe('content', () => {
    it('renders one list item per row, named by the caption', () => {
      const wrapper = mountCards({ label: 'Estaciones' })
      expect(wrapper.find('.gb-table-cards__list').attributes('aria-label')).toBe('Estaciones')
      expect(wrapper.findAll('.gb-table-cards__card')).toHaveLength(2)
    })

    it('uses the first column as the title and the rest as fields by priority', () => {
      const card = mountCards().find('.gb-table-cards__card')
      expect(card.find('.gb-table-cards__title').text()).toBe('Talavera')
      expect(card.findAll('dt').map((term) => term.text())).toEqual(['Caudal', 'Río'])
      expect(card.findAll('dd').map((value) => normalize(value.text()))).toEqual([
        '48,2 m³/s',
        'Tajo',
      ])
    })

    it('renders the cell slots in the title and the fields', () => {
      const wrapper = mountCards(
        {},
        {
          'cell-name': ({ formatted }: { formatted: string }) => h('em', formatted),
          'cell-flow': ({ value }: { value: number }) => h('b', `${value * 2}`),
        },
      )
      const card = wrapper.find('.gb-table-cards__card')
      expect(card.find('.gb-table-cards__title em').text()).toBe('Talavera')
      expect(card.find('dd b').text()).toBe('96.4')
    })
  })

  describe('clicking', () => {
    it('renders a plain title and ignores clicks when not clickable', async () => {
      const wrapper = mountCards()
      expect(wrapper.find('button.gb-table-cards__title').exists()).toBe(false)
      await wrapper.find('.gb-table-cards__card').trigger('click')
      expect(wrapper.emitted('click')).toBeUndefined()
    })

    it('emits click once from the title button or anywhere on the card', async () => {
      const wrapper = mountCards({ clickable: true })
      await wrapper.find('button.gb-table-cards__title').trigger('click')
      await wrapper.findAll('.gb-table-cards__card')[1]!.trigger('click')
      expect(wrapper.emitted('click')).toEqual([[rows[0]], [rows[1]]])
    })

    it('marks the pressed card in single selection', () => {
      const wrapper = mountCards({
        clickable: true,
        selectionMode: 'single',
        selectedKeys: new Set([2]),
      })
      const buttons = wrapper.findAll('button.gb-table-cards__title')
      expect(buttons.map((button) => button.attributes('aria-pressed'))).toEqual(['false', 'true'])
      expect(wrapper.findAll('.gb-table-cards__card')[1]!.classes()).toContain(
        'gb-table-cards__card--selected',
      )
    })

    it('emits hover on enter and null on leaving the list', async () => {
      const wrapper = mountCards()
      await wrapper.find('.gb-table-cards__card').trigger('mouseenter')
      await wrapper.find('.gb-table-cards__list').trigger('mouseleave')
      expect(wrapper.emitted('hover')).toEqual([[rows[0]], [null]])
    })
  })

  describe('multiple selection', () => {
    it('adds a checkbox per card named after its title', () => {
      const wrapper = mountCards({ selectionMode: 'multiple', selectedKeys: new Set([1]) })
      const card = wrapper.find('.gb-table-cards__card')
      expect(card.text()).toContain('Seleccionar Talavera')
      expect(card.find<HTMLInputElement>('input[type="checkbox"]').element.checked).toBe(true)
    })

    it('emits toggle without clicking the card', async () => {
      const wrapper = mountCards({ selectionMode: 'multiple', clickable: true })
      await wrapper.find('.gb-table-cards__card input[type="checkbox"]').setValue(true)
      expect(wrapper.emitted('toggle')).toEqual([[rows[0]]])
      expect(wrapper.emitted('click')).toBeUndefined()
    })

    it('offers select all above the cards', async () => {
      const wrapper = mountCards({ selectionMode: 'multiple', allState: 'some' })
      const all = wrapper.find('.gb-table-cards__bar input[type="checkbox"]')
      expect(wrapper.find('.gb-table-cards__bar').text()).toContain('Seleccionar todas las filas')
      expect((all.element as HTMLInputElement).indeterminate).toBe(true)
      await all.setValue(true)
      expect(wrapper.emitted('toggle-all')).toHaveLength(1)
    })
  })

  describe('sorting', () => {
    it('has no bar without sortable columns or checkboxes', () => {
      const plain = columns.map((column) => ({ ...column, sortable: false }))
      expect(mountCards({ columns: plain }).find('.gb-table-cards__bar').exists()).toBe(false)
    })

    it('offers unsorted and each sortable column in both directions', () => {
      const select = mountCards({ sort: { column: 'name', direction: 'desc' } }).findComponent(
        GBSelect,
      )
      const options = select.props('options') as SelectOption[]
      expect(options.map((option) => option.label)).toEqual([
        'Sin ordenar',
        'Estación, ascendente',
        'Estación, descendente',
      ])
      expect(select.props('modelValue')).toBe('name:desc')
    })

    it('emits the chosen sort', async () => {
      const wrapper = mountCards()
      const select = wrapper.findComponent(GBSelect)
      select.vm.$emit('update:modelValue', 'name:asc')
      select.vm.$emit('update:modelValue', '')
      expect(wrapper.emitted('sort')).toEqual([[{ column: 'name', direction: 'asc' }], [null]])
    })
  })
})
