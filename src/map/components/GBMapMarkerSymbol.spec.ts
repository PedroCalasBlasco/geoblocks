import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { markerGeometry, type MarkerSymbol } from '@/map/utils/markerSymbol'
import GBMapMarkerSymbol from './GBMapMarkerSymbol.vue'

const ICON = 'M12 2L2 22h20z'
const MARKER: MarkerSymbol = {
  shape: 'pin',
  size: 20,
  color: 'rgb(255, 0, 0)',
  strokeColor: 'rgb(255, 255, 255)',
  strokeWidth: 2,
  icon: ICON,
  iconColor: 'rgb(0, 0, 255)',
  anchor: 'center',
  glow: '',
}

describe('GBMapMarkerSymbol', () => {
  it('draws the shape with its stroke and the icon on top, hidden from assistive technology', () => {
    const wrapper = mount(GBMapMarkerSymbol, { props: { symbol: MARKER } })
    const svg = wrapper.find('svg')
    expect(svg.attributes('aria-hidden')).toBe('true')
    const [shape, icon] = wrapper.findAll('path')
    expect(shape?.attributes()).toMatchObject({
      fill: 'rgb(255, 0, 0)',
      stroke: 'rgb(255, 255, 255)',
      'stroke-width': '2',
    })
    expect(icon?.attributes()).toMatchObject({ d: ICON, fill: 'rgb(0, 0, 255)' })
  })

  it('uses the marker box by default and scales it to the given width', () => {
    const { width, height } = markerGeometry(MARKER)
    const natural = mount(GBMapMarkerSymbol, { props: { symbol: MARKER } }).find('svg')
    expect(natural.attributes()).toMatchObject({
      width: String(width),
      height: String(height),
      viewBox: `0 0 ${width} ${height}`,
    })
    const half = mount(GBMapMarkerSymbol, { props: { symbol: MARKER, width: 10 } }).find('svg')
    expect(half.attributes('width')).toBe(String(width / 2))
  })

  it('applies the opacity to the whole marker', () => {
    const wrapper = mount(GBMapMarkerSymbol, { props: { symbol: MARKER, opacity: 0.4 } })
    expect(wrapper.find('svg').attributes('opacity')).toBe('0.4')
  })

  it('rotates the marker around its anchor, at the center of the box', () => {
    const { width, height } = markerGeometry(MARKER)
    const rotated = mount(GBMapMarkerSymbol, { props: { symbol: MARKER, rotation: 45 } })
    expect(rotated.find('g').attributes('transform')).toBe(`rotate(45 ${width / 2} ${height / 2})`)
    const straight = mount(GBMapMarkerSymbol, { props: { symbol: MARKER } })
    expect(straight.find('g').attributes('transform')).toBeUndefined()
  })

  it('draws only the shape when there is no icon', () => {
    const wrapper = mount(GBMapMarkerSymbol, { props: { symbol: { ...MARKER, icon: '' } } })
    expect(wrapper.findAll('path')).toHaveLength(1)
  })
})
