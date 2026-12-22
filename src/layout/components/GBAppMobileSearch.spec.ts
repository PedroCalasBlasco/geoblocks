import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import GBAppMobileSearch from './GBAppMobileSearch.vue'

describe('GBAppMobileSearch', () => {
  it('renders the search field from the slot', () => {
    const wrapper = mount(GBAppMobileSearch, { slots: { default: '<input class="buscador" />' } })
    expect(wrapper.find('.gb-app-mobile-search__field .buscador').exists()).toBe(true)
  })

  it('emits close from its translated close button', async () => {
    const wrapper = mount(GBAppMobileSearch)
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Cerrar búsqueda')
    await button.trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
