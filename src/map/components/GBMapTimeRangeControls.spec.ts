import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import type { TimeRangeProps } from '@/map/types/TimeRangeProps'
import GBMapTimeRangeControls from './GBMapTimeRangeControls.vue'

/** Cinco instantes cada 6 horas, desde el 18 de octubre de 2026 (domingo) a las 00:00, hora local. */
const timeline = Array.from({ length: 5 }, (_, index) => new Date(2026, 9, 18, index * 6))

function mountRange(props: Partial<TimeRangeProps> = {}) {
  return mount(GBMapTimeRangeControls, { props: { timeline, currentRange: [1, 3], ...props } })
}

function textsOf(wrapper: ReturnType<typeof mountRange>, element: string): string[] {
  return wrapper.findAll(`.gb-time-range-controls__${element}`).map((node) => node.text())
}

function limitsOf(wrapper: ReturnType<typeof mountRange>): string[] {
  return wrapper.findAll('.gb-time-range-controls__range span').map((node) => node.text())
}

function valueTextsOf(wrapper: ReturnType<typeof mountRange>): (string | undefined)[] {
  return wrapper.findAll('input').map((input) => input.attributes('aria-valuetext'))
}

describe('GBMapTimeRangeControls', () => {
  describe('date formats', () => {
    it('shows date, time and limits with the default formats', () => {
      const wrapper = mountRange()
      expect(textsOf(wrapper, 'date')).toEqual(['18 oct 2026', '18 oct 2026'])
      expect(textsOf(wrapper, 'hour')).toEqual(['06:00', '18:00'])
      expect(limitsOf(wrapper)).toEqual(['18 oct, 00:00', '19 oct, 00:00'])
    })

    it('accepts presets, Intl options and date-fns patterns', () => {
      const wrapper = mountRange({
        dateFormat: { pattern: 'EEEE d' },
        timeFormat: { pattern: "H 'h'" },
        limitsFormat: 'date',
      })
      expect(textsOf(wrapper, 'date')).toEqual(['domingo 18', 'domingo 18'])
      expect(textsOf(wrapper, 'hour')).toEqual(['6 h', '18 h'])
      expect(limitsOf(wrapper)).toEqual(['18/10/2026', '19/10/2026'])
      expect(valueTextsOf(wrapper)).toEqual(['domingo 18 6 h', 'domingo 18 18 h'])
      expect(textsOf(mountRange({ dateFormat: { year: 'numeric' } }), 'date')[0]).toBe('2026')
    })

    it('hides the time with timeFormat false, also for screen readers', () => {
      const wrapper = mountRange({ timeFormat: false })
      expect(textsOf(wrapper, 'hour')).toEqual([])
      expect(valueTextsOf(wrapper)).toEqual(['18 oct 2026', '18 oct 2026'])
    })

    it('follows the active locale', () => {
      const wrapper = mount(
        defineComponent({
          setup() {
            provideLocale('en')
            return () =>
              h(GBMapTimeRangeControls, {
                timeline,
                currentRange: [1, 3],
                dateFormat: { pattern: 'EEEE d' },
              })
          },
        }),
      )
      expect(wrapper.find('.gb-time-range-controls__date').text()).toBe('Sunday 18')
    })

    it('renders empty texts without a timeline', () => {
      const wrapper = mountRange({ timeline: [], currentRange: [0, 0] })
      expect(textsOf(wrapper, 'date')).toEqual(['', ''])
      expect(limitsOf(wrapper)).toEqual(['', ''])
      expect(wrapper.findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(
        true,
      )
    })
  })

  describe('appearance', () => {
    it('applies the accent and track colors', () => {
      const style = mountRange({ accentColor: '#ff0000', trackColor: '#334155' }).attributes(
        'style',
      )
      expect(style).toContain('--gb-color-primary: #ff0000')
      expect(style).toContain('--gb-time-range-track: #334155')
    })

    it('leaves the colors to the theme when they are not set', () => {
      expect(mountRange().attributes('style') ?? '').not.toContain('--gb-')
    })

    it.each<[[number, number], string, string]>([
      [[0, 4], '0', '1'],
      [[1, 3], '0.25', '0.75'],
      [[2, 2], '0.5', '0.5'],
    ])('places the selected bar for the range %j', (currentRange, start, end) => {
      const track = mountRange({ currentRange }).find('.gb-time-range-controls__slider-track')
      const { style } = track.element as HTMLElement
      expect(style.getPropertyValue('--gb-time-range-start')).toBe(start)
      expect(style.getPropertyValue('--gb-time-range-end')).toBe(end)
    })

    it('uses the theme prop over the provided theme', () => {
      const wrapper = mount(
        defineComponent({
          setup() {
            provideTheme('light')
            return () => [
              h(GBMapTimeRangeControls, { timeline, currentRange: [0, 1] }),
              h(GBMapTimeRangeControls, { timeline, currentRange: [0, 1], theme: 'dark' }),
            ]
          },
        }),
      )
      const [inherited, own] = wrapper.findAll('.gb-time-range-controls')
      expect(inherited!.classes()).toContain('gb-time-range-controls--light')
      expect(own!.classes()).toContain('gb-time-range-controls--dark')
    })
  })

  describe('range', () => {
    it('keeps each handle from crossing the other', async () => {
      const wrapper = mountRange()
      const [start, end] = wrapper.findAll('input')
      await start!.setValue(4)
      await end!.setValue(0)
      expect(wrapper.emitted('update:currentRange')).toEqual([[[3, 3]], [[1, 1]]])
    })

    it('emits range-changed with the new instants', async () => {
      const wrapper = mountRange()
      await wrapper.setProps({ currentRange: [0, 3] })
      expect(wrapper.emitted('range-changed')).toEqual([[{ start: timeline[0], end: timeline[3] }]])
    })
  })
})
