import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import type { TableColumn } from '@/table/types/table'
import { useTableState, type TableState } from './useTableState'

interface Row {
  name: string
}

const columns: TableColumn<Row>[] = [{ id: 'name', label: 'Nombre', field: 'name' }]

/** Monta el composable en un componente (usa `useLocale`) y devuelve su estado. */
function setup(rows: () => Row[], options: { locale?: 'es' | 'en'; sorted?: boolean } = {}) {
  let state: TableState<Row> | undefined
  const Child = defineComponent({
    setup() {
      state = useTableState(rows, {
        columns,
        sort: options.sorted ? { column: 'name', direction: 'asc' } : undefined,
      })
      return () => h('div')
    },
  })
  // `provideLocale` va en un padre: un componente no inyecta lo que provee él mismo.
  mount(
    defineComponent({
      setup() {
        if (options.locale) provideLocale(options.locale)
        return () => h(Child)
      },
    }),
  )
  return state!
}

function names(state: TableState<Row>): string[] {
  return state.rows.value.map((row) => row.name)
}

describe('useTableState', () => {
  it('returns the rows as they are until there is a sort', () => {
    const state = setup(() => [{ name: 'b' }, { name: 'a' }])
    expect(state.sort.value).toBeNull()
    expect(names(state)).toEqual(['b', 'a'])
    state.sort.value = { column: 'name', direction: 'asc' }
    expect(names(state)).toEqual(['a', 'b'])
  })

  it('starts from the initial sort', () => {
    const state = setup(() => [{ name: 'b' }, { name: 'a' }], { sorted: true })
    expect(names(state)).toEqual(['a', 'b'])
  })

  it('follows the rows when they change', () => {
    const rows = ref<Row[]>([{ name: 'b' }])
    const state = setup(() => rows.value, { sorted: true })
    rows.value = [...rows.value, { name: 'a' }]
    expect(names(state)).toEqual(['a', 'b'])
  })

  it('compares text with the active locale', () => {
    // En español la ñ va tras la n; en inglés es una n con tilde.
    const rows = () => [{ name: 'ñu' }, { name: 'nube' }, { name: 'oso' }]
    expect(names(setup(rows, { sorted: true }))).toEqual(['nube', 'ñu', 'oso'])
    expect(names(setup(rows, { sorted: true, locale: 'en' }))).toEqual(['ñu', 'nube', 'oso'])
  })
})
