import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import CodeText from './CodeText.vue'

// Dentro de un párrafo, como se usa: así `text()` lee el texto entero con sus espacios.
function mountInParagraph(text: string) {
  return mount(defineComponent({ render: () => h('p', h(CodeText, { text })) }))
}

describe('CodeText', () => {
  it('renders the text between backticks as code', () => {
    const wrapper = mountInParagraph('Con `cluster: true`, los puntos se juntan')
    expect(wrapper.text()).toBe('Con cluster: true, los puntos se juntan')
    expect(wrapper.findAll('code').map((code) => code.text())).toEqual(['cluster: true'])
  })

  it('renders a text without backticks as plain text', () => {
    const wrapper = mountInParagraph('Sin código')
    expect(wrapper.text()).toBe('Sin código')
    expect(wrapper.find('code').exists()).toBe(false)
  })
})
