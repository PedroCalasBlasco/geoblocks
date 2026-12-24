import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import type { TableColumn } from '@/table/types/table'
import { useTableState, type TableState, type TableStateOptions } from './useTableState'

interface Row {
  name: string
  basin?: string
  flow?: number
}

const columns: TableColumn<Row>[] = [
  { id: 'name', label: 'Nombre', field: 'name' },
  { id: 'basin', label: 'Cuenca', field: 'basin', filter: 'select' },
  { id: 'flow', label: 'Caudal', field: 'flow', format: 'number' },
]

const STATIONS: Row[] = [
  { name: 'Grisén', basin: 'Ebro', flow: 12.5 },
  { name: 'Zaragoza', basin: 'Ebro', flow: 300 },
  { name: 'Talavera', basin: 'Tajo', flow: 40 },
  { name: 'Aranjuez', basin: 'Tajo', flow: 8 },
  { name: 'Ávila', basin: 'Duero', flow: 2 },
]

type SetupOptions = Partial<TableStateOptions<Row>> & { locale?: 'es' | 'en' }

/** Monta el composable en un componente (usa `useLocale`) y devuelve su estado. */
function setup(rows: () => readonly Row[], { locale, ...options }: SetupOptions = {}) {
  let state: TableState<Row> | undefined
  const Child = defineComponent({
    setup() {
      state = useTableState(rows, { columns, ...options })
      return () => h('div')
    },
  })
  // `provideLocale` va en un padre: un componente no inyecta lo que provee él mismo.
  mount(
    defineComponent({
      setup() {
        if (locale) provideLocale(locale)
        return () => h(Child)
      },
    }),
  )
  return state!
}

function names(state: TableState<Row>): string[] {
  return state.rows.value.map((row) => row.name)
}

const ASC = { column: 'name', direction: 'asc' } as const

describe('useTableState', () => {
  describe('sort', () => {
    it('returns the rows as they are until there is a sort', () => {
      const state = setup(() => [{ name: 'b' }, { name: 'a' }])
      expect(state.sort.value).toBeNull()
      expect(names(state)).toEqual(['b', 'a'])
      state.sort.value = ASC
      expect(names(state)).toEqual(['a', 'b'])
    })

    it('starts from the initial sort', () => {
      const state = setup(() => [{ name: 'b' }, { name: 'a' }], { sort: ASC })
      expect(names(state)).toEqual(['a', 'b'])
    })

    it('follows the rows when they change', () => {
      const rows = ref<Row[]>([{ name: 'b' }])
      const state = setup(() => rows.value, { sort: ASC })
      rows.value = [...rows.value, { name: 'a' }]
      expect(names(state)).toEqual(['a', 'b'])
    })

    it('compares text with the active locale', () => {
      // En español la ñ va tras la n; en inglés es una n con tilde.
      const rows = () => [{ name: 'ñu' }, { name: 'nube' }, { name: 'oso' }]
      expect(names(setup(rows, { sort: ASC }))).toEqual(['nube', 'ñu', 'oso'])
      expect(names(setup(rows, { sort: ASC, locale: 'en' }))).toEqual(['ñu', 'nube', 'oso'])
    })

    it('keeps sorting by a hidden column', () => {
      const state = setup(() => STATIONS, { sort: { column: 'flow', direction: 'desc' } })
      state.hiddenColumns.value = ['flow']
      expect(names(state)[0]).toBe('Zaragoza')
    })
  })

  describe('search and filters', () => {
    it('searches without case or accents', () => {
      const state = setup(() => STATIONS, { search: 'AVILA' })
      expect(names(state)).toEqual(['Ávila'])
      state.search.value = 'tajo'
      expect(names(state)).toEqual(['Talavera', 'Aranjuez'])
      expect(state.total.value).toBe(2)
    })

    it('filters by the chosen values', () => {
      const state = setup(() => STATIONS, { filters: { basin: ['Duero', 'Tajo'] } })
      expect(names(state)).toEqual(['Talavera', 'Aranjuez', 'Ávila'])
    })

    it('counts each filter option with the other filters applied, not its own', () => {
      const state = setup(() => STATIONS, { filters: { basin: ['Ebro'] }, search: 'a' })
      expect(state.filterOptions.value.basin).toEqual([
        { value: 'Duero', label: 'Duero', count: 1 },
        { value: 'Ebro', label: 'Ebro', count: 1 },
        { value: 'Tajo', label: 'Tajo', count: 2 },
      ])
    })

    it('ignores the search and filters of hidden columns', () => {
      const state = setup(() => STATIONS, { search: 'duero', hiddenColumns: ['basin'] })
      expect(names(state)).toEqual([])
      state.search.value = ''
      state.filters.value = { basin: ['Tajo'] }
      expect(state.total.value).toBe(5)
      expect(state.visibleColumns.value.map((column) => column.id)).toEqual(['name', 'flow'])
      expect(state.filterOptions.value.basin).toBeUndefined()
    })
  })

  describe('pagination', () => {
    it('returns every row without a page size', () => {
      const state = setup(() => STATIONS)
      expect(state.pageSize.value).toBeNull()
      expect(state.rows.value).toHaveLength(5)
    })

    it('returns the rows of the current page', () => {
      const state = setup(() => STATIONS, { pageSize: 2, sort: ASC })
      expect(names(state)).toEqual(['Aranjuez', 'Ávila'])
      state.page.value = 3
      expect(names(state)).toEqual(['Zaragoza'])
      expect(state.filteredRows.value).toHaveLength(5)
    })

    it('goes back to the first page when the search, filters, sort or page size change', async () => {
      const state = setup(() => STATIONS, { pageSize: 2 })
      for (const change of [
        () => (state.search.value = 'a'),
        () => (state.filters.value = { basin: ['Tajo'] }),
        () => (state.sort.value = ASC),
        () => (state.pageSize.value = 1),
      ]) {
        state.page.value = 2
        await nextTick()
        change()
        await nextTick()
        expect(state.page.value).toBe(1)
      }
    })

    it('clamps the page when the rows shrink', async () => {
      const rows = ref<Row[]>([...STATIONS])
      const state = setup(() => rows.value, { pageSize: 2 })
      state.page.value = 3
      await nextTick()
      rows.value = STATIONS.slice(0, 3)
      await nextTick()
      expect(state.page.value).toBe(2)
    })
  })

  describe('column widths', () => {
    it('keeps the widths, starting from the given ones', () => {
      const state = setup(() => STATIONS, { columnWidths: { name: 200 } })
      expect(state.columnWidths.value).toEqual({ name: 200 })
      state.columnWidths.value = { name: 180, flow: 90 }
      expect(state.columnWidths.value).toEqual({ name: 180, flow: 90 })
    })
  })

  describe('toCsv', () => {
    it('exports the filtered rows and visible columns with the locale separators', () => {
      const state = setup(() => STATIONS, { search: 'ebro', hiddenColumns: ['basin'] })
      // La búsqueda no mira la columna oculta: ninguna estación se llama "Ebro".
      expect(state.toCsv()).toBe('Nombre;Caudal')
      state.hiddenColumns.value = []
      expect(state.toCsv().split('\r\n')).toEqual([
        'Nombre;Cuenca;Caudal',
        'Grisén;Ebro;12,5',
        'Zaragoza;Ebro;300',
      ])
      expect(setup(() => STATIONS.slice(0, 1), { locale: 'en' }).toCsv()).toBe(
        'Nombre,Cuenca,Caudal\r\nGrisén,Ebro,12.5',
      )
    })
  })
})
