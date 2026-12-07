import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import type { LayerStyle } from '@/map/types/style'
import type { TestbedDataset } from '../utils/styleTestbedData'
import { TESTBED_DATA } from '../utils/styleTestbedData'
import StyleThumbnail from './StyleThumbnail.vue'

async function mountThumbnail(styleValue: LayerStyle, dataset: TestbedDataset) {
  const wrapper = mount(StyleThumbnail, { props: { styleValue, dataset } })
  await nextTick()
  return wrapper
}

describe('StyleThumbnail', () => {
  it('draws a circle per station with its style', async () => {
    const wrapper = await mountThumbnail(
      { point: { radius: 6, color: 'rgb(255, 0, 0)' } },
      'stations',
    )
    const circles = wrapper.findAll('circle')
    expect(circles).toHaveLength(TESTBED_DATA.stations.features.length)
    expect(circles[0]?.attributes('r')).toBe('3')
    expect(circles[0]?.attributes('style')).toContain('fill: rgb(255, 0, 0)')
  })

  it('draws rivers as unfilled paths and basins as closed, filled paths', async () => {
    const rivers = await mountThumbnail({ line: { color: 'blue' } }, 'rivers')
    const river = rivers.find('path')
    expect(river.attributes('d')).toMatch(/^M[\d. ]+L/)
    expect(river.attributes('style')).toContain('fill: none')

    const basins = await mountThumbnail({ polygon: { fill: 'rgb(0, 128, 0)' } }, 'basins')
    const basin = basins.find('path')
    expect(basin.attributes('d')).toMatch(/Z$/)
    expect(basin.attributes('style')).toContain('fill: rgb(0, 128, 0)')
  })

  it('evaluates data-driven values like the map does', async () => {
    const wrapper = await mountThumbnail(
      {
        point: {
          color: {
            property: 'kind',
            match: { aforo: 'rgb(255, 0, 0)' },
            default: 'rgb(128, 128, 128)',
          },
        },
      },
      'stations',
    )
    const fills = wrapper.findAll('circle').map((circle) => circle.attributes('style'))
    expect(fills.some((style) => style?.includes('fill: rgb(255, 0, 0)'))).toBe(true)
    expect(fills.some((style) => style?.includes('fill: rgb(128, 128, 128)'))).toBe(true)
  })

  it('draws a sample of large datasets', async () => {
    const wrapper = await mountThumbnail({}, 'stress')
    expect(wrapper.findAll('circle')).toHaveLength(600)
  })

  it('stays inside its view box', async () => {
    const wrapper = await mountThumbnail({}, 'stations')
    for (const circle of wrapper.findAll('circle')) {
      expect(Number(circle.attributes('cx'))).toBeGreaterThanOrEqual(0)
      expect(Number(circle.attributes('cx'))).toBeLessThanOrEqual(84)
      expect(Number(circle.attributes('cy'))).toBeGreaterThanOrEqual(0)
      expect(Number(circle.attributes('cy'))).toBeLessThanOrEqual(50)
    }
  })

  it('is decorative for assistive technology', async () => {
    const wrapper = await mountThumbnail({}, 'stations')
    expect(wrapper.find('svg').attributes('aria-hidden')).toBe('true')
  })
})
