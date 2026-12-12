import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import type { CatalogView } from '../propTypes'
import PlaygroundSidebar from './PlaygroundSidebar.vue'

vi.mock('../registry', () => ({
  registry: [
    { id: 'gb-map', name: 'GBMap', category: 'mapping' },
    { id: 'gb-chart', name: 'GBChart', category: 'charts' },
    { id: 'gb-button', name: 'GBButton', category: 'forms' },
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
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual(['GBButton'])
  })

  it('brings the active component into view and emits the chosen one', async () => {
    const wrapper = mountSidebar('gallery', 'gb-chart')
    expect(scrollIntoView.mock.contexts[0]).toBe(wrapper.get('[aria-current]').element)
    await wrapper.findAll('button')[0]!.trigger('click')
    expect(wrapper.emitted('select')).toEqual([['gb-map']])
  })
})
