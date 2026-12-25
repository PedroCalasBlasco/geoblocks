import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import GBStatusBadge from './GBStatusBadge.vue'

describe('GBStatusBadge', () => {
  it.each([
    ['normal', 'Normal'],
    ['amarillo', 'Amarillo'],
    ['naranja', 'Naranja'],
    ['rojo', 'Rojo'],
  ] as const)('shows the %s level by name, coloured by its modifier', (level, name) => {
    const wrapper = mount(GBStatusBadge, { props: { level } })
    expect(wrapper.text()).toBe(name)
    expect(wrapper.classes()).toContain(`gb-status-badge--${level}`)
  })

  it('adds the level for screen readers when the label is another text', () => {
    const wrapper = mount(GBStatusBadge, { props: { level: 'rojo', label: '412 m³/s' } })
    expect(wrapper.text()).toMatch(/^412 m³\/s\s+\(nivel rojo\)$/)
    expect(wrapper.find('.gb-status-badge__sr-only').text()).toBe('(nivel rojo)')
  })

  it('is medium by default and takes the size', () => {
    expect(mount(GBStatusBadge, { props: { level: 'normal' } }).classes()).toContain(
      'gb-status-badge--md',
    )
    expect(mount(GBStatusBadge, { props: { level: 'normal', size: 'sm' } }).classes()).toContain(
      'gb-status-badge--sm',
    )
  })

  it('translates the level with the active language', () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          provideLocale('en')
          return () => h(GBStatusBadge, { level: 'naranja' })
        },
      }),
    )
    expect(wrapper.text()).toBe('Orange')
  })
})
