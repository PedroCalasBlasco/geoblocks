import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ThemeGuide from './ThemeGuide.vue'

function themeCssOf(wrapper: ReturnType<typeof mount>): string {
  return wrapper.findAll('pre')[1]!.text()
}

describe('ThemeGuide', () => {
  it('writes the theme.css and previews it in both themes while editing', async () => {
    const wrapper = mount(ThemeGuide)
    expect(themeCssOf(wrapper)).not.toContain(':root')

    await wrapper.findAll('input[type="color"]')[0]!.setValue('#15803d')
    expect(themeCssOf(wrapper)).toContain('--gb-color-primary: light-dark(#15803d, #60a5fa);')
    const previews = wrapper.findAll('.tk-preview')
    expect(previews).toHaveLength(2)
    for (const preview of previews) {
      expect(preview.attributes('style')).toContain('light-dark(#15803d, #60a5fa)')
    }
  })

  it('warns about a primary color that is hard to see, until it is reset', async () => {
    const wrapper = mount(ThemeGuide)
    await wrapper.findAll('input[type="color"]')[0]!.setValue('#fef08a')
    expect(wrapper.get('[role="status"]').text()).toContain('claro (1,2:1)')

    await wrapper.get('.tk-editor__fields button.gb-button').trigger('click')
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    expect(themeCssOf(wrapper)).not.toContain(':root')
  })
})
