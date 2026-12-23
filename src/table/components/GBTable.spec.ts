import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Component } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import { useTableState } from '@/table/composables/useTableState'
import type { TableColumn, TableRowKey, TableSort } from '@/table/types/table'
import GBTableGeneric from './GBTable.vue'

// `mount` y `h` no infieren el genérico `Row` de un componente (las plantillas
// sí): en los tests se usa sin él, y el tipo de fila lo comprueba el playground.
const GBTable = GBTableGeneric as unknown as Component

interface Station {
  id: string
  name: string
  flow: number | null
}

const rows: Station[] = [
  { id: 'a', name: 'Talavera', flow: 48.2 },
  { id: 'b', name: 'Aranjuez', flow: 12.6 },
  { id: 'c', name: 'Toledo', flow: null },
]

const columns: TableColumn<Station>[] = [
  { id: 'name', label: 'Estación', field: 'name', sortable: true },
  { id: 'flow', label: 'Caudal', field: 'flow', format: { unit: 'm³/s' }, sortable: true },
]

function mountTable(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  return mount(GBTable, {
    props: { columns, rows, rowKey: 'id', caption: 'Estaciones', ...props },
    slots,
    attachTo: document.body,
  })
}

/** Tabla con `v-model:selection` de verdad (el padre devuelve lo que emite). */
function mountWithSelection(props: Record<string, unknown> = {}) {
  const selection = ref<TableRowKey[]>([])
  const wrapper = mount(
    defineComponent({
      setup: () => () =>
        h(GBTable, {
          columns,
          rows,
          rowKey: 'id',
          selection: selection.value,
          'onUpdate:selection': (value: TableRowKey[]) => (selection.value = value),
          ...props,
        }),
    }),
    { attachTo: document.body },
  )
  return { wrapper, selection }
}

function bodyRows(wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll('tbody tr')
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('GBTable', () => {
  describe('render', () => {
    it('is a native table with a hidden caption, headers and formatted cells', () => {
      const wrapper = mountTable()
      expect(wrapper.find('table').attributes('role')).toBeUndefined()
      expect(wrapper.find('caption').text()).toBe('Estaciones')
      expect(wrapper.findAll('th').map((th) => th.text())).toEqual(['Estación', 'Caudal'])
      expect(bodyRows(wrapper).map((row) => row.findAll('td').map((td) => td.text()))).toEqual([
        ['Talavera', '48,2 m³/s'],
        ['Aranjuez', '12,6 m³/s'],
        ['Toledo', '—'],
      ])
    })

    it('aligns numeric columns to the end', () => {
      const cells = bodyRows(mountTable())[0]!.findAll('td')
      expect(cells[0]!.classes()).toContain('gb-table__cell--start')
      expect(cells[1]!.classes()).toContain('gb-table__cell--end')
    })

    it('follows the active locale', async () => {
      const { provideLocale } = await import('@/core/composables/useLocale')
      const wrapper = mount(
        defineComponent({
          setup() {
            provideLocale('en')
            return () => h(GBTable, { columns, rows, rowKey: 'id' })
          },
        }),
      )
      expect(wrapper.findAll('tbody td')[1]!.text()).toBe('48.2 m³/s')
    })

    it('renders a cell slot with the row, the value and the formatted text', () => {
      const wrapper = mountTable(
        {},
        {
          'cell-flow': `<template #cell-flow="{ row, value, formatted }">
            <b>{{ row.id }}:{{ value }}:{{ formatted }}</b>
          </template>`,
        },
      )
      expect(wrapper.find('tbody b').text()).toBe('a:48.2:48,2 m³/s')
    })

    it('applies the density and the maximum height', () => {
      const wrapper = mountTable({ density: 'compact', maxHeight: '320px' })
      expect(wrapper.classes()).toContain('gb-table--compact')
      expect(wrapper.attributes('style')).toContain('max-height: 320px')
    })
  })

  describe('sort', () => {
    it('marks sortable headers with aria-sort and the current direction', () => {
      const wrapper = mountTable({ sort: { column: 'flow', direction: 'desc' } })
      const headers = wrapper.findAll('th')
      expect(headers[0]!.attributes('aria-sort')).toBe('none')
      expect(headers[1]!.attributes('aria-sort')).toBe('descending')
    })

    it('leaves headers that do not sort without a button', () => {
      const wrapper = mountTable({ columns: [{ id: 'name', label: 'Estación', field: 'name' }] })
      expect(wrapper.find('th button').exists()).toBe(false)
      expect(wrapper.find('th').attributes('aria-sort')).toBeUndefined()
    })

    it('emits update:sort with the next sort when a header is clicked', async () => {
      const wrapper = mountTable({ sort: { column: 'name', direction: 'asc' } })
      const buttons = wrapper.findAll('th button')
      await buttons[0]!.trigger('click')
      await buttons[1]!.trigger('click')
      expect(wrapper.emitted('update:sort')).toEqual([
        [{ column: 'name', direction: 'desc' }],
        [{ column: 'flow', direction: 'asc' }],
      ])
    })

    it('announces the new sort', async () => {
      const wrapper = mountTable()
      const live = () => wrapper.find('[aria-live]').text()
      await wrapper.setProps({ sort: { column: 'flow', direction: 'asc' } })
      expect(live()).toBe('Ordenado por Caudal, ascendente')
      await wrapper.setProps({ sort: null })
      expect(live()).toBe('Sin ordenar')
    })

    it('sorts in the client together with useTableState', async () => {
      const wrapper = mount(
        defineComponent({
          setup() {
            const state = useTableState(rows, { columns })
            return () =>
              h(GBTable, {
                columns,
                rows: state.rows.value,
                rowKey: 'id',
                sort: state.sort.value,
                'onUpdate:sort': (sort: TableSort | null) => (state.sort.value = sort),
              })
          },
        }),
      )
      const names = () => wrapper.findAll('tbody tr').map((row) => row.find('td').text())
      await wrapper.findAll('th button')[1]!.trigger('click')
      expect(names()).toEqual(['Aranjuez', 'Talavera', 'Toledo'])
      await wrapper.findAll('th button')[1]!.trigger('click')
      expect(names()).toEqual(['Talavera', 'Aranjuez', 'Toledo'])
    })
  })

  describe('selection', () => {
    it('adds a checkbox per row and one for all in multiple mode', async () => {
      const { wrapper, selection } = mountWithSelection({ selectionMode: 'multiple' })
      const table = wrapper.find('table')
      expect(table.attributes('role')).toBe('grid')
      expect(table.attributes('aria-multiselectable')).toBe('true')

      await wrapper.findAll('tbody input[type="checkbox"]')[1]!.setValue(true)
      expect(selection.value).toEqual(['b'])
      expect(bodyRows(wrapper)[1]!.attributes('aria-selected')).toBe('true')
      expect(bodyRows(wrapper)[0]!.attributes('aria-selected')).toBe('false')
      const all = wrapper.find('thead input[type="checkbox"]').element as HTMLInputElement
      expect(all.indeterminate).toBe(true)

      await wrapper.find('thead input[type="checkbox"]').setValue(true)
      expect(selection.value).toEqual(['b', 'a', 'c'])
      await wrapper.find('thead input[type="checkbox"]').setValue(false)
      expect(selection.value).toEqual([])
    })

    it('names each checkbox after its row', () => {
      const { wrapper } = mountWithSelection({ selectionMode: 'multiple' })
      expect(wrapper.find('thead label').text()).toBe('Seleccionar todas las filas')
      expect(wrapper.find('tbody label').text()).toBe('Seleccionar Talavera')
    })

    it('selects a single row by clicking it', async () => {
      const { wrapper, selection } = mountWithSelection({ selectionMode: 'single' })
      expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false)
      await bodyRows(wrapper)[2]!.trigger('click')
      expect(selection.value).toEqual(['c'])
      await bodyRows(wrapper)[0]!.trigger('click')
      expect(selection.value).toEqual(['a'])
    })

    it('does not select rows without a selection mode', async () => {
      const { wrapper, selection } = mountWithSelection()
      await bodyRows(wrapper)[0]!.trigger('click')
      expect(selection.value).toEqual([])
      expect(bodyRows(wrapper)[0]!.attributes('aria-selected')).toBeUndefined()
    })
  })

  describe('rows', () => {
    it('emits row-clicked only with clickableRows', async () => {
      const plain = mountTable()
      await bodyRows(plain)[0]!.trigger('click')
      expect(plain.emitted('row-clicked')).toBeUndefined()

      const clickable = mountTable({ clickableRows: true })
      await bodyRows(clickable)[1]!.trigger('click')
      expect(clickable.emitted('row-clicked')).toEqual([[rows[1]]])
    })

    it('does not click the row when its checkbox is clicked', async () => {
      const wrapper = mountTable({ clickableRows: true, selectionMode: 'multiple' })
      await wrapper.find('tbody td.gb-table__select').trigger('click')
      expect(wrapper.emitted('row-clicked')).toBeUndefined()
    })

    it('emits row-hovered on enter and null on leaving the table', async () => {
      const wrapper = mountTable()
      await bodyRows(wrapper)[2]!.trigger('mouseenter')
      await wrapper.find('tbody').trigger('mouseleave')
      expect(wrapper.emitted('row-hovered')).toEqual([[rows[2]], [null]])
    })
  })

  describe('keyboard', () => {
    it('leaves a single tab stop in a grid and moves it with the arrows', async () => {
      const wrapper = mountTable({ clickableRows: true })
      const tabStops = () => wrapper.findAll('[tabindex="0"]')
      expect(tabStops()).toHaveLength(1)
      expect(tabStops()[0]!.text()).toBe('Estación')

      const table = wrapper.find('table')
      await table.trigger('keydown', { key: 'ArrowDown' })
      expect(document.activeElement?.textContent).toBe('Talavera')
      await table.trigger('keydown', { key: 'ArrowRight' })
      expect(document.activeElement?.textContent).toBe('48,2 m³/s')
      await table.trigger('keydown', { key: 'End', ctrlKey: true })
      expect(document.activeElement?.textContent).toBe('—')
      await table.trigger('keydown', { key: 'Home' })
      expect(document.activeElement?.textContent).toBe('Toledo')
      await table.trigger('keydown', { key: 'PageUp' })
      expect(document.activeElement?.tagName).toBe('BUTTON')
      expect(tabStops()).toHaveLength(1)
    })

    it('clicks the row with Enter and selects it with Space', async () => {
      const wrapper = mountTable({ clickableRows: true, selectionMode: 'single' })
      const table = wrapper.find('table')
      await table.trigger('keydown', { key: 'ArrowDown' })
      await wrapper.find('tbody td').trigger('keydown', { key: 'Enter' })
      expect(wrapper.emitted('row-clicked')).toEqual([[rows[0]]])
      await wrapper.find('tbody td').trigger('keydown', { key: ' ' })
      expect(wrapper.emitted('update:selection')).toEqual([[['a']]])
    })

    it('leaves the tab order alone in a plain table', () => {
      const wrapper = mountTable()
      expect(wrapper.find('[tabindex]').exists()).toBe(false)
    })
  })

  describe('states', () => {
    it('shows the empty text, or a slot', () => {
      expect(mountTable({ rows: [] }).find('.gb-table__status').text()).toBe('No hay datos')
      expect(mountTable({ rows: [], emptyText: 'Sin estaciones' }).text()).toContain(
        'Sin estaciones',
      )
      const slotted = mountTable({ rows: [] }, { empty: '<i>Nada</i>' })
      expect(slotted.find('.gb-table__status i').text()).toBe('Nada')
    })

    it('spans every column, checkboxes included', () => {
      const wrapper = mountTable({ rows: [], selectionMode: 'multiple' })
      expect(wrapper.find('.gb-table__status').attributes('colspan')).toBe('3')
    })

    it('shows loading without rows and keeps the rows while loading more', () => {
      const empty = mountTable({ rows: [], loading: true })
      expect(empty.find('.gb-table__status').text()).toBe('Cargando datos…')
      expect(empty.find('table').attributes('aria-busy')).toBe('true')

      const withRows = mountTable({ loading: true })
      expect(withRows.find('.gb-table__status').exists()).toBe(false)
      expect(bodyRows(withRows)).toHaveLength(3)
    })

    it('replaces the rows with the error, with a generic text if it is empty', () => {
      expect(mountTable({ error: 'Servidor caído' }).find('tbody').text()).toBe('Servidor caído')
      expect(mountTable({ error: '' }).find('tbody').text()).toBe(
        'No se han podido cargar los datos',
      )
      const slotted = mountTable(
        { error: 'Servidor caído' },
        { error: `<template #error="{ message }"><b>{{ message }}!</b></template>` },
      )
      expect(slotted.find('tbody b').text()).toBe('Servidor caído!')
    })
  })

  describe('theme', () => {
    it('is dark by default, inherits provideTheme and the prop wins', () => {
      expect(mountTable().classes()).toContain('gb-table--dark')
      const inherited = mount(
        defineComponent({
          setup() {
            provideTheme('light')
            return () => h(GBTable, { columns, rows, rowKey: 'id' })
          },
        }),
      )
      expect(inherited.find('.gb-table').classes()).toContain('gb-table--light')
      expect(mountTable({ theme: 'light' }).classes()).toContain('gb-table--light')
    })
  })
})
