import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { StyleControlField } from '../types'
import { summarizeProperties } from '../utils/styleDataControls'
import StyleValueControl from './StyleValueControl.vue'

const RADIUS: StyleControlField = {
  path: ['point', 'radius'],
  label: 'Radio (px)',
  kind: 'range',
  min: 1,
  max: 20,
  step: 0.5,
  fallback: 5,
}
const COLOR: StyleControlField = { path: ['point', 'color'], label: 'Color', kind: 'color' }

const PROPERTIES = summarizeProperties([
  { properties: { kind: 'aforo', flow: 10 } },
  { properties: { kind: 'embalse', flow: 500 } },
])

function mountControl(value: unknown, field = RADIUS, properties = PROPERTIES) {
  return mount(StyleValueControl, { props: { id: 'st-x', field, value, properties } })
}

function lastChange(wrapper: ReturnType<typeof mountControl>): unknown {
  const events = wrapper.emitted('change') ?? []
  return events[events.length - 1]?.[0]
}

function modeSelect(wrapper: ReturnType<typeof mountControl>, label = 'Radio (px)') {
  return wrapper.find<HTMLSelectElement>(`[aria-label="${label}: modo"]`)
}

describe('StyleValueControl', () => {
  describe('modes', () => {
    it('offers zoom for numbers but not for colors', () => {
      const numberModes = modeSelect(mountControl(5))
        .findAll('option')
        .map((o) => o.text())
      expect(numberModes).toEqual([
        'Fijo',
        'Por zoom',
        'Por categorías',
        'Por clases',
        'Rampa continua',
      ])
      const colorModes = modeSelect(mountControl(undefined, COLOR), 'Color')
        .findAll('option')
        .map((o) => o.text())
      expect(colorModes).not.toContain('Por zoom')
    })

    it('disables the data modes without a suitable property', () => {
      const wrapper = mountControl(5, RADIUS, summarizeProperties([{ properties: { kind: 'a' } }]))
      const steps = modeSelect(wrapper).find<HTMLOptionElement>('option[value="steps"]')
      const match = modeSelect(wrapper).find<HTMLOptionElement>('option[value="match"]')
      expect(steps.element.disabled).toBe(true)
      expect(match.element.disabled).toBe(false)
    })

    it('shows the editor of the current mode', () => {
      expect(mountControl(5).find('input#st-x').exists()).toBe(true)
      expect(
        mountControl({ zoom: [[6, 2]] })
          .find('.st-stops')
          .exists(),
      ).toBe(true)
      const steps = mountControl({ property: 'flow', steps: [[100, 8]], default: 3 })
      expect(steps.find('[aria-label="Radio (px): propiedad"]').exists()).toBe(true)
      expect(modeSelect(steps).element.value).toBe('steps')
    })

    it('emits the value in the chosen mode', async () => {
      const wrapper = mountControl(4)
      await modeSelect(wrapper).setValue('zoom')
      expect(lastChange(wrapper)).toEqual({
        zoom: [
          [6, 4],
          [12, 8],
        ],
      })
      await modeSelect(wrapper).setValue('interpolate')
      expect(lastChange(wrapper)).toMatchObject({ property: 'flow' })
    })

    it('points to the JSON for an expression it cannot edit', () => {
      const wrapper = mountControl({ property: 'kind', match: { a: '#fff' }, default: '#000' })
      expect(wrapper.text()).toContain('edítalo en el JSON')
      expect(modeSelect(wrapper).element.value).toBe('expression')
    })
  })

  describe('fixed mode', () => {
    it('shows the library default and resets to it', async () => {
      const unset = mountControl(undefined)
      expect(unset.find<HTMLInputElement>('#st-x').element.value).toBe('5')
      expect(
        unset.find<HTMLButtonElement>('[aria-label="Radio (px): volver al valor por defecto"]')
          .element.disabled,
      ).toBe(true)

      const wrapper = mountControl(9)
      await wrapper.find('[aria-label="Radio (px): volver al valor por defecto"]').trigger('click')
      expect(lastChange(wrapper)).toBeUndefined()
      expect(wrapper.emitted('change')).toHaveLength(1)
    })

    it('edits a color with the theme tokens or a custom hex', async () => {
      const wrapper = mountControl(undefined, COLOR)
      await wrapper.find('#st-x').setValue('var(--gb-data-seq-400)')
      expect(lastChange(wrapper)).toBe('var(--gb-data-seq-400)')

      await wrapper.setProps({ value: '#123456' })
      expect(wrapper.find<HTMLSelectElement>('#st-x').element.value).toBe('custom')
      await wrapper.find('[aria-label="Color: color personalizado"]').setValue('#abcdef')
      expect(lastChange(wrapper)).toBe('#abcdef')
    })
  })
})

describe('StyleValueControl with list fields', () => {
  const CAP: StyleControlField = {
    path: ['line', 'cap'],
    label: 'Extremos',
    kind: 'choice',
    options: [
      { label: 'Redondos', value: 'round' },
      { label: 'Planos', value: 'butt' },
    ],
    modes: ['fixed'],
    fallback: 'round',
  }

  it('shows no mode select when only the fixed mode is allowed', () => {
    const wrapper = mountControl(undefined, CAP)
    expect(wrapper.find('[aria-label="Extremos: modo"]').exists()).toBe(false)
  })

  it('names the library default in the unset option and emits the chosen option', async () => {
    const wrapper = mountControl(undefined, CAP)
    const select = wrapper.find<HTMLSelectElement>('#st-x')
    expect(select.find('option').text()).toBe('Por defecto (redondos)')
    await select.setValue('butt')
    expect(lastChange(wrapper)).toBe('butt')
    await wrapper.setProps({ value: 'butt' })
    await select.setValue('')
    expect(lastChange(wrapper)).toBeUndefined()
  })

  it('cannot reset a required number', () => {
    const height: StyleControlField = { ...RADIUS, label: 'Altura', isRequired: true }
    const wrapper = mountControl(3000, height)
    expect(
      wrapper.find<HTMLButtonElement>('[aria-label="Altura: volver al valor por defecto"]').element
        .disabled,
    ).toBe(true)
  })
})
