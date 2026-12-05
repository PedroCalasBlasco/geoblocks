import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import MapPointPopup from './MapPointPopup.vue'
import type { PointAddress } from '@/map/types/pointPopup'

const PLACEMENT = { x: 120, y: 240, side: 'above' as const }

function mountPopup(props: Partial<InstanceType<typeof MapPointPopup>['$props']> = {}) {
  return mount(MapPointPopup, { props: { placement: PLACEMENT, theme: 'dark', ...props } })
}

describe('MapPointPopup', () => {
  it('is a tooltip placed at the point, above it', () => {
    const wrapper = mountPopup()
    expect(wrapper.attributes('role')).toBe('tooltip')
    expect(wrapper.attributes('style')).toContain('left: 120px')
    expect(wrapper.attributes('style')).toContain('top: 240px')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['gb-point-popup--above', 'gb-point-popup--dark']),
    )
  })

  it('goes below the point and follows the light theme', () => {
    const wrapper = mountPopup({ placement: { ...PLACEMENT, side: 'below' }, theme: 'light' })
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['gb-point-popup--below', 'gb-point-popup--light']),
    )
  })

  it('shows the coordinates and the detail', () => {
    const wrapper = mountPopup({ coordinates: { lat: '40° N', lng: '3° O' }, detail: '± 12 m' })
    expect(wrapper.get('.gb-point-popup__coordinates').text()).toBe('40° N, 3° O')
    expect(wrapper.get('.gb-point-popup__detail').text()).toBe('± 12 m')
    expect(wrapper.find('.gb-point-popup__address').exists()).toBe(false)
  })

  it.each<[PointAddress, string, boolean]>([
    [{ status: 'ready', label: 'Calle Mayor, 1' }, 'Calle Mayor, 1', false],
    [{ status: 'loading' }, 'Buscando dirección…', true],
    [{ status: 'idle' }, 'Buscando dirección…', true],
    [{ status: 'missing' }, 'Dirección no disponible', true],
  ])('shows the address %o as %s', (address, text, isPending) => {
    const element = mountPopup({ address }).get('.gb-point-popup__address')
    expect(element.text()).toBe(text)
    expect(element.classes().includes('gb-point-popup__address--pending')).toBe(isPending)
  })
})
