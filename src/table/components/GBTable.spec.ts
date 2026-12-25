import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Component } from 'vue'
import { provideTheme } from '@/core/composables/useTheme'
import { resetWarnings } from '@/core/utils/warn'
import { defined } from '@/core/utils/defined'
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
  vi.restoreAllMocks()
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

  describe('pinned columns', () => {
    function pinnedClasses(wrapper: ReturnType<typeof mount>, selector: string) {
      return wrapper
        .findAll(selector)
        .map((cell) => cell.classes().some((c) => c.endsWith('--pinned')))
    }

    it('pins the first column by default, in the header and the rows', () => {
      const wrapper = mountTable()
      expect(pinnedClasses(wrapper, 'thead th')).toEqual([true, false])
      expect(pinnedClasses(wrapper, 'tbody tr:first-child td')).toEqual([true, false])
    })

    it('pins the declared columns, and the checkboxes before a start column', () => {
      const declared: TableColumn<Station>[] = [
        { ...defined(columns[0]), pinned: false },
        { ...defined(columns[1]), pinned: 'end' },
      ]
      const wrapper = mountTable({ columns: declared, selectionMode: 'multiple' })
      expect(pinnedClasses(wrapper, 'thead th')).toEqual([false, false, true])
      expect(wrapper.find('thead th:last-child').classes()).toContain(
        'gb-table-header-cell--pinned-end',
      )
    })

    it('offsets the pinned columns by the measured width of those before them', async () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        width: 48,
        height: 44,
      } as DOMRect)
      const twoPinned: TableColumn<Station>[] = [
        { ...defined(columns[0]), pinned: 'start' },
        { ...defined(columns[1]), pinned: 'start' },
      ]
      const wrapper = mountTable({ columns: twoPinned, selectionMode: 'multiple' })
      await flushPromises()
      const offsets = wrapper
        .findAll('tbody tr:first-child td')
        .map((cell) => (cell.element as HTMLElement).style.getPropertyValue('inset-inline-start'))
      expect(offsets).toEqual(['0px', '48px', '96px'])
    })

    it('marks the scroll so the edge of the pinned columns shows', async () => {
      const wrapper = mountTable()
      const root = wrapper.find('.gb-table')
      const element = root.element as HTMLElement
      Object.defineProperties(element, {
        scrollWidth: { value: 1000, configurable: true },
        clientWidth: { value: 400, configurable: true },
      })
      element.scrollLeft = 0
      await root.trigger('scroll')
      expect(root.classes()).not.toContain('gb-table--scrolled-start')
      expect(root.classes()).toContain('gb-table--more-end')
      element.scrollLeft = 600
      await root.trigger('scroll')
      expect(root.classes()).toContain('gb-table--scrolled-start')
      expect(root.classes()).not.toContain('gb-table--more-end')
    })
  })

  describe('resizing', () => {
    it('adds a resize handle to each header when resizable, unless a column opts out', () => {
      expect(mountTable().find('[role="separator"]').exists()).toBe(false)
      const optOut: TableColumn<Station>[] = [
        defined(columns[0]),
        { ...defined(columns[1]), resizable: false },
      ]
      const wrapper = mountTable({ resizable: true, columns: optOut })
      const handles = wrapper.findAll('[role="separator"]')
      expect(handles).toHaveLength(1)
      expect(handles[0]!.attributes('aria-label')).toBe('Ancho de Estación')
    })

    it('emits update:columnWidths with the other widths kept, and removes one on reset', async () => {
      const wrapper = mountTable({ resizable: true, columnWidths: { flow: 90 } })
      const handle = wrapper.find('[role="separator"]')
      await handle.trigger('keydown', { key: 'Home' })
      expect(wrapper.emitted('update:columnWidths')).toEqual([[{ flow: 90, name: 64 }]])
      await wrapper.findAll('[role="separator"]')[1]!.trigger('dblclick')
      expect(wrapper.emitted('update:columnWidths')?.at(-1)).toEqual([{}])
    })

    it('gives a resized column an exact width in the header and the rows', () => {
      const wrapper = mountTable({ columnWidths: { flow: 90 } })
      for (const cell of [
        wrapper.find('thead th:last-child'),
        wrapper.find('tbody td:last-child'),
      ]) {
        const style = (cell.element as HTMLElement).style
        expect([style.width, style.minWidth, style.maxWidth]).toEqual(['90px', '90px', '90px'])
      }
      expect(wrapper.find('tbody td:last-child').classes()).toContain('gb-table__cell--exact')
    })
  })

  describe('virtual', () => {
    /** 1000 estaciones; jsdom no mide, así que la fila tiene el alto estimado (44 px). */
    const many: Station[] = Array.from({ length: 1000 }, (_, index) => ({
      id: `s${index}`,
      name: `Estación ${index}`,
      flow: index,
    }))
    const ROW = 44

    /** Tabla virtual en un contenedor de 10 filas de alto. */
    function mountVirtual(props: Record<string, unknown> = {}, viewport = 10 * ROW) {
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(viewport)
      return mountTable({ rows: many, virtual: true, maxHeight: '450px', ...props })
    }

    function dataRows(wrapper: ReturnType<typeof mount>) {
      return wrapper.findAll('tbody tr.gb-table__row')
    }

    async function scrollTo(wrapper: ReturnType<typeof mount>, top: number) {
      const root = wrapper.find('.gb-table').element as HTMLElement
      root.scrollTop = top
      await wrapper.find('.gb-table').trigger('scroll')
    }

    it('paints only the visible rows plus a margin, with spacers for the rest', async () => {
      const wrapper = mountVirtual()
      // El alto visible se lee al montar: la ventana se ajusta en el render siguiente.
      await flushPromises()
      const rendered = dataRows(wrapper)
      expect(rendered).toHaveLength(18)
      const spacers = wrapper.findAll('.gb-table__spacer')
      expect(spacers).toHaveLength(1)
      expect(spacers[0]!.attributes('aria-hidden')).toBe('true')
      expect(spacers[0]!.find('td').attributes('style')).toContain(`height: ${(1000 - 18) * ROW}px`)
    })

    it('tells assistive technology the total rows and the position of each one', () => {
      const wrapper = mountVirtual()
      expect(wrapper.find('table').attributes('aria-rowcount')).toBe('1001')
      expect(wrapper.find('thead tr').attributes('aria-rowindex')).toBe('1')
      expect(dataRows(wrapper)[0]!.attributes('aria-rowindex')).toBe('2')
    })

    it('follows the scroll', async () => {
      const wrapper = mountVirtual()
      await scrollTo(wrapper, 500 * ROW)
      const rendered = dataRows(wrapper)
      expect(rendered[0]!.text()).toContain('Estación 492')
      expect(rendered[0]!.attributes('aria-rowindex')).toBe('494')
      expect(wrapper.findAll('.gb-table__spacer')).toHaveLength(2)
    })

    it('reveals the target row before focusing it from the keyboard', async () => {
      const wrapper = mountVirtual({ clickableRows: true })
      const table = wrapper.find('table')
      await table.trigger('keydown', { key: 'ArrowDown' })
      await table.trigger('keydown', { key: 'End', ctrlKey: true })
      await flushPromises()
      expect(document.activeElement?.textContent).toMatch(/^999\s/)
      expect(wrapper.findAll('[tabindex="0"]')).toHaveLength(1)
      await table.trigger('keydown', { key: 'Home', ctrlKey: true })
      await flushPromises()
      expect(document.activeElement?.tagName).toBe('BUTTON')
    })

    it('keeps a tab stop in the table when the active row scrolls away', async () => {
      const wrapper = mountVirtual({ clickableRows: true })
      await wrapper.find('table').trigger('keydown', { key: 'ArrowDown' })
      await scrollTo(wrapper, 500 * ROW)
      const stops = wrapper.findAll('[tabindex="0"]')
      expect(stops).toHaveLength(1)
    })

    it('selects every row, painted or not, with the header checkbox', async () => {
      const { wrapper, selection } = mountWithSelection({
        rows: many,
        virtual: true,
        selectionMode: 'multiple',
      })
      await wrapper.find('thead input').setValue(true)
      expect(selection.value).toHaveLength(1000)
    })

    it('paints every row without virtual', () => {
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(10 * ROW)
      // Muchas más de las que caben a la vista (10), sin pintar mil en jsdom.
      const rows = many.slice(0, 200)
      expect(dataRows(mountTable({ rows }))).toHaveLength(200)
    })

    it('warns once when the height is not limited', () => {
      resetWarnings()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      // Lo justo para pasar del umbral de 500 filas pintadas a la vez.
      const rows = many.slice(0, 510)
      mountVirtual({ rows }, rows.length * ROW)
      mountVirtual({ rows }, rows.length * ROW)
      expect(warn).toHaveBeenCalledTimes(1)
      expect(String(warn.mock.calls[0]![0])).toContain('max-height')
    })

    it('shows the status row without row counts when there are no rows', () => {
      const wrapper = mountVirtual({ rows: [] })
      expect(wrapper.find('.gb-table__status').exists()).toBe(true)
      expect(wrapper.find('table').attributes('aria-rowcount')).toBeUndefined()
    })
  })

  describe('cards', () => {
    const CARDS_BELOW = 480

    /** ResizeObserver de prueba: da el ancho al observar y guarda los callbacks para cambiarlo. */
    function stubWidth(width: number) {
      const callbacks: ResizeObserverCallback[] = []
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(private callback: ResizeObserverCallback) {
            callbacks.push(callback)
          }
          observe() {
            this.callback([{ contentRect: { width } } as ResizeObserverEntry], this as never)
          }
          disconnect() {}
        },
      )
      return (next: number) =>
        callbacks.forEach((callback) =>
          callback([{ contentRect: { width: next } } as ResizeObserverEntry], {} as never),
        )
    }

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('stays a table without cardsBelow, however narrow', async () => {
      stubWidth(200)
      const wrapper = mountTable()
      await flushPromises()
      expect(wrapper.find('table').exists()).toBe(true)
      expect(wrapper.find('.gb-table-cards').exists()).toBe(false)
    })

    it('renders cards below cardsBelow and the table again from it', async () => {
      const resize = stubWidth(CARDS_BELOW - 1)
      const wrapper = mountTable({ cardsBelow: CARDS_BELOW })
      await flushPromises()
      expect(wrapper.find('table').exists()).toBe(false)
      expect(wrapper.classes()).toContain('gb-table--cards')
      expect(wrapper.find('.gb-table-cards__list').attributes('aria-label')).toBe('Estaciones')
      expect(wrapper.findAll('.gb-table-cards__title').map((title) => title.text())).toEqual([
        'Talavera',
        'Aranjuez',
        'Toledo',
      ])
      resize(CARDS_BELOW)
      await flushPromises()
      expect(wrapper.find('table').exists()).toBe(true)
    })

    it('forwards clicks, selection and sort from the cards', async () => {
      stubWidth(CARDS_BELOW - 1)
      const wrapper = mountTable({
        cardsBelow: CARDS_BELOW,
        clickableRows: true,
        selectionMode: 'multiple',
      })
      await flushPromises()
      await wrapper.findAll('.gb-table-cards__card')[1]!.trigger('click')
      expect(wrapper.emitted('row-clicked')).toEqual([[rows[1]]])
      await wrapper.find('.gb-table-cards__card input[type="checkbox"]').setValue(true)
      expect(wrapper.emitted('update:selection')).toEqual([[['a']]])
      wrapper.findComponent({ name: 'GBSelect' }).vm.$emit('update:modelValue', 'flow:desc')
      expect(wrapper.emitted('update:sort')).toEqual([[{ column: 'flow', direction: 'desc' }]])
    })

    it('renders the cell slots in the cards', async () => {
      stubWidth(CARDS_BELOW - 1)
      const wrapper = mountTable(
        { cardsBelow: CARDS_BELOW },
        { 'cell-flow': ({ value }: { value: number | null }) => h('b', `${value ?? 0}`) },
      )
      await flushPromises()
      expect(wrapper.find('dd b').text()).toBe('48.2')
    })

    it('shows the state as a paragraph without rows', async () => {
      stubWidth(CARDS_BELOW - 1)
      const wrapper = mountTable({ cardsBelow: CARDS_BELOW, rows: [] })
      await flushPromises()
      expect(wrapper.find('p.gb-table__status').text()).toBe('No hay datos')
    })

    it('renders every card even with virtual', async () => {
      stubWidth(CARDS_BELOW - 1)
      const many = Array.from({ length: 100 }, (_, index) => ({
        id: `s${index}`,
        name: `Estación ${index}`,
        flow: index,
      }))
      const wrapper = mountTable({ cardsBelow: CARDS_BELOW, rows: many, virtual: true })
      await flushPromises()
      expect(wrapper.findAll('.gb-table-cards__card')).toHaveLength(100)
    })
  })

  describe('rich cells', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    const flowBar: TableColumn<Station> = {
      id: 'flow',
      label: 'Caudal',
      field: 'flow',
      format: { unit: 'm³/s' },
      cell: 'bar',
    }

    it('scales a bar to the largest value of all the rows', () => {
      const fills = mountTable({ columns: [columns[0], flowBar] })
        .findAll('.gb-table-cell__bar-fill')
        .map((fill) => fill.attributes('style'))
      // 48,2 es el máximo; Toledo no tiene caudal y no lleva barra.
      expect(fills).toHaveLength(2)
      expect(fills[0]).toContain('inline-size: 100%')
      expect(fills[1]).toContain(`inline-size: ${(12.6 / 48.2) * 100}%`)
    })

    it('renders them in the cards too', async () => {
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(private callback: ResizeObserverCallback) {}
          observe() {
            this.callback([{ contentRect: { width: 300 } } as ResizeObserverEntry], this as never)
          }
          disconnect() {}
        },
      )
      const wrapper = mountTable({ columns: [columns[0], flowBar], cardsBelow: 480 })
      await flushPromises()
      expect(wrapper.find('.gb-table-cards__card .gb-table-cell__bar').exists()).toBe(true)
    })
  })

  describe('actions', () => {
    const ICON = 'M0 0h24v24H0z'
    const actions: TableColumn<Station> = {
      id: 'actions',
      label: 'Acciones',
      cell: {
        type: 'actions',
        actions: [
          { id: 'zoom', label: 'Centrar', icon: ICON },
          { id: 'edit', label: 'Editar', disabled: (row) => row.flow === null },
          { id: 'delete', label: 'Borrar', icon: ICON, hidden: (row) => row.id === 'b' },
        ],
      },
    }

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    function actionsOf(wrapper: ReturnType<typeof mount>, rowIndex: number) {
      return bodyRows(wrapper)[rowIndex]!.findAll('.gb-table-actions button')
    }

    it('renders an icon button named by its label, or a text button without icon', () => {
      const wrapper = mountTable({ columns: [...columns, actions] })
      const [zoom, edit, remove] = actionsOf(wrapper, 0)
      expect(zoom!.attributes('aria-label')).toBe('Centrar')
      expect(zoom!.attributes('title')).toBe('Centrar')
      expect(zoom!.find('svg').exists()).toBe(true)
      expect(edit!.text()).toBe('Editar')
      expect(remove!.attributes('aria-label')).toBe('Borrar')
      expect(wrapper.find('.gb-table-actions').attributes()).toMatchObject({
        role: 'group',
        'aria-label': 'Acciones',
      })
    })

    it('hides and disables actions per row', () => {
      const wrapper = mountTable({ columns: [...columns, actions] })
      expect(
        actionsOf(wrapper, 1).map((button) => button.attributes('aria-label') ?? button.text()),
      ).toEqual(['Centrar', 'Editar'])
      expect(actionsOf(wrapper, 2)[1]!.attributes('disabled')).toBeDefined()
      expect(actionsOf(wrapper, 0)[1]!.attributes('disabled')).toBeUndefined()
    })

    it('emits row-action with the action and the row, without clicking or selecting the row', async () => {
      const wrapper = mountTable({
        columns: [...columns, actions],
        clickableRows: true,
        selectionMode: 'single',
      })
      await actionsOf(wrapper, 1)[0]!.trigger('click')
      expect(wrapper.emitted('row-action')).toEqual([['zoom', rows[1]]])
      expect(wrapper.emitted('row-clicked')).toBeUndefined()
      expect(wrapper.emitted('update:selection')).toBeUndefined()
    })

    it('does not emit for a disabled action', async () => {
      const wrapper = mountTable({ columns: [...columns, actions] })
      await actionsOf(wrapper, 2)[1]!.trigger('click')
      expect(wrapper.emitted('row-action')).toBeUndefined()
    })

    it('makes the table a grid whose arrows move between the buttons of a cell', async () => {
      const wrapper = mountTable({ columns: [...columns, actions] })
      const table = wrapper.find('table')
      expect(table.attributes('role')).toBe('grid')
      await table.trigger('keydown', { key: 'ArrowDown' })
      await table.trigger('keydown', { key: 'End' })
      const [zoom, edit, remove] = actionsOf(wrapper, 0)
      expect(document.activeElement).toBe(zoom!.element)
      // Toda la celda activa es una parada: sus tres botones.
      expect(wrapper.findAll('[tabindex="0"]')).toHaveLength(3)
      await zoom!.trigger('keydown', { key: 'ArrowRight' })
      expect(document.activeElement).toBe(edit!.element)
      await edit!.trigger('keydown', { key: 'ArrowRight' })
      expect(document.activeElement).toBe(remove!.element)
      await remove!.trigger('keydown', { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(edit!.element)
      await edit!.trigger('keydown', { key: 'ArrowDown' })
      expect(document.activeElement).toBe(actionsOf(wrapper, 1)[0]!.element)
    })

    it('puts the actions at the foot of each card', async () => {
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(private callback: ResizeObserverCallback) {}
          observe() {
            this.callback([{ contentRect: { width: 300 } } as ResizeObserverEntry], this as never)
          }
          disconnect() {}
        },
      )
      const wrapper = mountTable({ columns: [...columns, actions], cardsBelow: 480 })
      await flushPromises()
      const card = wrapper.find('.gb-table-cards__card')
      expect(card.findAll('dt').map((label) => label.text())).toEqual(['Caudal'])
      await card.find('.gb-table-cards__actions button').trigger('click')
      expect(wrapper.emitted('row-action')).toEqual([['zoom', rows[0]]])
    })

    it('gives its buttons the theme of the table', () => {
      const wrapper = mountTable({ columns: [...columns, actions], theme: 'light' })
      expect(actionsOf(wrapper, 0)[0]!.classes()).toContain('gb-button--light')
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
