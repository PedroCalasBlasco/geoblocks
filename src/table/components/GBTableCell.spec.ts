import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, type Component } from 'vue'
import GBSparkline from '@/charts/components/GBSparkline.vue'
import GBStatusBadge from '@/core/components/GBStatusBadge.vue'
import { provideColumnExtents } from '@/table/composables/useColumnExtents'
import type { TableColumn } from '@/table/types/table'
import GBTableCellGeneric from './GBTableCell.vue'

// `mount` no infiere el genérico `Row` (las plantillas sí), como en GBTable.spec.
const GBTableCell = GBTableCellGeneric as unknown as Component

interface Station {
  name: string
  level: string
  flow: number | null
  fill: number
  series: (number | null)[]
  url: string
}

const station: Station = {
  name: 'Talavera',
  level: 'naranja',
  flow: 48.2,
  fill: 25,
  series: [40, 44, 48.2],
  url: 'https://saih.example/3E01',
}

function mountCell(column: TableColumn<Station>, row: Station = station) {
  return mount(GBTableCell, { props: { row, column } })
}

/** El número y la unidad van separados por un espacio de no separación. */
function normalize(text: string): string {
  return text.replace(/\s/g, ' ')
}

describe('GBTableCell', () => {
  describe('badge', () => {
    it('shows the formatted value in a pill', () => {
      const cell = mountCell({ id: 'name', label: 'Estación', field: 'name', cell: 'badge' })
      expect(cell.find('.gb-table-cell__badge').text()).toBe('Talavera')
    })

    it('shows only the dash without a value', () => {
      const cell = mountCell(
        { id: 'flow', label: 'Caudal', field: 'flow', cell: 'badge' },
        { ...station, flow: null },
      )
      expect(cell.find('.gb-table-cell__badge').exists()).toBe(false)
      expect(cell.text()).toBe('—')
    })
  })

  describe('alert', () => {
    it('shows an alert level by name in its colour', () => {
      const badge = mountCell({
        id: 'level',
        label: 'Aviso',
        field: 'level',
        cell: 'alert',
      }).findComponent(GBStatusBadge)
      expect(badge.props('level')).toBe('naranja')
      expect(badge.text()).toBe('Naranja')
    })

    it('shows a value that is not a level as text', () => {
      const cell = mountCell({ id: 'name', label: 'Estación', field: 'name', cell: 'alert' })
      expect(cell.findComponent(GBStatusBadge).exists()).toBe(false)
      expect(cell.text()).toBe('Talavera')
    })

    it('tints the formatted value with the level of the row', () => {
      const column: TableColumn<Station> = {
        id: 'flow',
        label: 'Caudal',
        field: 'flow',
        format: { unit: 'm³/s' },
        cell: { type: 'alert', level: (row) => (row.flow && row.flow > 40 ? 'rojo' : null) },
      }
      const badge = mountCell(column).findComponent(GBStatusBadge)
      expect(badge.props('level')).toBe('rojo')
      expect(normalize(badge.props('label') as string)).toBe('48,2 m³/s')
      const plain = mountCell(column, { ...station, flow: 3 })
      expect(plain.findComponent(GBStatusBadge).exists()).toBe(false)
    })
  })

  describe('bar', () => {
    it('fills the bar between the fixed ends next to the value', () => {
      const cell = mountCell({
        id: 'fill',
        label: 'Llenado',
        field: 'fill',
        format: { unit: '%' },
        cell: { type: 'bar', max: 100 },
      })
      expect(cell.find('.gb-table-cell__bar-fill').attributes('style')).toContain(
        'inline-size: 25%',
      )
      expect(cell.find('.gb-table-cell__bar-track').attributes('aria-hidden')).toBe('true')
      expect(normalize(cell.text())).toBe('25 %')
    })

    it('scales to the column maximum provided by the table', () => {
      const column: TableColumn<Station> = {
        id: 'fill',
        label: 'Llenado',
        field: 'fill',
        cell: 'bar',
      }
      const rows = [station, { ...station, fill: 50 }]
      const wrapper = mount(
        defineComponent({
          setup() {
            provideColumnExtents(
              () => rows,
              () => [column],
            )
            return () => h(GBTableCell, { row: station, column })
          },
        }),
      )
      expect(wrapper.find('.gb-table-cell__bar-fill').attributes('style')).toContain(
        'inline-size: 50%',
      )
    })

    it('shows only the dash without a number', () => {
      const cell = mountCell(
        { id: 'flow', label: 'Caudal', field: 'flow', cell: 'bar' },
        { ...station, flow: null },
      )
      expect(cell.find('.gb-table-cell__bar').exists()).toBe(false)
      expect(cell.text()).toBe('—')
    })
  })

  describe('sparkline', () => {
    it('draws the series with its options and the column format in the summary', () => {
      const sparkline = mountCell({
        id: 'series',
        label: '24 h',
        field: 'series',
        format: { unit: 'm³/s' },
        cell: { type: 'sparkline', area: true, min: 0, color: 'red' },
      }).findComponent(GBSparkline)
      expect(sparkline.props()).toMatchObject({ values: station.series, area: true, min: 0 })
      expect(sparkline.props('color')).toBe('red')
      expect(normalize(sparkline.attributes('aria-label') ?? '')).toContain('48,2 m³/s')
    })

    it('shows the dash when the value is not a series', () => {
      const cell = mountCell({ id: 'name', label: 'Estación', field: 'name', cell: 'sparkline' })
      expect(cell.findComponent(GBSparkline).exists()).toBe(false)
      expect(cell.text()).toBe('Talavera')
    })
  })

  describe('link', () => {
    it('links a URL value to itself', () => {
      const link = mountCell({ id: 'url', label: 'Ficha', field: 'url', cell: 'link' }).find('a')
      expect(link.attributes('href')).toBe(station.url)
      expect(link.attributes('target')).toBeUndefined()
      expect(link.text()).toBe(station.url)
    })

    it('links the formatted value to href and announces a new tab', () => {
      const link = mountCell({
        id: 'name',
        label: 'Estación',
        field: 'name',
        cell: { type: 'link', href: (row) => row.url, external: true },
      }).find('a')
      expect(link.attributes()).toMatchObject({
        href: station.url,
        target: '_blank',
        rel: 'noopener noreferrer',
      })
      expect(link.text()).toBe('Talavera (se abre en otra pestaña)')
    })

    it('does not link unsafe addresses', () => {
      const cell = mountCell(
        { id: 'url', label: 'Ficha', field: 'url', cell: 'link' },
        { ...station, url: 'javascript:alert(1)' },
      )
      expect(cell.find('a').exists()).toBe(false)
    })

    it('does not click the row when the link is clicked', async () => {
      const onClick = vi.fn()
      const wrapper = mount(
        defineComponent({
          setup: () => () =>
            h('div', { onClick }, [
              h(GBTableCell, {
                row: station,
                column: { id: 'url', label: 'Ficha', field: 'url', cell: 'link' },
              }),
            ]),
        }),
      )
      const link = wrapper.find('a')
      link.element.addEventListener('click', (event) => event.preventDefault())
      await link.trigger('click')
      expect(onClick).not.toHaveBeenCalled()
    })
  })
})
