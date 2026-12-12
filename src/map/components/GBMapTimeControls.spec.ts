import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { provideLocale } from '@/core/composables/useLocale'
import { provideTheme } from '@/core/composables/useTheme'
import type { TimelineProps } from '@/map/types/TimelineProps'
import GBMapTimeControls from './GBMapTimeControls.vue'

/** Cinco instantes cada 6 horas, desde el 18 de octubre de 2026 (domingo) a las 00:00, hora local. */
const timeline = Array.from({ length: 5 }, (_, index) => new Date(2026, 9, 18, index * 6))
const STEP_MS = 1000

const mounted: VueWrapper[] = []

function mountControls(props: Partial<TimelineProps> = {}) {
  const wrapper = mount(GBMapTimeControls, {
    props: { timeline, currentTimeIndex: 1, isPlaying: false, stepMs: STEP_MS, ...props },
  })
  mounted.push(wrapper)
  return wrapper
}

function limitsOf(wrapper: ReturnType<typeof mountControls>): string[] {
  return wrapper.findAll('.gb-time-controls__range span').map((node) => node.text())
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.useRealTimers()
})

describe('GBMapTimeControls', () => {
  describe('date formats', () => {
    it('shows date, time and limits with the default formats', () => {
      const wrapper = mountControls()
      expect(wrapper.get('.gb-time-controls__date').text()).toBe('18 oct 2026')
      expect(wrapper.get('.gb-time-controls__hour').text()).toBe('06:00')
      expect(limitsOf(wrapper)).toEqual(['18 oct, 00:00', '19 oct, 00:00'])
    })

    it('accepts presets and date-fns patterns', () => {
      const wrapper = mountControls({
        dateFormat: { pattern: 'EEEE d' },
        timeFormat: { pattern: "H 'h'" },
        limitsFormat: 'date',
      })
      expect(wrapper.get('input').attributes('aria-valuetext')).toBe('domingo 18 6 h')
      expect(limitsOf(wrapper)).toEqual(['18/10/2026', '19/10/2026'])
    })

    it('hides the time with timeFormat false, also for screen readers', () => {
      const wrapper = mountControls({ timeFormat: false })
      expect(wrapper.find('.gb-time-controls__hour').exists()).toBe(false)
      expect(wrapper.get('input').attributes('aria-valuetext')).toBe('18 oct 2026')
    })

    it('follows the active locale', () => {
      const wrapper = mount(
        defineComponent({
          setup() {
            provideLocale('en')
            return () =>
              h(GBMapTimeControls, {
                timeline,
                currentTimeIndex: 0,
                isPlaying: false,
                dateFormat: { pattern: 'EEEE d' },
              })
          },
        }),
      )
      expect(wrapper.get('.gb-time-controls__date').text()).toBe('Sunday 18')
    })

    it('renders empty texts without a timeline', () => {
      const wrapper = mountControls({ timeline: [], currentTimeIndex: 0 })
      expect(wrapper.get('.gb-time-controls__date').text()).toBe('')
      expect(limitsOf(wrapper)).toEqual(['', ''])
    })
  })

  describe('appearance', () => {
    it('applies the accent and track colors', () => {
      const style = mountControls({ accentColor: '#ff0000', trackColor: '#334155' }).attributes(
        'style',
      )
      expect(style).toContain('--gb-color-primary: #ff0000')
      expect(style).toContain('--gb-time-track: #334155')
    })

    it('leaves the colors to the theme when they are not set', () => {
      expect(mountControls().attributes('style') ?? '').not.toContain('--gb-')
    })

    it.each([
      [0, '0'],
      [1, '0.25'],
      [4, '1'],
    ])('fills the bar up to the instant %i', (currentTimeIndex, progress) => {
      const { style } = mountControls({ currentTimeIndex }).get('input').element
      expect(style.getPropertyValue('--gb-time-progress')).toBe(progress)
    })

    it('uses the theme prop over the provided theme', () => {
      const base = { timeline, currentTimeIndex: 0, isPlaying: false }
      const wrapper = mount(
        defineComponent({
          setup() {
            provideTheme('light')
            return () => [
              h(GBMapTimeControls, base),
              h(GBMapTimeControls, { ...base, theme: 'dark' }),
            ]
          },
        }),
      )
      const [inherited, own] = wrapper.findAll('.gb-time-controls')
      expect(inherited!.classes()).toContain('gb-time-controls--light')
      expect(own!.classes()).toContain('gb-time-controls--dark')
    })
  })

  describe('playback', () => {
    it('emits the index of the slider', async () => {
      const wrapper = mountControls()
      await wrapper.get('input').setValue(3)
      expect(wrapper.emitted('update:currentTimeIndex')).toEqual([[3]])
    })

    it('advances while playing and goes back to the start at the end', async () => {
      const wrapper = mountControls({ isPlaying: true, currentTimeIndex: 3 })
      vi.advanceTimersByTime(STEP_MS)
      await wrapper.setProps({ currentTimeIndex: 4 })
      vi.advanceTimersByTime(STEP_MS)
      expect(wrapper.emitted('update:currentTimeIndex')).toEqual([[4], [0]])
    })
  })
})
