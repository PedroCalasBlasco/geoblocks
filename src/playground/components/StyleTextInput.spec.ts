import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { summarizeProperties } from '../utils/styleDataControls'
import StyleTextInput from './StyleTextInput.vue'

const PROPERTIES = summarizeProperties([{ properties: { name: 'A', flow: 3 } }])

function mountText(value: unknown, properties = PROPERTIES) {
  return mount(StyleTextInput, {
    props: { id: 'st-text', label: 'Texto', value, properties },
    attachTo: document.body,
  })
}

function lastChange(wrapper: ReturnType<typeof mountText>): unknown {
  const events = wrapper.emitted('change') ?? []
  return events[events.length - 1]?.[0]
}

describe('StyleTextInput', () => {
  it('labels the field and shows the text', () => {
    const wrapper = mountText('{name}')
    expect(wrapper.find('label').attributes('for')).toBe('st-text')
    expect(wrapper.find<HTMLInputElement>('#st-text').element.value).toBe('{name}')
    wrapper.unmount()
  })

  it('emits the typed text, or undefined when it is emptied', async () => {
    const wrapper = mountText('{name}')
    await wrapper.find('#st-text').setValue('{flow} m³/s')
    expect(lastChange(wrapper)).toBe('{flow} m³/s')
    await wrapper.find('#st-text').setValue('')
    expect(lastChange(wrapper)).toBeUndefined()
    wrapper.unmount()
  })

  it('inserts a property where the cursor is and resets the select', async () => {
    const wrapper = mountText('Caudal:  m³/s')
    const input = wrapper.find<HTMLInputElement>('#st-text').element
    input.setSelectionRange(8, 8)
    const insert = wrapper.find<HTMLSelectElement>('[aria-label="Texto: insertar propiedad"]')
    expect(insert.findAll('option').map((o) => o.text())).toEqual([
      'Insertar propiedad…',
      'name',
      'flow',
    ])
    await insert.setValue('flow')
    expect(lastChange(wrapper)).toBe('Caudal: {flow} m³/s')
    expect(insert.element.value).toBe('')
    wrapper.unmount()
  })

  it('hides the property select without data', () => {
    const wrapper = mountText('', [])
    expect(wrapper.find('select').exists()).toBe(false)
    wrapper.unmount()
  })
})
