import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import GBSparkline from './GBSparkline.vue'

describe('GBSparkline', () => {
  describe('render', () => {
    it('is an image of the given size with the line and the last value', () => {
      const wrapper = mount(GBSparkline, { props: { values: [1, 3, 2] } })
      const svg = wrapper.find('svg')
      expect(svg.attributes('role')).toBe('img')
      expect(svg.attributes('width')).toBe('96')
      expect(svg.attributes('height')).toBe('24')
      expect(svg.attributes('viewBox')).toBe('0 0 96 24')
      expect(wrapper.find('.gb-sparkline__line').attributes('d')).toMatch(/^M2 /)
      expect(wrapper.find('.gb-sparkline__last').exists()).toBe(true)
      expect(wrapper.find('.gb-sparkline__area').exists()).toBe(false)
    })

    it('fills the area and hides the last value on demand', () => {
      const wrapper = mount(GBSparkline, { props: { values: [1, 3], area: true, showLast: false } })
      expect(wrapper.find('.gb-sparkline__area').exists()).toBe(true)
      expect(wrapper.find('.gb-sparkline__last').exists()).toBe(false)
    })

    it('draws nothing without values', () => {
      const wrapper = mount(GBSparkline, { props: { values: [null, null] } })
      expect(wrapper.find('path').exists()).toBe(false)
      expect(wrapper.find('circle').exists()).toBe(false)
    })

    it('uses the shared scale', () => {
      const own = mount(GBSparkline, { props: { values: [5, 10] } })
      const shared = mount(GBSparkline, { props: { values: [5, 10], min: 0, max: 20 } })
      expect(own.find('.gb-sparkline__line').attributes('d')).toBe('M2 22L94 2')
      expect(shared.find('.gb-sparkline__line').attributes('d')).toBe('M2 17L94 12')
    })

    it('takes a CSS colour', () => {
      const wrapper = mount(GBSparkline, {
        props: { values: [1, 2], color: 'var(--gb-data-cat-3)' },
      })
      expect(wrapper.find('svg').attributes('style')).toContain('color: var(--gb-data-cat-3)')
    })
  })

  describe('accessible name', () => {
    it('summarizes the last value, the range and the trend', () => {
      const wrapper = mount(GBSparkline, { props: { values: [12.4, null, 15.8, 14.2] } })
      expect(wrapper.find('svg').attributes('aria-label')).toBe(
        'Último valor 14,2; mínimo 12,4, máximo 15,8; al alza',
      )
    })

    it('formats the values with format', () => {
      const wrapper = mount(GBSparkline, {
        props: { values: [3, 1], format: (value: number) => `${value} m` },
      })
      expect(wrapper.find('svg').attributes('aria-label')).toBe(
        'Último valor 1 m; mínimo 1 m, máximo 3 m; a la baja',
      )
    })

    it('says there is no data without values, and the label wins', () => {
      expect(mount(GBSparkline, { props: { values: [] } }).attributes('aria-label')).toBe(
        'Sin datos',
      )
      const labelled = mount(GBSparkline, { props: { values: [1], label: 'Caudal 24 h' } })
      expect(labelled.attributes('aria-label')).toBe('Caudal 24 h')
    })

    it('follows the active language', () => {
      const wrapper = mount(
        defineComponent({
          setup() {
            provideLocale('en')
            return () => h(GBSparkline, { values: [2, 2, 2] })
          },
        }),
      )
      expect(wrapper.find('svg').attributes('aria-label')).toBe(
        'Last value 2; minimum 2, maximum 2; steady',
      )
    })
  })

  describe('theme', () => {
    it('inherits the surrounding colour scheme unless the prop is set', () => {
      expect(mount(GBSparkline, { props: { values: [1] } }).classes()).toEqual(['gb-sparkline'])
      expect(mount(GBSparkline, { props: { values: [1], theme: 'dark' } }).classes()).toContain(
        'gb-sparkline--dark',
      )
    })
  })
})
