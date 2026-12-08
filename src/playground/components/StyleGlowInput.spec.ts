import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import StyleGlowInput from './StyleGlowInput.vue'

function mountGlow(value: unknown) {
  return mount(StyleGlowInput, {
    props: { id: 'st-glow', label: 'Brillo', value, unsetLabel: 'Por defecto (sin brillo)' },
  })
}

function lastChange(wrapper: ReturnType<typeof mountGlow>): unknown {
  const events = wrapper.emitted('change') ?? []
  return events[events.length - 1]?.[0]
}

describe('StyleGlowInput', () => {
  it.each([
    [undefined, ''],
    [false, 'none'],
    [true, 'own'],
    ['#ff0000', 'color'],
  ])('shows %j as %s', (value, expected) => {
    expect(mountGlow(value).find<HTMLSelectElement>('#st-glow').element.value).toBe(expected)
  })

  it('names the library default in the unset option', () => {
    expect(mountGlow(undefined).find('option').text()).toBe('Por defecto (sin brillo)')
  })

  it.each([
    ['none', false],
    ['own', true],
    ['color', 'var(--gb-color-primary)'],
    ['', undefined],
  ])('emits %s as %j', async (mode, expected) => {
    const wrapper = mountGlow('#123456')
    await wrapper.find('#st-glow').setValue(mode)
    expect(lastChange(wrapper)).toBe(expected)
  })

  it('edits the glow color only when it is a color', async () => {
    expect(mountGlow(true).find('[aria-label="Brillo: color"]').exists()).toBe(false)
    const wrapper = mountGlow('var(--gb-color-primary)')
    await wrapper.find('[aria-label="Brillo: color"]').setValue('var(--gb-data-cat-3)')
    expect(lastChange(wrapper)).toBe('var(--gb-data-cat-3)')
  })
})
