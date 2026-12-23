import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import GBAppShellSheet from './GBAppShellSheet.vue'

const slots = {
  section: '<div class="panel">Capas</div>',
  bottom: '<p class="tabla">Tabla</p>',
}

function mountSheet(props: Record<string, unknown> = {}) {
  return mount(GBAppShellSheet, {
    props: { id: 'panel', open: true, content: 'section', bottomCloseButton: true, ...props },
    slots,
  })
}

describe('GBAppShellSheet', () => {
  it('shows the section with its label and no header of its own', () => {
    const wrapper = mountSheet({ sectionLabel: 'Capas' })
    expect(wrapper.find('aside').attributes('aria-label')).toBe('Capas')
    expect(wrapper.find('.panel').exists()).toBe(true)
    expect(wrapper.find('.tabla').exists()).toBe(false)
    expect(wrapper.find('.gb-app-shell-sheet__header').exists()).toBe(false)
  })

  it('shows the bottom panel under a translated title and close button', async () => {
    const wrapper = mountSheet({ content: 'bottom' })
    expect(wrapper.find('aside').attributes('aria-label')).toBe('Panel inferior')
    expect(wrapper.find('h2').text()).toBe('Panel inferior')
    expect(wrapper.find('.tabla').exists()).toBe(true)
    await wrapper.find('.gb-app-shell-sheet__close').trigger('click')
    expect(wrapper.emitted('close-bottom')).toHaveLength(1)
  })

  it('passes collapsed false and close to the bottom slots', async () => {
    const wrapper = mount(GBAppShellSheet, {
      props: { id: 'panel', open: true, content: 'bottom', bottomCloseButton: false },
      slots: {
        'bottom-header': `<template #bottom-header="{ close }">
          <button class="pestanas" @click="close">Pestañas</button>
        </template>`,
        bottom: `<template #bottom="{ collapsed }"><p class="tabla">{{ collapsed }}</p></template>`,
      },
    })
    expect(wrapper.find('.tabla').text()).toBe('false')
    expect(wrapper.find('h2').exists()).toBe(false)
    expect(wrapper.find('.gb-app-shell-sheet__close').exists()).toBe(false)
    await wrapper.find('.pestanas').trigger('click')
    expect(wrapper.emitted('close-bottom')).toHaveLength(1)
  })

  it('is empty when there is no content', () => {
    const wrapper = mountSheet({ content: null, open: false })
    expect(wrapper.find('.panel').exists()).toBe(false)
    expect(wrapper.find('.tabla').exists()).toBe(false)
  })
})
