import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { StyleControlField } from '../types'
import type { ZoomStop } from '../utils/styleControls'
import StyleZoomStops from './StyleZoomStops.vue'

const FIELD: StyleControlField = {
  path: ['point', 'radius'],
  label: 'Radio (px)',
  kind: 'range',
  min: 1,
  max: 20,
  step: 0.5,
  fallback: 5,
}

const STOPS: ZoomStop[] = [
  [6, 2],
  [12, 12],
]

function mountStops(stops: ZoomStop[] = STOPS) {
  return mount(StyleZoomStops, { props: { field: FIELD, stops } })
}

function lastChange(wrapper: ReturnType<typeof mountStops>): unknown {
  const events = wrapper.emitted('change') ?? []
  return events[events.length - 1]?.[0]
}

describe('StyleZoomStops', () => {
  it('lists one row per stop with its zoom and value', () => {
    const wrapper = mountStops()
    expect(wrapper.findAll('li')).toHaveLength(2)
    expect(
      wrapper.find<HTMLInputElement>('[aria-label="Radio (px) en zoom 12"]').element.value,
    ).toBe('12')
  })

  it('disables the zooms already used by another stop', () => {
    const first = mountStops().find('[aria-label="Radio (px): zoom de la parada 1"]')
    expect(first.find<HTMLOptionElement>('option[value="12"]').element.disabled).toBe(true)
    expect(first.find<HTMLOptionElement>('option[value="6"]').element.disabled).toBe(false)
  })

  it('emits the stops with a changed value or zoom', async () => {
    const wrapper = mountStops()
    await wrapper.find('[aria-label="Radio (px) en zoom 6"]').setValue('3')
    expect(lastChange(wrapper)).toEqual([
      [6, 3],
      [12, 12],
    ])
    await wrapper.find('[aria-label="Radio (px): zoom de la parada 2"]').setValue('15')
    expect(lastChange(wrapper)).toEqual([
      [6, 2],
      [15, 12],
    ])
  })

  it('adds a stop and only lets a stop be removed while more than two remain', async () => {
    const wrapper = mountStops()
    const remove = wrapper.find<HTMLButtonElement>('[aria-label="Quitar la parada de zoom 6"]')
    expect(remove.element.disabled).toBe(true)

    await wrapper.find('.st-stops__add').trigger('click')
    expect(lastChange(wrapper)).toEqual([
      [6, 2],
      [12, 12],
      [14, 12],
    ])

    await wrapper.setProps({ stops: lastChange(wrapper) as ZoomStop[] })
    await wrapper.find('[aria-label="Quitar la parada de zoom 12"]').trigger('click')
    expect(lastChange(wrapper)).toEqual([
      [6, 2],
      [14, 12],
    ])
  })

  it('disables adding once the last stop reaches the maximum zoom', () => {
    const wrapper = mountStops([
      [6, 2],
      [22, 12],
    ])
    expect(wrapper.find<HTMLButtonElement>('.st-stops__add').element.disabled).toBe(true)
  })
})
