import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import GBAppBarButton from './GBAppBarButton.vue'

const ICON = 'M0,0H24V24H0Z'

describe('GBAppBarButton', () => {
  it('uses the label as accessible name and tooltip', () => {
    const button = mount(GBAppBarButton, { props: { icon: ICON, label: 'Menú' } }).get('button')
    expect(button.attributes('aria-label')).toBe('Menú')
    expect(button.attributes('title')).toBe('Menú')
    expect(button.find('svg').exists()).toBe(true)
  })

  it('announces aria-expanded and aria-controls only when given', () => {
    const plain = mount(GBAppBarButton, { props: { icon: ICON, label: 'Buscar' } }).get('button')
    expect(plain.attributes('aria-expanded')).toBeUndefined()
    expect(plain.attributes('aria-controls')).toBeUndefined()

    const menu = mount(GBAppBarButton, {
      props: { icon: ICON, label: 'Menú', expanded: false, controls: 'menu-1' },
    }).get('button')
    expect(menu.attributes('aria-expanded')).toBe('false')
    expect(menu.attributes('aria-controls')).toBe('menu-1')
  })

  it('emits click', async () => {
    const wrapper = mount(GBAppBarButton, { props: { icon: ICON, label: 'Menú' } })
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('click')).toHaveLength(1)
  })
})
