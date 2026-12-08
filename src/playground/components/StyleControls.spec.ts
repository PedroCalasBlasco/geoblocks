import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { LayerStyle } from '@/map/types/style'
import { summarizeProperties } from '../utils/styleDataControls'
import StyleControls from './StyleControls.vue'

const FIXED: LayerStyle = {
  color: 'var(--gb-data-cat-2)',
  point: { radius: 7, stroke: { color: '#ffffff', width: 1.5 } },
  line: { width: 3 },
  polygon: { fillOpacity: 0.2, stroke: { width: 1, dash: [4, 2] } },
}

const PROPERTIES = summarizeProperties([
  { properties: { kind: 'aforo', flow: 10 } },
  { properties: { kind: 'embalse', flow: 500 } },
])

function mountControls(styleValue: LayerStyle = FIXED) {
  return mount(StyleControls, { props: { styleValue, properties: PROPERTIES } })
}

function lastChange(wrapper: ReturnType<typeof mountControls>): LayerStyle {
  const events = wrapper.emitted('change') ?? []
  return events[events.length - 1]?.[0] as LayerStyle
}

describe('StyleControls', () => {
  describe('render', () => {
    it('groups the controls in labelled sections', () => {
      const legends = mountControls()
        .findAll('legend')
        .map((legend) => legend.text())
      expect(legends).toEqual(['General', 'Puntos', 'Líneas', 'Polígonos'])
    })

    it('reflects the current values of the style', () => {
      const wrapper = mountControls()
      const radius = wrapper.find<HTMLInputElement>('#st-control-point-radius')
      expect(radius.element.value).toBe('7')
      expect(wrapper.find<HTMLSelectElement>('#st-control-color').element.value).toBe(
        'var(--gb-data-cat-2)',
      )
      expect(wrapper.find('output[for="st-control-point-radius"]').text()).toBe('7')
    })

    it('shows the library default when a slider property is missing', () => {
      const wrapper = mountControls({})
      expect(wrapper.find<HTMLInputElement>('#st-control-line-width').element.value).toBe('2')
      expect(
        wrapper.find<HTMLButtonElement>('[aria-label="Grosor (px): volver al valor por defecto"]')
          .element.disabled,
      ).toBe(true)
    })

    it('edits a data expression with the data controls', () => {
      const wrapper = mountControls({
        point: { radius: { property: 'kind', match: { aforo: 4 }, default: 2 } },
      })
      expect(wrapper.find('[aria-label="Radio (px): propiedad"]').exists()).toBe(true)
      expect(wrapper.find('[aria-label="Radio (px) de aforo"]').exists()).toBe(true)
    })

    it('points to the JSON for an expression the controls cannot edit', () => {
      const wrapper = mountControls({ point: { color: { zoom: [[6, '#ffffff']] } } })
      expect(wrapper.find('#st-control-point-color').element.tagName).toBe('SELECT')
      expect(wrapper.text()).toContain('edítalo en el JSON')
    })

    it('edits a numeric zoom value with its stops instead of the JSON', () => {
      const wrapper = mountControls({
        point: {
          radius: {
            zoom: [
              [6, 2],
              [12, 12],
            ],
          },
        },
      })
      expect(wrapper.find('[aria-label="Radio (px) en zoom 12"]').exists()).toBe(true)
      expect(wrapper.text()).not.toContain('edítalo en el JSON')
    })
  })

  describe('changes', () => {
    it('emits a copy with the new slider value', async () => {
      const wrapper = mountControls()
      await wrapper.find('#st-control-point-radius').setValue('12')
      expect(lastChange(wrapper).point).toEqual({
        radius: 12,
        stroke: { color: '#ffffff', width: 1.5 },
      })
      expect(FIXED.point?.radius).toBe(7)
    })

    it('removes the property when reset to the default', async () => {
      const wrapper = mountControls()
      await wrapper.find('[aria-label="Grosor (px): volver al valor por defecto"]').trigger('click')
      expect(lastChange(wrapper).line).toBeUndefined()
    })

    it('switches a color to a theme token, a custom hex or back to inherited', async () => {
      const wrapper = mountControls({})
      const select = wrapper.find('#st-control-line-color')
      await select.setValue('var(--gb-data-cat-5)')
      expect(lastChange(wrapper)).toEqual({ line: { color: 'var(--gb-data-cat-5)' } })

      await select.setValue('custom')
      expect(lastChange(wrapper).line?.color).toMatch(/^#[0-9a-f]{6}$/i)

      await wrapper.setProps({ styleValue: { line: { color: '#123456' } } })
      const picker = wrapper.find('[aria-label="Color: color personalizado"]')
      expect((picker.element as HTMLInputElement).value).toBe('#123456')
      await picker.setValue('#abcdef')
      expect(lastChange(wrapper)).toEqual({ line: { color: '#abcdef' } })

      await wrapper.find('#st-control-line-color').setValue('')
      expect(lastChange(wrapper)).toEqual({})
    })

    it('sets and clears the dash pattern', async () => {
      const wrapper = mountControls()
      const select = wrapper.find('#st-control-line-dash')
      await select.setValue('3')
      expect(lastChange(wrapper).line).toEqual({ width: 3, dash: [1, 3] })

      await wrapper.find('#st-control-polygon-stroke-dash').setValue('0')
      expect(lastChange(wrapper).polygon).toEqual({ fillOpacity: 0.2, stroke: { width: 1 } })
    })
  })
})
