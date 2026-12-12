import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import type { MapAdapter } from '@/map/types/map'
import type { MapButtonSize } from '@/map/types/mapButton'
import GBMapAddressSearch from './GBMapAddressSearch.vue'
import GBMapButtonToggle from './GBMapButtonToggle.vue'
import GBMapElevationProfile from './GBMapElevationProfile.vue'
import GBMapExport from './GBMapExport.vue'
import GBMapFullscreenButton from './GBMapFullscreenButton.vue'
import GBMapGoToCoordinates from './GBMapGoToCoordinates.vue'
import GBMapLocateButton from './GBMapLocateButton.vue'
import GBMapMeasure from './GBMapMeasure.vue'
import GBMapMinimap from './GBMapMinimap.vue'
import GBMapReverseGeocode from './GBMapReverseGeocode.vue'
import GBMapZoomControls from './GBMapZoomControls.vue'

/*
 * La prop `size` es la misma en todos los widgets que son botones: se prueba
 * aquí de una vez, para que ninguno se quede con otra escala.
 */

const mapAdapter: MapAdapter = {
  getZoom: () => 10,
  setZoom: vi.fn(),
  getCenter: () => ({ lat: 40, lng: -3 }),
  on: vi.fn(),
  off: vi.fn(),
}

/** Cada widget con su clase raíz y las props que necesita para montarse. */
const ICON_WIDGETS: [string, Component, string, object][] = [
  ['GBMapAddressSearch', GBMapAddressSearch, 'gb-address', {}],
  ['GBMapElevationProfile', GBMapElevationProfile, 'gb-elevation', { elevation: vi.fn() }],
  ['GBMapExport', GBMapExport, 'gb-map-export', {}],
  ['GBMapFullscreenButton', GBMapFullscreenButton, 'gb-fullscreen', {}],
  ['GBMapGoToCoordinates', GBMapGoToCoordinates, 'gb-goto', {}],
  ['GBMapLocateButton', GBMapLocateButton, 'gb-locate', { locate: vi.fn() }],
  ['GBMapMeasure', GBMapMeasure, 'gb-measure', {}],
  ['GBMapMinimap', GBMapMinimap, 'gb-map-minimap', {}],
  ['GBMapReverseGeocode', GBMapReverseGeocode, 'gb-reverse', {}],
  ['GBMapZoomControls', GBMapZoomControls, 'gb-zoom', {}],
]

const mounted: VueWrapper[] = []

function mountSized(component: Component, props: object, size?: MapButtonSize) {
  const wrapper = mount(component, { props: { mapAdapter, ...props, ...(size && { size }) } })
  mounted.push(wrapper)
  return wrapper
}

function iconWidth(wrapper: VueWrapper): number {
  return Number.parseInt(wrapper.get('button .gb-icon').attributes('width') ?? '', 10)
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('map button sizes', () => {
  describe.each(ICON_WIDGETS)('%s', (_name, component, rootClass, props) => {
    it('is medium by default', () => {
      expect(mountSized(component, props).classes()).toContain(`${rootClass}--md`)
    })

    it('scales the button and its icon', () => {
      const sizes: MapButtonSize[] = ['sm', 'md', 'lg']
      const widths = sizes.map((size) => {
        const wrapper = mountSized(component, props, size)
        expect(wrapper.classes()).toContain(`${rootClass}--${size}`)
        return iconWidth(wrapper)
      })
      expect(widths[1]! - widths[0]!).toBe(4)
      expect(widths[2]! - widths[1]!).toBe(4)
    })
  })

  it('also applies to GBMapButtonToggle', () => {
    const options = [{ value: 'lluvia', label: 'Lluvia' }]
    expect(mountSized(GBMapButtonToggle, { options }).classes()).toContain('gb-button-toggle--md')
    expect(mountSized(GBMapButtonToggle, { options }, 'lg').classes()).toContain(
      'gb-button-toggle--lg',
    )
  })
})
