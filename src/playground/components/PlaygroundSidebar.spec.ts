import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { provideLocale } from '@/core/composables/useLocale'
import type { CatalogView } from '../propTypes'
import PlaygroundSidebar from './PlaygroundSidebar.vue'

vi.mock('../registry', () => ({
  registry: [
    { id: 'gb-map', name: 'GBMap', category: 'mapping' },
    { id: 'gb-chart', name: 'GBChart', category: 'charts' },
    { id: 'gb-button', name: 'GBButton', category: 'forms' },
    {
      id: 'gb-forms-demo',
      name: 'Formulario de ejemplo',
      title: { es: 'Formulario de ejemplo', en: 'Example form' },
      category: 'forms',
    },
  ],
}))

const scrollIntoView = vi.fn()

function mountSidebar(view: CatalogView, activeId: string) {
  return mount(PlaygroundSidebar, { props: { view, activeId } })
}

beforeEach(() => {
  // jsdom no la trae.
  Element.prototype.scrollIntoView = scrollIntoView
})

afterEach(() => {
  scrollIntoView.mockClear()
})

describe('PlaygroundSidebar', () => {
  it('lists every gallery category but not the forms', () => {
    const wrapper = mountSidebar('gallery', 'gb-chart')
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual(['GBMap', 'GBChart'])
    const titles = wrapper.findAll('h3').map((h) => h.text())
    expect(titles).toContain('Tablas')
    expect(titles).not.toContain('Formularios')
  })

  it('lists only the forms in the basics view', () => {
    const wrapper = mountSidebar('basics', 'gb-button')
    expect(wrapper.findAll('h3').map((h) => h.text())).toEqual(['Formularios'])
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual([
      'GBButton',
      'Formulario de ejemplo',
    ])
  })

  it('shows the title of an example entry in the active language', () => {
    const Host = defineComponent(() => {
      provideLocale('en')
      return () => h(PlaygroundSidebar, { view: 'basics', activeId: 'gb-button' })
    })
    const wrapper = mount(Host)
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual(['GBButton', 'Example form'])
    expect(wrapper.findAll('h3').map((h) => h.text())).toEqual(['Forms'])
  })

  it('brings the active component into view and emits the chosen one', async () => {
    const wrapper = mountSidebar('gallery', 'gb-chart')
    expect(scrollIntoView.mock.contexts[0]).toBe(wrapper.get('[aria-current]').element)
    await wrapper.findAll('button')[0]!.trigger('click')
    expect(wrapper.emitted('select')).toEqual([['gb-map']])
  })
})
