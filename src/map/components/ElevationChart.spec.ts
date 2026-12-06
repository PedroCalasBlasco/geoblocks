import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ElevationChart from './ElevationChart.vue'
import type { ElevationProfile } from '@/map/types/ElevationProfileProps'
import { buildProfile } from '@/map/utils/elevation'

const PROFILE: ElevationProfile = buildProfile(
  {
    coordinates: [
      { lat: 40, lng: -4 },
      { lat: 40, lng: -3.95 },
      { lat: 40, lng: -3.9 },
    ],
    distances: [0, 4250, 8500],
  },
  [700, 1250, 900],
)

const plain = (text: string | undefined) => text?.replace(/\s/g, ' ')

function mountChart(
  props: Partial<{ activeIndex: number | null; units: 'metric' | 'imperial' }> = {},
) {
  return mount(ElevationChart, {
    props: { profile: PROFILE, activeIndex: null, units: 'metric', height: 120, ...props },
  })
}

describe('ElevationChart', () => {
  it('labels the highest and lowest heights and the length', () => {
    const wrapper = mountChart()
    expect(
      wrapper.findAll('.gb-elevation-chart__y span').map((span) => plain(span.text())),
    ).toEqual(['1250 m', '700 m'])
    expect(plain(wrapper.get('.gb-elevation-chart__x').text())).toContain('8,5 km')
  })

  it('draws the profile', () => {
    expect(mountChart().get('.gb-elevation-chart__line').attributes('d')).toMatch(/^M0,/)
  })

  it('is a slider that says the distance and height of the marked point', () => {
    const slider = mountChart({ activeIndex: 1 }).get('[role="slider"]')
    expect(slider.attributes()).toMatchObject({ 'aria-valuemax': '2', 'aria-valuenow': '1' })
    expect(plain(slider.attributes('aria-valuetext'))).toBe('4,25 km: 1250 m')
  })

  it('shows heights in feet with imperial units', () => {
    const wrapper = mountChart({ units: 'imperial' })
    expect(plain(wrapper.get('.gb-elevation-chart__y').text())).toContain('4101 ft')
  })

  it('moves the marked point with the keys', async () => {
    const wrapper = mountChart()
    const slider = wrapper.get('[role="slider"]')
    await slider.trigger('keydown', { key: 'ArrowRight' })
    await wrapper.setProps({ activeIndex: 0 })
    await slider.trigger('keydown', { key: 'End' })
    await wrapper.setProps({ activeIndex: 2 })
    await slider.trigger('keydown', { key: 'ArrowLeft' })
    await slider.trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('update:activeIndex')).toEqual([[0], [2], [1], [null]])
  })

  it('does not move past the ends', async () => {
    const wrapper = mountChart({ activeIndex: 0 })
    await wrapper.get('[role="slider"]').trigger('keydown', { key: 'ArrowLeft' })
    expect(wrapper.emitted('update:activeIndex')).toBeUndefined()
  })

  it('marks the point under the pointer and unmarks it when the pointer leaves', async () => {
    const wrapper = mountChart()
    const plot = wrapper.get('[role="slider"]')
    plot.element.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect
    await plot.trigger('pointermove', { clientX: 190 })
    await wrapper.setProps({ activeIndex: 2 })
    await plot.trigger('pointerleave')
    expect(wrapper.emitted('update:activeIndex')).toEqual([[2], [null]])
  })

  it('shows the cursor and the tooltip only with a marked point', async () => {
    const wrapper = mountChart()
    expect(wrapper.find('.gb-elevation-chart__cursor').exists()).toBe(false)
    await wrapper.setProps({ activeIndex: 2 })
    expect(wrapper.find('.gb-elevation-chart__tooltip--flip').exists()).toBe(true)
  })
})
