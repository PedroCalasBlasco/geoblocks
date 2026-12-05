import { describe, expect, it } from 'vitest'
import { defineComponent, h, shallowRef, type ComputedRef } from 'vue'
import { mount } from '@vue/test-utils'
import type { Geocoder } from '@/map/types/geocoding'
import { provideGeocoder, useGeocoder } from './useGeocoder'

function fakeGeocoder(name: string): Geocoder {
  return {
    attribution: name,
    search: async () => [],
    reverse: async () => null,
  }
}

/** Monta un hijo que resuelve el geocodificador, bajo un padre que puede proveer uno. */
function resolveIn(provided: Geocoder | null, explicit: () => Geocoder | undefined) {
  let resolved: ComputedRef<Geocoder> | undefined
  const Child = defineComponent({
    setup() {
      resolved = useGeocoder(explicit)
      return () => null
    },
  })
  const Parent = defineComponent({
    setup() {
      if (provided) provideGeocoder(provided)
      return () => h(Child)
    },
  })
  mount(Parent)
  if (!resolved) throw new Error('El hijo no se montó')
  return resolved
}

describe('useGeocoder', () => {
  it('prefers the geocoder passed by prop', () => {
    const own = fakeGeocoder('prop')
    expect(resolveIn(fakeGeocoder('provided'), () => own).value).toBe(own)
  })

  it('falls back to the provided geocoder', () => {
    const provided = fakeGeocoder('provided')
    expect(resolveIn(provided, () => undefined).value).toBe(provided)
  })

  it('defaults to a single public Nominatim geocoder shared by every widget', () => {
    const first = resolveIn(null, () => undefined).value
    const second = resolveIn(null, () => undefined).value
    expect(first.attribution).toBe('© OpenStreetMap contributors')
    expect(first.allowsAutocomplete).toBe(false)
    expect(second).toBe(first)
  })

  it('follows changes of the prop', () => {
    const prop = shallowRef<Geocoder | undefined>(undefined)
    const provided = fakeGeocoder('provided')
    const resolved = resolveIn(provided, () => prop.value)
    expect(resolved.value).toBe(provided)
    const own = fakeGeocoder('prop')
    prop.value = own
    expect(resolved.value).toBe(own)
  })
})
