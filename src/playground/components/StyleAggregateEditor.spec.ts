import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { summarizeProperties } from '../utils/styleDataControls'
import StyleAggregateEditor from './StyleAggregateEditor.vue'

const PROPERTIES = summarizeProperties([
  { properties: { kind: 'aforo', flow: 10, alertLevel: 1 } },
  { properties: { kind: 'embalse', flow: 500, alertLevel: 3 } },
])

function mountEditor(value: unknown, properties = PROPERTIES) {
  return mount(StyleAggregateEditor, { props: { value, properties } })
}

function lastChange(wrapper: ReturnType<typeof mountEditor>): unknown {
  const events = wrapper.emitted('change') ?? []
  return events[events.length - 1]?.[0]
}

describe('StyleAggregateEditor', () => {
  it('lists each summary and offers only numeric properties', () => {
    const wrapper = mountEditor({ worst: ['max', 'alertLevel'] })
    expect(wrapper.findAll('li')).toHaveLength(1)
    const source = wrapper.find('[aria-label="Propiedad del resumen worst"]')
    expect(source.findAll('option').map((o) => o.text())).toEqual(['flow', 'alertLevel'])
  })

  it('changes the operation and the property', async () => {
    const wrapper = mountEditor({ worst: ['max', 'alertLevel'] })
    await wrapper.find('[aria-label="Operación del resumen worst"]').setValue('sum')
    expect(lastChange(wrapper)).toEqual({ worst: ['sum', 'alertLevel'] })
    await wrapper.find('[aria-label="Propiedad del resumen worst"]').setValue('flow')
    expect(lastChange(wrapper)).toEqual({ worst: ['max', 'flow'] })
  })

  it('renames a summary but refuses empty, taken or reserved names', async () => {
    const wrapper = mountEditor({ a: ['max', 'flow'], b: ['min', 'flow'] })
    const name = wrapper.find<HTMLInputElement>('[aria-label="Nombre del resumen a"]')
    await name.setValue('peor')
    expect(lastChange(wrapper)).toEqual({ peor: ['max', 'flow'], b: ['min', 'flow'] })

    for (const refused of ['', 'b', 'point_count']) {
      const before = wrapper.emitted('change')?.length
      await name.setValue(refused)
      expect(wrapper.emitted('change')?.length).toBe(before)
      expect(name.element.value).toBe('a')
    }
  })

  it('adds and removes summaries, emitting undefined when none is left', async () => {
    const wrapper = mountEditor(undefined)
    await wrapper.find('.st-stops__add').trigger('click')
    expect(lastChange(wrapper)).toEqual({ resumen1: ['max', 'flow'] })

    const one = mountEditor({ resumen1: ['max', 'flow'] })
    await one.find('[aria-label="Quitar el resumen resumen1"]').trigger('click')
    expect(lastChange(one)).toBeUndefined()
  })

  it('flags a property missing from the data and cannot add without numbers', () => {
    const wrapper = mountEditor(
      { x: ['max', 'depth'] },
      summarizeProperties([{ properties: { kind: 'a' } }]),
    )
    expect(wrapper.find('option[disabled]').text()).toBe('depth (no está en los datos)')
    expect(wrapper.find<HTMLButtonElement>('.st-stops__add').element.disabled).toBe(true)
  })
})
