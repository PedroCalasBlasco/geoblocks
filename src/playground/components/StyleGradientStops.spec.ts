import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { GradientStop } from '../utils/styleControls'
import StyleGradientStops from './StyleGradientStops.vue'

const STOPS: GradientStop[] = [
  [0, 'var(--gb-data-seq-200)'],
  [1, 'var(--gb-data-seq-700)'],
]

function mountStops(stops: GradientStop[] = STOPS) {
  return mount(StyleGradientStops, { props: { stops } })
}

function lastChange(wrapper: ReturnType<typeof mountStops>): unknown {
  const events = wrapper.emitted('change') ?? []
  return events[events.length - 1]?.[0]
}

describe('StyleGradientStops', () => {
  it('lists each stop with its position and color', () => {
    const wrapper = mountStops()
    expect(wrapper.findAll('li')).toHaveLength(2)
    expect(
      wrapper.find<HTMLInputElement>('[aria-label="Posición de la parada 2 (0 a 1)"]').element
        .value,
    ).toBe('1')
    expect(wrapper.find<HTMLSelectElement>('[aria-label="Color en 0"]').element.value).toBe(
      'var(--gb-data-seq-200)',
    )
  })

  it('moves a stop, clamped to 0..1 and kept in order', async () => {
    const wrapper = mountStops()
    await wrapper.find('[aria-label="Posición de la parada 1 (0 a 1)"]').setValue('1.5')
    expect(wrapper.emitted('change')).toBeUndefined()

    const three = mountStops([...STOPS, [0.5, '#ffffff']])
    await three.find('[aria-label="Posición de la parada 3 (0 a 1)"]').setValue('0.25')
    expect(lastChange(three)).toEqual([
      [0, 'var(--gb-data-seq-200)'],
      [0.25, '#ffffff'],
      [1, 'var(--gb-data-seq-700)'],
    ])
  })

  it('puts a repeated position back in the field without emitting', async () => {
    const wrapper = mountStops()
    const input = wrapper.find<HTMLInputElement>('[aria-label="Posición de la parada 1 (0 a 1)"]')
    await input.setValue('1')
    expect(wrapper.emitted('change')).toBeUndefined()
    expect(input.element.value).toBe('0')
  })

  it('adds a stop in the middle of the widest gap and keeps at least two', async () => {
    const wrapper = mountStops()
    expect(
      wrapper.find<HTMLButtonElement>('[aria-label="Quitar la parada en 0"]').element.disabled,
    ).toBe(true)
    await wrapper.find('.st-stops__add').trigger('click')
    expect(lastChange(wrapper)).toEqual([
      [0, 'var(--gb-data-seq-200)'],
      [0.5, 'var(--gb-data-seq-200)'],
      [1, 'var(--gb-data-seq-700)'],
    ])
  })

  it('changes a color', async () => {
    const wrapper = mountStops()
    await wrapper.find('[aria-label="Color en 0"]').setValue('var(--gb-color-text)')
    expect(lastChange(wrapper)).toEqual([
      [0, 'var(--gb-color-text)'],
      [1, 'var(--gb-data-seq-700)'],
    ])
  })
})
