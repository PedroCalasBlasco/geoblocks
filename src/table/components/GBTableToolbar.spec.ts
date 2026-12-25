import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, type Component } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import type { TableColumn, TableFilterOption, TableFilters } from '@/table/types/table'
import GBTableToolbarGeneric from './GBTableToolbar.vue'

// `mount` y `h` no infieren el genérico `Row` (las plantillas sí), como en GBTable.spec.
const GBTableToolbar = GBTableToolbarGeneric as unknown as Component

interface Station {
  name: string
  basin: string
  state: string
}

const columns: TableColumn<Station>[] = [
  { id: 'name', label: 'Estación', field: 'name' },
  { id: 'basin', label: 'Cuenca', field: 'basin', filter: 'select' },
  { id: 'state', label: 'Estado', field: 'state', filter: 'select' },
]

const filterOptions: Record<string, TableFilterOption[]> = {
  basin: [
    { value: 'Ebro', label: 'Ebro', count: 2 },
    { value: 'Tajo', label: 'Tajo', count: 1 },
  ],
  state: [{ value: 'alerta', label: 'Alerta', count: 1 }],
}

/** Barra con los v-model de verdad: el padre devuelve lo que emite. */
function mountToolbar(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  const wrapper = mount(GBTableToolbar, {
    props: {
      columns,
      filterOptions,
      ...props,
      'onUpdate:search': (search: string) => wrapper.setProps({ search }),
      'onUpdate:filters': (filters: TableFilters) => wrapper.setProps({ filters }),
      'onUpdate:hiddenColumns': (hiddenColumns: string[]) => wrapper.setProps({ hiddenColumns }),
    },
    slots,
    attachTo: document.body,
  })
  return wrapper
}

type Wrapper = ReturnType<typeof mountToolbar>

function comboboxes(wrapper: Wrapper) {
  return wrapper.findAll('.gb-table-toolbar__filter [role="combobox"]')
}

function buttonByText(wrapper: Wrapper, text: string) {
  return wrapper.findAll('button').find((button) => button.text() === text)
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('GBTableToolbar', () => {
  describe('render', () => {
    it('is a labelled group with a search field named by a hidden label', () => {
      const wrapper = mountToolbar()
      expect(wrapper.attributes()).toMatchObject({
        role: 'group',
        'aria-label': 'Herramientas de la tabla',
      })
      const input = wrapper.find('input[type="search"]')
      const label = wrapper.find(`label[for="${input.attributes('id')}"]`)
      expect(label.text()).toBe('Buscar en la tabla')
      expect(label.classes()).toContain('gb-form-field__label--hidden')
    })

    it('shows one filter per select column, named after it', () => {
      const wrapper = mountToolbar()
      const filters = comboboxes(wrapper)
      expect(filters).toHaveLength(2)
      const labelId = filters[0]!.attributes('aria-labelledby')
      expect(wrapper.find(`#${labelId}`).text()).toBe('Filtrar por Cuenca')
    })

    it('skips filters of hidden columns and filters without options', () => {
      expect(comboboxes(mountToolbar({ hiddenColumns: ['basin'] }))).toHaveLength(1)
      expect(
        comboboxes(mountToolbar({ filterOptions: { basin: filterOptions.basin } })),
      ).toHaveLength(1)
    })

    it('announces the row count only when total is given', () => {
      expect(mountToolbar().find('[role="status"]').exists()).toBe(false)
      expect(mountToolbar({ total: 1 }).find('[role="status"]').text()).toBe('1 fila')
      expect(mountToolbar({ total: 12500 }).find('[role="status"]').text()).toBe('12.500 filas')
    })

    it('hides the search, the column menu and the export button when asked', () => {
      const wrapper = mountToolbar({ searchable: false, columnToggle: false })
      expect(wrapper.find('input[type="search"]').exists()).toBe(false)
      expect(wrapper.find('[aria-haspopup="menu"]').exists()).toBe(false)
      expect(buttonByText(wrapper, 'Exportar CSV')).toBeUndefined()
    })

    it('renders the actions slot', () => {
      const wrapper = mountToolbar({}, { actions: '<button>Otra</button>' })
      expect(buttonByText(wrapper, 'Otra')).toBeDefined()
    })
  })

  describe('search', () => {
    it('emits update:search while typing', async () => {
      const wrapper = mountToolbar()
      await wrapper.find('input[type="search"]').setValue('ebro')
      expect(wrapper.emitted('update:search')).toEqual([['ebro']])
    })
  })

  describe('filters', () => {
    it('emits the chosen values for the column', async () => {
      const wrapper = mountToolbar()
      await comboboxes(wrapper)[0]!.trigger('click')
      const ebro = wrapper
        .findAll('[role="option"]')
        .find((option) => option.text().startsWith('Ebro'))
      await ebro?.trigger('click')
      expect(wrapper.emitted('update:filters')).toEqual([[{ basin: ['Ebro'] }]])
    })

    it('shows the row count of each option', async () => {
      const wrapper = mountToolbar()
      await comboboxes(wrapper)[0]!.trigger('click')
      expect(wrapper.find('[role="option"]').text()).toContain('2 filas')
    })

    it('drops a column from the filters when its last value is removed', async () => {
      const wrapper = mountToolbar({ filters: { basin: ['Ebro'], state: ['alerta'] } })
      await comboboxes(wrapper)[0]!.trigger('click')
      const ebro = wrapper
        .findAll('[role="option"]')
        .find((option) => option.text().startsWith('Ebro'))
      await ebro?.trigger('click')
      expect(wrapper.emitted('update:filters')).toEqual([[{ state: ['alerta'] }]])
    })

    it('keeps showing a chosen value that is no longer an option', async () => {
      const wrapper = mountToolbar({ filters: { basin: ['Duero'] } })
      await comboboxes(wrapper)[0]!.trigger('click')
      const labels = wrapper.findAll('[role="option"]').map((option) => option.text())
      expect(labels).toContain('Duero')
    })
  })

  describe('clear filters', () => {
    it('appears only with a search or a filter', () => {
      expect(buttonByText(mountToolbar(), 'Quitar filtros')).toBeUndefined()
      expect(buttonByText(mountToolbar({ search: 'x' }), 'Quitar filtros')).toBeDefined()
      expect(
        buttonByText(mountToolbar({ filters: { basin: ['Ebro'] } }), 'Quitar filtros'),
      ).toBeDefined()
    })

    it('empties the search and the filters', async () => {
      const wrapper = mountToolbar({ search: 'x', filters: { basin: ['Ebro'] } })
      await buttonByText(wrapper, 'Quitar filtros')?.trigger('click')
      expect(wrapper.emitted('update:search')).toEqual([['']])
      expect(wrapper.emitted('update:filters')).toEqual([[{}]])
      expect(buttonByText(wrapper, 'Quitar filtros')).toBeUndefined()
    })
  })

  describe('columns menu', () => {
    it('lists every column as a checkbox, checked when visible', async () => {
      const wrapper = mountToolbar({ hiddenColumns: ['state'] })
      const trigger = wrapper.find('[aria-haspopup="menu"]')
      expect(trigger.attributes('aria-label')).toBe('Columnas')
      expect(trigger.text()).toBe('1')
      const items = wrapper.findAll('[role="menuitemcheckbox"]')
      expect(items.map((item) => item.attributes('aria-checked'))).toEqual([
        'true',
        'true',
        'false',
      ])
    })

    it('emits update:hiddenColumns when toggling a column', async () => {
      const wrapper = mountToolbar()
      await wrapper.findAll('[role="menuitemcheckbox"]')[1]!.trigger('click')
      expect(wrapper.emitted('update:hiddenColumns')).toEqual([[['basin']]])
      await wrapper.findAll('[role="menuitemcheckbox"]')[1]!.trigger('click')
      expect(wrapper.emitted('update:hiddenColumns')?.at(-1)).toEqual([[]])
    })

    it('does not let the last visible column be hidden', () => {
      const wrapper = mountToolbar({ hiddenColumns: ['basin', 'state'] })
      const items = wrapper.findAll('[role="menuitemcheckbox"]')
      expect(items[0]!.attributes('aria-disabled')).toBe('true')
      expect(items[1]!.attributes('aria-disabled')).toBeUndefined()
    })

    it('is not shown for a single column', () => {
      const wrapper = mountToolbar({ columns: columns.slice(0, 1) })
      expect(wrapper.find('[aria-haspopup="menu"]').exists()).toBe(false)
    })
  })

  describe('export', () => {
    it('emits export', async () => {
      const wrapper = mountToolbar({ exportable: true })
      await buttonByText(wrapper, 'Exportar CSV')?.trigger('click')
      expect(wrapper.emitted('export')).toHaveLength(1)
    })
  })

  describe('disabled', () => {
    it('disables the controls', () => {
      const wrapper = mountToolbar({ disabled: true, exportable: true, search: 'x' })
      expect(wrapper.find('input[type="search"]').attributes('disabled')).toBeDefined()
      expect(buttonByText(wrapper, 'Exportar CSV')?.attributes('disabled')).toBeDefined()
      expect(buttonByText(wrapper, 'Quitar filtros')?.attributes('disabled')).toBeDefined()
    })
  })

  describe('theme', () => {
    it('applies the theme prop and passes it to the controls', () => {
      const wrapper = mountToolbar({ theme: 'light' })
      expect(wrapper.classes()).toContain('gb-table-toolbar--light')
    })

    it('inherits the theme from provideTheme', () => {
      const Parent = defineComponent({
        setup() {
          provideTheme('light')
          return () => h(GBTableToolbar, { columns })
        },
      })
      expect(mount(Parent).find('.gb-table-toolbar').classes()).toContain('gb-table-toolbar--light')
    })
  })
})
