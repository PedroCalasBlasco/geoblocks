import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { StyleControlField } from '../types'
import StyleNumberControl from './StyleNumberControl.vue'

const FIELD: StyleControlField = {
  path: ['point', 'radius'],
  label: 'Radio (px)',
  kind: 'range',
  min: 1,
  max: 20,
  step: 0.5,
  fallback: 5,
}

const ZOOM_VALUE = {
  zoom: [
    [6, 2],
    [12, 12],
  ],
}

function mountControl(value: unknown) {
  return mount(StyleNumberControl, { props: { id: 'st-radius', field: FIELD, value } })
}

function lastChange(wrapper: ReturnType<typeof mountControl>): unknown {
  const events = wrapper.emitted('change') ?? []
  return events[events.length - 1]?.[0]
}

describe('StyleNumberControl', () => {
  describe('fixed mode', () => {
    it('shows a slider with the value, or the default when there is none', () => {
      expect(mountControl(7).find<HTMLInputElement>('#st-radius').element.value).toBe('7')
      expect(mountControl(undefined).find<HTMLInputElement>('#st-radius').element.value).toBe('5')
    })

    it('switches to zoom stops starting from the visible value', async () => {
      const wrapper = mountControl(7)
      await wrapper.find('[aria-label="Radio (px): modo"]').setValue('zoom')
      expect(lastChange(wrapper)).toEqual({
        zoom: [
          [6, 7],
          [12, 14],
        ],
      })
    })
  })

  describe('zoom mode', () => {
    it('lists one row per stop with its zoom and value', () => {
      const wrapper = mountControl(ZOOM_VALUE)
      expect(wrapper.find<HTMLSelectElement>('#st-radius').element.value).toBe('zoom')
      expect(wrapper.findAll('li')).toHaveLength(2)
      expect(
        wrapper.find<HTMLInputElement>('[aria-label="Radio (px) en zoom 12"]').element.value,
      ).toBe('12')
    })

    it('disables the zooms already used by another stop', () => {
      const wrapper = mountControl(ZOOM_VALUE)
      const first = wrapper.find('[aria-label="Radio (px): zoom de la parada 1"]')
      expect(first.find<HTMLOptionElement>('option[value="12"]').element.disabled).toBe(true)
      expect(first.find<HTMLOptionElement>('option[value="6"]').element.disabled).toBe(false)
    })

    it('emits the stops with a changed value or zoom', async () => {
      const wrapper = mountControl(ZOOM_VALUE)
      await wrapper.find('[aria-label="Radio (px) en zoom 6"]').setValue('3')
      expect(lastChange(wrapper)).toEqual({
        zoom: [
          [6, 3],
          [12, 12],
        ],
      })
      await wrapper.find('[aria-label="Radio (px): zoom de la parada 2"]').setValue('15')
      expect(lastChange(wrapper)).toEqual({
        zoom: [
          [6, 2],
          [15, 12],
        ],
      })
    })

    it('adds a stop and only lets a stop be removed while more than two remain', async () => {
      const wrapper = mountControl(ZOOM_VALUE)
      const remove = wrapper.find<HTMLButtonElement>('[aria-label="Quitar la parada de zoom 6"]')
      expect(remove.element.disabled).toBe(true)

      await wrapper.find('.st-number__add').trigger('click')
      expect(lastChange(wrapper)).toEqual({
        zoom: [
          [6, 2],
          [12, 12],
          [14, 12],
        ],
      })

      await wrapper.setProps({ value: lastChange(wrapper) })
      await wrapper.find('[aria-label="Quitar la parada de zoom 12"]').trigger('click')
      expect(lastChange(wrapper)).toEqual({
        zoom: [
          [6, 2],
          [14, 12],
        ],
      })
    })

    it('goes back to a fixed value taken from the first stop', async () => {
      const wrapper = mountControl(ZOOM_VALUE)
      await wrapper.find('[aria-label="Radio (px): modo"]').setValue('fixed')
      expect(lastChange(wrapper)).toBe(2)
    })
  })
})
