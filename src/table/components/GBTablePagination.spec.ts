import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import type { TablePaginationProps } from '@/table/types/TablePaginationProps'
import GBTablePagination from './GBTablePagination.vue'

/** Paginación con v-model de verdad: el padre devuelve lo que emite. */
function mountPagination(props: Partial<TablePaginationProps> = {}) {
  const wrapper = mount(GBTablePagination, {
    props: {
      page: 1,
      pageSize: 50,
      total: 12500,
      ...props,
      'onUpdate:page': (page: number) => wrapper.setProps({ page }),
      'onUpdate:pageSize': (pageSize: number) => wrapper.setProps({ pageSize }),
    },
    attachTo: document.body,
  })
  return wrapper
}

function button(wrapper: ReturnType<typeof mountPagination>, label: string) {
  const found = wrapper.findAll('button').find((item) => item.attributes('aria-label') === label)
  if (!found) throw new Error(`No button "${label}"`)
  return found
}

function range(wrapper: ReturnType<typeof mountPagination>): string {
  return wrapper.find('[role="status"]').text()
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('GBTablePagination', () => {
  describe('render', () => {
    it('is a labelled nav with the visible range announced as a status', () => {
      const wrapper = mountPagination()
      expect(wrapper.find('nav').attributes('aria-label')).toBe('Paginación')
      expect(range(wrapper)).toBe('1–50 de 12.500 (Página 1 de 250)')
    })

    it('shows the last, partial page', () => {
      expect(range(mountPagination({ page: 3, pageSize: 25, total: 60 }))).toBe(
        '51–60 de 60 (Página 3 de 3)',
      )
    })

    it('shows an empty range without rows', () => {
      const wrapper = mountPagination({ total: 0 })
      expect(range(wrapper)).toBe('0–0 de 0 (Página 1 de 1)')
      expect(wrapper.findAll('button[disabled]')).toHaveLength(4)
    })

    it('covers every row without a page size and hides the size selector', () => {
      const wrapper = mountPagination({ pageSize: null, total: 8 })
      expect(range(wrapper)).toBe('1–8 de 8 (Página 1 de 1)')
      expect(wrapper.find('[role="combobox"]').exists()).toBe(false)
    })

    it('uses the active locale', () => {
      const Parent = defineComponent({
        setup() {
          provideLocale('en')
          return () => h(GBTablePagination, { page: 2, pageSize: 50, total: 12500 })
        },
      })
      const wrapper = mount(Parent)
      expect(wrapper.find('[role="status"]').text()).toBe('51–100 of 12,500 (Page 2 of 250)')
      expect(wrapper.find('nav').attributes('aria-label')).toBe('Pagination')
    })
  })

  describe('page buttons', () => {
    it('disables first and previous on the first page', () => {
      const wrapper = mountPagination()
      expect(button(wrapper, 'Primera página').attributes('disabled')).toBeDefined()
      expect(button(wrapper, 'Página anterior').attributes('disabled')).toBeDefined()
      expect(button(wrapper, 'Página siguiente').attributes('disabled')).toBeUndefined()
    })

    it('emits update:page and follows the parent', async () => {
      const wrapper = mountPagination()
      await button(wrapper, 'Página siguiente').trigger('click')
      expect(wrapper.emitted('update:page')).toEqual([[2]])
      expect(range(wrapper)).toContain('51–100')
      await button(wrapper, 'Última página').trigger('click')
      expect(wrapper.emitted('update:page')?.at(-1)).toEqual([250])
      expect(button(wrapper, 'Página siguiente').attributes('disabled')).toBeDefined()
      await button(wrapper, 'Página anterior').trigger('click')
      expect(wrapper.emitted('update:page')?.at(-1)).toEqual([249])
      await button(wrapper, 'Primera página').trigger('click')
      expect(wrapper.emitted('update:page')?.at(-1)).toEqual([1])
    })

    it('treats an out-of-range page as the closest valid one', () => {
      const wrapper = mountPagination({ page: 99, pageSize: 25, total: 60 })
      expect(range(wrapper)).toContain('51–60')
      expect(button(wrapper, 'Última página').attributes('disabled')).toBeDefined()
    })

    it('disables every control when disabled', () => {
      const wrapper = mountPagination({ page: 2, disabled: true })
      expect(wrapper.findAll('button[disabled]')).toHaveLength(4)
    })
  })

  describe('page size', () => {
    it('offers the page sizes with a hidden label', async () => {
      const wrapper = mountPagination()
      const combobox = wrapper.find('[role="combobox"]')
      expect(combobox.text()).toBe('50')
      const labelId = combobox.attributes('aria-labelledby')
      expect(wrapper.find(`#${labelId}`).text()).toBe('Filas por página')
      await combobox.trigger('click')
      expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual([
        '25',
        '50',
        '100',
      ])
    })

    it('emits update:pageSize with the chosen size', async () => {
      const wrapper = mountPagination()
      await wrapper.find('[role="combobox"]').trigger('click')
      const option = wrapper.findAll('[role="option"]').find((item) => item.text() === '100')
      await option?.trigger('click')
      expect(wrapper.emitted('update:pageSize')).toEqual([[100]])
    })

    it('includes the current size when it is not an option', async () => {
      const wrapper = mountPagination({ pageSize: 10 })
      await wrapper.find('[role="combobox"]').trigger('click')
      expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual([
        '10',
        '25',
        '50',
        '100',
      ])
    })

    it('has no selector with an empty list of sizes', () => {
      expect(mountPagination({ pageSizes: [] }).find('[role="combobox"]').exists()).toBe(false)
    })
  })

  describe('theme', () => {
    it('applies the theme prop', () => {
      expect(mountPagination({ theme: 'light' }).classes()).toContain('gb-table-pagination--light')
    })

    it('inherits the theme from provideTheme', () => {
      const Parent = defineComponent({
        setup() {
          provideTheme('light')
          return () => h(GBTablePagination, { page: 1, pageSize: 25, total: 10 })
        },
      })
      expect(mount(Parent).find('nav').classes()).toContain('gb-table-pagination--light')
    })
  })
})
