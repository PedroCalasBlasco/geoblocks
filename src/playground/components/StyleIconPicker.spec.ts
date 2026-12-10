import { mdiWaves } from '@mdi/js'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mdiIconNames } from '../utils/icons'
import StyleIconPicker from './StyleIconPicker.vue'

const SUGGESTIONS = [
  { label: 'Marcador', value: 'mdi:map-marker' },
  { label: 'Olas', value: 'mdi:waves' },
]

function mountPicker(value: unknown, unsetLabel?: string) {
  return mount(StyleIconPicker, {
    props: { label: 'Icono', value, suggestions: SUGGESTIONS, unsetLabel },
    attachTo: document.body,
  })
}

function lastChange(wrapper: ReturnType<typeof mountPicker>): unknown {
  const events = wrapper.emitted('change') ?? []
  return events[events.length - 1]?.[0]
}

async function loaded(): Promise<void> {
  await vi.waitFor(() => expect(mdiIconNames.value).not.toBeNull())
}

describe('StyleIconPicker', () => {
  describe('current icon', () => {
    it('names an MDI path by its MDI name', async () => {
      await loaded()
      expect(mountPicker(mdiWaves).find('.st-icon__name').text()).toBe('mdi:waves')
    })

    it('shows the unset text and no remove button without an icon', () => {
      const wrapper = mountPicker(undefined, 'Sin icono')
      expect(wrapper.find('.st-icon__name').text()).toBe('Sin icono')
      expect(wrapper.find('[aria-label="Icono: sin icono"]').exists()).toBe(false)
    })

    it('offers no remove button without an unset text', () => {
      expect(mountPicker('mdi:waves').find('[aria-label="Icono: sin icono"]').exists()).toBe(false)
    })
  })

  describe('panel', () => {
    it('opens with the suggestions and focuses the search', async () => {
      await loaded()
      const wrapper = mountPicker('mdi:waves')
      const toggle = wrapper.find('[aria-label="Icono: elegir icono"]')
      expect(toggle.attributes('aria-expanded')).toBe('false')
      await toggle.trigger('click')
      await vi.waitFor(() =>
        expect(document.activeElement).toBe(
          wrapper.find('[aria-label="Icono: buscar icono"]').element,
        ),
      )
      expect(toggle.attributes('aria-expanded')).toBe('true')
      const options = wrapper.findAll('.st-icon__option').map((o) => o.attributes('aria-label'))
      expect(options).toEqual(['mdi:map-marker', 'mdi:waves'])
      expect(wrapper.find('[aria-label="mdi:waves"]').attributes('aria-pressed')).toBe('true')
      wrapper.unmount()
    })

    it('searches every MDI icon, with or without the prefix, and caps the results', async () => {
      await loaded()
      const wrapper = mountPicker(undefined)
      await wrapper.find('[aria-label="Icono: elegir icono"]').trigger('click')
      const search = wrapper.find('[aria-label="Icono: buscar icono"]')

      await search.setValue('mdi:weather-pour')
      expect(wrapper.findAll('.st-icon__option').map((o) => o.attributes('aria-label'))).toContain(
        'mdi:weather-pouring',
      )

      await search.setValue('a')
      expect(wrapper.findAll('.st-icon__option')).toHaveLength(60)
      expect(wrapper.find('.st-icon__status').text()).toContain('afina la búsqueda')

      await search.setValue('zzzz-no-existe')
      expect(wrapper.find('.st-icon__status').text()).toBe('Ningún icono con ese nombre.')
      wrapper.unmount()
    })

    it('emits the picked icon by name and closes', async () => {
      await loaded()
      const wrapper = mountPicker(undefined)
      await wrapper.find('[aria-label="Icono: elegir icono"]').trigger('click')
      await wrapper.find('[aria-label="Icono: buscar icono"]').setValue('water-pump')
      await wrapper.find('[aria-label="mdi:water-pump"]').trigger('click')
      expect(lastChange(wrapper)).toBe('mdi:water-pump')
      expect(wrapper.find('.st-icon__panel').exists()).toBe(false)
      wrapper.unmount()
    })

    it('closes with Escape and returns the focus to its button', async () => {
      await loaded()
      const wrapper = mountPicker(undefined)
      const toggle = wrapper.find('[aria-label="Icono: elegir icono"]')
      await toggle.trigger('click')
      await wrapper.find('[aria-label="Icono: buscar icono"]').trigger('keydown', { key: 'Escape' })
      expect(wrapper.find('.st-icon__panel').exists()).toBe(false)
      expect(document.activeElement).toBe(toggle.element)
      wrapper.unmount()
    })
  })
})
