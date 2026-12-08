import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { StyleControlField } from '../types'
import {
  summarizeProperties,
  type InterpolateValue,
  type MatchValue,
  type StepsValue,
} from '../utils/styleDataControls'
import StyleDataControl from './StyleDataControl.vue'

const COLOR: StyleControlField = { path: ['point', 'color'], label: 'Color', kind: 'color' }
const WIDTH: StyleControlField = {
  path: ['line', 'width'],
  label: 'Grosor',
  kind: 'range',
  min: 0.5,
  max: 12,
  step: 0.5,
  fallback: 2,
}

const PROPERTIES = summarizeProperties([
  { properties: { kind: 'aforo', flow: 10, order: 1 } },
  { properties: { kind: 'embalse', flow: 500, order: 3 } },
  { properties: { kind: 'pluviometro', order: 2 } },
])

const MATCH: MatchValue = {
  property: 'kind',
  match: { aforo: 'var(--gb-data-cat-1)', embalse: 'var(--gb-data-cat-2)' },
  default: '#9ca3af',
  legend: { title: 'Tipo' },
}
const STEPS: StepsValue = {
  property: 'order',
  steps: [
    [2, 3],
    [3, 6],
  ],
  default: 1,
}
const RAMP: InterpolateValue = {
  property: 'flow',
  interpolate: [
    [0, 'var(--gb-data-seq-200)'],
    [600, 'var(--gb-data-seq-700)'],
  ],
}

function mountData(value: MatchValue | StepsValue | InterpolateValue, field = COLOR) {
  return mount(StyleDataControl, { props: { field, value, properties: PROPERTIES } })
}

function lastChange(wrapper: ReturnType<typeof mountData>): unknown {
  const events = wrapper.emitted('change') ?? []
  return events[events.length - 1]?.[0]
}

describe('StyleDataControl', () => {
  describe('property', () => {
    it('offers only the properties that suit the mode', () => {
      const options = (value: MatchValue | StepsValue | InterpolateValue) =>
        mountData(value)
          .find('[aria-label="Color: propiedad"]')
          .findAll('option')
          .map((o) => o.text())
      expect(options(MATCH)).toEqual(['kind', 'flow', 'order'])
      expect(options(RAMP)).toEqual(['flow', 'order'])
    })

    it('flags a property missing from the data', () => {
      const wrapper = mountData({ ...RAMP, property: 'depth' })
      expect(wrapper.find('option[disabled]').text()).toContain('depth (no está en los datos)')
    })

    it('rebuilds the value for another property', async () => {
      const wrapper = mountData(RAMP)
      await wrapper.find('[aria-label="Color: propiedad"]').setValue('order')
      expect(lastChange(wrapper)).toEqual({
        property: 'order',
        interpolate: [
          [1, 'var(--gb-data-seq-200)'],
          [3, 'var(--gb-data-seq-700)'],
        ],
      })
    })
  })

  describe('categories', () => {
    it('edits, removes and keeps the legend of each category', async () => {
      const wrapper = mountData(MATCH)
      expect(wrapper.findAll('ul li')).toHaveLength(2)

      await wrapper.find('[aria-label="Color de aforo"]').setValue('var(--gb-data-cat-5)')
      expect(lastChange(wrapper)).toEqual({
        ...MATCH,
        match: { aforo: 'var(--gb-data-cat-5)', embalse: 'var(--gb-data-cat-2)' },
      })

      await wrapper.find('[aria-label="Quitar la categoría embalse"]').trigger('click')
      expect(lastChange(wrapper)).toEqual({ ...MATCH, match: { aforo: 'var(--gb-data-cat-1)' } })
    })

    it('adds a missing category from the data with the next palette color', async () => {
      const wrapper = mountData(MATCH)
      const add = wrapper.find<HTMLSelectElement>('[aria-label="Color: añadir categoría"]')
      expect(add.findAll('option').map((o) => o.text())).toEqual([
        'Añadir categoría…',
        'pluviometro',
      ])
      await add.setValue('pluviometro')
      expect((lastChange(wrapper) as MatchValue).match.pluviometro).toBe('var(--gb-data-cat-3)')
      expect(add.element.value).toBe('')
    })

    it('edits the color of the rest of categories', async () => {
      const wrapper = mountData(MATCH)
      await wrapper.find('[aria-label="Color: resto"]').setValue('var(--gb-data-cat-8)')
      expect(lastChange(wrapper)).toMatchObject({ default: 'var(--gb-data-cat-8)' })
    })
  })

  describe('classes and ramps', () => {
    it('edits a threshold, keeping the stops sorted', async () => {
      const wrapper = mountData(STEPS, WIDTH)
      await wrapper.find('[aria-label="Grosor: corte 1"]').setValue('5')
      expect(lastChange(wrapper)).toEqual({
        ...STEPS,
        steps: [
          [3, 6],
          [5, 3],
        ],
      })
    })

    it('edits the value below the first threshold', async () => {
      const wrapper = mountData(STEPS, WIDTH)
      await wrapper.find('[aria-label="Grosor: por debajo"]').setValue('2.5')
      expect(lastChange(wrapper)).toMatchObject({ default: 2.5 })
    })

    it('adds a class and keeps at least one', async () => {
      const wrapper = mountData(STEPS, WIDTH)
      await wrapper.find('.st-stops__add').trigger('click')
      expect((lastChange(wrapper) as StepsValue).steps.at(-1)).toEqual([4, 6])

      const single = mountData({ ...STEPS, steps: [[2, 3]] }, WIDTH)
      expect(
        single.find<HTMLButtonElement>('[aria-label="Quitar el corte 2"]').element.disabled,
      ).toBe(true)
    })

    it('keeps at least two stops in a ramp and has no default row', () => {
      const wrapper = mountData(RAMP)
      expect(
        wrapper.find<HTMLButtonElement>('[aria-label="Quitar el valor 0"]').element.disabled,
      ).toBe(true)
      expect(wrapper.find('[aria-label="Color: resto"]').exists()).toBe(false)
      expect(wrapper.find('.st-stops__add').text()).toBe('Añadir parada')
    })
  })

  describe('icons', () => {
    it('picks the icon of each category with the icon search', () => {
      const ICON: StyleControlField = {
        path: ['point', 'icon'],
        label: 'Icono',
        kind: 'icon',
        options: [{ label: 'Marcador', value: 'mdi:map-marker' }],
      }
      const wrapper = mountData(
        { property: 'kind', match: { aforo: 'mdi:gauge' }, default: 'mdi:map-marker' },
        ICON,
      )
      expect(wrapper.find('[aria-label="Icono de aforo: elegir icono"]').exists()).toBe(true)
      expect(wrapper.findAll('.st-icon__name').map((n) => n.text())).toEqual([
        'mdi:gauge',
        'mdi:map-marker',
      ])
    })
  })
})
